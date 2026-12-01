// Målinger fra NIBIO LMT-stations: nærmeste stasjon til stedet og sammendrag av døgndata 2010–i dag (denne dagen i alle år,
// månedsgjennomsnitt mot dette året, rekorder). Rene funksjoner: egnet for worker (src/lib/nibio-edge.ts) og nettleser (typer).
// Kilde: lmt.nibio.no/services/rest/vips/getdata (døgnverdier; ingen månedsintervall), stasjonsliste
// src/data/nibio-stations.json (scripts/nibio-stations.ts).
import STATIONS_RAW from '../data/nibio-stations.json';

export type Station = { id: number; n: string; lat: number; lon: number };
export const stations = STATIONS_RAW as Station[];

/** Lenger unna enn dette viser vi ikke stasjonsmålinger: de beskriver ikke lenger stedet (i Finnmark og på Svalbard finnes ingen LMT-stations). */
export const MAX_KM = 60;
/** Målinger fra 2010 (eldre på forespørsel hos NIBIO, lmt@nibio.no). */
export const FROM_YEAR = 2010;

const cosAt = (a: number, b: number) => Math.cos((((a + b) / 2) * Math.PI) / 180);
const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 111.2 * cosAt(a.lat, b.lat));

/** Nærmeste LMT-stasjon og avstand (km, heltall); null hvis nærmeste er lenger unna enn MAX_KM. */
export function nearestStation(p: { lat: number; lon: number }): { s: Station; km: number } | null {
  let best: Station | null = null, d = Infinity;
  for (const s of stations) { const x = km(p, s); if (x < d) { d = x; best = s; } }
  return best && d <= MAX_KM ? { s: best, km: Math.round(d) } : null;
}

export const ELEM = ['TM', 'TX', 'TN', 'RR'] as const;
type El = (typeof ELEM)[number];
export type Row = { elementMeasurementTypeId: string; timeMeasured: string; value: number | null };

export function lmtUrl(id: number, el: El, til: string) {
  const q = new URLSearchParams({ weatherStationId: String(id), logInterval: '1d', startDate: `${FROM_YEAR}-01-01`, startTime: '00', endDate: til, endTime: '23', timeZone: 'Europe/Oslo' });
  q.append('elementMeasurementTypes[]', el);
  return `https://lmt.nibio.no/services/rest/vips/getdata/?${q}`;
}

/** Sammendrag nettleseren mottar (noen KB i stedet for 2,6 MB). Temperatur °C med 1 desimal, nedbør mm. */
export type Measurement = {
  st: { id: number; n: string };
  fra: string; til: string; // første og siste dag med data (YYYY-MM-DD)
  dag: { md: string; ar: { y: number; tm: number | null; tx: number | null; tn: number | null; rr: number | null }[] };
  mnd: { m: number; tm: number | null; tx: number | null; tn: number | null; rr: number | null; naa: { tm: number | null; rr: number | null } }[];
  rek: { tx: { v: number; d: string } | null; tn: { v: number; d: string } | null; rr: { v: number; d: string } | null };
};

// Datakontroll: urealistiske verdier (sensorfeil, -9999) forkastes.
const ok = (el: El, v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && (el === 'RR' ? v >= 0 && v < 300 : v > -55 && v < 45);
const r1 = (v: number) => Math.round(v * 10) / 10;
const avg = (a: number[]) => (a.length ? r1(a.reduce((s, x) => s + x, 0) / a.length) : null);

// LMT-tid er starten av UTC-døgnet i Oslo-tid (2009-12-31T23:00:00Z = 2010-01-01): +3 t gir trygt Oslo-datoen.
const oslo = (t: string) => new Date(Date.parse(t) + 3 * 3600e3).toISOString().slice(0, 10);

/** Døgnrader → Measurement. `idag` = dagens dato i Oslo-tid (YYYY-MM-DD). */
export function summarizeStation(st: Station, rader: Record<El, Row[]>, idag: string): Measurement | null {
  // dag → { TM, TX, TN, RR }
  const dager = new Map<string, Partial<Record<El, number>>>();
  for (const el of ELEM) for (const r of rader[el] ?? []) {
    if (!ok(el, r.value)) continue;
    const d = oslo(r.timeMeasured);
    const o = dager.get(d) ?? {}; o[el] = r.value; dager.set(d, o);
  }
  if (dager.size < 30) return null;
  const keys = [...dager.keys()].sort();
  const iAr = Number(idag.slice(0, 4)), iMnd = Number(idag.slice(5, 7));

  // Denne dagen (MM-DD) i hvert år; 29. februar bare i skuddår.
  const md = idag.slice(5);
  const ar = [];
  for (let y = Number(keys[0]!.slice(0, 4)); y <= iAr; y++) {
    const o = dager.get(`${y}-${md}`);
    if (o) ar.push({ y, tm: o.TM != null ? r1(o.TM) : null, tx: o.TX != null ? r1(o.TX) : null, tn: o.TN != null ? r1(o.TN) : null, rr: o.RR != null ? r1(o.RR) : null });
  }

  // Måneder: for hvert år månedsgjennomsnitt/sum hvis ≥ 25 dager med data; normal = gjennomsnitt av fullførte år.
  type Acc = { tm: number[]; tx: number[]; tn: number[]; rr: number[] };
  const pr = new Map<string, Acc>(); // "YYYY-MM"
  for (const [d, o] of dager) {
    const k = d.slice(0, 7);
    const a = pr.get(k) ?? { tm: [], tx: [], tn: [], rr: [] };
    if (o.TM != null) a.tm.push(o.TM); if (o.TX != null) a.tx.push(o.TX); if (o.TN != null) a.tn.push(o.TN); if (o.RR != null) a.rr.push(o.RR);
    pr.set(k, a);
  }
  const FULL = 25;
  const mnd = Array.from({ length: 12 }, (_, i) => {
    const m = i + 1, mm = String(m).padStart(2, '0');
    const tm: number[] = [], tx: number[] = [], tn: number[] = [], rr: number[] = [];
    for (const [k, a] of pr) {
      const y = Number(k.slice(0, 4));
      if (k.slice(5) !== mm || y >= iAr) continue; // bare fullførte år
      if (a.tm.length >= FULL) tm.push(a.tm.reduce((s, x) => s + x, 0) / a.tm.length);
      if (a.tx.length >= FULL) tx.push(a.tx.reduce((s, x) => s + x, 0) / a.tx.length);
      if (a.tn.length >= FULL) tn.push(a.tn.reduce((s, x) => s + x, 0) / a.tn.length);
      if (a.rr.length >= FULL) rr.push(a.rr.reduce((s, x) => s + x, 0));
    }
    // Dette året: fullførte måneder hele, inneværende måned hittil (nedbør: sum hittil).
    const n = m <= iMnd ? pr.get(`${iAr}-${mm}`) : undefined;
    const naaOk = n && (m < iMnd ? n.tm.length >= FULL : n.tm.length > 0);
    return {
      m, tm: avg(tm), tx: avg(tx), tn: avg(tn), rr: rr.length ? Math.round(rr.reduce((s, x) => s + x, 0) / rr.length) : null,
      naa: { tm: naaOk ? avg(n!.tm) : null, rr: naaOk && n!.rr.length ? Math.round(n!.rr.reduce((s, x) => s + x, 0)) : null },
    };
  });

  // Rekorder i hele perioden.
  const rek = (el: El, better: (a: number, b: number) => boolean) => {
    let best: { v: number; d: string } | null = null;
    for (const [d, o] of dager) { const v = o[el]; if (v != null && (!best || better(v, best.v))) best = { v: r1(v), d }; }
    return best;
  };

  return {
    st: { id: st.id, n: st.n }, fra: keys[0]!, til: keys.at(-1)!,
    dag: { md, ar }, mnd,
    rek: { tx: rek('TX', (a, b) => a > b), tn: rek('TN', (a, b) => a < b), rr: rek('RR', (a, b) => a > b) },
  };
}

// Tidsaksen bak glidebryteren: dataindeks ↔ tid ↔ håndtakets plass, og dagenes strekninger.
import { dayKey, type CityData, type Hour } from '../weather';

/** En dags strekning: dataindekser i0…i1 og sporets tid ws…we (ms). */
export interface Win { i0: number; i1: number; ws: number; we: number }

export type Timeline = ReturnType<typeof createTimeline>;

/** `hs`: timene fra nå (første steg er nå) til prognosens slutt. */
export function createTimeline(d: CityData, hs: Hour[]) {
  // Glidebryteren er jevn i tid: håndtakets plass u = (tid − nå) / hele prognosen (0…1). Dataene har timesteg
  // de nærmeste ~2,5 dagene, lenger frem 6 t-steg, så `pos` (brøkdelsindeks i dataene) finnes etter tid.
  // Tiden mellom stegene interpoleres, slik at sol, måne og himmelfarger glir i stedet for å hoppe.
  const last = hs.length - 1;
  const tq = (i: number) => {
    if (i <= 0) return Date.now();
    const h = hs[i]!;
    return new Date(h.time).valueOf() + (h.span === 6 ? 3 : 0.5) * 3600e3;
  };
  const span = () => Math.max(1, tq(last) - tq(0));
  const posOf = (ms: number) => {
    if (ms <= tq(0)) return 0;
    for (let i = 0; i < last; i++) {
      const a = tq(i), b = tq(i + 1);
      if (ms < b) return i + (ms - a) / (b - a);
    }
    return last;
  };
  const timeOf = (p: number) => { const i = Math.min(last, Math.floor(p)); return i >= last ? tq(last) : tq(i) + (p - i) * (tq(i + 1) - tq(i)); };
  const uOf = (p: number) => (p <= 0 ? 0 : Math.min(1, (timeOf(p) - tq(0)) / span()));
  const posAt = (u: number) => (u <= 0 ? 0 : u >= 1 ? last : posOf(tq(0) + u * span()));

  // Glidebryteren viser én dag: strekning fra dagens første datasteg (i dag: fra nå) til det siste. Tilstanden u
  // er fortsatt hele prognosen (0…1), så avspillingen går gjennom alle dagene og glidebryteren går over til neste.
  // Om kvelden (fra 20:00) er dagens strekning "i natt": 18:00 … i morgen 12:00 (morgendagens strekning er fortsatt hele dagen,
  // strekningene overlapper). Hvilken strekning som vises bestemmes av selK: så lenge håndtaket er i den, endres den ikke.
  const todayK = dayKey(hs[0]!.time);
  const [ty, tm, td] = todayK.split('-').map(Number) as [number, number, number];
  const eve = new Date().getHours() >= 20;
  const noon = new Date(ty, tm - 1, td + 1, 12).valueOf();
  const inEve = (h: Hour) => eve && new Date(h.time).valueOf() <= noon;
  const dayOf = (i: number) => { const h = hs[Math.max(0, Math.min(last, i))]!; return inEve(h) ? todayK : dayKey(h.time); };
  const wins = new Map<string, Win>();
  hs.forEach((h, i) => {
    for (const k of new Set([dayKey(h.time), ...(inEve(h) ? [todayK] : [])])) {
      const w = wins.get(k);
      if (w) w.i1 = i; else wins.set(k, { i0: i, i1: i, ws: 0, we: 0 });
    }
  });
  // Sporet viser alltid hele døgnet (00–24, midt i timen som tq); den delen av i dag som har gått kan ikke velges (iAtF
  // låser seg til første steg — nå), så den er farget svakere i sporet (--p0).
  for (const [k, w] of wins) {
    const [y, m, dd] = k.split('-').map(Number) as [number, number, number];
    w.ws = new Date(y, m - 1, dd, 0, 30).valueOf(); w.we = new Date(y, m - 1, dd, 23, 30).valueOf();
  }
  if (eve) { const w = wins.get(todayK)!; w.ws = new Date(ty, tm - 1, td, 18, 30).valueOf(); w.we = noon + 1800e3; }
  const winOf = (k: string) => wins.get(k)!;
  const nightOf = () => { const w = winOf(todayK), ts = hs.slice(w.i0, w.i1 + 1).map((h) => h.temp); return { min: Math.min(...ts), max: Math.max(...ts) }; };
  /** Morgendagen i dagsdataene (for kveldsteksten). */
  const tmr = d.days.find((x) => x.date > todayK);
  const fOf = (w: { ws: number; we: number }, ms: number) => (w.we > w.ws ? Math.max(0, Math.min(1, (ms - w.ws) / (w.we - w.ws))) : 0);
  // Datasteg på plass f (0…1) i dagens strekning.
  const iAtF = (k: string, f: number) => {
    const w = winOf(k);
    return Math.max(w.i0, Math.min(w.i1, Math.round(posOf(w.ws + f * (w.we - w.ws)))));
  };

  return { hs, last, tq, span, posOf, timeOf, uOf, posAt, todayK, eve, noon, dayOf, wins, winOf, nightOf, tmr, fOf, iAtF };
}

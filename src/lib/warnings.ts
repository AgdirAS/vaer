// Korte meldinger for byens side fra met.no-timedata (ikke offisielle MET farevarsler): når nedbør starter eller slutter og
// varsler for neste 24 t. Tersklene er våre egne, omtrent som i offentlige farevarsler, men dette er vår beregning
// fra prognosen, ikke et offisielt varsel. Timene må være urundede (før hourly()), siden isgrensen ligger rundt 0°.
import type { Lang } from '../i18n';
import { bx } from '../i18n/weather';
import { dayKey, feelsLike, hhmm, hourOf, temp, type Hour } from './weather';
import type { AlertKind } from './metalerts';

const isWet = (h: Hour) => (h.precip ?? 0) / h.span >= 0.1;
/** Hva som faller (snø, sludd, regn) etter timens symbol, ellers temperaturen. */
export const precipKind = (h: Hour | undefined): 'snow' | 'sleet' | 'rain' => {
  const s = h?.symbol ?? '';
  return /snow/.test(s) ? 'snow' : /sleet/.test(s) ? 'sleet' : /rain/.test(s) ? 'rain' : h && h.temp <= 0 ? 'snow' : 'rain';
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "ca. kl. 03:00", "i morgen ca. kl. 09:00" (etter 05:00 neste dag). */
export function when(ms: number, now: number, L: Lang): string {
  const t = new Date(ms), T = bx(L);
  const day = dayKey(t) !== dayKey(new Date(now)), hr = hourOf(t);
  return `${day && hr >= 5 ? T.tomorrow + ' ' : ''}${T.at(hhmm(t))}`;
}

/** Timer fra nå (inkludert) og `h` timer fremover. */
function ahead(hours: Hour[], now: number, h: number): Hour[] {
  const end = now + h * 3600e3;
  return hours.filter((x) => { const a = new Date(x.time).valueOf(); return a + x.span * 3600e3 > now && a < end; });
}

/** "Regnet gir seg ca. kl. 03:00" / "Snø fra ca. kl. 14:00"; tom hvis ingenting endrer seg de neste 12 t. */
export function precipNote(hours: Hour[], now = Date.now(), L: Lang): string {
  const T = bx(L);
  const hs = ahead(hours, now, 24).filter((x) => x.span === 1);
  if (hs.length < 3) return '';
  const cur = hs[0]!;
  const t = (x: Hour) => new Date(x.time).valueOf();
  if (isWet(cur)) {
    // Slutt: første tørre time som minst to tørre følger etter (ellers er det bare et opphold).
    const k = precipKind(cur);
    for (let i = 1; i < hs.length - 2; i++) {
      if (!isWet(hs[i]!) && !isWet(hs[i + 1]!) && !isWet(hs[i + 2]!)) {
        if (t(hs[i]!) - now > 12 * 3600e3) break;
        return T.ends(cap(T.kindDef[k]), when(t(hs[i]!), now, L));
      }
    }
    return T.lasts(cap(T.kindDef[k]));
  }
  // Start: første våte time de neste 12 t (med ≥ 0,2 mm, slik at én dråpe ikke blir "regn").
  const i = hs.findIndex((x, j) => j > 0 && t(x) - now <= 12 * 3600e3 && (x.precip ?? 0) >= 0.2);
  if (i < 0) return '';
  const k = precipKind(hs[i]);
  return t(hs[i]!) - now < 3600e3 ? T.soon(T.kind[k]) : T.starts(cap(T.kind[k]), when(t(hs[i]!), now, L));
}

export type Warning = { level: 1 | 2; kind: AlertKind; title: string; text: string; when: string };

/**
 * Varsler for neste 24 t. Nivå 1 — gult (vær oppmerksom), 2 — oransje (farlig).
 * - Vind: kast ≥ 15 m/s (gult), ≥ 20 m/s (oransje).
 * - Is: regn eller sludd ved ≤ 0° (oransje); våte flater fryser — etter nedbør faller temperaturen innen 6 t
 *   til ≤ 0° (svartis, gult); sludd ved −1…+1°; rim — ≤ 0° og
 *   duggpunkt nær lufttemperaturen (≤ 1° forskjell), 0…−6°, klart og nesten vindstille.
 * - Kulde: følt temperatur ≤ −20° (gult), ≤ −28° (oransje). Hete: ≥ 30° (gult), ≥ 33° (oransje).
 * - Nedbør: regn ≥ 15 mm på 12 t eller ≥ 7 mm på en time; snø (vann) ≥ 5 mm på 12 t (~5 cm), ≥ 10 mm oransje.
 * - Torden: sannsynlighet ≥ 30%. Tåke: ≥ 50% tåkeareal eller tåkesymbol ≥ 2 t.
 */
export function warnings(hours: Hour[], now = Date.now(), L: Lang): Warning[] {
  const hs = ahead(hours, now, 24);
  if (!hs.length) return [];
  const T = bx(L);
  const t = (x: Hour) => Math.max(now, new Date(x.time).valueOf());
  // `when` = bx(L).now ("nå" / "no"), hvis det allerede har begynt.
  const at = (x: Hour) => (t(x) - now < 3600e3 ? T.now : when(t(x), now, L));
  const out: (Warning & { ms: number })[] = [];
  const add = (level: 1 | 2, kind: AlertKind, title: string, text: string, x: Hour) => out.push({ level, kind, title, text, when: at(x), ms: t(x) });

  // Vind: sterkeste kast.
  const g = hs.reduce<Hour | null>((a, x) => ((x.gust ?? 0) > (a?.gust ?? 0) ? x : a), null);
  if (g?.gust != null && g.gust >= 15) {
    const first = hs.find((x) => (x.gust ?? 0) >= 15)!;
    add(g.gust >= 20 ? 2 : 1, 'wind', T.wind.h, T.wind.t(Math.round(g.gust)), first);
  }

  // Is.
  const frz = hs.find((x) => isWet(x) && x.temp <= 0 && /rain|sleet/.test(x.symbol ?? ''));
  if (frz) add(2, 'ice', T.ice.h, T.ice.t(T.kind[/sleet/.test(frz.symbol ?? '') ? 'sleet' : 'rain'], temp(frz.temp)), frz);
  else {
    // Svartis: var vått (inntil 6 t før) og temperaturen faller til ≤ 0°.
    const all = hours.filter((x) => new Date(x.time).valueOf() < now + 24 * 3600e3);
    const bl = hs.find((x) => {
      if (x.temp > 0) return false;
      const a = new Date(x.time).valueOf();
      return all.some((y) => { const b = new Date(y.time).valueOf(); return b < a && b >= a - 6 * 3600e3 && isWet(y) && y.temp > 0; });
    });
    if (bl) add(1, 'ice', T.black.h, T.black.t, bl);
    else {
      const sl = hs.find((x) => isWet(x) && /sleet|snow/.test(x.symbol ?? '') && x.temp >= -1 && x.temp <= 1);
      if (sl) add(1, 'ice', T.slip.h, T.slip.t(T.kind[/sleet/.test(sl.symbol ?? '') ? 'sleet' : 'snow']), sl);
      else {
        const hf = hs.find((x) => x.temp <= 0 && x.temp >= -6 && x.dew != null && x.temp - x.dew <= 1 && x.cloud < 40 && x.wind < 4);
        if (hf) add(1, 'ice', T.frost.h, T.frost.t, hf);
      }
    }
  }

  // Kulde med vind og hete.
  const fl = hs.map((x) => ({ x, f: feelsLike(x.temp, x.wind, x.hum) })).reduce((a, b) => (b.f < a.f ? b : a));
  if (fl.f <= -20) add(fl.f <= -28 ? 2 : 1, 'cold', T.cold.h, T.cold.t(temp(fl.f)), fl.x);
  const hot = hs.reduce((a, x) => (x.temp > a.temp ? x : a));
  if (hot.temp >= 30) add(hot.temp >= 33 ? 2 : 1, 'heat', T.heat.h, T.heat.t(temp(hot.temp)), hot);

  // Nedbør: sum i 12 t-vindu og sterkeste time.
  const soon = ahead(hours, now, 12);
  const sum = (re: RegExp) => soon.filter((x) => re.test(x.symbol ?? '')).reduce((a, x) => a + (x.precip ?? 0), 0);
  const snow = sum(/snow/), rain = sum(/rain|sleet/);
  const pk = soon.reduce<Hour | null>((a, x) => ((x.precip ?? 0) / x.span > ((a?.precip ?? 0) / (a?.span ?? 1)) ? x : a), null);
  if (snow >= 5) { const x = soon.find((y) => /snow/.test(y.symbol ?? '') && isWet(y))!; add(snow >= 10 ? 2 : 1, 'snow', T.snow.h, T.snow.t(Math.round(snow)), x); }
  else if (rain >= 15 || (pk && /rain|sleet/.test(pk.symbol ?? '') && (pk.precip ?? 0) / pk.span >= 7)) {
    const x = soon.find((y) => isWet(y))!;
    add(rain >= 30 ? 2 : 1, 'rain', T.rain.h, T.rain.t(Math.round(rain)), x);
  }

  const th = hs.find((x) => (x.thunder ?? 0) >= 30 || /thunder/.test(x.symbol ?? ''));
  if (th) add(1, 'thunder', T.thunder.h, T.thunder.t, th);
  const fogs = hs.filter((x) => (x.fog ?? 0) >= 50 || /^fog/.test(x.symbol ?? ''));
  if (fogs.length >= 2) add(1, 'fog', T.fog.h, T.fog.t, fogs[0]!);

  return out.sort((a, b) => b.level - a.level || a.ms - b.ms).map(({ ms, ...b }) => b);
}

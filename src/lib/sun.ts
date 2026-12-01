// Hjelpere for sol- og månesidene (bygg): dager i året, varigheter, datoer på norsk (nb/nn) i Oslo-tid.
// Mørketid og midnattssol: sunDay gir rise/set null; `polar()` sier hvilken av dem (eller ingen).
import { dayKey, hhmm, sunTimes } from './weather';
import { seasons } from './sky/phases';
import type { Lang } from '../i18n';
import { t as himmel } from '../i18n/sky';

/** Månedsnavn (bokmål); for andre språk months(L). Norsk har ingen bøyning: "i desember". */
export const MONTHS = himmel('nb').months;
export const MONTHS_IN = MONTHS;
export const months = (L: Lang = 'nb') => himmel(L).months;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** 441 → "7 t 21 min" (t = timer/timar, samme på begge språk). */
export const dur = (min: number) => `${Math.floor(min / 60)} t ${String(Math.round(min % 60)).padStart(2, '0')} min`;
/** Endring i dagslengde: "3 min lengre enn i går". */
export const longer = (min: number, L: Lang = 'nb') => {
  const r = Math.round(min), d = himmel(L);
  return r === 0 ? d.sameLength : r > 0 ? d.longer(r) : d.shorter(-r);
};

const parts = (key: string) => key.split('-').map(Number) as [number, number, number];
/** "2026-12-21" → "21. desember". */
export const dateIn = (key: string, L: Lang = 'nb') => { const [, m, d] = parts(key); return `${d}. ${himmel(L).months[m - 1]}`; };
export const dateShort = (key: string, L: Lang = 'nb') => { const [, m, d] = parts(key); return `${d}. ${himmel(L).monthsShort[m - 1]}`; };
/** Tidspunkt → "21. desember kl. 22.53" i Oslo-tid. */
export const when = (d: Date, L: Lang = 'nb') => `${dateIn(dayKey(d), L)} ${himmel(L).kl} ${hhmm(d)}`;
const wdIdx = (key: string) => { const [y, m, d] = parts(key); return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay(); };
export const weekday = (key: string, L: Lang = 'nb') => himmel(L).weekdays[wdIdx(key)]!;
export const weekdayShort = (key: string, L: Lang = 'nb') => himmel(L).weekdaysShort[wdIdx(key)]!;

export function yearKeys(year: number): string[] {
  const out: string[] = [];
  for (let t = Date.UTC(year, 0, 1, 12); new Date(t).getUTCFullYear() === year; t += 864e5) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

export type SunDay = { key: string; rise: Date | null; set: Date | null; noon: Date; day: number };
export const sunDay = (key: string, lat: number, lon: number): SunDay => ({ key, ...sunTimes(key, lat, lon) });

/** 'night' = mørketid (sola under horisonten hele dagen), 'sun' = midnattssol (over hele dagen), null = vanlig dag
 *  (også dager med bare opp- eller nedgang, på overgangen til/fra midnattssol). */
export const polar = (s: SunDay): 'night' | 'sun' | null => (s.rise || s.set ? null : s.day > 0 ? 'sun' : 'night');

/** Soloppgang/-nedgang i tekst: "08.16" eller "–"; i mørketid/midnattssol tomt, i stedet kommer ordet ("mørketid"/"midnattssol"). */
export const riseText = (s: SunDay, L: Lang = 'nb') => (s.rise ? hhmm(s.rise) : polarWord(s, L));
export const setText = (s: SunDay, L: Lang = 'nb') => (s.set ? hhmm(s.set) : polarWord(s, L));
const polarWord = (s: SunDay, L: Lang) => { const p = polar(s); return p === 'night' ? himmel(L).polarNight : p === 'sun' ? himmel(L).midnightSun : '–'; };
/** Dagslengde: "7 t 21 min", i mørketid "mørketid", i midnattssol "midnattssol". */
export const dayText = (s: SunDay, L: Lang = 'nb') => (polar(s) ? polarWord(s, L) : dur(s.day));

/** Perioder med midnattssol og mørketid i dager [from, to] (YYYY-MM-DD; i Nord-Norge, i sør tomt):
 *  [første, siste dag]. Mørketid går over nyttår, derfor telles den fra 1. juli til 30. juni (polarSeasons). */
export function polarPeriods(from: string, to: string, lat: number, lon: number): { sun: [string, string][]; night: [string, string][] } {
  const out = { sun: [] as [string, string][], night: [] as [string, string][] };
  // Sør for polarsirkelen (~66,5°) finnes ingen: ikke tell hundrevis av dager forgjeves.
  if (Math.abs(lat) < 65.5) return out;
  let cur: { k: 'sun' | 'night'; from: string; to: string } | null = null;
  for (let t = Date.parse(`${from}T12:00:00Z`), end = Date.parse(`${to}T12:00:00Z`); t <= end; t += 864e5) {
    const key = new Date(t).toISOString().slice(0, 10);
    const p = polar(sunDay(key, lat, lon));
    if (cur && p === cur.k) { cur.to = key; continue; }
    if (cur) out[cur.k].push([cur.from, cur.to]);
    cur = p ? { k: p, from: key, to: key } : null;
  }
  if (cur) out[cur.k].push([cur.from, cur.to]);
  return out;
}
/** Midnattssol i dette kalenderåret og mørketid i nærmeste vinter (denne hvis den allerede har begynt eller kommer, ellers den forrige). */
export function polarSeasons(today: string, lat: number, lon: number) {
  const y = Number(today.slice(0, 4)), wy = Number(today.slice(5, 7)) >= 7 ? y : y - 1;
  return { sun: polarPeriods(`${y}-01-01`, `${y}-12-31`, lat, lon).sun, night: polarPeriods(`${wy}-07-01`, `${wy + 1}-06-30`, lat, lon).night };
}

/** Årets soltabell per måned. */
export function sunYear(year: number, lat: number, lon: number): SunDay[][] {
  const months: SunDay[][] = Array.from({ length: 12 }, () => []);
  for (const k of yearKeys(year)) months[Number(k.slice(5, 7)) - 1]!.push(sunDay(k, lat, lon));
  return months;
}

/** Forrige dag (YYYY-MM-DD). */
export const prevKey = (key: string) => new Date(Date.parse(`${key}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);

/** Neste årstidsskifter fra `from` (dette og neste år). */
export function nextSeasons(from: Date, n = 4) {
  const y = Number(dayKey(from).slice(0, 4));
  return [...seasons(y), ...seasons(y + 1)].filter((s) => s.date >= from).slice(0, n);
}

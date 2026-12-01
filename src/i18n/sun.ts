// Sol- og månesider (/sol, /<sted>/sol, /maane): datoer, varigheter og navn på nb/nn i norsk tid (Europe/Oslo).
// Språknøytrale beregninger blir i src/lib/sun.ts (sunDay, yearKeys ...) og src/lib/weather.ts (dayKey, hhmm).
// Dette kan også brukes i nettleseren (src/lib/sun-refresh.ts) med langOf(location).
import { dayKey, hhmm } from '../lib/weather';
import { sunDay } from '../lib/sun';
import type { PhaseKind, SeasonKind } from '../lib/sky/phases';
import { dict, type Lang } from './index';

const MONTHS = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
const MONTHS_SHORT = ['jan.', 'feb.', 'mars', 'apr.', 'mai', 'juni', 'juli', 'aug.', 'sep.', 'okt.', 'nov.', 'des.'];
// I rekkefølgen til getUTCDay(): søndag først.
const WD = {
  nb: ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'],
  nn: ['sundag', 'måndag', 'tysdag', 'onsdag', 'torsdag', 'fredag', 'laurdag'],
};
const WD_SHORT = {
  nb: ['søn.', 'man.', 'tir.', 'ons.', 'tor.', 'fre.', 'lør.'],
  nn: ['sun.', 'mån.', 'tys.', 'ons.', 'tor.', 'fre.', 'lau.'],
};
const utc = (key: string) => { const [y, m, d] = key.split('-').map(Number) as [number, number, number]; return new Date(Date.UTC(y, m - 1, d, 12)); };

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Månedsnavn (1..12), likt i nb og nn. */
export const month = (m: number) => MONTHS[m - 1]!;
/** "2026-12-21" → "21. desember". */
export const dateIn = (key: string) => { const d = utc(key); return `${d.getUTCDate()}. ${MONTHS[d.getUTCMonth()]}`; };
/** "2026-12-21" → "21. des.". */
export const dateShort = (key: string) => { const d = utc(key); return `${d.getUTCDate()}. ${MONTHS_SHORT[d.getUTCMonth()]}`; };
export const weekday = (L: Lang, key: string) => WD[L][utc(key).getUTCDay()]!;
export const weekdayShort = (L: Lang, key: string) => WD_SHORT[L][utc(key).getUTCDay()]!;
/** Tidspunkt → "21. desember kl. 22:53" i norsk tid. */
export const when = (d: Date) => `${dateIn(dayKey(d))} kl. ${hhmm(d)}`;

/** 441 → "7 t 21 min"; 0 → "mørketid", 1440 → "midnattssol" (polarnatt/midnattssol, sunTimes gir 0 eller 1440). */
export const dur = (_L: Lang, min: number) =>
  min <= 0 ? 'mørketid' : min >= 1440 ? 'midnattssol' : `${Math.floor(min / 60)} t ${String(Math.round(min % 60)).padStart(2, '0')} min`;

/** Endring i dagslengde fra i går. */
export const longer = (L: Lang, min: number) => {
  const r = Math.round(min);
  if (r === 0) return 'like lang som i går';
  return `${Math.abs(r)} min ${r > 0 ? 'lengre' : L === 'nn' ? 'kortare' : 'kortere'} enn i går`;
};

export const SEASON: (L: Lang) => Record<SeasonKind, string> = dict(
  { spring: 'vårjevndøgn', summer: 'sommersolverv', autumn: 'høstjevndøgn', winter: 'vintersolverv' },
  { spring: 'vårjamndøgn', summer: 'sommarsolkverv', autumn: 'haustjamndøgn', winter: 'vintersolkverv' },
);
export const PHASE: (L: Lang) => Record<PhaseKind, string> = dict(
  { new: 'nymåne', first: 'første kvarter', full: 'fullmåne', last: 'siste kvarter' },
  { new: 'nymåne', first: 'første kvarter', full: 'fullmåne', last: 'siste kvarter' },
);

/** Månefase ut fra moonPhase().phase (0..1), samme grenser som i src/lib/weather.ts. */
export function phaseName(L: Lang, p: number): string {
  const n = L === 'nn'
    ? ['nymåne', 'veksande månesigd', 'første kvarter', 'veksande måne', 'fullmåne', 'minkande måne', 'siste kvarter', 'minkande månesigd']
    : ['nymåne', 'voksende månesigd', 'første kvarter', 'voksende måne', 'fullmåne', 'minkende måne', 'siste kvarter', 'minkende månesigd'];
  const i = p < 0.03 || p > 0.97 ? 0 : p < 0.22 ? 1 : p < 0.28 ? 2 : p < 0.47 ? 3 : p < 0.53 ? 4 : p < 0.72 ? 5 : p < 0.78 ? 6 : 7;
  return n[i]!;
}

/** Perioder med midnattssol og mørketid (første og siste dag, antall dager) fra `from` og fremover: nærmeste sommer og vinter.
 *  null hvis stedet ikke har noen (sør for ~65,7° N er det ikke midnattssol, sør for ~67,4° N ikke mørketid). */
export function polarPeriods(lat: number, lon: number, from: Date) {
  const scan = (a: string, days: number, hit: (min: number) => boolean) => {
    let first: string | null = null, last: string | null = null, n = 0;
    for (let i = 0; i < days; i++) {
      const k = new Date(Date.parse(`${a}T12:00:00Z`) + i * 864e5).toISOString().slice(0, 10);
      if (hit(sunDay(k, lat, lon).day)) { first ??= k; last = k; n++; }
    }
    return first && last ? { first, last, n } : null;
  };
  if (lat < 65.5) return { sun: null, dark: null };
  const k = dayKey(from), y = Number(k.slice(0, 4)), m = Number(k.slice(5, 7));
  // Sommer: i år hvis den ikke er over ennå (til august), ellers neste. Vinter: denne (okt.–feb.) eller neste (Longyearbyen: apr.–aug. og okt.–feb.).
  const sy = m <= 8 ? y : y + 1;
  const wy = m <= 3 ? y - 1 : y;
  return {
    sun: scan(`${sy}-04-05`, 145, (d) => d >= 1440),
    dark: lat < 67 ? null : scan(`${wy}-10-15`, 135, (d) => d <= 0),
  };
}
/** "20. mai – 22. juli" (eller én dag). */
export const period = (p: { first: string; last: string }) => (p.first === p.last ? dateIn(p.first) : `${dateIn(p.first)} – ${dateIn(p.last)}`);

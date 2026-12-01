// Tid i Norge (Europe/Oslo) og når en høydekurve krysser horisonten (sol og måne). Ren kode uten DOM/Node-API:
// brukes av sidene, nettleserskriptene, kantkoden og scripts/. Alle "dagnøkler" er "ÅÅÅÅ-MM-DD" i Oslo-tid.

export const TZ = 'Europe/Oslo';

/** "14:05" (en-GB h23: lik i alle nettlesere; nb-NO gir i noen ICU "14.05" eller "kl. 14:05"). */
export const hhmm = (d: Date | string | number) => new Date(d).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** Time på døgnet i Oslo (0–23). */
export const hourOf = (d: Date | string | number) => Number(new Date(d).toLocaleString('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }));
/** Dagnøkkel i Oslo-tid: "2026-12-01". */
export const dayKey = (d: Date | string | number) => new Date(d).toLocaleDateString('sv-SE', { timeZone: TZ });
/** Dagnøkkel `n` dager etter `key` (kalenderdager, uavhengig av sommertid). */
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Første øyeblikk (UTC ms) av Oslo-dagen `key`: 23:00 UTC dagen før om vinteren, 22:00 om sommeren. */
export function osloDayStart(key: string): number {
  const utc0 = Date.parse(`${key}T00:00:00Z`);
  for (const h of [-2, -1]) {
    const t = utc0 + h * 3600e3;
    if (dayKey(t) === key) return t;
  }
  return utc0 - 3600e3;
}
/** Oslo-dagen `key` som [start, slutt) i UTC ms (23, 24 eller 25 timer). */
export const osloDay = (key: string): [number, number] => [osloDayStart(key), osloDayStart(addDays(key, 1))];

const STEP = 10 * 60e3;

/** Nullpunkt for f mellom a og b (f(a) og f(b) med ulikt fortegn), på under et sekund nær. */
export function bisect(f: (t: number) => number, a: number, b: number): number {
  const up = f(a) < f(b);
  for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if ((f(m) < 0) === up) a = m; else b = m; }
  return (a + b) / 2;
}

/** Første kryssing oppover (rise) og nedover (set) av høyden `alt(t)` gjennom 0 i [from, to), i 10-minuttersteg. */
export function crossings(alt: (t: number) => number, from: number, to: number): { rise: number | null; set: number | null } {
  let rise: number | null = null, set: number | null = null;
  for (let t = from; t < to && (rise == null || set == null); t += STEP) {
    const a = alt(t), b = alt(t + STEP);
    if (a < 0 && b >= 0 && rise == null) rise = bisect(alt, t, t + STEP);
    if (a >= 0 && b < 0 && set == null) set = bisect(alt, t, t + STEP);
  }
  return { rise, set };
}

/** Tidspunktet med høyest `alt(t)` i [from, to) (10-minuttersoppløsning) og høyden der. */
export function peak(alt: (t: number) => number, from: number, to: number): { t: number; alt: number } {
  let best = { t: from, alt: -Infinity };
  for (let t = from; t < to; t += STEP) { const a = alt(t); if (a > best.alt) best = { t, alt: a }; }
  return best;
}

/** Norsk lokaltid uten tidssone («2026-12-01T07:00:00», slik NVE oppgir den) → UTC ms. */
export function osloLocal(s: string): number {
  const [, h = '0', m = '0', sec = '0'] = /T(\d\d):(\d\d)(?::(\d\d))?/.exec(s) ?? [];
  return osloDayStart(s.slice(0, 10)) + ((+h * 60 + +m) * 60 + +sec) * 1e3;
}

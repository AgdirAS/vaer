// Tidspunkter for månefaser og årstider (solverv, jevndøgn). Månefaser etter J. Meeus "Astronomical
// Algorithms" kap. 49 (uten planetkorreksjoner, nøyaktighet ~1–2 min); årstider etter solens ekliptiske
// lengde (middellengde + sentrumsligning, nøyaktighet noen minutter). På sidene vises tid til minutt, med "ca." der det trengs.

import type { Lang } from '../../i18n';
import { t as himmel } from '../../i18n/sky';

const rad = Math.PI / 180;
const sin = (deg: number) => Math.sin(deg * rad);
const cos = (deg: number) => Math.cos(deg * rad);
const fromJD = (jd: number) => new Date((jd - 2440587.5) * 864e5);
/** ΔT (TT − UT) i 2020–2030-årene ~69 s. */
const DT = 69 / 86400;

export type PhaseKind = 'new' | 'first' | 'full' | 'last';
/** Fasenavn (bokmål); på andre språk phaseName(kind, L). */
export const PHASE_NAME: Record<PhaseKind, string> = himmel('nb').phases;
export const phaseName = (k: PhaseKind, L: Lang = 'nb') => himmel(L).phases[k];

function phaseJDE(k: number): number {
  const T = k / 1236.85;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T ** 2 - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4;
  const E = 1 - 0.002516 * T - 0.0000074 * T ** 2;
  const M = 2.5534 + 29.1053567 * k - 0.0000014 * T ** 2 - 0.00000011 * T ** 3;
  const Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T ** 2 + 0.00001238 * T ** 3 - 0.000000058 * T ** 4;
  const F = 160.7108 + 390.67050284 * k - 0.0016118 * T ** 2 - 0.00000227 * T ** 3 + 0.000000011 * T ** 4;
  const O = 124.7746 - 1.56375588 * k + 0.0020672 * T ** 2 + 0.00000215 * T ** 3;
  const f = ((k % 1) + 1) % 1;
  if (f < 0.01 || f > 0.99 || Math.abs(f - 0.5) < 0.01) {
    const full = Math.abs(f - 0.5) < 0.01;
    jde += (full ? -0.40614 : -0.4072) * sin(Mp) + (full ? 0.17302 : 0.17241) * E * sin(M)
      + (full ? 0.01614 : 0.01608) * sin(2 * Mp) + (full ? 0.01043 : 0.01039) * sin(2 * F)
      + (full ? 0.00734 : 0.00739) * E * sin(Mp - M) - (full ? 0.00515 : 0.00514) * E * sin(Mp + M)
      + (full ? 0.00209 : 0.00208) * E * E * sin(2 * M) - 0.00111 * sin(Mp - 2 * F) - 0.00057 * sin(Mp + 2 * F)
      + 0.00056 * E * sin(2 * Mp + M) - 0.00042 * sin(3 * Mp) + 0.00042 * E * sin(M + 2 * F)
      + 0.00038 * E * sin(M - 2 * F) - 0.00024 * E * sin(2 * Mp - M) - 0.00017 * sin(O)
      - 0.00007 * sin(Mp + 2 * M) + 0.00004 * sin(2 * Mp - 2 * F) + 0.00004 * sin(3 * M) + 0.00003 * sin(Mp + M - 2 * F)
      + 0.00003 * sin(2 * Mp + 2 * F) - 0.00003 * sin(Mp + M + 2 * F) + 0.00003 * sin(Mp - M + 2 * F)
      - 0.00002 * sin(Mp - M - 2 * F) - 0.00002 * sin(3 * Mp + M) + 0.00002 * sin(4 * Mp);
  } else {
    jde += -0.62801 * sin(Mp) + 0.17172 * E * sin(M) - 0.01183 * E * sin(Mp + M) + 0.00862 * sin(2 * Mp)
      + 0.00804 * sin(2 * F) + 0.00454 * E * sin(Mp - M) + 0.00204 * E * E * sin(2 * M) - 0.0018 * sin(Mp - 2 * F)
      - 0.0007 * sin(Mp + 2 * F) - 0.0004 * sin(3 * Mp) - 0.00034 * E * sin(2 * Mp - M) + 0.00032 * E * sin(M + 2 * F)
      + 0.00032 * E * sin(M - 2 * F) - 0.00028 * E * E * sin(Mp + 2 * M) + 0.00027 * E * sin(2 * Mp + M)
      - 0.00017 * sin(O) - 0.00005 * sin(Mp - M - 2 * F) + 0.00004 * sin(2 * Mp + 2 * F) - 0.00004 * sin(Mp + M + 2 * F)
      + 0.00004 * sin(Mp - 2 * M) + 0.00003 * sin(Mp + M - 2 * F) + 0.00003 * sin(3 * M) + 0.00002 * sin(2 * Mp - 2 * F)
      + 0.00002 * sin(Mp - M + 2 * F) - 0.00002 * sin(3 * Mp + M);
    const W = 0.00306 - 0.00038 * E * cos(M) + 0.00026 * cos(Mp) - 0.00002 * cos(Mp - M) + 0.00002 * cos(Mp + M) + 0.00002 * cos(2 * F);
    jde += f < 0.5 ? W : -W;
  }
  return jde;
}

/** Alle hovedmånefaser i tidsrommet [from, to). */
export function moonPhases(from: Date, to: Date): { kind: PhaseKind; date: Date }[] {
  const year = (d: Date) => d.getUTCFullYear() + d.getUTCMonth() / 12;
  const out: { kind: PhaseKind; date: Date }[] = [];
  const kinds: PhaseKind[] = ['new', 'first', 'full', 'last'];
  for (let k = Math.floor((year(from) - 2000) * 12.3685) - 1; ; k++) {
    let done = false;
    for (let q = 0; q < 4; q++) {
      const date = fromJD(phaseJDE(k + q / 4) - DT);
      if (date >= to) { done = true; break; }
      if (date >= from) out.push({ kind: kinds[q]!, date });
    }
    if (done) break;
  }
  return out;
}

/** Solens ekliptiske lengde i grader (0 = vårjevndøgn). */
function sunLongitude(date: Date) {
  const d = date.valueOf() / 864e5 - 0.5 + 2440588 - 2451545;
  const M = 357.5291 + 0.98560028 * d;
  const C = 1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M);
  // Middellengde med tropisk års hastighet (SunCalc M + perihel uten presesjon blir i 2026 feil med ~0,45°),
  // −0,0057° aberrasjon.
  const L0 = 280.46646 + 0.98564736 * d;
  return (((L0 + C - 0.0057) % 360) + 360) % 360;
}

export type SeasonKind = 'spring' | 'summer' | 'autumn' | 'winter';
/** Jevndøgn eller solverv (bokmål); på andre språk seasonName(kind, L). */
export const SEASON_NAME: Record<SeasonKind, string> = himmel('nb').seasons;
export const seasonName = (k: SeasonKind, L: Lang = 'nb') => himmel(L).seasons[k];

/** Årets jevndøgn og solverv (UTC-tidspunkter). */
export function seasons(year: number): { kind: SeasonKind; date: Date }[] {
  const targets: [SeasonKind, number, number][] = [['spring', 0, 2], ['summer', 90, 5], ['autumn', 180, 8], ['winter', 270, 11]];
  return targets.map(([kind, lon, month]) => {
    let a = Date.UTC(year, month, 15), b = Date.UTC(year, month, 28);
    const diff = (t: number) => ((sunLongitude(new Date(t)) - lon + 540) % 360) - 180;
    for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (diff(m) < 0) a = m; else b = m; }
    return { kind, date: new Date((a + b) / 2) };
  });
}

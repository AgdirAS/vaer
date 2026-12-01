// Små hjelpere for landskapet: deterministisk tilfeldighet, farger og animasjonskurver.
import type { RGB } from '../sky/colors';

/** Deterministiske "tilfeldige" tall (LCG, Park–Miller) fra startverdien `seed`: samme rekke hver gang. */
export function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

export const hex = (x: string): RGB => [parseInt(x.slice(1, 3), 16), parseInt(x.slice(3, 5), 16), parseInt(x.slice(5, 7), 16)];
export const mixC = (a: RGB, b: RGB, k: number) => a.map((v, i) => v + (b[i]! - v) * k) as RGB;
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Tilnærming til CSS ease-in-out. */
const easeIO = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * p);
/** Alternate-animasjon: fase i sekunder → 0…1…0. */
export const alt = (t: number, dur: number) => { const x = ((t / dur) % 2 + 2) % 2; return easeIO(x < 1 ? x : 2 - x); };

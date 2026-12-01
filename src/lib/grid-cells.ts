// Bygdevarsel etter met.no-rutenettceller: koordinater avrundet til 0,1° (~11 km × 2–5 km på norske breddegrader).
// Nabobygder har praktisk talt samme varsel (met.no-modellen ~2,5 km), så bygder i samme celle deler én met.no-
// forespørsel. Cellen etterspørres først når noen åpner et sted i den (/data/<celle>.json, src/lib/data-edge.ts).
import type { Spot } from '../data/places';

/** "c599-107" = 59,9° N, 10,7° E; "c600-53" = 60,0° N, 5,3° E. */
export const cellId = (lat: number, lon: number) => `c${Math.round(lat * 10)}-${Math.round(lon * 10)}`;

// Norge (fastlandet) og Svalbard, i tideler av grader: [bredde fra, til, lengde fra, til].
const BOXES: [number, number, number, number][] = [[575, 715, 40, 315], [740, 810, 100, 340]];

/** Cellens sted for met.no-forespørsel; null hvis navnet ikke er en celle i Norge (så /data ikke blir en åpen met.no-mellommann). */
export function cellPlace(id: string): Spot | null {
  const m = /^c(\d{3})-(\d{2,3})$/.exec(id);
  if (!m) return null;
  const a = Number(m[1]), b = Number(m[2]);
  if (!BOXES.some(([a0, a1, b0, b1]) => a >= a0 && a <= a1 && b >= b0 && b <= b1)) return null;
  return { slug: id, name: id, loc: '', lat: a / 10, lon: b / 10 };
}

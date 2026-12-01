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

// Punkter (adresser, stedsnavn, «min posisjon»): finere rute, 0,02° (~2 km, omtrent met.no-modellens oppløsning), og
// høyden over havet i trinn på 25 m. met.no regner da temperaturen om fra modellens terreng til punktets høyde, som betyr
// mye i fjord og dal. Høyden er en del av navnet, så hurtigbufferen deler varselet bare mellom naboer på samme høyde.
const STEP = 50, ALT_STEP = 25, ALT_MAX = 2500;

/** Stedet met.no skal varsle for, med høyde (m) når den er kjent. */
export type DataSpot = Spot & { alt?: number };

/** "p2923-438-0" = 58,46° N, 8,76° E, 0 moh.; uten høyde (Svalbard, ukjent): "p3911-783". */
export function pointId(lat: number, lon: number, alt?: number | null): string {
  const base = `p${Math.round(lat * STEP)}-${Math.round(lon * STEP)}`;
  if (alt == null || !Number.isFinite(alt)) return base;
  return `${base}-${Math.min(ALT_MAX, Math.max(0, Math.round(alt / ALT_STEP) * ALT_STEP))}`;
}

/** Punktets sted for met.no-forespørsel; null hvis navnet ikke er et gyldig punkt i Norge (samme grenser som cellene). */
export function pointPlace(id: string): DataSpot | null {
  const m = /^p(\d{4})-(\d{2,4})(?:-(\d{1,4}))?$/.exec(id);
  if (!m) return null;
  const a = Number(m[1]), b = Number(m[2]), alt = m[3] == null ? undefined : Number(m[3]);
  if (alt != null && (alt % ALT_STEP !== 0 || alt > ALT_MAX)) return null;
  // Grensene i tideler av grader, som for cellene.
  const a10 = a / 5, b10 = b / 5;
  if (!BOXES.some(([a0, a1, b0, b1]) => a10 >= a0 && a10 <= a1 && b10 >= b0 && b10 <= b1)) return null;
  // Navnet må være på normalform (ingen ledende nuller o.l.), så ett punkt ikke får flere hurtigbuffernøkler.
  if (pointId(a / STEP, b / STEP, alt) !== id) return null;
  return { slug: id, name: id, loc: '', lat: a / STEP, lon: b / STEP, ...(alt != null ? { alt } : {}) };
}

// Hvilket felles landskap (src/data/scenes.ts) et sted uten eget bilde får. Ut fra stedstypen, høyden over havet
// (met.no-rutenettet, fra værdataene), om det ligger ved sjøen og hvor i landet det er.
import type { PlaceKind } from '../data/places';
import type { SceneId } from '../data/scenes';
import seaSlugs from '../data/locality-sea.json';

const SEA = new Set(seaSlugs as string[]);

/** Kartverket-stedet ligger innen noen km fra sjøen (scripts/locality-sea.ts). */
export const bySea = (slug: string) => SEA.has(slug);

/** Over denne høyden (m) er det fjell, uansett hva slags sted det er. */
const MOUNTAIN_M = 700;

export type SceneInput = { lat: number; lon: number; kind?: PlaceKind; coast: boolean; alt?: number | null };

export function sceneFor({ lat, lon, kind, coast, alt }: SceneInput): SceneId {
  if (kind === 'fjell' || kind === 'skisenter' || kind === 'hytteområde') return 'fjell';
  if (kind === 'nasjonalpark') return 'vidde';
  if (kind === 'øy') return 'oy';
  if (alt != null && alt >= MOUNTAIN_M) return 'fjell';
  // Svalbard, og kysten av Finnmark og Nord-Troms: uten skog.
  if (lat >= 74 || (coast && lat >= 69.6)) return 'arktis';
  if (!coast) return 'innland';
  // Skagerrak og Oslofjorden: skjærgård. Vestlandet, Trøndelag og nordover: fjord og bratte fjell.
  const south = lat < 59.5 ? lon > 6.6 : lat < 60.2 && lon > 9.4;
  return south ? 'kyst' : 'fjord';
}

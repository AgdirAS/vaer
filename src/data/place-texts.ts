// Tekstene fra stedsfilene (src/data/places/<slug>/index.ts): `about` (historie / omtale, nb + nn) og `poster`
// (beskrivelse av landskapsbildet). Bare ved bygg og i skript, aldri i nettleseren (se src/data/places.ts).
import { bunPlaceModules, slugOfPath, type PlaceTexts } from './places';

type Texts = { about?: PlaceTexts; poster?: string };
const mods: Record<string, Texts> = typeof Bun === 'undefined'
  ? import.meta.glob<Texts>('./places/*/index.ts', { eager: true })
  : bunPlaceModules();

const bySlug = new Map(Object.entries(mods).map(([path, m]) => [slugOfPath(path), m]));

/** Historie / omtale av stedet på bokmål og nynorsk, hvis filen har den. */
export const aboutOf = (slug: string) => bySlug.get(slug)?.about;
/** Beskrivelse av landskapsbildet (engelsk), hvis filen har den. */
export const posterOf = (slug: string) => bySlug.get(slug)?.poster;

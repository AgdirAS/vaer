// Landskapsbildene ligger i stedets mappe: src/data/places/<slug>/<årstid>-day.webp (+ -night, + -960 for mobil).
// Felles scener (src/data/scenes.ts) ligger i src/data/scenes/<id>/ og har nøkkelen `scene:<id>`.
// Vite gir hver fil en adresse med hash (/_astro/…), så nye bilder slår gjennom uten hurtigbufferproblemer.
// Bare ved bygg / i worker (Landscape.astro); nettleseren får adressene i data-images.
import type { Season } from './places';
import { slugOfPath } from './places';

export type SeasonImages = { season: Season; day: string; night?: string; day960?: string; night960?: string };

const files = import.meta.glob<{ src: string }>(['./places/*/*.webp', './scenes/*/*.webp'], { eager: true, import: 'default' });

const bySlug = new Map<string, Map<Season, Partial<SeasonImages>>>();
for (const [path, img] of Object.entries(files)) {
  const m = path.match(/\/(winter|spring|summer|autumn)-(day|night)(-960)?\.webp$/);
  if (!m) continue;
  const slug = (path.startsWith('./scenes/') ? 'scene:' : '') + slugOfPath(path), season = m[1] as Season, key = `${m[2]}${m[3] ? '960' : ''}` as 'day' | 'night' | 'day960' | 'night960';
  const seasons = bySlug.get(slug) ?? new Map<Season, Partial<SeasonImages>>();
  bySlug.set(slug, seasons);
  seasons.set(season, { ...seasons.get(season), season, [key]: img.src });
}

/** Stedets (eller scenens, `scene:<id>`) bilder per årstid (bare årstider med dagbilde). Tom liste = ingen bilder. */
export const imagesOf = (slug: string): SeasonImages[] =>
  [...(bySlug.get(slug)?.values() ?? [])].filter((x): x is SeasonImages => !!x.day);


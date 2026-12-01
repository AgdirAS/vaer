// Landskapet bak været (src/lib/landscape): stedets bilde etter årstid (src/lib/seasons.ts): stedets egne måneder,
// ellers kalendermåneder; mangler årstiden, nærmeste.
import type { MonthRange, Season } from '../../data/places';
import type { SeasonImages } from '../../data/place-images';
import { initLandscape } from '../landscape';
import { bestSeason, seasonOf } from '../seasons';
import { dayKey } from '../weather';

export function initScene(root: HTMLElement) {
  const av = root.querySelector<HTMLElement>('[data-landscape]')!;

  const imgs = JSON.parse(av.dataset.images || '[]') as SeasonImages[];
  const own = av.dataset.seasons ? (JSON.parse(av.dataset.seasons) as Partial<Record<Season, MonthRange>>) : undefined;
  const want = bestSeason(seasonOf(Number(dayKey(new Date()).slice(5, 7)), own), imgs.map((x) => x.season));
  const pick = imgs.find((x) => x.season === want);
  if (pick) {
    const small = Math.max(innerWidth, innerHeight) * (devicePixelRatio || 1) <= 1100;
    const day = (small && pick.day960) || pick.day;
    av.dataset.day = day;
    av.dataset.night = (small && pick.night960) || pick.night || day;
  }
  return initLandscape(av);
}

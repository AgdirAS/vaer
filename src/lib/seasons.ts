// Årstid for landskapsbildet: hvilken årstid det er nå på et sted, og hvilket av stedets bilder som passer best.
// Brukes i nettleseren (WeatherPage.astro), så ingen import av data her.
import type { MonthRange, Season } from '../data/places';

/** Standard: des–feb vinter, mar–mai vår, jun–aug sommer, sep–nov høst. */
const DEFAULT: Record<Season, MonthRange> = { winter: [12, 2], spring: [3, 5], summer: [6, 8], autumn: [9, 11] };
const ORDER: Season[] = ['winter', 'spring', 'summer', 'autumn'];
/** Hvis årstiden mangler bilde: nærmeste årstid først (vinter → høst/vår, sommer → vår/høst). */
const FALLBACK: Record<Season, Season[]> = {
  winter: ['winter', 'autumn', 'spring', 'summer'],
  spring: ['spring', 'winter', 'summer', 'autumn'],
  summer: ['summer', 'spring', 'autumn', 'winter'],
  autumn: ['autumn', 'summer', 'winter', 'spring'],
};

const inRange = (m: number, [a, b]: MonthRange) => (a <= b ? m >= a && m <= b : m >= a || m <= b);

/** Årstiden i måned `month` (1–12). Stedets egne måneder (`seasons` i stedsfilen) går foran standarden. */
export function seasonOf(month: number, own?: Partial<Record<Season, MonthRange>>): Season {
  for (const s of ORDER) { const r = own?.[s]; if (r && inRange(month, r)) return s; }
  return ORDER.find((s) => inRange(month, DEFAULT[s]))!;
}

/** Beste tilgjengelige årstid for `want` blant `have`, eller undefined hvis stedet ikke har bilder. */
export const bestSeason = (want: Season, have: Season[]) => FALLBACK[want].find((s) => have.includes(s));

// Måneformørkelser 2026–2027. Kilde: NASA GSFC, Fred Espenak, "Lunar Eclipses: 2021–2030"
// (https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade2021.html). Der er tiden TD; her UT = TD − 69 s (ΔT).
// dur: varighet av delvis (skygge)fase i minutter; for halvskyggeformørkelser gir NASA den ikke, da brukes ±2 t for synlighet.
import { moonPosition, sunPosition } from '../lib/sky/astro';
import type { Lang } from '../i18n';
import { t as himmel } from '../i18n/sky';

export type Eclipse = { max: string; kind: 'total' | 'partial' | 'penumbral'; mag: number; dur: number | null };

export const eclipses: Eclipse[] = [
  { max: '2026-03-03T11:33:43Z', kind: 'total', mag: 1.151, dur: 207 },
  { max: '2026-08-28T04:12:55Z', kind: 'partial', mag: 0.93, dur: 198 },
  { max: '2027-02-20T23:12:57Z', kind: 'penumbral', mag: -0.057, dur: null },
  { max: '2027-07-18T16:03:00Z', kind: 'penumbral', mag: -1.068, dur: null },
  { max: '2027-08-17T07:13:50Z', kind: 'penumbral', mag: -0.525, dur: null },
];

// `kind` og verdiene fra eclipseVisibility() er interne identifikatorer; teksten til brukeren kommer fra kindName/eclipseVisibilityText.
export const kindName = (k: Eclipse['kind'], L: Lang = 'nb') => himmel(L).eclipseKind[k];

/** Synlighet i Norge (etter Oslo; i nord kan det avvike, særlig under midnattssol): hvor mye av formørkelsen månen
 *  er over horisonten mens sola er under den. */
export function eclipseVisibility(a: Eclipse, lat = 59.91, lon = 10.75): 'visible' | 'partial' | 'none' {
  const m = new Date(a.max).valueOf(), half = ((a.dur ?? 240) / 2) * 60e3;
  let ok = 0, n = 0;
  for (let t = m - half; t <= m + half; t += 5 * 60e3, n++) {
    const d = new Date(t);
    if (moonPosition(d, lat, lon).alt > 0 && sunPosition(d, lat, lon).alt < -2) ok++;
  }
  return ok === 0 ? 'none' : ok > n * 0.8 ? 'visible' : 'partial';
}

/** "ikke synlig i Norge" / "synlig rundt 21.12" / "delvis synlig rundt 21.12"; `at` = tid i teksten (hhmm). */
export function eclipseVisibilityText(a: Eclipse, at: string, L: Lang = 'nb', lat?: number, lon?: number): string {
  const v = eclipseVisibility(a, lat, lon), d = himmel(L);
  return v === 'none' ? d.eclipseNot : d.eclipseVis(v === 'visible', at);
}

// Felles for alle delene av værsidens skript: rotelementet (<main data-place>), språk, tekster og stedets koordinater.
import type { Lang } from '../../i18n';
import { ui } from '../../i18n/weather';

export type PageText = ReturnType<typeof ui>;

export interface PageCtx {
  root: HTMLElement;
  /** Første element under roten som passer til selektoren (finnes alltid i WeatherPage.astro). */
  $: (s: string) => HTMLElement;
  L: Lang;
  UI: PageText;
  lat: number;
  lon: number;
}

export function pageContext(root: HTMLElement, L: Lang): PageCtx {
  return {
    root,
    $: (s: string) => root.querySelector<HTMLElement>(s)!,
    L,
    UI: ui(L),
    lat: +root.dataset.lat!,
    lon: +root.dataset.lon!,
  };
}

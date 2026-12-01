// Nedbør de neste 90 minuttene fra MET Nowcast 2.0 (radar, 5-minuttersteg, api.met.no, CC BY 4.0). Ren kode: kanten
// (src/lib/nowcast-edge.ts) gjør MET-svaret om til en kort liste (`slimNowcast`), og nettleseren lager setningen
// (`nowcastNote`): «Regn om ca. 15 min», «Regnet gir seg om ca. 25 min». Nowcast dekker fastlandet og kysten nær land;
// utenfor (Svalbard, eller når radaren er nede) gir det ingenting, og siden bruker timesvarselet (src/lib/warnings.ts).
import type { Lang } from '../i18n';
import { bx } from '../i18n/weather';

export type Nowcast = { start: string; step: 5; rate: number[] };

type Body = { properties?: { meta?: { radar_coverage?: string }; timeseries?: { time: string; data: { instant: { details: { precipitation_rate?: number } } } }[] } };

/** MET-svaret → startstid og nedbørsintensitet (mm/t) per 5 min; null uten radardekning. */
export function slimNowcast(b: Body): Nowcast | null {
  const p = b.properties;
  if (p?.meta?.radar_coverage !== 'ok' || !p.timeseries?.length) return null;
  return { start: p.timeseries[0]!.time, step: 5, rate: p.timeseries.map((t) => Math.round((t.data.instant.details.precipitation_rate ?? 0) * 10) / 10) };
}

/** Under dette (mm/t) regnes det som opphold. */
const WET = 0.1;
/** Opphold må vare minst så mange steg (5 min) for at nedbøren «gir seg». */
const DRY_STEPS = 3;

/**
 * Setning om nedbøren den nærmeste halvannen timen, eller null (ingenting endrer seg, eller dataene er for gamle).
 * `kind`: hva som faller (fra timesvarselet: snø, sludd eller regn).
 */
export function nowcastNote(nc: Nowcast, kind: 'snow' | 'sleet' | 'rain', L: Lang, now = Date.now()): string | null {
  const T = bx(L), t0 = Date.parse(nc.start), step = nc.step * 60e3;
  const i0 = Math.max(0, Math.floor((now - t0) / step));
  const rate = nc.rate.slice(i0);
  if (rate.length < 4) return null;
  const mins = (i: number) => Math.max(5, Math.round((t0 + (i0 + i) * step - now) / 60e3 / 5) * 5);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (rate[0]! >= WET) {
    for (let i = 1; i + DRY_STEPS <= rate.length; i++) if (rate.slice(i, i + DRY_STEPS).every((r) => r < WET)) return T.endsIn(cap(T.kindDef[kind]), mins(i));
    return null;
  }
  const i = rate.findIndex((r) => r >= WET);
  return i < 0 ? null : T.startsIn(cap(T.kind[kind]), mins(i));
}

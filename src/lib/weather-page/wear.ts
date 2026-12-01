// Hva ta på: etter følt temperatur, nedbør (per time), vind, UV og mørke.
import { sunPosition } from '../sky/astro';
import { whatToWear } from '../what-to-wear';
import type { Hour } from '../weather';
import type { PageCtx } from './context';

export function showWear({ $, L, lat, lon }: PageCtx, h: Hour, t: Date, fl: number) {
  const wear = whatToWear({
    feels: fl, temp: h.temp, wind: h.wind, gust: h.gust, precip: (h.precip ?? 0) / h.span, pop: h.pop,
    symbol: h.symbol, uv: h.uv, dark: sunPosition(t, lat, lon).alt < -0.833,
  }, L);
  $('[data-wear-walk]').textContent = wear.walk;
  $('[data-wear-sport]').textContent = wear.sport;
  $('[data-wear-sum]').textContent = wear.walk.split(';')[0]!.replace(/\.$/, '');
  $('[data-wear]').removeAttribute('data-wait');
}

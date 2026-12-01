// "Hva skal jeg ha på meg": enkle regler, uten AI. Ut fra følt temperatur, nedbør, vind, UV og mørke
// lages to setninger: for tur og for aktive aktiviteter (løping, sykling). Unisex. Tekster i src/i18n/weather.ts (wx).
import type { Lang } from '../i18n';
import { wx } from '../i18n/weather';

export type WearInput = {
  /** Følt temperatur, °C. */
  feels: number;
  temp: number;
  wind: number;
  gust: number | null;
  /** Nedbør mm per time (6 t-blokker er allerede delt opp). */
  precip: number;
  /** Nedbørsannsynlighet, %. */
  pop: number | null;
  symbol: string | null;
  uv: number | null;
  /** Sol under horisonten. */
  dark: boolean;
};

// Tur: etter følt temperatur (øvre grense, klær).
const WALK = [-18, -8, 0, 6, 12, 17, 22, 27, Infinity];

// Aktiv: kroppen blir varm, så færre lag enn på tur ved samme temperatur.
const SPORT = [-15, -5, 3, 9, 15, 22, Infinity];

/** Tekst fra `texts` (src/i18n/weather.ts) etter grensene `max` (samme rekkefølge). */
const pick = (max: number[], texts: string[], v: number) => texts[max.findIndex((m) => v < m)]!;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const joinL = (a: string[], and: string) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${and} ${a.at(-1)}`);

export function whatToWear(w: WearInput, L: Lang = 'nb'): { walk: string; sport: string } {
  const T = wx(L), join = (a: string[]) => joinL(a, T.and);
  const sym = w.symbol ?? '';
  const snow = /snow/.test(sym);
  const sleet = /sleet/.test(sym);
  const wet = w.precip >= 0.1 || /rain|sleet|snow/.test(sym);
  const maybe = !wet && (w.pop ?? 0) >= 35;
  const windy = w.wind >= 7 || (w.gust ?? 0) >= 12;
  const slippery = w.temp > -4 && w.temp < 2 && (wet || sleet);

  const walk: string[] = [];
  if (wet && !snow) walk.push(windy ? T.rainHood : w.precip >= 2 ? T.rainBoth : T.umbrella);
  else if (maybe) walk.push(T.maybe);
  if (snow || sleet || w.precip >= 2) walk.push(T.waterproof);
  if (slippery) walk.push(T.grip);
  if (windy && w.feels < 14 && !(wet && !snow)) walk.push(T.windLayer);
  if ((w.uv ?? 0) >= 3) walk.push((w.uv ?? 0) >= 6 ? T.uvHigh : T.uvMid);
  if (w.dark) walk.push(T.reflex);

  const sport: string[] = [];
  if (wet && !snow) sport.push(T.sRain);
  if (snow) sport.push(T.sGrip);
  if (w.dark) sport.push(T.sDark);
  if ((w.uv ?? 0) >= 3) sport.push(T.sUv);

  const extra = (a: string[]) => (a.length ? T.extra(join(a)) : '');
  return {
    walk: `${cap(pick(WALK, T.walk, w.feels))}${extra(walk)}.`,
    sport: `${cap(pick(SPORT, T.sport, w.feels))}${extra(sport)}.`,
  };
}

// For fiskeren: står eller sitter stille ved vannet i timevis, så varmere enn på tur ved samme temperatur.
const FISH = [-18, -8, 0, 6, 12, 18, 24, Infinity];

/** Hva man skal ha på seg til fiske (én setning). `month` 1–12: for is- og mygg-tips. */
export function whatToWearFishing(w: WearInput, month: number, L: Lang = 'nb'): string {
  const T = wx(L);
  const sym = w.symbol ?? '';
  const wet = w.precip >= 0.1 || /rain|sleet|snow/.test(sym);
  const maybe = !wet && (w.pop ?? 0) >= 35;
  const windy = w.wind >= 6 || (w.gust ?? 0) >= 11;
  const extra: string[] = [];
  if (wet) extra.push(T.fWet);
  else if (maybe) extra.push(T.fMaybe);
  if (windy && !wet && w.feels < 16) extra.push(T.windLayer);
  if ((w.uv ?? 0) >= 3 || (!w.dark && !/cloudy|rain|fog/.test(sym))) extra.push(T.fPolar);
  if (w.dark) extra.push(T.fDark);
  if (w.temp >= 14 && month >= 5 && month <= 9) extra.push(T.fMosq);
  if (w.temp < 0 && (month === 12 || month <= 3)) extra.push(T.fIce);
  return `${cap(pick(FISH, T.fish, w.feels - 3))}${extra.length ? T.extra(joinL(extra, T.and)) : ''}.`;
}

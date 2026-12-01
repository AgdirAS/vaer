// Felles ting for værsidene (/<sted>): datatyper (skrives av scripts/weather.ts),
// met.no-symbolnavn (src/i18n/weather.ts) og ikoner, formatering, soloppgang og solnedgang.
import { moonPosition, sunPosition } from './sky/astro';
import type { Lang } from '../i18n';
import { lx } from '../i18n/weather';

export type Hour = {
  time: string;
  /** Hvor mange timer nedbør og symbol dekker: 1 (de første ~2,5 dagene) eller 6. */
  span: 1 | 6;
  temp: number;
  cloud: number;
  wind: number;
  gust: number | null;
  dir: number;
  hum: number;
  pres: number;
  dew: number | null;
  uv: number | null;
  fog: number | null;
  symbol: string | null;
  precip: number | null;
  /** Nedbørssannsynlighet, %. */
  pop: number | null;
  thunder: number | null;
};
export type Day = { date: string; min: number; max: number; precip: number; wind: number; symbol: string | null; uv: number | null };
export type CityData = {
  source: string; fetched: string; lastModified: string | null; expires: string | null;
  place: { slug: string; name: string; lat: number; lon: number; alt: number | null };
  hours: Hour[]; days: Day[];
};
/** summary.json: timer for alle steder (fra `start`, én og én) og dager til kartet. */
export type Summary = {
  source: string; fetched: string; start: string;
  places: { slug: string; t: (number | null)[]; s: (string | null)[]; p: (number | null)[]; w: (number | null)[]; days: Pick<Day, 'date' | 'min' | 'max' | 'symbol' | 'precip'>[] }[];
};


const base = (code: string) => code.replace(/_(day|night|polartwilight)$/, '');

/** met.no-symbol i ord (som yr.no), f.eks. "lightrainshowers_day" → "lette regnbyger". */
export function label(code: string | null, L: Lang = 'nb'): string {
  if (!code) return '';
  const b = base(code), t = lx(L);
  const thunder = b.includes('andthunder');
  const l = t.symbols[b.replace('andthunder', '')] ?? '';
  return thunder ? (l ? t.andThunder(l) : t.thunder) : l;
}

// Ikoner: 24×24, linjer (som i toppen), med farger bare for sol, regn og snø (klassene .wi-*).
// Alle bygget av de samme lagene, hvert alltid på samme sted og i samme størrelse:
//   sol/måne øverst til venstre · hovedsky nederst til høyre · flere skyer bak den · nedbør under.
// Slik ser man ved overgang fra ett ikon til et annet bare det som kommer til (flere skyer, regn, snø, lyn).
const MAIN = 'M10 17.9h8a3.2 3.2 0 0 0 .48-6.37A4.8 4.8 0 0 0 9.28 11.1 3.44 3.44 0 0 0 10 17.9Z';
const BACK_R = 'M14.3 11.5h5.5a2.2 2.2 0 0 0 .33-4.38A3.3 3.3 0 0 0 13.8 6.83 2.37 2.37 0 0 0 14.3 11.5Z';
const BACK_L = 'M4.37 11.5h5.5a2.2 2.2 0 0 0 .33-4.38A3.3 3.3 0 0 0 3.87 6.83 2.37 2.37 0 0 0 4.37 11.5Z';
// Maske: alt bak hovedskyen skjules (linjene går ikke gjennom skyen). Lik i alle ikoner,
// så like id-er på siden gjør ingenting.
const MASK = `<mask id="wi-k" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><path d="${MAIN}" fill="#000" stroke="#000" stroke-width="3.4"/></mask>`;
const SUN = '<g class="wi-sun"><circle cx="8" cy="8" r="3.2"/><path d="M8 1.7v1.5M8 12.8v1.5M1.7 8h1.5M12.8 8h1.5M3.5 3.5l1.1 1.1M11.4 11.4l1.1 1.1M3.5 12.5l1.1-1.1M11.4 4.6l1.1-1.1"/></g>';
const MOON = '<path class="wi-moon" d="M12.2 9.6A4.6 4.6 0 1 1 6.2 3.4a3.7 3.7 0 0 0 6 6.2Z"/>';
const behind = (x: string) => `<g mask="url(#wi-k)">${x}</g>`;
const drops = (n: number) => `<path class="wi-rain" d="${(n === 2 ? ['M12.6 19.6l-1 2.7', 'M16.4 19.6l-1 2.7'] : ['M11 19.6l-1 2.7', 'M14.5 19.6l-1 2.7', 'M18 19.6l-1 2.7']).join('')}"/>`;
const flakes = '<path class="wi-snow" d="M11 20h.01M14.5 21.2h.01M18 20h.01M12.7 22.8h.01M16.3 22.8h.01"/>';
const sleet = '<path class="wi-rain" d="M11 19.6l-1 2.7M18 19.6l-1 2.7"/><path class="wi-snow" d="M14.5 20.6h.01M14 23h.01"/>';
const bolt = '<path class="wi-bolt" d="M15.2 18.8l-1.7 2.6h2.5l-1.5 2.3"/>';

/** Indre SVG-innhold (uten <svg>) for et met.no-symbol. */
export function iconInner(code: string | null): string {
  if (!code) return '';
  const b = base(code);
  const night = code.endsWith('_night') || code.endsWith('_polartwilight');
  const sky = night ? MOON : SUN;
  if (b === 'clearsky') return sky;
  if (b === 'fog') return '<path d="M5 9h14M3.5 13h17M5 17h14M8 21h8"/>';
  const main = `<path d="${MAIN}"/>`;
  // Hvor mange skyer: fair — én; partlycloudy og byger — én og én til bak; cloudy og vedvarende
  // nedbør — sola forsvinner, en sky i stedet.
  const showers = b.includes('showers');
  const precip = /rain|sleet|snow/.test(b);
  let layers: string;
  if (b === 'fair') layers = MASK + behind(sky) + main;
  else if (b === 'partlycloudy' || showers) layers = MASK + behind(sky + `<path d="${BACK_R}"/>`) + main;
  else layers = MASK + behind(`<path d="${BACK_L}"/><path d="${BACK_R}"/>`) + main;
  if (!precip) return layers;
  const light = b.startsWith('light');
  const thunder = b.includes('thunder') ? bolt : '';
  if (b.includes('snow')) return layers + flakes + thunder;
  if (b.includes('sleet')) return layers + sleet + thunder;
  if (b.includes('rain')) return layers + (thunder ? '<path class="wi-rain" d="M11 19.6l-1 2.7M18.4 19.6l-1 2.7"/>' : drops(light ? 2 : 3)) + thunder;
  return layers;
}

export const icon = (code: string | null, size = 24, cls = '') =>
  `<svg class="wi ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconInner(code)}</svg>`;

/** Temperatur med fortegn og ekte minus: "+5°", "−3°", "0°". */
export function temp(t: number | null | undefined, deg = '°'): string {
  if (t == null) return '–';
  const r = Math.round(t);
  return `${r < 0 ? '−' : r > 0 ? '+' : ''}${Math.abs(r)}${deg}`;
}

// Desimalkomma (nb og nn formaterer likt).
export const num = (n: number, digits = 1) => n.toLocaleString('nb-NO', { maximumFractionDigits: digits, minimumFractionDigits: 0 });

/** Vindretning (hvor den blåser fra) i ord: "sørvestlig" / "sørvestleg". */
export const windDir = (deg: number, L: Lang = 'nb') => lx(L).dirs[Math.round(deg / 45) % 8]!;
export const windDirShort = (deg: number, L: Lang = 'nb') => lx(L).dirsShort[Math.round(deg / 45) % 8]!;

/** Vindstyrke i ord, omtrent etter Beaufort-skalaen (m/s): stille, svak vind, bris, frisk bris, kuling, storm. */
export function windWord(ms: number, L: Lang = 'nb'): string {
  const w = lx(L).wind;
  return w[ms < 0.5 ? 0 : ms < 3.4 ? 1 : ms < 8 ? 2 : ms < 10.8 ? 3 : ms < 17.2 ? 4 : ms < 24.5 ? 5 : 6]!;
}

/** Følt temperatur: vindkjøling (≤10°, vind >1,3 m/s) eller hetindeks (≥27°), ellers selve temperaturen. */
export function feelsLike(t: number, ms: number, hum: number): number {
  const kmh = ms * 3.6;
  if (t <= 10 && kmh > 4.8) return 13.12 + 0.6215 * t - 11.37 * kmh ** 0.16 + 0.3965 * t * kmh ** 0.16;
  if (t >= 27) {
    const f = t * 9 / 5 + 32, r = hum;
    const hi = -42.379 + 2.04901523 * f + 10.14333127 * r - 0.22475541 * f * r - 6.83783e-3 * f * f - 5.481717e-2 * r * r + 1.22874e-3 * f * f * r + 8.5282e-4 * f * r * r - 1.99e-6 * f * f * r * r;
    return (hi - 32) * 5 / 9;
  }
  return t;
}

export function uvWord(uv: number, L: Lang = 'nb'): string {
  return lx(L).uv[uv < 3 ? 0 : uv < 6 ? 1 : uv < 8 ? 2 : uv < 11 ? 3 : 4]!;
}

export const TZ = 'Europe/Oslo';
// "14:05" (en-GB h23: lik i alle nettlesere; nb-NO gir i noen ICU "14.05" eller "kl. 14:05").
export const hhmm = (d: Date | string) => new Date(d).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const hourOf = (d: Date | string) => Number(new Date(d).toLocaleString('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }));
export const dayKey = (d: Date | string) => new Date(d).toLocaleDateString('sv-SE', { timeZone: TZ });
/** "2026-11-21" → { wd: "lørdag", date: "21. november" }, i dag / i morgen hver for seg. */
export function dayName(key: string, today = dayKey(new Date()), L: Lang = 'nb'): { wd: string; date: string; rel: string | null } {
  const t0 = lx(L);
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  const t = new Date(today + 'T12:00:00Z');
  const diff = Math.round((dt.valueOf() - t.valueOf()) / 864e5);
  return { wd: t0.weekdays[dt.getUTCDay()]!, date: `${d}. ${t0.months[m - 1]}`, rel: diff >= 0 && diff <= 2 ? t0.rel[diff]! : null };
}

/** Soloppgang og solnedgang (solens øvre kant ved horisonten, −0,833°) for gitt dag i Oslo-tid. I mørketid
 *  rise og set er null og day 0; i midnattssol null og day 1440; på overgangsdager kan bare én finnes. */
export function sunTimes(key: string, lat: number, lon: number): { rise: Date | null; set: Date | null; noon: Date; day: number } {
  const alt = (t: number) => sunPosition(new Date(t), lat, lon).alt + 0.833;
  // Dagen i Oslo-tid: fra 00:00 til 24:00 (vinter UTC+1, sommer +2; søker med margin rundt det).
  const start = new Date(`${key}T00:00:00Z`).valueOf() - 3 * 3600e3;
  const step = 10 * 60e3;
  // Dagsgrenser i Oslo-tid (dayKey er treg, så ikke i hvert steg, men én gang med UTC-forskyvning).
  const off = (t: number) => (dayKey(new Date(t)) === key ? 0 : 1);
  let d0 = start; while (off(d0) && d0 < start + 4 * 3600e3) d0 += 3600e3;
  const d1 = d0 + 24 * 3600e3;
  let rise: Date | null = null, set: Date | null = null, noon = start, best = -99;
  for (let t = start; t < start + 27 * 3600e3; t += step) {
    const a = alt(t), b = alt(t + step);
    if (a > best) { best = a; noon = t; }
    if (t < d0 || t >= d1) continue;
    if (a < 0 && b >= 0 && !rise) rise = new Date(bisect(alt, t, t + step));
    if (a >= 0 && b < 0 && !set) set = new Date(bisect(alt, t, t + step));
  }
  // Overgangsdager (bare opp eller bare ned): sola over horisonten fra oppgang til midnatt eller fra midnatt til nedgang.
  const day = rise && set ? (set > rise ? (set.valueOf() - rise.valueOf()) / 60e3 : 1440 - (rise.valueOf() - set.valueOf()) / 60e3)
    : rise ? (d1 - rise.valueOf()) / 60e3 : set ? (set.valueOf() - d0) / 60e3 : best > 0 ? 1440 : 0;
  return { rise, set, noon: new Date(noon), day };
}
/** Skumringsgrenser: øyeblikk da solens sentrum krysser -6° (borgerlig), -12° (nautisk), -18° (astronomisk); up = morgen-, down = kveldskryssing (null hvis ingen, f.eks. på hvite netter). */
export function twilightTimes(key: string, lat: number, lon: number, L: Lang = 'nb'): { name: string; up: Date | null; down: Date | null }[] {
  const names = lx(L).twilight;
  const start = new Date(`${key}T00:00:00Z`).valueOf() - 3 * 3600e3;
  let d0 = start; while (dayKey(new Date(d0)) !== key && d0 < start + 4 * 3600e3) d0 += 3600e3;
  const step = 10 * 60e3;
  return ([[names[0]!, -6], [names[1]!, -12], [names[2]!, -18]] as const).map(([name, deg]) => {
    const alt = (t: number) => sunPosition(new Date(t), lat, lon).alt - deg;
    let up: Date | null = null, down: Date | null = null;
    for (let t = d0; t < d0 + 24 * 3600e3; t += step) {
      const a = alt(t), b = alt(t + step);
      if (a < 0 && b >= 0 && !up) up = new Date(bisect(alt, t, t + step));
      if (a >= 0 && b < 0 && !down) down = new Date(bisect(alt, t, t + step));
    }
    return { name, up, down };
  });
}
/** Månens opp- og nedgang for gitt dag i Oslo-tid (sentrum ved horisonten; ±2 min). */
export function moonTimes(key: string, lat: number, lon: number): { rise: Date | null; set: Date | null } {
  const alt = (t: number) => moonPosition(new Date(t), lat, lon).alt;
  const start = new Date(`${key}T00:00:00Z`).valueOf() - 3 * 3600e3;
  let d0 = start; while (dayKey(new Date(d0)) !== key && d0 < start + 4 * 3600e3) d0 += 3600e3;
  const step = 10 * 60e3;
  let rise: Date | null = null, set: Date | null = null;
  for (let t = d0; t < d0 + 24 * 3600e3; t += step) {
    const a = alt(t), b = alt(t + step);
    if (a < 0 && b >= 0 && !rise) rise = new Date(bisect(alt, t, t + step));
    if (a >= 0 && b < 0 && !set) set = new Date(bisect(alt, t, t + step));
  }
  return { rise, set };
}
function bisect(f: (t: number) => number, a: number, b: number) {
  const up = f(a) < f(b);
  for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if ((f(m) < 0) === up) a = m; else b = m; }
  return (a + b) / 2;
}

export function moonPhase(now: Date, lat: number, lon: number, L: Lang = 'nb'): { name: string; fraction: number; phase: number } {
  const m = moonPosition(now, lat, lon);
  const p = m.phase;
  const name = lx(L).phases[p < 0.03 || p > 0.97 ? 0 : p < 0.22 ? 1 : p < 0.28 ? 2 : p < 0.47 ? 3 : p < 0.53 ? 4 : p < 0.72 ? 5 : p < 0.78 ? 6 : 7]!;
  return { name, fraction: m.fraction, phase: p };
}

/** Temperaturfarge for kart og felt: blå (kald) → grå (rundt 8°) → karmosinrød (varm). */
export function tempColor(t: number, alpha = 1): string {
  const stops: [number, [number, number, number]][] = [
    [-25, [58, 46, 140]], [-12, [44, 92, 178]], [-3, [86, 150, 210]], [3, [140, 190, 205]],
    [9, [168, 196, 160]], [15, [222, 200, 110]], [21, [226, 140, 70]], [27, [190, 60, 50]], [35, [140, 20, 45]],
  ];
  if (t <= stops[0]![0]) return rgba(stops[0]![1], alpha);
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i]!; const [t0, c0] = stops[i - 1]!;
    if (t <= t1) { const k = (t - t0) / (t1 - t0); return rgba(c0.map((v, j) => v + (c1[j]! - v) * k) as [number, number, number], alpha); }
  }
  return rgba(stops.at(-1)![1], alpha);
}
const rgba = (c: [number, number, number], a: number) => `rgba(${c.map(Math.round).join(',')},${a})`;

/** Utvider 6 t-steg til timer: temperatur, vind, skyer osv. lineært til neste steg (retning langs
 *  korteste bue), nedbør fordelt likt, symbol, sannsynligheter og torden fra eget steg. Ikke meteorologisk
 *  nøyaktig, men hver dag får 24 timer. Alt rundet til hele tall (nedbør til 0,1 mm). */
export function hourly(hours: Hour[]): Hour[] {
  const out: Hour[] = [];
  const lerp = (a: number | null, b: number | null, f: number) => (a == null ? null : b == null ? a : a + (b - a) * f);
  const r = (v: number | null) => (v == null ? null : Math.round(v));
  const rd = (h: Hour): Hour => ({
    ...h, temp: r(h.temp)!, cloud: r(h.cloud)!, wind: r(h.wind)!, gust: r(h.gust), dir: r(h.dir)! % 360, hum: r(h.hum)!,
    pres: r(h.pres)!, dew: r(h.dew), uv: r(h.uv), fog: r(h.fog), pop: r(h.pop),
    precip: h.precip == null ? null : Math.round(h.precip * 10) / 10,
  });
  hours.forEach((h, i) => {
    const nx = hours[i + 1];
    if (h.span !== 6 || !nx) { out.push(rd(h)); return; }
    const t0 = new Date(h.time).valueOf();
    const n = Math.max(1, Math.round((new Date(nx.time).valueOf() - t0) / 3600e3));
    for (let k = 0; k < Math.min(n, 6); k++) {
      const f = k / n;
      const dd = ((nx.dir - h.dir + 540) % 360) - 180;
      out.push(rd({
        ...h, span: 1, time: new Date(t0 + k * 3600e3).toISOString(),
        temp: lerp(h.temp, nx.temp, f)!, cloud: lerp(h.cloud, nx.cloud, f)!, wind: lerp(h.wind, nx.wind, f)!,
        gust: lerp(h.gust, nx.gust, f), dir: (h.dir + dd * f + 360) % 360, hum: lerp(h.hum, nx.hum, f)!,
        pres: lerp(h.pres, nx.pres, f)!, dew: lerp(h.dew, nx.dew, f), uv: lerp(h.uv, nx.uv, f), fog: lerp(h.fog, nx.fog, f),
        precip: h.precip == null ? null : h.precip / 6,
      }));
    }
  });
  return out;
}

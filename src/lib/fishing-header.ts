// Fiskesidens topptekst og "når biter det"-blokk: neste periode med nedtelling, hva man bør ha på seg til fiske (været
// under neste hovedperiode) og nåværende temperatur til "Vær"-knappen. Rene funksjoner: kjøres både ved bygg og i nettleseren
// (siden er hurtigbufret i opptil en time, så nettleseren regner om ut fra de innebygde dataene).
import { feelsLike, hhmm, type Hour } from './weather';
import { whatToWearFishing } from './what-to-wear';
import { sunPosition } from './sky/astro';
import { type Period } from './fishing';
import type { Lang } from '../i18n';
import { t as tf, TZ } from '../i18n/fishing';

/** Periode som bygges inn i siden: [start ms, slutt ms, type, hva]. */
export type PJ = [number, number, Period['kind'], string];
export const toPJ = (p: Period): PJ => [p.start.valueOf(), p.end.valueOf(), p.kind, p.what];

/** Til innbygging: bare nødvendige felt, neste 48 t. */
export type HJ = Pick<Hour, 'time' | 'span' | 'temp' | 'wind' | 'gust' | 'hum' | 'precip' | 'pop' | 'symbol' | 'uv'>;
export const toHJ = (hs: Hour[], now: number): HJ[] =>
  hs.filter((h) => { const t = new Date(h.time).valueOf(); return t > now - 2 * 3600e3 && t < now + 48 * 3600e3; })
    .map((h) => ({ time: h.time, span: h.span, temp: h.temp, wind: h.wind, gust: h.gust, hum: h.hum, precip: h.precip, pop: h.pop, symbol: h.symbol, uv: h.uv }));

export const dur = (ms: number) => { const m = Math.max(1, Math.round(ms / 60e3)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} t${m % 60 ? ` ${m % 60} min` : ''}`; };
const span = (p: PJ) => `${hhmm(new Date(p[0]))}–${hhmm(new Date(p[1]))}`;
const near = (hs: HJ[], t: number) => hs.reduce<HJ | null>((b, h) => (!b || Math.abs(new Date(h.time).valueOf() - t) < Math.abs(new Date(b.time).valueOf() - t) ? h : b), null);

export type FishingNow = {
  /** "Neste, om 7 t 47 min" / "Nå, til 10:54". */
  when: string;
  /** "08:54–10:54" */
  span: string;
  /** "hovedperiode · månen lavest" */
  what: string;
  major: boolean;
  /** Deretter (hovedperiode), hvis neste er en liten: "deretter hovedperiode 21:31–23:31". */
  then: string;
  wearH: string;
  wear: string;
  nowT: number | null;
  nowSym: string | null;
};

/** `ps` — dagens og morgendagens perioder i tidsrekkefølge. */
export function fishingNow(ps: PJ[], hs: HJ[], now: number, lat: number, lon: number, L: Lang = 'nb'): FishingNow | null {
  const T = tf(L), n = T.now;
  const i = ps.findIndex((p) => p[1] > now);
  const nx = ps[i];
  const h0 = near(hs, now);
  if (!nx) return null;
  const on = nx[0] <= now;
  const nextMajor = nx[2] === 'minor' ? ps.slice(i + 1).find((p) => p[2] === 'major') : undefined;
  // Hva man skal ha på seg: midt i neste hovedperiode (eller nå, hvis den allerede pågår).
  const mj = nx[2] === 'major' ? nx : nextMajor ?? nx;
  const at = Math.max(now, (mj[0] + mj[1]) / 2);
  const h = near(hs, at);
  let wear = '', wearH = '';
  if (h) {
    const month = Number(new Date(at).toLocaleDateString('en-GB', { timeZone: TZ, month: 'numeric' }));
    wear = whatToWearFishing({
      feels: feelsLike(h.temp, h.wind, h.hum), temp: h.temp, wind: h.wind, gust: h.gust, precip: (h.precip ?? 0) / h.span, pop: h.pop,
      symbol: h.symbol, uv: h.uv, dark: sunPosition(new Date(at), lat, lon).alt < -0.833,
    }, month, L);
    const tt = `${Math.round(h.temp) > 0 ? '+' : ''}${Math.round(h.temp)}°`;
    wearH = mj[0] <= now ? n.wearNow(tt) : n.wearAt(span(mj), tt);
  }
  const tomorrow = new Date(nx[0]).toLocaleDateString('sv-SE', { timeZone: TZ }) !== new Date(now).toLocaleDateString('sv-SE', { timeZone: TZ });
  return {
    when: on ? n.on(hhmm(new Date(nx[1]))) : tomorrow ? n.tomorrow(dur(nx[0] - now)) : n.next(dur(nx[0] - now)),
    span: span(nx),
    what: `${T.kind[nx[2]]} · ${nx[3]}`,
    major: nx[2] === 'major',
    then: nextMajor ? n.then(span(nextMajor)) : '',
    wearH, wear,
    nowT: h0?.temp ?? null, nowSym: h0?.symbol ?? null,
  };
}

// Værtekster til sidene (bygg og på forespørsel). Datafiler for bygg: src/lib/data-fs.ts (cityData).
import { dayKey, feelsLike, hhmm, label, sunTimes, temp, windWord, type CityData, type Day, type Hour } from './weather';
import type { Spot } from '../data/places';
import type { Lang } from '../i18n';
import { t as st } from '../i18n/places';

export type Now = { hour: Hour; today: Day | undefined; tomorrow: Day | undefined; feel: string; what: string };

export function nowOf(d: CityData, at = new Date(), L: Lang = 'nb'): Now | null {
  const idx = d.hours.findLastIndex((h) => new Date(h.time).valueOf() <= at.valueOf());
  const hour = d.hours[Math.max(0, idx)];
  if (!hour) return null;
  const key = dayKey(at);
  const today = d.days.find((x) => x.date === key);
  const tomorrow = d.days[d.days.findIndex((x) => x.date === key) + 1];
  const fl = feelsLike(hour.temp, hour.wind, hour.hum);
  return {
    hour, today, tomorrow,
    what: label(hour.symbol, L),
    feel: Math.round(fl) !== Math.round(hour.temp) ? st(L).feels(temp(fl)) : windWord(hour.wind, L),
  };
}

const range = (d: Day) => `${temp(d.min)}…${temp(d.max)}`;

/** Sidebeskrivelse med været akkurat nå (≤ ~160 tegn). */
export function describe(place: Spot, n: Now | null, at = new Date(), L: Lang = 'nb'): string {
  const d = st(L);
  const s = sunTimes(dayKey(at), place.lat, place.lon);
  // I polarnatt og midnattssol er det ingen soloppgang/solnedgang: da utelates setningen.
  const sun = s.rise && s.set ? d.sunShort(hhmm(s.rise), hhmm(s.set)) : '';
  if (!n) return d.dNoData(place.loc, sun);
  const now = d.dNow(place.loc, temp(n.hour.temp), n.what);
  const tm = n.tomorrow ? d.vTomorrow(range(n.tomorrow), n.tomorrow.symbol ? label(n.tomorrow.symbol, L) : '') : '';
  return `${now}${tm}${sun}${d.vForecast}`;
}

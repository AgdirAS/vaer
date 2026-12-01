// met.no locationforecast 2.0 complete → vaer-JSON (CityData, Summary). Ren kode uten Node/Bun-API:
// brukes både av src/lib/data-edge.ts (/data i kanten) (live data) og scripts/weather.ts (lokalt).
//
// met.no-vilkår (https://api.met.no/doc/TermsOfService): identifiserende User-Agent med lenke,
// koordinater med høyst 4 desimaler, ikke spør oftere enn Expires, ikke send forespørsler fra
// hver besøkendes nettleser (vi henter fra Cloudflare-kanten med hurtigbuffer). Data: CC BY 4.0, kreditering på sidene.
import type { Spot } from '../data/places';
import type { CityData, Day, Hour, Summary } from './weather';

export const UA = 'vaer.agdir.no/1.0 (+https://vaer.agdir.no)';
export const SOURCE = 'MET Norway, api.met.no (CC BY 4.0)';
export const metnoUrl = (p: Spot) => `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${p.lat}&lon=${p.lon}`;

type Series = {
  time: string;
  data: {
    instant: { details: Record<string, number> };
    next_1_hours?: { summary: { symbol_code: string }; details: Record<string, number> };
    next_6_hours?: { summary: { symbol_code: string }; details: Record<string, number> };
  };
};
export type MetnoBody = { geometry: { coordinates: number[] }; properties: { timeseries: Series[] } };

const osloDay = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' });
const osloHour = (iso: string) => Number(new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', hour12: false }));
const r1 = (n: number | undefined | null) => (n == null ? null : Math.round(n * 10) / 10);

/** Varsel for ett sted. fetched: når met.no svarte (Date-header), lastModified/expires fra headerne. */
export function buildCity(p: Spot, body: MetnoBody, h: { fetched: Date; lastModified: string | null; expires: string | null }, now = new Date()): CityData {
  const series = body.properties.timeseries.filter((s) => new Date(s.time).valueOf() > now.valueOf() - 2 * 3600e3);
  const hours: Hour[] = series.map((s) => {
    const n = s.data.next_1_hours ?? s.data.next_6_hours;
    const d = s.data.instant.details;
    return {
      time: s.time,
      span: s.data.next_1_hours ? 1 : 6,
      temp: r1(d.air_temperature)!,
      cloud: Math.round(d.cloud_area_fraction ?? 0),
      wind: r1(d.wind_speed)!,
      gust: r1(d.wind_speed_of_gust),
      dir: Math.round(d.wind_from_direction ?? 0),
      hum: Math.round(d.relative_humidity ?? 0),
      pres: r1(d.air_pressure_at_sea_level)!,
      dew: r1(d.dew_point_temperature),
      uv: r1(d.ultraviolet_index_clear_sky),
      fog: r1(d.fog_area_fraction),
      symbol: n?.summary.symbol_code ?? null,
      precip: r1(n?.details.precipitation_amount),
      pop: n?.details.probability_of_precipitation != null ? Math.round(n.details.probability_of_precipitation) : null,
      thunder: n?.details.probability_of_thunder != null ? Math.round(n.details.probability_of_thunder) : null,
    };
  });

  // Dager etter Oslo-tid. Nedbør: for 1h-oppføringer summeres timene, for 6h-oppføringer de seks timene
  // (6h-oppføringer starter der 1h slutter, så ingenting telles to ganger).
  const byDay = new Map<string, Hour[]>();
  for (const x of hours) {
    const k = osloDay(x.time);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k)!.push(x);
  }
  const days: Day[] = [...byDay.entries()].map(([date, hs]) => {
    // Dagssymbol: oppføringen nærmest middagstid (13:00).
    const mid = hs.filter((x) => x.symbol).sort((a, b) => Math.abs(osloHour(a.time) - 13) - Math.abs(osloHour(b.time) - 13))[0];
    const uvs = hs.map((x) => x.uv).filter((u): u is number => u != null);
    return {
      date,
      min: Math.min(...hs.map((x) => x.temp)),
      max: Math.max(...hs.map((x) => x.temp)),
      precip: r1(hs.reduce((s, x) => s + (x.precip ?? 0), 0))!,
      wind: Math.max(...hs.map((x) => x.wind)),
      symbol: mid?.symbol ?? null,
      uv: uvs.length ? Math.max(...uvs) : null,
    };
  });
  // Første dag er ufullstendig (starter nå), og siste i met.no-data vanligvis også: siste vises ikke hvis den har bare én oppføring.
  if (days.length > 1 && byDay.get(days.at(-1)!.date)!.length < 2) days.pop();

  return {
    source: SOURCE,
    fetched: h.fetched.toISOString(),
    lastModified: h.lastModified,
    expires: h.expires ? new Date(h.expires).toISOString() : null,
    place: { slug: p.slug, name: p.name, lat: p.lat, lon: p.lon, alt: body.geometry.coordinates[2] ?? null },
    hours,
    days,
  };
}

/** Kart: for alle steder timer fra inneværende time 48 t frem (bare 1 h-oppføringer) og dager. */
export function buildSummary(cities: CityData[], now = new Date(), N = 48): Summary {
  const start = new Date(Math.floor(now.valueOf() / 3600e3) * 3600e3);
  const fetched = cities.reduce((m, c) => (c.fetched < m ? c.fetched : m), cities[0]?.fetched ?? now.toISOString());
  return {
    source: SOURCE, fetched, start: start.toISOString(),
    places: cities.map((o) => {
      const at = new Map(o.hours.filter((x) => x.span === 1).map((x) => [new Date(x.time).valueOf(), x]));
      const row = Array.from({ length: N }, (_, i) => at.get(start.valueOf() + i * 3600e3));
      return {
        slug: o.place.slug,
        t: row.map((x) => x?.temp ?? null),
        s: row.map((x) => x?.symbol ?? null),
        p: row.map((x) => x?.precip ?? null),
        w: row.map((x) => x?.wind ?? null),
        days: o.days.slice(0, 7).map(({ date, min, max, symbol, precip }) => ({ date, min, max, symbol, precip })),
      };
    }),
  };
}

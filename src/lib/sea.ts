// Havet utenfor et sted ved sjøen: sjøtemperatur og bølger (MET Oceanforecast 2.0, CC BY 4.0) og tidevann (flo og fjære,
// Kartverket vannstand, CC BY 4.0). Ren kode: kanten (src/lib/sea-edge.ts) slanker svarene, nettleseren viser dem i
// fiskepanelet og bruker dem i fiskevurderingen (src/lib/fishing.ts): tidevannsskifte i en hovedperiode er godt,
// høye bølger dårlig for fiske fra båt.

export type Tide = { t: string; high: boolean; cm: number };
export type Sea = {
  /** Nærmeste tidevannsstasjon («Eydehavn»); tom uten tidevann. */
  station: string;
  tides: Tide[];
  /** Timer fremover: sjøtemperatur (°C) og bølgehøyde (m). */
  ocean: { t: string; temp: number | null; wave: number | null }[];
};

/** Kartverket tideapi.php (XML, datatype=tab): flo og fjære med tid (UTC) og høyde (cm over sjøkartnull). */
export function parseTides(xml: string): { station: string; tides: Tide[] } {
  const station = /<location name="([^"]*)"/.exec(xml)?.[1] ?? '';
  const tides = [...xml.matchAll(/<waterlevel value="([-\d.]+)" time="([^"]+)" flag="(high|low)"\/>/g)]
    .map(([, v, t, f]) => ({ t: new Date(t!).toISOString(), high: f === 'high', cm: Math.round(Number(v)) }));
  return { station, tides };
}

type OceanBody = { properties?: { timeseries?: { time: string; data: { instant: { details: { sea_water_temperature?: number; sea_surface_wave_height?: number } } } }[] } };
const r1 = (n: number | undefined) => (n == null ? null : Math.round(n * 10) / 10);

/** MET Oceanforecast → sjøtemperatur og bølgehøyde per time (de første `hours` timene). */
export function slimOcean(b: OceanBody, hours = 48): Sea['ocean'] {
  return (b.properties?.timeseries ?? []).slice(0, hours).map((s) => ({
    t: s.time, temp: r1(s.data.instant.details.sea_water_temperature), wave: r1(s.data.instant.details.sea_surface_wave_height),
  }));
}

/** Verdien nærmest tiden `ms` (innen 2 t), eller null. */
export function oceanAt(sea: Sea, ms: number) {
  let best: Sea['ocean'][number] | null = null, d = 2 * 3600e3;
  for (const o of sea.ocean) { const x = Math.abs(Date.parse(o.t) - ms); if (x <= d) { d = x; best = o; } }
  return best;
}

/** Neste flo og fjære etter `ms`. */
export function nextTides(sea: Sea, ms: number): { high?: Tide; low?: Tide } {
  const after = sea.tides.filter((x) => Date.parse(x.t) > ms);
  return { high: after.find((x) => x.high), low: after.find((x) => !x.high) };
}

/** Tidevannsskifter (flo eller fjære) innenfor [from, to]. */
export const tidesIn = (sea: Sea, from: number, to: number) => sea.tides.filter((x) => { const t = Date.parse(x.t); return t >= from && t <= to; });

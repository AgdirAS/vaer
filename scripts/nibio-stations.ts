// NIBIO LMT (Landbruksmeteorologisk tjeneste) stasjonsliste med koordinater → src/data/nibio-stations.json.
// Kilde: IPM Decisions weather data source-katalogen (NIBIO), oppføringen no.nibio.lmt (GeoJSON). Kjøres sjelden (stasjonene
// endrer seg lite): bun scripts/nibio-stations.ts. Målingene hentes av workeren ved behov (src/lib/nibio-edge.ts).
export {};
const UA = { 'User-Agent': 'vaer.agdir.no/1.0 (+https://vaer.agdir.no)', Accept: 'application/json' };
type Src = { id: string; spatial: { geoJSON: string } };
type Feature = { id: number; geometry: { coordinates: [number, number] }; properties: { name: string } };
const all = (await (await fetch('https://ipmdecisions.nibio.no/api/wx/rest/weatherdatasource/', { headers: UA })).json()) as Src[];
const lmt = all.find((s) => s.id === 'no.nibio.lmt');
if (!lmt) throw new Error('no.nibio.lmt finnes ikke i katalogen');
const fs = (JSON.parse(lmt.spatial.geoJSON) as { features: Feature[] }).features;
const out = fs
  .map((f) => ({ id: f.id, n: f.properties.name.trim(), lat: +f.geometry.coordinates[1].toFixed(4), lon: +f.geometry.coordinates[0].toFixed(4) }))
  .sort((a, b) => a.id - b.id);
await Bun.write('src/data/nibio-stations.json', JSON.stringify(out, null, 0).replace(/},{/g, '},\n{') + '\n');
console.log(`${out.length} stations`);

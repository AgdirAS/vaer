// Hvilke Kartverket-steder ligger ved sjøen → src/data/locality-sea.json (liste med slug-er). Brukes til å velge et felles
// landskapsbilde (src/lib/scenes.ts) for steder uten eget bilde: kystbygd, fjordbygd eller innland.
// Kystlinjen er Natural Earth 10m (public domain); i trange fjorder er den grov, derfor en romslig grense (SEA_KM).
// Kjøres sjelden, for hånd, etter scripts/localities.ts:
//   bun scripts/locality-sea.ts <sti til ne_10m_coastline.geojson>
// Filen: github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_coastline.geojson
import { localities } from '../src/lib/localities';

const SEA_KM = 4;
const OUT = 'src/data/locality-sea.json';

const file = process.argv[2];
if (!file) { console.error('bruk: bun scripts/locality-sea.ts <ne_10m_coastline.geojson>'); process.exit(1); }

type Line = { type: 'LineString'; coordinates: [number, number][] } | { type: 'MultiLineString'; coordinates: [number, number][][] };
const geo = (await Bun.file(file).json()) as { features: { geometry: Line }[] };

// Bare kystlinje rundt Norge og Svalbard (med litt margin), som korte segmenter.
const inBox = ([lon, lat]: [number, number]) => lon > 2 && lon < 35 && lat > 57 && lat < 82;
const segs: [number, number, number, number][] = [];
for (const { geometry: g } of geo.features) {
  for (const line of g.type === 'LineString' ? [g.coordinates] : g.coordinates) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]!, b = line[i]!;
      if (inBox(a) || inBox(b)) segs.push([a[0], a[1], b[0], b[1]]);
    }
  }
}

/** Avstand i km fra punktet til segmentet, i en lokal flat projeksjon rundt punktet. */
function distKm(lat: number, lon: number, [x1, y1, x2, y2]: [number, number, number, number]): number {
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180), ky = 110.57;
  const ax = (x1 - lon) * kx, ay = (y1 - lat) * ky, bx = (x2 - lon) * kx, by = (y2 - lat) * ky;
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}

const sea = localities.filter((v) => {
  for (const s of segs) {
    // Rask utsortering: segmenter mer enn ~0,2° unna kan ikke være nærmere enn SEA_KM.
    if (Math.min(Math.abs(s[1] - v.lat), Math.abs(s[3] - v.lat)) > 0.2) continue;
    if (distKm(v.lat, v.lon, s) <= SEA_KM) return true;
  }
  return false;
}).map((v) => v.slug).sort();

await Bun.write(OUT, JSON.stringify(sea) + '\n');
console.log(`${OUT}: ${sea.length} av ${localities.length} steder innen ${SEA_KM} km fra sjøen (${segs.length} kystsegmenter)`);

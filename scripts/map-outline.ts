// Norges kontur til kartet på forsiden fra Natural Earth 10m (public domain): fastlandet, Svalbard i innfelt
// (src/data/map-projection.ts), nabolandene beskåret til rammen. Kjøres sjelden, for hånd; resultatet src/data/map-outline.ts ligger i repoet.
//   bun scripts/map-outline.ts <mappe med ne_10m_*.geojson>
// Nødvendige filer (github.com/nvkelso/natural-earth-vector/tree/master/geojson):
//   ne_10m_admin_0_countries.geojson, ne_10m_lakes.geojson, ne_10m_lakes_europe.geojson,
//   ne_10m_rivers_europe.geojson, ne_10m_rivers_lake_centerlines.geojson
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BOX, inInset, project, projectMain } from '../src/data/map-projection';

const dir = process.argv[2];
if (!dir) { console.error('bruk: bun scripts/map-outline.ts <mappe>'); process.exit(1); }
const read = (f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'));

type Pt = [number, number];
type Feature = { properties: Record<string, unknown>; geometry: { type: string; coordinates: any } };

const PAD = 60; // hvor langt utenfor rammen naboene fortsatt tegnes (px)
const inBox = ([x, y]: Pt, pad = PAD) => x > -pad && x < BOX.w + pad && y > -pad && y < BOX.h + pad;

// Sutherland-Hodgman: beskjæring av polygon mot et rektangel (Russland og Sverige trenger ikke hele konturen).
function clip(poly: Pt[]): Pt[] {
  const edges: [(p: Pt) => boolean, (a: Pt, b: Pt) => Pt][] = [
    [(p) => p[0] >= -PAD, (a, b) => cut(a, b, 0, -PAD)],
    [(p) => p[0] <= BOX.w + PAD, (a, b) => cut(a, b, 0, BOX.w + PAD)],
    [(p) => p[1] >= -PAD, (a, b) => cut(a, b, 1, -PAD)],
    [(p) => p[1] <= BOX.h + PAD, (a, b) => cut(a, b, 1, BOX.h + PAD)],
  ];
  let out = poly;
  for (const [inside, inter] of edges) {
    const src = out; out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i]!, b = src[(i + 1) % src.length]!;
      if (inside(b)) { if (!inside(a)) out.push(inter(a, b)); out.push(b); }
      else if (inside(a)) out.push(inter(a, b));
    }
    if (!out.length) break;
  }
  return out;
}
function cut(a: Pt, b: Pt, axis: 0 | 1, v: number): Pt {
  const t = (v - a[axis]) / (b[axis] - a[axis]);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// Douglas-Peucker-forenkling.
function simplify(pts: Pt[], tol: number): Pt[] {
  // I en lukket ring er første punkt lik siste: uten dette ville hele ringen krympet til to punkter.
  // Natural Earth gjentar av og til samme punkt flere ganger på rad, så alle sammenfallende fjernes.
  pts = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1]![0] || p[1] !== pts[i - 1]![1]);
  const a0 = pts[0], z = pts[pts.length - 1];
  if (a0 && z && pts.length > 3 && a0[0] === z[0] && a0[1] === z[1]) pts = pts.slice(0, -1);
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    const [ax, ay] = pts[s]!, [bx, by] = pts[e]!;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let max = 0, idx = -1;
    for (let i = s + 1; i < e; i++) {
      const [px, py] = pts[i]!;
      const d = Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol && idx > 0) { keep[idx] = 1; stack.push([s, idx], [idx, e]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const f1 = (n: number) => Math.round(n * 10) / 10;
const ring = (pts: Pt[], close: boolean) =>
  pts.length < 2 ? '' : 'M' + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L') + (close ? 'Z' : '');

function polys(g: Feature['geometry']): Pt[][][] {
  return g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
}
function lines(g: Feature['geometry']): Pt[][] {
  return g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
}
const proj = (r: Pt[]) => r.map(([lon, lat]) => project(lat, lon));
const projMain = (r: Pt[]) => r.map(([lon, lat]) => projectMain(lat, lon));
// Ringens areal i kartenheter² (små øyer kastes: det er tusenvis av dem langs norskekysten).
const areaOf = (pts: Pt[]) => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]!; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

function areaPath(g: Feature['geometry'], tol: number, opts: { clip?: boolean; main?: boolean; min?: number; keep?: (lon: number, lat: number) => boolean }) {
  let d = '';
  for (const poly of polys(g)) {
    for (const r of poly) {
      const [lon, lat] = r[0]!;
      if (opts.keep && !opts.keep(lon, lat)) continue;
      let pts = opts.main ? projMain(r) : proj(r);
      if (!pts.some((p) => inBox(p))) continue;
      if (opts.clip) pts = clip(pts);
      pts = simplify(pts, tol);
      if (pts.length >= 3 && areaOf(pts) >= (opts.min ?? 0)) d += ring(pts, true);
    }
  }
  return d;
}

const countries = read('ne_10m_admin_0_countries.geojson').features as Feature[];
const byCode = (c: string) => countries.find((f) => f.properties.ADM0_A3 === c)!;
// Norge uten Jan Mayen og Bouvetøya: fastlandet og Svalbard (i innfelt).
const nor = byCode('NOR').geometry;
const mainland = areaPath(nor, 1.4, { min: 2.5, keep: (lon, lat) => lon > 2 && lat > 55 && !inInset(lat) });
const svalbard = areaPath(nor, 0.6, { min: 1, keep: (lon, lat) => lon > 2 && inInset(lat) });
const norway = mainland + svalbard;
// Punkt i Norge (på fastlandet): for innsjøer, slik at vi ikke tegner tusenvis av svenske og finske innsjøer.
const norRings = polys(nor).map((p) => projMain(p[0]!.filter(([lon, lat]) => lon > 2 && lat > 55 && lat < 72)));
const inside = ([x, y]: Pt) => norRings.some((r) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i]!, [xj, yj] = r[j]!;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
});
// Naboer bare i fastlandsprojeksjonen (russiske arktiske øyer ville ellers havnet i Svalbard-innfeltet).
const neighbours = ['SWE', 'FIN', 'RUS', 'DNK'].map((c) => areaPath(byCode(c).geometry, 1.4, { clip: true, main: true, min: 2, keep: (_lon, lat) => lat < 73 })).join('');

// De største elvene i Norge (Natural Earth «rivers_lake_centerlines» og det europeiske tilleggslaget).
const RIVERS = new Set(['Glomma', 'Vorma', 'Lågen', 'Otta', 'Namsen', 'Tana River', 'Altaelva', 'Patsoyoki']);
const riverFeats = [
  ...(read('ne_10m_rivers_lake_centerlines.geojson').features as Feature[]),
  ...(read('ne_10m_rivers_europe.geojson').features as Feature[]),
].filter((f) => RIVERS.has(String(f.properties.name)));
let rivers = '';
for (const f of riverFeats) for (const l of lines(f.geometry)) {
  const pts = projMain(l.filter(([, lat]) => lat < 72)).filter((p) => inBox(p, 0));
  if (pts.length > 1) rivers += ring(simplify(pts, 0.6), false);
}

// Innsjøer (på fastlandet; Svalbard har ingen store). Svært små kastes.
let lakes = '';
const seen = new Set<string>();
for (const file of ['ne_10m_lakes.geojson', 'ne_10m_lakes_europe.geojson']) for (const f of read(file).features as Feature[]) {
  for (const poly of polys(f.geometry)) {
    if (poly[0]!.some(([, lat]) => lat > 72)) continue;
    const pts = projMain(poly[0]!);
    if (!pts.every((p) => inBox(p, 0))) continue;
    const s = simplify(pts, 0.8);
    const key = s.slice(0, 2).map((p) => p.map(Math.round).join(',')).join(';');
    const mid: Pt = [s.reduce((a, p) => a + p[0], 0) / s.length, s.reduce((a, p) => a + p[1], 0) / s.length];
    if (s.length >= 3 && areaOf(s) >= 6 && inside(mid) && !seen.has(key)) { seen.add(key); lakes += ring(s, true); }
  }
}

writeFileSync('src/data/map-outline.ts', `// Generert med scripts/map-outline.ts fra Natural Earth 10m (public domain). Ikke rediger for hånd.
// Projeksjon: src/data/map-projection.ts (Svalbard i innfelt).
export const norway = ${JSON.stringify(norway)};
export const neighbours = ${JSON.stringify(neighbours)};
export const rivers = ${JSON.stringify(rivers)};
export const lakes = ${JSON.stringify(lakes)};
`);
console.log('src/data/map-outline.ts', { norway: norway.length, neighbours: neighbours.length, rivers: rivers.length, lakes: lakes.length });

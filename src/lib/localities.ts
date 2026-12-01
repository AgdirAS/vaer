// Alle bosatte steder (src/data/localities.json fra scripts/localities.ts, Kartverket-data): navn, "i/på X",
// kommune / fylke, naboer og nærmeste by med egne værdata. Brukes ved bygg og i workeren (bygdesider på forespørsel),
// ikke i nettleseren (filen er stor; nettleseren bruker /steder.json).
import data from '../data/localities.json';
import { cities, places, type Place } from '../data/places';
import type { Lang } from '../i18n';
import { t as st } from '../i18n/places';

export type LocalityType = 'by' | 'tettsted' | 'grend';
export type Locality = { k: string; n: string; slug: string; t: LocalityType; muni?: string; county?: string; lat: number; lon: number };
export type County = { k: string; n: string; slug: string };
export type Municipality = { k: string; n: string; county: string };

export const counties = data.counties as County[];
export const municipalities = data.municipalities as Municipality[];
export const localities = data.localities as Locality[];
export const SOURCE = data.source;

const countyBy = new Map(counties.map((n) => [n.k, n]));
const muniBy = new Map(municipalities.map((p) => [p.k, p]));
export const countyOf = (v: { county?: string }) => (v.county ? countyBy.get(v.county) : undefined);
export const municipalityOf = (v: { muni?: string }) => (v.muni ? muniBy.get(v.muni) : undefined);
/** Kuraterte steder (src/data/places/) med sin egen fulle side med landskap og data. */
export const placeSlugs = new Set(places.map((p) => p.slug));


const placeMap = new Map(places.map((p) => [p.slug, p]));
/** Preposisjonsuttrykk (hvor?): for kuraterte steder etter Place.loc ("på Hamar"), for andre "i X" (likt på nb og nn).
 *  På norsk finnes ingen regel for "i"/"på" ved stedsnavn; for øvrige steder er "i" tryggere. */
export function locative(name: string): string {
  const c = places.find((p) => p.name === name);
  return c ? c.loc : `i ${name}`;
}
/** Fylke: "i Vestland", men "på Svalbard". */
export const fylkeLoc = (n: { n: string }) => (n.n === 'Svalbard' ? 'på Svalbard' : `i ${n.n}`);

// Avstand i km: lengdegradene skaleres etter gjennomsnittsbredden til de to punktene (Norge 58–71°, Svalbard 78°).
const cosAt = (a: number, b: number) => Math.cos((((a + b) / 2) * Math.PI) / 180);
export const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 111.2 * cosAt(a.lat, b.lat));
/** Retning 0–7 (0 = nord, med klokken). */
export const dirIdx = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const ang = (Math.atan2((b.lon - a.lon) * cosAt(a.lat, b.lat), b.lat - a.lat) * 180) / Math.PI;
  return Math.round(((ang + 360) % 360) / 45) % 8;
};
export const dirNames = (L: Lang) => st(L).dirs;
/** På hvilken side `b` ligger fra `a`: "nordøst". */
export const dirTo = (a: { lat: number; lon: number }, b: { lat: number; lon: number }, L: Lang) => st(L).dirs[dirIdx(a, b)]!;

/** Nærmeste by (kind 'by') blant de kuraterte stedene; fiskesidene for bygder låner været derfra. */
export function nearestCity(v: { lat: number; lon: number }): { place: Place; km: number } {
  let best = cities[0]!, d = Infinity;
  for (const p of cities) { const x = km(v, p); if (x < d) { d = x; best = p; } }
  return { place: best, km: d };
}

/** `n` nærmeste steder (uten selve stedet), med avstand. Rutenett 0,1°, slik at bygg av 5000 sider ikke blir kvadratisk. */
const grid = new Map<string, Locality[]>();
const cell = (lat: number, lon: number) => `${Math.floor(lat * 10)}:${Math.floor(lon * 10)}`;
for (const v of localities) { const c = cell(v.lat, v.lon); grid.set(c, [...(grid.get(c) ?? []), v]); }
export function neighbours(v: Locality, n = 8): { v: Locality; km: number }[] {
  const out: { v: Locality; km: number }[] = [];
  const la = Math.floor(v.lat * 10), lo = Math.floor(v.lon * 10);
  for (let r = 1; r <= 6 && out.length < n * 2; r++) {
    out.length = 0;
    for (let i = -r; i <= r; i++) for (let j = -r * 3; j <= r * 3; j++) for (const x of grid.get(`${la + i}:${lo + j}`) ?? []) if (x.k !== v.k) out.push({ v: x, km: km(v, x) });
  }
  return out.sort((a, b) => a.km - b.km).slice(0, n);
}

export const bySlug = new Map(localities.map((v) => [v.slug, v]));

/** Bygdeside på forespørsel (src/pages/[...locality].astro og nn-varianten): `oslo-bydel` eller `oslo-bydel/fiske` for et
 *  Kartverket-sted uten kuratert side. null betyr 404. */
export function parseLocalityPath(param: string | undefined): { v: Locality; kind: 'locality' | 'fishing' } | null {
  const parts = (param ?? '').split('/');
  const v = bySlug.get(parts[0]!);
  const kind = parts.length === 1 ? 'locality' : parts.length === 2 && parts[1] === 'fiske' ? 'fishing' : null;
  return v && kind && !placeSlugs.has(v.slug) ? { v, kind } : null;
}
/** Kartverket-stedet til et kuratert sted. Finnes det ikke der (fjell, skisenter, nasjonalpark …), lages et med
 *  kommune og fylke fra nærmeste Kartverket-sted, så siden kan vise naboer og «i X kommune». */
export function localityOfPlace(p: Place): Locality {
  const v = bySlug.get(p.slug);
  if (v) return v;
  let near = localities[0]!, d = Infinity;
  for (const x of localities) { const k = km(p, x); if (k < d) { d = k; near = x; } }
  return { k: `place:${p.slug}`, n: p.name, slug: p.slug, t: p.kind === 'by' ? 'by' : 'tettsted', muni: near.muni, county: near.county, lat: p.lat, lon: p.lon };
}
/** For bygdesider: alle steder som ikke har sin egen fulle side. */
export const pageLocalities = localities.filter((v) => !placeSlugs.has(v.slug));

/** "Været i Lom" / "Vêret i Lom"; for kuraterte steder etter Place.loc ("Været på Hamar"). */
export const weatherTitle = (v: Locality, L: Lang) => st(L).vaeret(placeMap.get(v.slug)?.loc ?? locative(v.n));
/** Hvor stedet ligger: "i Lom kommune, Innlandet"; hvis kommune = fylke (Oslo), bare "i Oslo kommune"; Svalbard "på Svalbard". */
export function whereIn(v: Locality, L: Lang): string {
  const pg = municipalityOf(v), nv = countyOf(v);
  if (nv?.n === 'Svalbard') return 'på Svalbard';
  if (!pg) return nv ? fylkeLoc(nv) : '';
  return `i ${st(L).kommune(pg.n)}${nv && nv.n !== pg.n ? `, ${nv.n}` : ''}`;
}
/** Kort bildetekst for søk (språknøytral): "Lom, Innlandet"; hvis kommune = fylke, bare "Oslo". */
export function sub(v: Locality): string {
  const pg = municipalityOf(v), nv = countyOf(v);
  return [...new Set([pg?.n, nv?.n].filter(Boolean))].join(', ');
}

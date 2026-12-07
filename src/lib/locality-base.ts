// Felles for bygget og workeren: typer, fylker og kommuner (src/data/regions.json, liten), avstand og retning, og
// oppslag i en liste med steder. Selve listen (src/data/localities.json, ~550 KB) importeres IKKE her: ved bygg kommer den fra
// src/lib/localities.ts, i workeren fra src/lib/localities-edge.ts (statisk fil, lastes én gang per isolat). Slik havner den
// ikke i _worker.js.
import regions from '../data/regions.json';
import { cities, places, type Place } from '../data/places';
import type { Lang } from '../i18n';
import { t as st } from '../i18n/places';

export type LocalityType = 'by' | 'tettsted' | 'grend';
export type Locality = { k: string; n: string; slug: string; t: LocalityType; muni?: string; county?: string; lat: number; lon: number };
export type County = { k: string; n: string; slug: string };
export type Municipality = { k: string; n: string; county: string };

export const counties = regions.counties as County[];
export const municipalities = regions.municipalities as Municipality[];
export const SOURCE = regions.source;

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

// ---- Oppslag i en liste med steder (bygget: hele listen fra localities.json; workeren: samme liste, lastet som fil) ----

type Index = { bySlug: Map<string, Locality>; byK: Map<string, string>; grid: Map<string, Locality[]> };
const indexes = new WeakMap<readonly Locality[], Index>();
const cell = (lat: number, lon: number) => `${Math.floor(lat * 10)}:${Math.floor(lon * 10)}`;
/** Oppslagstabeller for listen, laget første gang og gjenbrukt (én gang per isolat i workeren). */
function indexOf(all: readonly Locality[]): Index {
  let ix = indexes.get(all);
  if (!ix) {
    // Rutenett 0,1°, slik at naboer for 5000 sider ikke blir kvadratisk.
    const grid = new Map<string, Locality[]>();
    for (const v of all) { const c = cell(v.lat, v.lon); const g = grid.get(c); if (g) g.push(v); else grid.set(c, [v]); }
    ix = { bySlug: new Map(all.map((v) => [v.slug, v])), byK: new Map(all.map((v) => [v.k, v.slug])), grid };
    indexes.set(all, ix);
  }
  return ix;
}

/** Stedet med denne slug-en. */
export const localityBySlug = (all: readonly Locality[], slug: string) => indexOf(all).bySlug.get(slug);
/** Slug for et Kartverket-stedsnummer vi har som bygd (søket og /sted/<nr>). */
export const slugOfStedsnummer = (all: readonly Locality[], k: string) => indexOf(all).byK.get(k);

/** `n` nærmeste steder (uten selve stedet), med avstand. */
export function neighbours(all: readonly Locality[], v: Locality, n = 8): { v: Locality; km: number }[] {
  const { grid } = indexOf(all);
  const out: { v: Locality; km: number }[] = [];
  const la = Math.floor(v.lat * 10), lo = Math.floor(v.lon * 10);
  for (let r = 1; r <= 6 && out.length < n * 2; r++) {
    out.length = 0;
    for (let i = -r; i <= r; i++) for (let j = -r * 3; j <= r * 3; j++) for (const x of grid.get(`${la + i}:${lo + j}`) ?? []) if (x.k !== v.k) out.push({ v: x, km: km(v, x) });
  }
  return out.sort((a, b) => a.km - b.km).slice(0, n);
}

/** Andre steder i samme kommune; uten kommune: byene i samme fylke. */
export function siblings(all: readonly Locality[], v: Locality): Locality[] {
  const pg = municipalityOf(v), nv = countyOf(v);
  return all.filter((x) => x.k !== v.k && (pg ? x.muni === v.muni : nv ? x.county === v.county && x.t === 'by' : false));
}

/** Nærmeste sted i listen og avstanden dit. */
export function nearestLocality(all: readonly Locality[], p: { lat: number; lon: number }): { v: Locality; km: number } {
  let near = all[0]!, d = Infinity;
  for (const x of all) { const k = km(x, p); if (k < d) { d = k; near = x; } }
  return { v: near, km: d };
}

/** Bygdeside på forespørsel (src/pages/[...locality].astro og nn-varianten): `oslo-bydel` eller `oslo-bydel/fiske` for et
 *  Kartverket-sted uten kuratert side. null betyr 404. */
export function parseLocalityPath(all: readonly Locality[], param: string | undefined): { v: Locality; kind: 'locality' | 'fishing' } | null {
  const parts = (param ?? '').split('/');
  const kind = parts.length === 1 ? 'locality' : parts.length === 2 && parts[1] === 'fiske' ? 'fishing' : null;
  if (!kind || placeSlugs.has(parts[0]!)) return null;
  const v = localityBySlug(all, parts[0]!);
  return v ? { v, kind } : null;
}

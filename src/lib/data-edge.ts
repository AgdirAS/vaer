// Værdata i Cloudflare-kanten: /data/<slug>.json, /data/<rutenettcelle>.json (for bygder), /data/<punkt>.json (adresser og
// stedsnavn, med høyde; begge i src/lib/grid-cells.ts) og /data/summary.json
// (src/pages/data/[name].ts via _worker.js) og for bygdesider som tegnes på forespørsel. Live fra met.no (locationforecast
// complete). met.no-svaret hurtigbufres i kanten etter dets Expires (~hver time); ferdig JSON lagres lenger og gis frem til Expires
// ferskt, deretter stale-while-revalidate (src/lib/edge-cache.ts). Slik får met.no høyst én forespørsel per sted i timen per kant,
// og bare for besøkte steder. Omformingen er felles med scripts/weather.ts (src/lib/metno.ts).
import { places } from '../data/places';
import { buildCity, buildSummary, metnoUrl, type MetnoBody } from './metno';
import type { CityData } from './weather';
import { cellPlace, pointPlace, type DataSpot } from './grid-cells';
import { swr } from './edge-cache';
import { UA, type WaitUntil } from './site';

// Ferskt til met.no Expires (innenfor MIN..MAX); eldre enn STALE_MAX gis ikke lenger, da ventes det på nytt.
const MIN_TTL = 300, MAX_TTL = 3600, STALE_MAX = 6 * 3600e3, KEEP = 86400;

type Got = { data: CityData; exp: number };
const expOf = (h: string | null) => { const t = h ? Date.parse(h) : NaN; const now = Date.now(); return Math.min(now + MAX_TTL * 1e3, Math.max(now + MIN_TTL * 1e3, Number.isNaN(t) ? 0 : t)); };

async function city(p: DataSpot): Promise<Got | null> {
  try {
    const r = await fetch(metnoUrl(p), {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      // Uten cacheTtl: kanten hurtigbufrer etter met.no Expires/Cache-Control.
      cf: { cacheEverything: true },
    } as RequestInit);
    if (!r.ok) return null;
    const lm = r.headers.get('last-modified');
    // "Oppdatert": når met.no sist oppdaterte varselet (Date-headeren i bufferen kan være nyere enn dataene).
    const fetched = new Date(lm ?? r.headers.get('date') ?? Date.now());
    const expires = r.headers.get('expires');
    return { data: buildCity(p, (await r.json()) as MetnoBody, { fetched, lastModified: lm, expires }), exp: expOf(expires) };
  } catch {
    return null;
  }
}

/** Hva `<name>` (f.eks. `oslo.json`) peker på: et sted, en rutenettcelle, et punkt med høyde, 'summary' eller null (finnes ikke). */
export function dataTarget(name: string): DataSpot | 'summary' | null {
  if (!name.endsWith('.json')) return null;
  const slug = name.slice(0, -5);
  if (slug === 'summary') return 'summary';
  return places.find((p) => p.slug === slug) ?? cellPlace(slug) ?? pointPlace(slug);
}

/** Ferdig JSON (<slug>.json, <rutenettcelle>.json eller summary.json) fra kantens hurtigbuffer eller met.no; null hvis stedet ikke finnes eller met.no ikke er tilgjengelig. */
export async function dataJson(name: string, waitUntil?: WaitUntil): Promise<string | null> {
  const target = dataTarget(name);
  if (!target) return null;
  return swr(`/__data/${name}`, async () => {
    if (target !== 'summary') {
      const c = await city(target);
      return c && { body: JSON.stringify(c.data), exp: c.exp };
    }
    const all = (await Promise.all(places.map(city))).filter((c): c is Got => !!c);
    if (!all.length) return null;
    return { body: JSON.stringify(buildSummary(all.map((c) => c.data))), exp: Math.min(...all.map((c) => c.exp)) };
  }, { staleMax: STALE_MAX, keepSec: KEEP, waitUntil });
}

/** Data for ett kuratert sted eller en rutenettcelle (for bygdesider på forespørsel). */
export async function fetchLocalityData(slug: string, waitUntil?: WaitUntil): Promise<CityData | null> {
  const s = await dataJson(`${slug}.json`, waitUntil);
  return s ? (JSON.parse(s) as CityData) : null;
}

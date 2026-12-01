// Værdata i Cloudflare-kanten: /data/<slug>.json, /data/<rutenettcelle>.json (for bygder, src/lib/grid-cells.ts) og /data/summary.json
// (src/pages/data/[name].ts via _worker.js) og for bygdesider som tegnes på forespørsel. Live fra met.no (locationforecast
// complete). met.no-svaret hurtigbufres i kanten etter dets Expires (~hver time); ferdig JSON lagres lenger og gis frem til Expires
// ferskt, deretter stale-while-revalidate: gammelt umiddelbart, nytt i bakgrunnen. Slik får met.no høyst én forespørsel per sted
// i timen per kant, og bare for besøkte steder. Omformingen er felles med scripts/weather.ts (src/lib/metno.ts).
import { places, type Spot } from '../data/places';
import { buildCity, buildSummary, metnoUrl, UA, type MetnoBody } from './metno';
import type { CityData } from './weather';
import { cellPlace } from './grid-cells';

// Ferskt til met.no Expires (innenfor MIN..MAX); eldre enn STALE_MAX gis ikke lenger, da ventes det på nytt.
const MIN_TTL = 300, MAX_TTL = 3600, STALE_MAX = 6 * 3600e3, KEEP = 86400;
const edgeCache = () => (globalThis as unknown as { caches?: { default: Cache } }).caches?.default;

type Got = { data: CityData; exp: number };
const expOf = (h: string | null) => { const t = h ? Date.parse(h) : NaN; const now = Date.now(); return Math.min(now + MAX_TTL * 1e3, Math.max(now + MIN_TTL * 1e3, Number.isNaN(t) ? 0 : t)); };

async function city(p: Spot): Promise<Got | null> {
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

/** Ferdig JSON (<slug>.json, <rutenettcelle>.json eller summary.json) fra kantens hurtigbuffer eller met.no; null hvis stedet ikke finnes eller met.no ikke er tilgjengelig. */
export async function dataJson(name: string, waitUntil?: (p: Promise<unknown>) => void): Promise<string | null> {
  const slug = name.replace(/\.json$/, '');
  const place = places.find((p) => p.slug === slug) ?? cellPlace(slug);
  if (!name.endsWith('.json') || (slug !== 'summary' && !place)) return null;

  const cache = edgeCache();
  const key = new Request(`https://vaer.agdir.no/__data/${name}`);

  const fresh = async (): Promise<string | null> => {
    let body: string, exp: number;
    if (place) {
      const c = await city(place);
      if (!c) return null;
      body = JSON.stringify(c.data); exp = c.exp;
    } else {
      const all = (await Promise.all(places.map(city))).filter((c): c is Got => !!c);
      if (!all.length) return null;
      body = JSON.stringify(buildSummary(all.map((c) => c.data))); exp = Math.min(...all.map((c) => c.exp));
    }
    const put = cache?.put(key, new Response(body, { headers: { 'Cache-Control': `public, max-age=${KEEP}`, 'X-Exp': String(exp), 'X-Gen': String(Date.now()) } }));
    if (put) (waitUntil ? waitUntil(put) : await put);
    return body;
  };

  const hit = await cache?.match(key);
  if (hit) {
    const now = Date.now(), exp = Number(hit.headers.get('X-Exp') ?? 0), gen = Number(hit.headers.get('X-Gen') ?? 0);
    if (now < exp) return hit.text();
    // Foreldet: gammelt umiddelbart, nytt i bakgrunnen (hvis mulig); svært gammelt gis ikke.
    if (waitUntil && now - gen < STALE_MAX) { waitUntil(fresh().catch(() => null)); return hit.text(); }
    return (await fresh().catch(() => null)) ?? (now - gen < STALE_MAX ? hit.text() : null);
  }
  return fresh();
}

/** Data for ett sted (av 35 eller en rutenettcelle) (for bygdesider på forespørsel). */
export async function fetchLocalityData(slug: string, waitUntil?: (p: Promise<unknown>) => void): Promise<CityData | null> {
  const s = await dataJson(`${slug}.json`, waitUntil);
  return s ? (JSON.parse(s) as CityData) : null;
}

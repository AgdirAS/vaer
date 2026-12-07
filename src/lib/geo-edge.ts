// Søk og oppslag mot Kartverket i Cloudflare-kanten (omformingen i src/lib/kartverket.ts): /data/sok.json?q= for søket, og
// stedsnavn, adresser, høyde og nærmeste adresse for punktsidene (/sted, /adresse, /punkt; src/components/PointPage.astro).
// Nettleseren spør bare oss, så Kartverket ser ikke hvem som søker. Ingenting lagres om den som søker; svarene hurtigbufres
// i kanten etter søketeksten (som er felles for alle), stedsnavn og adresser i en uke, høyden i en måned.
import { nearestLocality, slugOfStedsnummer } from './locality-base';
import { edgeLocalities } from './localities-edge';
import { UA, type WaitUntil } from './site';
import { swr } from './edge-cache';
import {
  addressHits, addressPoint, addressUrl, addressesUrl, cleanQuery, heightOf, heightUrl, nameHits, namesUrl, nearAddressUrl,
  parseAddressId, placePoint, placeUrl, positionPoint, type AddressesBody, type GeoHit, type HeightBody, type NamesBody, type Point,
} from './kartverket';

const DAY = 86400;

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Kartverket-svar fra kantens hurtigbuffer (ferskt i `days` dager, deretter stale-while-revalidate i 30 dager). */
async function cached<T>(key: string, url: string, days: number, waitUntil?: WaitUntil): Promise<T | null> {
  const s = await swr(`/__geo/${key}`, async () => {
    const j = await getJson<T>(url);
    return j && { body: JSON.stringify(j), exp: Date.now() + days * DAY * 1e3 };
  }, { staleMax: 30 * DAY * 1e3, keepSec: 30 * DAY, waitUntil });
  return s ? (JSON.parse(s) as T) : null;
}

export type SearchResult = { names: GeoHit[]; addresses: GeoHit[] };
const EMPTY = JSON.stringify({ names: [], addresses: [] } satisfies SearchResult);

/** /data/sok.json?q=…: stedsnavn og adresser (minst 3 tegn). null hvis Kartverket ikke svarer. */
export async function searchJson(q: string, waitUntil?: WaitUntil): Promise<string | null> {
  const c = cleanQuery(q);
  if (c.length < 3) return EMPTY;
  return swr(`/__sok/${encodeURIComponent(c)}`, async () => {
    const [n, a] = await Promise.all([getJson<NamesBody>(namesUrl(c)), getJson<AddressesBody>(addressesUrl(c))]);
    if (!n && !a) return null;
    // Stedsnavn som allerede er bygder hos oss (Kartverket-stedsnummer = `k`), lenker til bygdesiden.
    const all = n ? await edgeLocalities() : [];
    const names = n ? nameHits(n, (nr) => slugOfStedsnummer(all, String(nr))).slice(0, 8) : [];
    const addresses = a ? addressHits(a).slice(0, 6) : [];
    return { body: JSON.stringify({ names, addresses } satisfies SearchResult), exp: Date.now() + DAY * 1e3 };
  }, { staleMax: 7 * DAY * 1e3, keepSec: 7 * DAY, waitUntil });
}

/** Høyden over havet i punktet (m), null utenfor terrengmodellen (Svalbard) eller hvis Kartverket ikke svarer. */
export async function heightAt(lat: number, lon: number, waitUntil?: WaitUntil): Promise<number | null> {
  const la = lat.toFixed(4), lo = lon.toFixed(4);
  const b = await cached<HeightBody>(`h/${la},${lo}`, heightUrl(Number(la), Number(lo)), 30, waitUntil);
  return b ? heightOf(b) : null;
}

/** /sted/<stedsnummer>: null hvis nummeret ikke finnes (eller Kartverket ikke svarer). */
export async function placeByNumber(nr: number, waitUntil?: WaitUntil): Promise<Point | null> {
  const b = await cached<NamesBody>(`sted/${nr}`, placeUrl(nr), 7, waitUntil);
  return b ? placePoint(b, nr) : null;
}

/** /adresse/<kommunenr-adressekode-nr>: null hvis adressen ikke finnes. */
export async function addressById(id: string, waitUntil?: WaitUntil): Promise<Point | null> {
  const k = parseAddressId(id);
  if (!k) return null;
  const b = await cached<AddressesBody>(`adresse/${id}`, addressUrl(k), 7, waitUntil);
  return b ? addressPoint(b, id) : null;
}

/** /punkt/<lat>/<lon>: gaten der (nærmeste adresse innen 250 m) eller nærmeste bygd. */
export async function pointAt(lat: number, lon: number, waitUntil?: WaitUntil): Promise<Point> {
  const b = await cached<AddressesBody>(`punkt/${lat},${lon}`, nearAddressUrl(lat, lon), 7, waitUntil);
  const near = nearestLocality(await edgeLocalities(), { lat, lon }).v;
  return positionPoint(b ?? {}, lat, lon, near);
}

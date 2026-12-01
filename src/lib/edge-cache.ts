// Stale-while-revalidate i Cloudflare-kantens hurtigbuffer (Cache API, separat i hvert datasenter), felles for
// /data (data-edge.ts) og /data/nibio (nibio-edge.ts). Svaret lagres med to headere: X-Exp (frem til da er det ferskt) og
// X-Gen (når det ble laget). Ferskt: straks fra bufferen. Foreldet, men yngre enn staleMax: straks fra bufferen og nytt i
// bakgrunnen (waitUntil). Eldre enn staleMax: vent på nytt. Lokalt (bun dev, bygget) finnes ingen buffer, da hentes alt på nytt.
import { SITE, type WaitUntil } from './site';

export type Fresh = { body: string; exp: number };

const edgeCache = () => (globalThis as unknown as { caches?: { default: Cache } }).caches?.default;

/**
 * Ferdig svar for `key` (en intern sti, f.eks. `/__data/oslo.json`) fra bufferen eller `produce`.
 * `staleMax` (ms): hvor gammelt et svar kan gis mens et nytt hentes. `keepSec`: hvor lenge kanten beholder det.
 */
export async function swr(key: string, produce: () => Promise<Fresh | null>, opt: { staleMax: number; keepSec: number; waitUntil?: WaitUntil }): Promise<string | null> {
  const { staleMax, keepSec, waitUntil } = opt;
  const cache = edgeCache();
  const req = new Request(`${SITE}${key}`);

  const fresh = async (): Promise<string | null> => {
    const got = await produce();
    if (!got) return null;
    const put = cache?.put(req, new Response(got.body, { headers: { 'Cache-Control': `public, max-age=${keepSec}`, 'X-Exp': String(got.exp), 'X-Gen': String(Date.now()) } }));
    if (put) { if (waitUntil) waitUntil(put); else await put; }
    return got.body;
  };

  const hit = await cache?.match(req);
  if (!hit) return fresh();
  const now = Date.now(), exp = Number(hit.headers.get('X-Exp') ?? 0), gen = Number(hit.headers.get('X-Gen') ?? 0);
  const usable = now - gen < staleMax;
  if (now < exp) return hit.text();
  if (waitUntil && usable) { waitUntil(fresh().catch(() => null)); return hit.text(); }
  return (await fresh().catch(() => null)) ?? (usable ? hit.text() : null);
}

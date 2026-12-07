// Stedslisten i workeren (bygdesider, punktsider, søket og /sted/<nr>). Listen er ikke med i _worker.js: den bygges som statisk
// fil (/steder-alle.json, src/pages/steder-alle.json.ts) og leses én gang per isolat via ASSETS-bindingen, så hentes den
// fra minnet. Lokalt (bun dev) leses src/data/localities.json direkte; den grenen fjernes av Vite i bygget.
import type { Locality } from './locality-base';

export const LOCALITIES_PATH = '/steder-alle.json';

let loading: Promise<readonly Locality[]> | undefined;

/** Alle Kartverket-stedene (samme liste og rekkefølge som src/data/localities.json). */
export function edgeLocalities(): Promise<readonly Locality[]> {
  loading ??= load().catch((e) => { loading = undefined; throw e; });
  return loading;
}

async function load(): Promise<readonly Locality[]> {
  if (!import.meta.env.PROD) return (await import('../data/localities.json')).default.localities as Locality[];
  const { env } = await import('cloudflare:workers');
  if (!env.ASSETS) throw new Error('ASSETS mangler: stedslisten kan ikke leses');
  const r = await env.ASSETS.fetch(new Request(`https://assets.local${LOCALITIES_PATH}`));
  if (!r.ok) throw new Error(`${LOCALITIES_PATH}: ${r.status}`);
  return ((await r.json()) as { localities: Locality[] }).localities;
}

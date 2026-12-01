// /data/<slug>.json og /data/summary.json: vær live fra met.no med hurtigbuffer i kanten (src/lib/data-edge.ts).
// Én _worker.js håndterer alt dynamisk (deploy/pages/_worker.mjs). Lokalt går `bun dev`
// også gjennom denne ruten (met.no live).
import type { APIRoute } from 'astro';
import { dataJson, dataTarget } from '../../lib/data-edge';
import { waitUntilOf } from '../../lib/site';

export const prerender = false;

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-cache',
  'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff',
  'Strict-Transport-Security': 'max-age=31536000',
};

export const GET: APIRoute = async ({ params, locals }) => {
  const name = String(params.name || '');
  if (!dataTarget(name)) return new Response('Ikke funnet', { status: 404 });
  const body = await dataJson(name, waitUntilOf(locals)).catch(() => null);
  return body ? new Response(body, { headers }) : new Response('met.no er ikke tilgjengelig', { status: 502 });
};

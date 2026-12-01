// /data/<slug>.json og /data/summary.json: vær live fra met.no med hurtigbuffer i kanten (src/lib/data-edge.ts).
// Én _worker.js håndterer alt dynamisk (deploy/pages/_worker.mjs). Lokalt går `bun dev`
// også gjennom denne ruten (met.no live).
import type { APIRoute } from 'astro';
import { places } from '../../data/places';
import { dataJson } from '../../lib/data-edge';
import { cellPlace } from '../../lib/grid-cells';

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
  const slug = name.replace(/\.json$/, '');
  if (!name.endsWith('.json') || (slug !== 'summary' && !places.some((p) => p.slug === slug) && !cellPlace(slug))) return new Response('Ikke funnet', { status: 404 });
  const ctx = (locals as { cfContext?: { waitUntil(p: Promise<unknown>): void } }).cfContext;
  const body = await dataJson(name, ctx ? (p) => ctx.waitUntil(p) : undefined).catch(() => null);
  return body ? new Response(body, { headers }) : new Response('met.no er ikke tilgjengelig', { status: 502 });
};

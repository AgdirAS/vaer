// /data/nowcast/<slug>.json: nedbør de neste 90 min fra MET Nowcast for et kuratert sted eller en rutenettcelle
// (src/lib/nowcast-edge.ts). Samme steder som /data/<slug>.json godtar (dataTarget); alt annet er 404.
import type { APIRoute } from 'astro';
import { dataTarget } from '../../../lib/data-edge';
import { nowcastJson } from '../../../lib/nowcast-edge';
import { waitUntilOf } from '../../../lib/site';

export const prerender = false;

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-cache',
  'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff',
  'Strict-Transport-Security': 'max-age=31536000',
};

export const GET: APIRoute = async ({ params, locals }) => {
  const spot = dataTarget(String(params.name || ''));
  if (!spot || spot === 'summary') return new Response('Ikke funnet', { status: 404 });
  const body = await nowcastJson(spot, waitUntilOf(locals)).catch(() => null);
  return body ? new Response(body, { headers }) : new Response('met.no er ikke tilgjengelig', { status: 502 });
};

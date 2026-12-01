// Data per sted fra kanten: /data/nowcast/<sted>.json (radar de neste 90 min, src/lib/nowcast-edge.ts) og
// /data/avalanche/<sted>.json (NVE snøskredvarsel for stedets region, src/lib/nve-edge.ts) og /data/sea/<sted>.json
// (havet utenfor: tidevann, bølger, sjøtemperatur, src/lib/sea-edge.ts). Stedet er et kuratert sted
// eller en rutenettcelle, som for /data/<sted>.json (dataTarget); alt annet er 404. /data/nibio/ har sin egen rute.
import type { APIRoute } from 'astro';
import type { Spot } from '../../../data/places';
import { dataTarget } from '../../../lib/data-edge';
import { nowcastJson } from '../../../lib/nowcast-edge';
import { avalancheJson } from '../../../lib/nve-edge';
import { seaJson } from '../../../lib/sea-edge';
import { waitUntilOf, type WaitUntil } from '../../../lib/site';

export const prerender = false;

const KINDS: Record<string, (s: Spot, w?: WaitUntil) => Promise<string | null>> = { nowcast: nowcastJson, avalanche: avalancheJson, sea: seaJson };

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-cache',
  'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff',
  'Strict-Transport-Security': 'max-age=31536000',
};

export const GET: APIRoute = async ({ params, locals }) => {
  const get = KINDS[String(params.kind)], spot = dataTarget(String(params.name || ''));
  if (!get || !spot || spot === 'summary') return new Response('Ikke funnet', { status: 404 });
  const body = await get(spot, waitUntilOf(locals)).catch(() => null);
  return body ? new Response(body, { headers }) : new Response('Kilden er ikke tilgjengelig', { status: 502 });
};

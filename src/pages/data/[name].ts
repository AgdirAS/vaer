// /data/<slug>.json og /data/summary.json: vær live fra met.no med hurtigbuffer i kanten (src/lib/data-edge.ts).
// /data/alerts.json: gjeldende farevarsler fra MET (src/lib/alerts-edge.ts). /data/kp.json: Kp-indeks fra NOAA (src/lib/kp-edge.ts).
// /data/nve.json: flom og jordskred fra NVE (src/lib/nve-edge.ts). /data/sok.json?q=: stedsnavn og adresser fra Kartverket
// (src/lib/geo-edge.ts).
// Én _worker.js håndterer alt dynamisk (deploy/pages/_worker.mjs). Lokalt går `bun dev`
// også gjennom denne ruten (met.no live).
import type { APIRoute } from 'astro';
import { alertsJson } from '../../lib/alerts-edge';
import { dataJson, dataTarget } from '../../lib/data-edge';
import { searchJson } from '../../lib/geo-edge';
import { kpJson } from '../../lib/kp-edge';
import { nveJson } from '../../lib/nve-edge';
import { waitUntilOf } from '../../lib/site';

export const prerender = false;

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-cache',
  'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff',
  'Strict-Transport-Security': 'max-age=31536000',
};

export const GET: APIRoute = async ({ params, locals, url }) => {
  const name = String(params.name || '');
  if (name === 'sok.json') {
    const body = await searchJson(url.searchParams.get('q') ?? '', waitUntilOf(locals)).catch(() => null);
    return body ? new Response(body, { headers }) : new Response('Kartverket er ikke tilgjengelig', { status: 502 });
  }
  // Landsdekkende filer (ikke per sted) først, ellers et sted, en rutenettcelle eller summary.
  const shared: Record<string, typeof alertsJson> = { 'alerts.json': alertsJson, 'kp.json': kpJson, 'nve.json': nveJson };
  const wu = waitUntilOf(locals);
  if (!shared[name] && !dataTarget(name)) return new Response('Ikke funnet', { status: 404 });
  const body = await (shared[name] ? shared[name](wu) : dataJson(name, wu)).catch(() => null);
  return body ? new Response(body, { headers }) : new Response('met.no er ikke tilgjengelig', { status: 502 });
};

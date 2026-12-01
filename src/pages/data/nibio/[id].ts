// /data/nibio/<id>.json: sammendrag av målinger fra nærmeste NIBIO LMT-stasjon (src/lib/nibio-edge.ts). Første forespørsel
// per stasjon per dag kan ta ~5–10 s (NIBIO), deretter straks fra hurtigbufferen i kanten.
import type { APIRoute } from 'astro';
import { nibioJson } from '../../../lib/nibio-edge';
import { stations } from '../../../lib/nibio';

export const prerender = false;

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'public, max-age=3600',
  'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff',
  'Strict-Transport-Security': 'max-age=31536000',
};

export const GET: APIRoute = async ({ params, locals }) => {
  const m = /^(\d{1,5})\.json$/.exec(String(params.id || ''));
  if (!m || !stations.some((s) => s.id === Number(m[1]))) return new Response('Ikke funnet', { status: 404 });
  const ctx = (locals as { cfContext?: { waitUntil(p: Promise<unknown>): void } }).cfContext;
  const body = await nibioJson(Number(m[1]), ctx ? (p) => ctx.waitUntil(p) : undefined).catch(() => null);
  return body ? new Response(body, { headers }) : new Response('NIBIO er ikke tilgjengelig', { status: 502 });
};

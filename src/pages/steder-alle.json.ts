// /steder-alle.json: hele stedslisten (src/data/localities.json) som statisk fil, for workeren (src/lib/localities-edge.ts),
// som leser den via ASSETS i stedet for å ha den med i _worker.js. Nettleseren bruker den mindre /steder.json.
import type { APIRoute } from 'astro';
import { localities } from '../lib/localities';

export const GET: APIRoute = () =>
  new Response(JSON.stringify({ localities }), { headers: { 'content-type': 'application/json; charset=utf-8' } });

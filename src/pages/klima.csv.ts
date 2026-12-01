// /klima.csv: alle klimaindikatorer for byene til nedlasting (statisk, bygges), bokmål-overskrifter (src/lib/climate.ts csv).
import type { APIRoute } from 'astro';
import { csv } from '../lib/climate';

export const GET: APIRoute = () => new Response(csv('nb'), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });

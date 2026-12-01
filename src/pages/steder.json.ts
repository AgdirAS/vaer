// /steder.json: søke- og kartindeks for nettleseren (én for begge språk: etiketten "kommune, fylke" er språknøytral) (lastes bare ved behov): alle steder med etikett og koordinater.
// Format: { s: etiketter[], v: [navn, slug, etikettindeks, breddegrad, lengdegrad, type][] } (~50 KB gzip).
import type { APIRoute } from 'astro';
import { sub, localities, localityOfPlace } from '../lib/localities';
import { places } from '../data/places';

export const GET: APIRoute = () => {
  const subs: string[] = [], idx = new Map<string, number>();
  // Kuraterte steder som ikke finnes hos Kartverket (fjell, skisentre …) tas med, med kommune fra nærmeste sted.
  const extra = places.filter((p) => !localities.some((x) => x.slug === p.slug)).map(localityOfPlace);
  const v = [...localities, ...extra].map((x) => {
    const s = sub(x);
    if (!idx.has(s)) { idx.set(s, subs.length); subs.push(s); }
    return [x.n, x.slug, idx.get(s)!, Math.round(x.lat * 1e3) / 1e3, Math.round(x.lon * 1e3) / 1e3, x.t];
  });
  return new Response(JSON.stringify({ s: subs, v }), { headers: { 'content-type': 'application/json; charset=utf-8' } });
};

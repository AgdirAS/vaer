// /data/nowcast/<slug>.json og /data/nowcast/<rutenettcelle>.json: nedbør de neste 90 min (src/lib/nowcast.ts) fra
// MET Nowcast i Cloudflare-kanten. MET oppdaterer hvert 5. minutt (Expires ~3 min): svaret er ferskt til Expires og gis
// deretter stale-while-revalidate i inntil 10 min (src/lib/edge-cache.ts). Eldre enn det er det ikke lenger «nå».
import { swr } from './edge-cache';
import { slimNowcast } from './nowcast';
import { UA, type WaitUntil } from './site';
import type { Spot } from '../data/places';

const MIN_TTL = 60, MAX_TTL = 300, STALE_MAX = 10 * 60e3, KEEP = 3600;
const url = (p: Spot) => `https://api.met.no/weatherapi/nowcast/2.0/complete?lat=${p.lat}&lon=${p.lon}`;

/** Ferdig JSON (`{ nowcast: Nowcast | null }`) eller null hvis MET ikke svarer. */
export async function nowcastJson(spot: Spot, waitUntil?: WaitUntil): Promise<string | null> {
  return swr(`/__data/nowcast/${spot.slug}.json`, async () => {
    const r = await fetch(url(spot), { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    // 422: utenfor Nowcast-området (f.eks. Svalbard). Det er et gyldig svar: ingen nowcast.
    if (r.status === 422) return { body: JSON.stringify({ nowcast: null }), exp: Date.now() + 3600e3 };
    if (!r.ok) return null;
    const t = Date.parse(r.headers.get('expires') ?? ''), now = Date.now();
    const exp = Math.min(now + MAX_TTL * 1e3, Math.max(now + MIN_TTL * 1e3, Number.isNaN(t) ? 0 : t));
    return { body: JSON.stringify({ source: 'MET Norway, api.met.no Nowcast (CC BY 4.0)', nowcast: slimNowcast(await r.json()) }), exp };
  }, { staleMax: STALE_MAX, keepSec: KEEP, waitUntil });
}

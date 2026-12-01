// /data/sea/<sted>.json: havet utenfor (src/lib/sea.ts) fra MET Oceanforecast og Kartverkets tidevann, i Cloudflare-kanten.
// Bare for steder ved sjøen (siden spør bare da). Tidevann er en beregning som ikke endrer seg; Oceanforecast oppdateres
// noen ganger i døgnet: 1 t ferskt, 12 t stale-while-revalidate. Mangler én av kildene, kommer den andre likevel.
import type { Spot } from '../data/places';
import { swr } from './edge-cache';
import { parseTides, slimOcean, type Sea } from './sea';
import { UA, type WaitUntil } from './site';

const headers = { 'User-Agent': UA };
const ocean = (p: Spot) => `https://api.met.no/weatherapi/oceanforecast/2.0/complete?lat=${p.lat}&lon=${p.lon}`;
// Tidevann 3 døgn fra nå, tider i UTC (tzone=0), høyde over sjøkartnull (refcode=cd).
function tide(p: Spot) {
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16);
  const now = Date.now();
  return `https://vannstand.kartverket.no/tideapi.php?lat=${p.lat}&lon=${p.lon}&fromtime=${iso(now - 6 * 3600e3)}&totime=${iso(now + 72 * 3600e3)}&datatype=tab&refcode=cd&lang=nb&tide_request=locationdata&dst=0&tzone=0`;
}

export async function seaJson(spot: Spot, waitUntil?: WaitUntil): Promise<string | null> {
  return swr(`/__data/sea/${spot.slug}.json`, async () => {
    const [o, t] = await Promise.all([
      fetch(ocean(spot), { headers: { ...headers, Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(tide(spot), { headers }).then((r) => (r.ok ? r.text() : '')).catch(() => ''),
    ]);
    if (!o && !t) return null;
    const sea: Sea = { ...parseTides(t), ocean: o ? slimOcean(o) : [] };
    return { body: JSON.stringify({ source: 'MET Norway Oceanforecast, Kartverket vannstand (CC BY 4.0)', sea }), exp: Date.now() + 3600e3 };
  }, { staleMax: 12 * 3600e3, keepSec: 86400, waitUntil });
}

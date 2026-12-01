// /data/kp.json: planetarisk Kp-indeks (observert og varslet 3 døgn frem) fra NOAA SWPC (offentlig eiendom), slanket
// (src/lib/aurora.ts) og hurtigbufret i kanten: NOAA oppdaterer varselet noen ganger i døgnet, så én time ferskt og
// opptil et døgn stale-while-revalidate er nok.
import { swr } from './edge-cache';
import { slimKp } from './aurora';
import { UA, type WaitUntil } from './site';

const URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json';

export async function kpJson(waitUntil?: WaitUntil): Promise<string | null> {
  return swr('/__data/kp.json', async () => {
    const r = await fetch(URL, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!r.ok) return null;
    const kp = slimKp(await r.json());
    return kp.length ? { body: JSON.stringify({ source: 'NOAA SWPC planetary K-index forecast', kp }), exp: Date.now() + 3600e3 } : null;
  }, { staleMax: 86400e3, keepSec: 2 * 86400, waitUntil });
}

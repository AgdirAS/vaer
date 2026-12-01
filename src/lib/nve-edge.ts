// NVE-varsler (src/lib/nve.ts) i Cloudflare-kanten. /data/nve.json: flom og jordskred over grønt nivå for hele landet,
// i dag til og med i overmorgen (NVE publiserer et par ganger i døgnet; 30 min ferskt, 6 t stale-while-revalidate).
// /data/avalanche/<sted>.json: snøskredvarsel for stedets varslingsregion, i dag og i morgen (1 t ferskt, 12 t stale).
import type { Spot } from '../data/places';
import { swr } from './edge-cache';
import { slimAvalanche, slimFloodSlide } from './nve';
import { addDays, dayKey } from './sky/time';
import { UA, type WaitUntil } from './site';

const API = 'https://api01.nve.no/hydrology/forecast';
const get = async (url: string) => {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`NVE ${r.status}`);
  return r.json();
};
const SOURCE = 'NVE, varsom.no (NLOD)';

export async function nveJson(waitUntil?: WaitUntil): Promise<string | null> {
  return swr('/__data/nve.json', async () => {
    const d0 = dayKey(new Date()), d2 = addDays(d0, 2);
    const [flood, slide] = await Promise.all([
      get(`${API}/flood/v1.0.10/api/Warning/1/${d0}/${d2}`),
      get(`${API}/landslide/v1.0.10/api/Warning/1/${d0}/${d2}`),
    ]);
    const warnings = [...slimFloodSlide(flood, 'flood'), ...slimFloodSlide(slide, 'landslide')];
    return { body: JSON.stringify({ source: SOURCE, warnings }), exp: Date.now() + 30 * 60e3 };
  }, { staleMax: 6 * 3600e3, keepSec: 86400, waitUntil });
}

export async function avalancheJson(spot: Spot, waitUntil?: WaitUntil): Promise<string | null> {
  return swr(`/__data/avalanche/${spot.slug}.json`, async () => {
    const d0 = dayKey(new Date()), d1 = addDays(d0, 1);
    const rows = await get(`${API}/avalanche/v6.3.0/api/AvalancheWarningByCoordinates/Simple/${spot.lat}/${spot.lon}/1/${d0}/${d1}`);
    return { body: JSON.stringify({ source: SOURCE, warnings: slimAvalanche(rows) }), exp: Date.now() + 3600e3 };
  }, { staleMax: 12 * 3600e3, keepSec: 86400, waitUntil });
}

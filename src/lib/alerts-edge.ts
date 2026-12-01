// /data/alerts.json: gjeldende farevarsler fra MET (src/lib/metalerts.ts) for hele landet i én liten fil, i Cloudflare-
// kanten. MET oppdaterer varslene fortløpende; svaret er ferskt til MET Expires (5–15 min) og gis deretter
// stale-while-revalidate (src/lib/edge-cache.ts). Slik får MET høyst noen få forespørsler i timen per kant, uansett trafikk,
// og nettleseren spør aldri api.met.no direkte.
import { swr } from './edge-cache';
import { slimAlerts } from './metalerts';
import { UA, type WaitUntil } from './site';

const URL = 'https://api.met.no/weatherapi/metalerts/2.0/current.json?lang=no';
const MIN_TTL = 300, MAX_TTL = 900, STALE_MAX = 3600e3, KEEP = 86400;

export async function alertsJson(waitUntil?: WaitUntil): Promise<string | null> {
  return swr('/__data/alerts.json', async () => {
    const r = await fetch(URL, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!r.ok) return null;
    const t = Date.parse(r.headers.get('expires') ?? ''), now = Date.now();
    const exp = Math.min(now + MAX_TTL * 1e3, Math.max(now + MIN_TTL * 1e3, Number.isNaN(t) ? 0 : t));
    return { body: JSON.stringify({ source: 'MET Norway, api.met.no MetAlerts (CC BY 4.0)', fetched: new Date().toISOString(), alerts: slimAlerts(await r.json()) }), exp };
  }, { staleMax: STALE_MAX, keepSec: KEEP, waitUntil });
}

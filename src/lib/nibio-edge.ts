// /data/nibio/<id>.json: sammendrag for NIBIO LMT-stasjon (src/lib/nibio.ts) i Cloudflare-kanten. NIBIO-svaret er tregt
// (~7 s, 2,6 MB for 2010–i dag), derfor: 4 parametere parallelt, det ferdige sammendraget hurtigbufres til Oslo-midnatt (ferskt), og
// opptil 7 dager stale-while-revalidate (src/lib/edge-cache.ts). Slik får NIBIO ~4 forespørsler per stasjon per døgn
// i hver kant, og bare for stasjoner noen åpnet. Nettleseren kaller aldri NIBIO direkte (personvern: bare vår server).
import { addDays, dayKey, osloDayStart } from './sky/time';
import { ELEM, lmtUrl, summarizeStation, stations, type Row } from './nibio';
import { swr } from './edge-cache';
import { UA, type WaitUntil } from './site';

const STALE_MAX = 7 * 86400e3, KEEP = 7 * 86400;

async function hent(id: number, idag: string): Promise<string | null> {
  const st = stations.find((s) => s.id === id);
  if (!st) return null;
  const got = await Promise.all(ELEM.map(async (el) => {
    const r = await fetch(lmtUrl(id, el, idag), { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (!r.ok) throw new Error(`LMT ${el} ${r.status}`);
    return [el, (await r.json()) as Row[]] as const;
  }));
  const m = summarizeStation(st, Object.fromEntries(got) as Record<(typeof ELEM)[number], Row[]>, idag);
  return m ? JSON.stringify(m) : null;
}

/** Ferdig JSON eller null (ingen slik stasjon / NIBIO utilgjengelig / for lite data). Ferskt til neste Oslo-midnatt. */
export async function nibioJson(id: number, waitUntil?: WaitUntil): Promise<string | null> {
  if (!stations.some((s) => s.id === id)) return null;
  const idag = dayKey(new Date());
  return swr(`/__nibio/${id}.json`, async () => {
    const body = await hent(id, idag);
    return body ? { body, exp: osloDayStart(addDays(idag, 1)) } : null;
  }, { staleMax: STALE_MAX, keepSec: KEEP, waitUntil });
}

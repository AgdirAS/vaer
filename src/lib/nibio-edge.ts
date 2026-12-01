// /data/nibio/<id>.json: sammendrag for NIBIO LMT-stasjon (src/lib/nibio.ts) i Cloudflare-kanten. NIBIO-svaret er tregt
// (~7 s, 2,6 MB for 2010–i dag), derfor: 4 parametere parallelt, det ferdige sammendraget hurtigbufres til Oslo-midnatt (ferskt), og
// opptil 7 dager stale-while-revalidate (gammelt umiddelbart, nytt i bakgrunnen). Slik får NIBIO ~4 forespørsler per stasjon per døgn
// i hver kant, og bare for stations noen åpnet. Nettleseren kaller aldri NIBIO direkte (personvern: bare vår server).
import { dayKey } from './weather';
import { ELEM, lmtUrl, summarizeStation, stations, type Row } from './nibio';
import { UA } from './metno';

const STALE_MAX = 7 * 86400e3, KEEP = 7 * 86400;
const edgeCache = () => (globalThis as unknown as { caches?: { default: Cache } }).caches?.default;

/** Oslos neste midnatt (ms): frem til da er dagens sammendrag ferskt. */
function nextMidnight(idag: string) {
  for (const h of [22, 23, 0, 1]) { // UTC-timer da en ny dag begynner i Oslo (sommer 22, vinter 23)
    const d = new Date(`${idag}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + (h < 12 ? 1 : 0)); d.setUTCHours(h);
    if (dayKey(d) !== idag && dayKey(new Date(d.valueOf() - 3600e3)) === idag) return d.valueOf();
  }
  return Date.now() + 6 * 3600e3;
}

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

/** Ferdig JSON eller null (ingen slik stasjon / NIBIO utilgjengelig / for lite data). */
export async function nibioJson(id: number, waitUntil?: (p: Promise<unknown>) => void): Promise<string | null> {
  if (!stations.some((s) => s.id === id)) return null;
  const idag = dayKey(new Date());
  const cache = edgeCache();
  const key = new Request(`https://vaer.agdir.no/__nibio/${id}.json`);

  const fresh = async () => {
    const body = await hent(id, idag);
    if (!body) return null;
    const put = cache?.put(key, new Response(body, { headers: { 'Cache-Control': `public, max-age=${KEEP}`, 'X-Exp': String(nextMidnight(idag)), 'X-Gen': String(Date.now()) } }));
    if (put) (waitUntil ? waitUntil(put) : await put);
    return body;
  };

  const hit = await cache?.match(key);
  if (hit) {
    const now = Date.now(), exp = Number(hit.headers.get('X-Exp') ?? 0), gen = Number(hit.headers.get('X-Gen') ?? 0);
    if (now < exp) return hit.text();
    if (waitUntil && now - gen < STALE_MAX) { waitUntil(fresh().catch(() => null)); return hit.text(); }
    return (await fresh().catch(() => null)) ?? (now - gen < STALE_MAX ? hit.text() : null);
  }
  return fresh();
}

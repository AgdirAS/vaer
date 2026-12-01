// Vær fra MET Norway (api.met.no locationforecast 2.0 complete) for alle steder i src/data/places/.
// Lokalt (bun run weather), slik at dev-serveren og byggingen har data; i produksjon leverer src/pages/data/[name].ts (_worker.js) /data.
//
// met.no-vilkår (https://api.met.no/doc/TermsOfService): identifiserende User-Agent med lenkeadresse,
// koordinater med maks. 4 desimaler, respekter Expires og send If-Modified-Since, ikke gjør
// forespørsler fra hver besøkendes nettleser. Data: CC BY 4.0, henvisning til MET Norway står på sidene.
//
// Skriver i mappen dirname(WEATHER_OUT) (standard .data/):
//   <slug>.json  prognose for ett sted
//   summary.json   48 t og dager for alle steder (forsiden)
import { renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import dns from 'node:dns';
import { places, type Place } from '../src/data/places';
import type { CityData } from '../src/lib/weather';
import { buildCity, buildSummary, metnoUrl, type MetnoBody } from '../src/lib/metno';
import { UA } from '../src/lib/site';

// Noen nettverk mangler IPv6, og api.met.no har en AAAA-post: uten dette prøver Bun IPv6 og får ECONNREFUSED.
dns.setDefaultResultOrder('ipv4first');

const DIR = dirname(process.env.WEATHER_OUT ?? '.data/oslo.json');
const force = process.argv.includes('--force');
const now = new Date();

async function one(p: Place): Promise<CityData | null> {
  const file = join(DIR, `${p.slug}.json`);
  let prev = (await Bun.file(file).json().catch(() => null)) as CityData | null;
  if (prev && !prev.days) prev = null;
  if (prev?.expires && new Date(prev.expires) > now && !force) return prev;

  const headers: Record<string, string> = { 'User-Agent': UA, Accept: 'application/json' };
  if (prev?.lastModified) headers['If-Modified-Since'] = prev.lastModified;
  const res = await fetch(metnoUrl(p), { headers, signal: AbortSignal.timeout(30_000) });
  if (res.status === 304 && prev) {
    const e = res.headers.get('expires');
    const o = { ...prev, fetched: now.toISOString(), expires: e ? new Date(e).toISOString() : null };
    await save(file, o);
    return o;
  }
  if (!res.ok) {
    console.error(p.slug, 'met.no svarte', res.status, (await res.text().catch(() => '')).slice(0, 200));
    return prev;
  }
  const o = buildCity(p, (await res.json()) as MetnoBody, { fetched: now, lastModified: res.headers.get('last-modified'), expires: res.headers.get('expires') }, now);
  await save(file, o);
  return o;
}

/** Atomisk: skriv til .tmp (Bun.write lager mappen) og bytt navn, så dev-serveren aldri leser en halv fil. */
async function save(file: string, o: unknown) {
  await Bun.write(file + '.tmp', JSON.stringify(o));
  renameSync(file + '.tmp', file);
}

const out: CityData[] = [];
for (const p of places) {
  try { const o = await one(p); if (o) out.push(o); } catch (e) { console.error(p.slug, String(e)); }
  await new Promise((r) => setTimeout(r, 150)); // høflig mot met.no
}
await save(join(DIR, 'summary.json'), buildSummary(out, now));
console.log('vær:', out.length, 'av', places.length, 'steder →', DIR);
if (!out.length) process.exit(1);

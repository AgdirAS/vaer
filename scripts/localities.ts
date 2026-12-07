// Bosteder fra Kartverkets åpne data (stedsnavn- og kommuneinfo-API, uten nøkkel, CC BY 4.0):
// by, tettsted, tettbebyggelse og grend med representasjonspunkt → src/data/localities.json, kommuner og fylker → src/data/regions.json.
// Dataform: regions.json `counties` (fylker; k = fylkesnummer), `municipalities` (kommuner; k = kommunenummer,
// county = fylkesnummer); localities.json `localities` (steder; k = stedsnummer, muni = kommunenummer, county = fylkesnummer).
// Delt i to fordi workeren bare tar med regions.json (liten); localities.json leses der som statisk fil (src/lib/localities-edge.ts).
// Kjøres sjelden, for hånd: bun scripts/localities.ts
// Adressene (slug) er stabile: hvis et sted (stedsnummer) allerede står i filen, beholder det sin slug, også om det dukker opp et nytt navnesøsken.
import { places } from '../src/data/places';
import { UA } from '../src/lib/site';

const OUT = 'src/data/localities.json';
const REGIONS = 'src/data/regions.json';
const SOURCE = 'Kartverket stedsnavn og kommuneinfo (CC BY 4.0)';
const FK = 'https://api.kartverket.no/kommuneinfo/v1/fylkerkommuner';
const STED = 'https://api.kartverket.no/stedsnavn/v1/sted';
const PER_PAGE = 500; // API-maksimum
// Kartverkets objekttype → vår type: p = by, c = tettsted, m = tettbebyggelse/grend.
const TYPES: [string, 'by' | 'tettsted' | 'grend'][] = [['by', 'by'], ['tettsted', 'tettsted'], ['tettbebyggelse', 'grend'], ['grend', 'grend']];
// Svalbard ligger ikke i noe fylke, og kommuneinfo gir det ikke; stedsnavn bruker fylkesnummer 21 / kommunenummer 2100.
const SVALBARD = { fylke: { k: '21', n: 'Svalbard' }, kommune: { k: '2100', n: 'Svalbard' } };
const SAME_PLACE_KM = 3; // samme navn nærmere enn dette i ulike typer (by + tettsted) = samme sted

async function json<T>(url: string): Promise<T> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (r.ok) return r.json() as Promise<T>;
    if (i >= 3) throw new Error(`${url}: ${r.status}`);
    await Bun.sleep(2000 * (i + 1));
  }
}

const TR: Record<string, string> = { æ: 'ae', ø: 'o', å: 'a' };
export const slugify = (s: string) => s.toLowerCase().replace(/[æøå]/g, (c) => TR[c]!).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

type Kommune = { kommunenummer: string; kommunenavn: string; kommunenavnNorsk: string; fylkesnummer: string };
type Fylke = { fylkesnummer: string; fylkesnavn: string; kommuner: Kommune[] };
type Stedsnavn = { navnestatus: string; skrivemåte: string; skrivemåtestatus?: string; språk: string };
type Sted = { stedsnummer: number; stedstatus: string; stedsnavn: Stedsnavn[]; representasjonspunkt: { nord: number; øst: number }; kommuner?: { kommunenummer: string }[]; fylker?: { fylkesnummer: string }[] };

const fk = await json<Fylke[]>(FK);
const counties = [...fk.map((f) => ({ k: f.fylkesnummer, n: f.fylkesnavn })), SVALBARD.fylke]
  .sort((a, b) => a.k.localeCompare(b.k));
const municipalities = [...fk.flatMap((f) => f.kommuner.map((k) => ({ k: k.kommunenummer, n: k.kommunenavnNorsk || k.kommunenavn, county: f.fylkesnummer }))), { ...SVALBARD.kommune, county: SVALBARD.fylke.k }]
  .sort((a, b) => a.k.localeCompare(b.k));
const muniBy = new Map(municipalities.map((p) => [p.k, p]));

// Hovednavn: hovednavn på norsk (prioritert), ellers et hvilket som helst hovednavn (samisk, kvensk), ikke historisk.
function nameOf(s: Sted): string | null {
  const hn = s.stedsnavn.filter((x) => x.navnestatus === 'hovednavn');
  const live = hn.filter((x) => !/historisk/.test(x.skrivemåtestatus ?? ''));
  const pick = live.find((x) => x.språk === 'Norsk' && /prioritert/.test(x.skrivemåtestatus ?? ''))
    ?? live.find((x) => x.språk === 'Norsk') ?? live.find((x) => /prioritert/.test(x.skrivemåtestatus ?? '')) ?? live[0];
  return pick?.skrivemåte.trim() || null;
}

type V = { k: string; n: string; slug: string; t: 'by' | 'tettsted' | 'grend'; muni?: string; county?: string; lat: number; lon: number };
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const raw: Omit<V, 'slug'>[] = [];
for (const [type, t] of TYPES) {
  for (let side = 1; ; side++) {
    const j = await json<{ metadata: { totaltAntallTreff: number }; navn: Sted[] }>(`${STED}?navneobjekttype=${type}&utkoordsys=4258&treffPerSide=${PER_PAGE}&side=${side}`);
    for (const s of j.navn) {
      if (s.stedstatus !== 'aktiv' || !s.representasjonspunkt) continue;
      const n = nameOf(s);
      if (!n) continue;
      // Uten norsk kommune (utenlandske byer, hav, Jan Mayen) tas ikke med.
      const muni = s.kommuner?.[0]?.kommunenummer;
      if (!muni || !muniBy.has(muni)) continue;
      const county = muniBy.get(muni)!.county;
      raw.push({ k: String(s.stedsnummer), n, t, muni, county, lat: r4(s.representasjonspunkt.nord), lon: r4(s.representasjonspunkt.øst) });
    }
    console.log(type, side, raw.length);
    if (side * PER_PAGE >= j.metadata.totaltAntallTreff) break;
  }
}

const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 111.2 * Math.cos((a.lat * Math.PI) / 180));
// Samme sted kan være både «by» og «tettsted» med samme navn: vi beholder den viktigste typen (p > c > m).
const RANK = { by: 0, tettsted: 1, grend: 2 };
const seen = new Map<string, Omit<V, 'slug'>[]>();
const dedup: Omit<V, 'slug'>[] = [];
for (const v of [...raw].sort((a, b) => RANK[a.t] - RANK[b.t])) {
  const same = seen.get(v.n) ?? [];
  if (same.some((x) => x.k === v.k || km(x, v) < SAME_PLACE_KM)) continue;
  seen.set(v.n, [...same, v]);
  dedup.push(v);
}

// De 35 stedene med egen side og egne data beholder sin slug.
const fixed = new Map<string, string>();
for (const p of places) {
  const m = dedup.filter((v) => v.n === p.name && km(v, p) < (v.t === 'by' ? 25 : 12)).sort((a, b) => RANK[a.t] - RANK[b.t] || km(a, p) - km(b, p))[0];
  if (m) fixed.set(m.k, p.slug); else console.warn('ikke i Kartverket:', p.name);
}

// Slug for fylkessiden: navnet («vestland», «more-og-romsdal»); hvis det sammenfaller med en by (Oslo), «-fylke».
const citySet = new Set(places.map((p) => p.slug));
const countiesOut = counties.map((n) => { const s = slugify(n.n); return { k: n.k, n: n.n, slug: citySet.has(s) ? `${s}-fylke` : s }; });
const countySlugBy = new Map(countiesOut.map((n) => [n.k, slugify(n.n)]));

const prev = await Bun.file(OUT).json().catch(() => null);
const old = prev?.source === SOURCE ? new Map((prev.localities as V[]).map((v) => [v.k, v.slug])) : new Map<string, string>();
const RESERVED = new Set([
  'sol', 'maane', 'steder', 'fiske', 'klima', 'om-oss', 'vilkar', 'personvern', 'informasjonskapsler', 'nn', 'dev',
  'data', 'img', 'sitemap', '404', 'index', 'favicon', 'robots', 'manifest',
  ...countiesOut.map((n) => n.slug), ...places.map((p) => p.slug),
]);
const taken = new Set<string>([...fixed.values(), ...[...old.entries()].filter(([k]) => !fixed.has(k)).map(([, s]) => s)]);
const groups = new Map<string, Omit<V, 'slug'>[]>();
for (const v of dedup) { const s = slugify(v.n); groups.set(s, [...(groups.get(s) ?? []), v]); }
const muniSlug = (v: Omit<V, 'slug'>) => (v.muni ? slugify(muniBy.get(v.muni)!.n) : '');
const countySlug = (v: Omit<V, 'slug'>) => (v.county ? countySlugBy.get(v.county) ?? '' : '');

const localities: V[] = dedup.map((v) => {
  const keep = fixed.get(v.k) ?? old.get(v.k);
  if (keep) return { ...v, slug: keep };
  const base = slugify(v.n) || v.k;
  const g = groups.get(base) ?? [];
  // Navnet tilhører ett sted hvis det er det eneste; hvis det blant navnesøsknene er nøyaktig én by, tilhører det den.
  const sole = g.length === 1 || (v.t === 'by' && g.filter((x) => x.t === 'by').length === 1);
  // Kommune med samme navn som stedet (Aure kommune, Aure) gjentas ikke: da går vi rett til fylke.
  const pg = muniSlug(v) === base ? '' : muniSlug(v);
  const tries = [sole ? base : '', pg && `${base}-${pg}`, `${base}-${countySlug(v)}`, pg && `${base}-${pg}-${countySlug(v)}`, `${base}-${v.k}`]
    .filter((s) => s && !/-$/.test(s));
  const slug = tries.find((s) => !RESERVED.has(s) && !taken.has(s)) ?? `${base}-${v.k}`;
  taken.add(slug);
  return { ...v, slug };
});
localities.sort((a, b) => a.n.localeCompare(b.n, 'nb') || a.slug.localeCompare(b.slug));

await Bun.write(REGIONS, JSON.stringify({ source: SOURCE, counties: countiesOut, municipalities }));
await Bun.write(OUT, JSON.stringify({ source: SOURCE, fetched: new Date().toISOString().slice(0, 10), localities }));
const c = (t: string) => localities.filter((v) => v.t === t).length;
console.log(`${OUT}: ${localities.length} steder (by ${c('by')}, tettsted ${c('tettsted')}, grend/tettbebyggelse ${c('grend')}), kommuner ${municipalities.length}, fylker ${countiesOut.length}; med egen side ${fixed.size}`);

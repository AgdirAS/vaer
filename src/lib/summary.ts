// Været i Norge i ord for forsiden: for hele landet og hver av 5 landsdeler, nærmeste ~12 timer fra
// /data/summary.json (alle stedene, timer). Fungerer både i bygg (HTML) og i nettleser (oppdateres med ferske data;
// språk i nettleser tas med langOf(location)). Longyearbyen (Svalbard) er ikke med i sammendraget: været der er annerledes.
import { hourOf, icon, temp, type Summary } from './weather';
import type { Lang } from '../i18n';
import { kv } from '../i18n/home';
import { places, type RegionId } from '../data/places';

// Hvilke steder som hører til hver landsdel, står i stedsfilene (`region`); steder uten region er ikke med.
const REGION_META: { id: RegionId; name: string; short: string; loc: string }[] = [
  { id: 'ostlandet', name: 'Østlandet', short: 'Østlandet', loc: 'på Østlandet' },
  { id: 'sorlandet', name: 'Sørlandet', short: 'Sørlandet', loc: 'på Sørlandet' },
  { id: 'vestlandet', name: 'Vestlandet', short: 'Vestlandet', loc: 'på Vestlandet' },
  { id: 'trondelag', name: 'Trøndelag', short: 'Trøndelag', loc: 'i Trøndelag' },
  { id: 'nord-norge', name: 'Nord-Norge', short: 'Nord-Norge', loc: 'i Nord-Norge' },
];
export const REGIONS: { name: string; short: string; loc: string; slugs: string[] }[] =
  REGION_META.map(({ id, ...r }) => ({ ...r, slugs: places.filter((p) => p.region === id).map((p) => p.slug) }));
const MAINLAND = REGIONS.flatMap((r) => r.slugs);

type Cell = { t: number; s: string; p: number; w: number; night: boolean };

const base = (s: string) => s.replace(/_(day|night|polartwilight)$/, '');
const SKY: Record<string, number> = { clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3, fog: 3 };
type Sky = 'clear' | 'fair' | 'partly' | 'cloudy';
type Kind = 'snow' | 'sleet' | 'rain';

type Wx = {
  kind: Kind | ''; strength: 'light' | 'heavy' | ''; precip: string;
  lo: number; hi: number; nightLo: number | null; sky: Sky; fog: boolean; thunder: boolean; wind: number;
};

function analyse(cells: Cell[], L: Lang): Wx | null {
  if (!cells.length) return null;
  const w = kv(L);
  const ts = cells.map((c) => c.t);
  const nights = cells.filter((c) => c.night).map((c) => c.t);
  // Himmel: gjennomsnittlig skydekke etter symboler (nedbørstimer regnes som overskyet).
  const skyN = cells.reduce((a, c) => a + (SKY[base(c.s)] ?? 3), 0) / cells.length;
  const fog = cells.filter((c) => base(c.s) === 'fog').length / cells.length > 0.25;
  // Nedbør: hvilken type det er mest av, hvor utbredt (andel steder·timer) og hvor kraftig (mm per time når det regner).
  const wet = cells.filter((c) => /rain|sleet|snow/.test(c.s) || c.p >= 0.1);
  const share = wet.length / cells.length;
  const count = (re: RegExp) => wet.filter((c) => re.test(c.s)).length;
  const kinds = ([['snow', count(/snow/)], ['sleet', count(/sleet/)], ['rain', count(/rain/)]] as const).toSorted((a, b) => b[1] - a[1]);
  const top: Kind = kinds[0]![1] > 0 ? kinds[0]![0] : cells.some((c) => c.t <= 0.5) ? 'snow' : 'rain';
  const mm = wet.length ? wet.reduce((a, c) => a + c.p, 0) / wet.length : 0;
  let precip = '', kind: Wx['kind'] = '', strength: Wx['strength'] = '';
  if (share >= 0.08) {
    kind = top;
    strength = mm >= 2 ? 'heavy' : mm < 0.4 ? 'light' : '';
    precip = `${strength ? w[strength] : ''}${w.kind[kind]}${share < 0.35 ? w.some : share < 0.7 ? w.periods : ''}`;
  }
  return {
    kind, strength, precip,
    lo: Math.min(...ts), hi: Math.max(...ts),
    nightLo: nights.length ? Math.min(...nights) : null,
    sky: skyN < 0.7 ? 'clear' : skyN < 1.6 ? 'fair' : skyN < 2.5 ? 'partly' : 'cloudy',
    fog, thunder: cells.some((c) => c.s.includes('thunder')),
    wind: Math.max(...cells.map((c) => c.w)),
  };
}

const range = (lo: number, hi: number) => (Math.round(lo) === Math.round(hi) ? temp(lo) : `${temp(lo)}…${temp(hi)}`);

/** Setningsdeler: himmel, det som utheves (nedbør, torden, tåke), temperatur, tillegg (frost, vind). */
function bits(x: Wx, L: Lang) {
  const w = kv(L);
  const hl = [x.precip, x.thunder ? w.thunder : '', x.fog ? w.fog : ''].filter(Boolean).join(', ');
  const extra: string[] = [];
  // Nattefrost: under null om natten, men over på dagen; kuldegrader: under null hele tiden.
  if (x.hi <= 0) extra.push(w.frost);
  else if (x.nightLo != null && x.nightLo < -0.5) extra.push(w.nightFrost(temp(x.nightLo)));
  if (x.wind >= 14) extra.push(w.gale(Math.round(x.wind)));
  else if (x.wind >= 10) extra.push(w.fresh(Math.round(x.wind)));
  return { sky: w.sky[x.sky], hl, range: range(x.lo, x.hi), extra: extra.join(', ') };
}

function phrase(x: Wx, L: Lang): string {
  const b = bits(x, L);
  return [b.sky, b.hl, b.range, b.extra].filter(Boolean).join(', ');
}

/** met.no-symbol som beskriver perioden (til ikonet). */
function code(x: Wx, night: boolean): string {
  const dn = night ? '_night' : '_day';
  if (x.kind) {
    if (x.thunder) return `${x.kind}andthunder`;
    return x.strength === 'light' ? `light${x.kind}` : x.strength === 'heavy' ? `heavy${x.kind}` : x.kind;
  }
  if (x.fog) return 'fog';
  return x.sky === 'clear' ? `clearsky${dn}` : x.sky === 'fair' ? `fair${dn}` : x.sky === 'partly' ? `partlycloudy${dn}` : 'cloudy';
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Bits = ReturnType<typeof bits>;
export type WeatherSummary = {
  title: string; overall: string;
  /** For hele landet i deler (til utheving); null hvis for lite data. */
  lead: (Bits & { pre: string; code: string }) | null;
  regions: { name: string; short: string; text: string; range: string; desc: string; code: string }[];
  /** Knappetekst for å åpne landsdeler. */
  more: string;
};

export function weatherSummary(d: Summary, L: Lang = 'nb', now = new Date(), hours = 12): WeatherSummary | null {
  const w = kv(L);
  const start = new Date(d.start).valueOf();
  const i0 = Math.max(0, Math.floor((now.valueOf() - start) / 3600e3));
  const n = d.places[0]?.t.length ?? 0;
  if (i0 >= n) return null;
  const idx = Array.from({ length: Math.min(hours, n - i0) }, (_, k) => i0 + k);
  const cellsOf = (slugs: string[]) => d.places.filter((p) => slugs.includes(p.slug)).flatMap((p) =>
    idx.flatMap((i) => {
      const t = p.t[i], s = p.s[i];
      if (t == null || s == null) return [];
      const h = hourOf(new Date(start + i * 3600e3));
      return [{ t, s, p: p.p[i] ?? 0, w: p.w[i] ?? 0, night: h >= 21 || h < 7 }];
    }));
  const all = analyse(cellsOf(MAINLAND), L);
  if (!all) return null;
  const title = w.period(hourOf(now));
  // "I hele landet" bare hvis det er data for de fleste steder og i alle landsdeler samme nedbørstype (eller ingen
  // overalt) og samme himmel; ellers "i det meste av landet".
  const full = d.places.filter((p) => MAINLAND.includes(p.slug)).length >= Math.ceil(MAINLAND.length * 0.64); // 22 av 34
  const xs = REGIONS.map((r) => analyse(cellsOf(r.slugs), L)).filter((x): x is Wx => !!x);
  const same = xs.every((x) => x.kind === all.kind && x.sky === all.sky);
  const pre = `${title} ${same ? w.all : w.most}`;
  const overall = full ? `${pre}: ${phrase(all, L)}.` : `${title}:`;
  const h = hourOf(now), night = h >= 17 || h < 7;
  const lead = full ? { ...bits(all, L), pre, code: code(all, night) } : null;
  const regions = REGIONS.flatMap((r) => {
    const x = analyse(cellsOf(r.slugs), L);
    if (!x) return [];
    const b = bits(x, L);
    return [{ name: r.name, short: r.short, text: `${cap(r.loc)}: ${phrase(x, L)}.`, range: b.range, desc: `${cap([b.hl || b.sky, b.extra].filter(Boolean).join(', '))}.`, code: code(x, night) }];
  });
  return { title, overall, lead, regions, more: w.more };
}

// Landsdelsikoner (linjer, 28×16): skog og jorder, skjærgård med bølger, fjord mellom bratte fjell,
// åser med jorder, skarp fjellrygg med nordlys.
const GLYPH: Record<string, string> = {
  Østlandet: 'M5 14V5l-3 6h6l-3-6M12 14V3l-3.5 7h7L12 3M17 14c3-3 6-4 9-4',
  Sørlandet: 'M2 12c3-2.4 5 2.4 8 0s5-2.4 8 0 5 2.4 8 0M5 8.5c1.5-2.5 4-2.5 5.5 0M15 8.5c1-1.6 2.6-1.6 3.6 0M22 3.5a2 2 0 1 0 0.01 0',
  Vestlandet: 'M2 14 7 3l4 8M17 11l4-8 5 11M9 14c2-1.6 6-1.6 9 0',
  Trøndelag: 'M2 12c4-5 8-5 12-1s8-5 12-1M2 15h24M7 9.5V7M7 7l2 1',
  'Nord-Norge': 'M2 14l5-7 3 3 5-8 4 6 2-2 5 8M3 5c5-3 10 1 16-2s6 0 7 0',
};
const glyph = (n: string) => GLYPH[n] ? `<svg class="kv-g" viewBox="0 0 28 16" width="28" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${GLYPH[n]}"/></svg>` : '';

/** Blokk med HTML for forsiden (bygg og nettleser; teksten er vår egen, uten brukerinndata). */
export function weatherSummaryHtml(k: WeatherSummary): string {
  // Landsdeler sammenfoldet: knapp på slutten av setningen (under teksten) åpner dem (HomeMap.astro: klasse kv-open på containeren).
  const more = `<button type="button" class="kv-more" data-more aria-expanded="false" aria-controls="kv-reg">${k.more}<svg viewBox="0 0 12 8" width="14" height="10" aria-hidden="true"><path d="m1 1.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>`;
  const l = k.lead;
  const lead = l
    ? `<div class="kv-lead">${icon(l.code, 60, 'kv-ico')}<p class="kv-h"><span class="kv-l1">${l.pre}: ${l.sky},</span> <span class="kv-l2">${l.hl ? `<em>${l.hl}</em>, ` : ''}<span class="kv-t">${l.range}</span>${l.extra ? ',' : '.'}</span>${l.extra ? ` <span class="kv-x">${l.extra}.</span>` : ''}${k.regions.length ? more : ''}</p></div>`
    : `<p class="kv-h">${k.title}:</p>`;
  const regs = k.regions.map((r) => `<li><h3>${glyph(r.short)}${r.short}</h3><p class="kv-r">${icon(r.code, 34)}<b>${r.range}</b></p><p class="kv-d">${r.desc}</p></li>`).join('');
  return `${lead}${regs && !l ? more : ''}<div class="kv-regw"><ul class="kv-reg" id="kv-reg">${regs}</ul></div>`;
}

// Byens klima sammenlignet med de andre (src/data/climate.json, scripts/climate.ts; 35 norske byer): tabellrader
// med plassering i listen og setninger om hva byen utmerker seg med. Alt fra data, slik at hver bys tekst er unik og etterprøvbar.
import climate from '../data/climate.json';
import { places } from '../data/places';
import { km } from './localities';
import { HTML_LANG, href, type Lang } from '../i18n';
import { t as kt, type RowText } from '../i18n/climate';

export type CityClimate = (typeof climate.cities)[keyof typeof climate.cities];
type Key = keyof CityClimate;
const DATA = climate.cities as Record<string, CityClimate>;
export const CLIMATE_SOURCE = climate.source;
export const CLIMATE_YEARS = climate.periods.replace(/(\d{4})-\d\d-\d\d…(\d{4})-\d\d-\d\d/, '$1–$2');

const NEAR_SEA = 5; // km: nærmere regnes som "ved havet"
const TOP = 3; // utheves hvis byen er blant de tre øverste fra en av endene

// high/low: adjektiv for byen i listen fra toppen/bunnen; uten dem er raden bare i tabellen.
// slug: indikatorsiden /klima/<slug> (src/pages/climate/[metric].astro); color: stolpefarge i grafen
// (sign: kald under null, varm over). Tekster i src/i18n/climate.ts, tallene henter siden fra data.
export type BarColor = 'cold' | 'warm' | 'sign';
type K = keyof ReturnType<typeof kt>['rows'] & (Key | 'amp');
type Base = { k: K; u: string; slug: string; color: BarColor };
type Row = Base & RowText & { u: string };
const BASE: Base[] = [
  { k: 'jan', u: '°C', slug: 'januar-temperatur', color: 'sign' },
  { k: 'jul', u: '°C', slug: 'juli-temperatur', color: 'warm' },
  { k: 'amp', u: '°C', slug: 'kontinentalitet', color: 'warm' },
  { k: 'winterDays', u: '', slug: 'termisk-vinter', color: 'cold' },
  { k: 'summerDays', u: '', slug: 'termisk-sommer', color: 'warm' },
  { k: 'frostDays', u: '', slug: 'frostdogn', color: 'cold' },
  { k: 'hotDays', u: '', slug: 'varme-dager', color: 'warm' },
  { k: 'snowDays', u: '', slug: 'sno', color: 'cold' },
  { k: 'precip', u: 'mm', slug: 'nedbor', color: 'cold' },
  { k: 'wind', u: 'm/s', slug: 'vind', color: 'cold' },
  { k: 'gustDays', u: '', slug: 'vindkast', color: 'cold' },
  { k: 'clearDays', u: '', slug: 'klarvaer', color: 'warm' },
  { k: 'overcastDays', u: '', slug: 'overskyet', color: 'cold' },
  { k: 'solar', u: 'kWh/m²', slug: 'solenergi', color: 'warm' },
];
// Enhetene "dager"/"per år" står i teksten (avhenger av språk), °C, mm, m/s, kWh/m² ikke.
const rowsOf = (L: Lang): Row[] => BASE.map((b) => { const x = kt(L).rows[b.k]; return { ...b, ...x, u: x.u ?? b.u }; });
const ROWS_L: Record<Lang, Row[]> = { nb: rowsOf('nb'), nn: rowsOf('nn') };
const ROWS = ROWS_L.nb;
export type Metric = Row;
/** Indikatorer på bokmål; for andre språk metrics(L). Slug er lik på begge språk. */
export const METRICS: readonly Row[] = ROWS;
export const metrics = (L: Lang = 'nb'): readonly Row[] => ROWS_L[L];
export const metric = (slug: string, L: Lang = 'nb') => ROWS_L[L].find((r) => r.slug === slug);

const val = (slug: string, k: Row['k']) => { const d = DATA[slug]!; return k === 'amp' ? Math.round((d.jul - d.jan) * 10) / 10 : d[k]; };
export const fmt = (x: number, dec?: number) => (dec === undefined ? String(x) : x.toFixed(dec)).replace('-', '−').replace('.', ',');
// Temperatur og vind alltid med én desimal (−2,0, ikke −2), dager og mm hele.
const DECIMAL_UNITS = new Set(['°C', 'm/s']);
export const fmtR = (r: { u: string }, x: number) => fmt(x, DECIMAL_UNITS.has(r.u) ? 1 : undefined);
/** Hvor mange byer som er i klimadataene (til scripts/climate.ts er ferdig kan det være færre enn 35). */
export const CLIMATE_CITY_COUNT = Object.keys(DATA).length;
const placeOf = (slug: string) => places.find((p) => p.slug === slug)!;
const nameOf = (slug: string) => placeOf(slug).name;

// Plassering i listen fra største verdi (1 = største); like verdier får samme plass.
function rankOf(slug: string, k: Row['k']) {
  const x = val(slug, k);
  const all = Object.keys(DATA).map((s) => val(s, k));
  return { rank: all.filter((y) => y > x).length + 1, n: all.length, min: Math.min(...all), max: Math.max(...all) };
}

const extreme = (k: Row['k'], pick: (a: number, b: number) => boolean) =>
  Object.keys(DATA).reduce((best, s) => (pick(val(s, k), val(best, k)) ? s : best));

export const climateOf = (slug: string) => DATA[slug];

export function climateTable(slug: string, L: Lang = 'nb') {
  return ROWS_L[L].map((r) => {
    // Uten kolonner for laveste/høyeste by: de som er interessert åpner indikatorsiden (/klima/<metric>).
    const { rank, n } = rankOf(slug, r.k);
    return { n: r.n, href: href(L, `/klima/${r.slug}`), u: r.u, v: fmtR(r, val(slug, r.k)), rank, of: n };
  });
}

// "den mest vindfulle, den nest mildeste om vinteren og den tredje tørreste" — bare indikatorer der byen er blant de tre første/siste.
export function highlights(slug: string, L: Lang = 'nb'): string[] {
  const out: string[] = [], d = kt(L);
  if (!DATA[slug]) return out;
  for (const r of ROWS_L[L]) {
    const { rank, n } = rankOf(slug, r.k);
    if (r.high && rank <= TOP) { out.push(d.den + d.ord[rank - 1] + r.high); continue; }
    if (r.low && rank > n - TOP) { out.push(d.den + d.ord[n - rank] + r.low); }
  }
  return out;
}

export function thermalSeasons(slug: string) {
  const d = DATA[slug]!;
  const short = extreme('winterDays', (a, b) => a < b), long = extreme('winterDays', (a, b) => a > b);
  return { winter: d.winterDays, summer: d.summerDays, shortest: { n: placeOf(short).loc, d: DATA[short]!.winterDays }, longest: { n: placeOf(long).loc, d: DATA[long]!.winterDays } };
}

// Sjøsiden: stedene ved saltvann (`coast: true` i stedsfilen) pluss noen fjordpunkter, for avstanden til havet fra
// innlandsstedene (Hamar, Lillehammer, Gjøvik, Kongsberg, Røros). Presisjon noen km.
const COAST_POINTS: { lat: number; lon: number }[] = [
  ...places.filter((p) => p.coast).map((p) => ({ lat: p.lat, lon: p.lon })),
  // Drammensfjorden ved Svelvik, Holmestrand; Trondheimsfjorden ved Stjørdal, Orkanger.
  { lat: 59.61, lon: 10.41 }, { lat: 59.49, lon: 10.32 }, { lat: 63.47, lon: 10.92 }, { lat: 63.3, lon: 9.85 },
];

export function distanceToSea(p: { lat: number; lon: number }): number | null {
  const d = Math.min(...COAST_POINTS.map((k) => km(p, k)));
  return d < NEAR_SEA ? null : Math.round(d / 5) * 5;
}

// Alle byer med data etter indikator, fra største verdi (til graf og tabell).
export const ranking = (r: Row) =>
  Object.keys(DATA).map((slug) => ({ slug, name: nameOf(slug), loc: placeOf(slug).loc, v: val(slug, r.k) })).sort((a, b) => b.v - a.v);

// schema.org Dataset (Google Dataset Search): samme data som på siden i graf og tabell.
// `path` uten språkprefiks (/klima/...); url får den på språket L.
export const datasetLd = (path: string, name: string, description: string, variables: string[], L: Lang = 'nb') => ({
  '@type': 'Dataset',
  name, description,
  url: `https://vaer.agdir.no${href(L, path)}`,
  license: 'https://creativecommons.org/licenses/by/4.0/',
  isBasedOn: 'https://open-meteo.com/en/docs/historical-weather-api',
  creator: { '@type': 'Organization', name: 'vaer.agdir.no', url: 'https://vaer.agdir.no' },
  temporalCoverage: CLIMATE_YEARS.replace('–', '/'),
  spatialCoverage: { '@type': 'Place', name: kt(L).dataset },
  variableMeasured: variables,
  inLanguage: HTML_LANG[L],
});

// /klima.csv: samme tabell i norsk Excel-format (semikolon, komma som desimaltegn, BOM slik at UTF-8 gjenkjennes).
const CSV_SEP = ';';
const BOM = '﻿';
export function csv(L: Lang = 'nb'): string {
  const rows = ROWS_L[L];
  const head = [kt(L).csvCity, ...rows.map((r) => `${r.n} (${r.u})`)];
  const lines = Object.keys(DATA)
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'nb'))
    .map((slug) => [nameOf(slug), ...rows.map((r) => fmtR(r, val(slug, r.k)).replace('−', '-'))]);
  return BOM + [head, ...lines].map((l) => l.join(CSV_SEP)).join('\r\n') + '\r\n';
}

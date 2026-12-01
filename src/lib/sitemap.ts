// Sitemap-deler: /sitemap.xml er indeksen, hver gruppe i sin egen fil (Search Console viser indeksering per gruppe).
// Hver adresse på begge språk (nb i roten, nn under /nn) med xhtml:link hreflang (nb, nn, x-default = nb).
import { places, placesWith } from '../data/places';
import { counties, pageLocalities } from './localities';
import { METRICS } from './climate';
import { href, LANGS } from '../i18n';

// Alle kuraterte steder (src/data/places/, alle typer) er med, med undersidene typen gir (Place.pages).
// Øvrige Kartverket-byer (t: 'by'): sol og fiske i sitemap (byer søkes etter), tettsteder fiske nei.
const byer = () => pageLocalities.filter((v) => v.t === 'by' && !places.some((p) => p.slug === v.slug));

/** Felles sider (ikke per sted), på begge språk. scripts/pages.sh bruker listen til _routes.json.
 * @public */
export const SHARED_PAGES = ['/', '/sol', '/maane', '/fiske', '/klima', '/steder', '/om-oss', '/vilkar', '/personvern', '/informasjonskapsler'] as const;

export const GROUPS = {
  main: () => ['/', ...places.map((p) => `/${p.slug}`), '/sol', '/maane', '/fiske', ...placesWith('sol').map((p) => `/${p.slug}/sol`), ...placesWith('fiske').map((p) => `/${p.slug}/fiske`), ...placesWith('fiske').flatMap((p) => { const y = new Date().getFullYear(); return [y, y + 1].map((g) => `/${p.slug}/fiske/${g}`); }), ...byer().flatMap((v) => [`/${v.slug}/sol`, `/${v.slug}/fiske`]), '/klima', ...METRICS.map((r) => `/klima/${r.slug}`), '/steder', '/om-oss', '/vilkar', '/personvern', '/informasjonskapsler'],
  counties: () => counties.map((n) => `/${n.slug}`),
  localities: () => byer().map((v) => `/${v.slug}`),
} as const;
// Tettsteder og grender er ikke i sitemap og er noindex ([...locality].astro): Google kan kaste hele
// nettstedet ut av indeksen når tusenvis av malsider skiller seg bare på navnet. Fiskesidene deres er heller ikke i sitemap.
export type Group = keyof typeof GROUPS;

// lastmod bare for hovedsidene (bygges om hver time med nye data). For de andre er det ikke: "nå" på tusenvis av
// adresser i hvert bygg lærer Google å ignorere lastmod.
const DATED: Group[] = ['main'];
const lastmod = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const xml = (body: string) => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`, { headers: { 'content-type': 'application/xml; charset=utf-8' } });

export const urlset = (base: string, group: Group) => {
  const lm = DATED.includes(group) ? `<lastmod>${lastmod()}</lastmod>` : '';
  const url = (p: string) => {
    const alt = [...LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${base}${href(l, p)}"/>`), `<xhtml:link rel="alternate" hreflang="x-default" href="${base}${href('nb', p)}"/>`].join('');
    return LANGS.map((l) => `  <url><loc>${base}${href(l, p)}</loc>${lm}${alt}</url>`).join('\n');
  };
  return xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${GROUPS[group]().map(url).join('\n')}\n</urlset>`);
};

export const sitemapIndex = (base: string) =>
  xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(GROUPS).map((g) => `  <sitemap><loc>${base}/sitemap-${g}.xml</loc><lastmod>${lastmod()}</lastmod></sitemap>`).join('\n')}\n</sitemapindex>`);

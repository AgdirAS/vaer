// Strukturerte data (schema.org JSON-LD) og felles sidetekster.
// Språk etter `path`: for nn-sider gis stien med /nn foran (href(L, '/sol')), da er WebPage url, inLanguage og stiens
// (BreadcrumbList) lenker nn; `crumbs` kan gis uten språkprefiks.
import type { Spot } from '../data/places';
import { href, langOf, type Lang } from '../i18n';
import { t } from '../i18n/common';
import { SELSKAP } from './contact';
import { HOST, SITE } from './site';

export { SITE };
const publisher = { '@type': 'Organization', '@id': `${SITE}/#org`, name: SELSKAP.navn, url: `${SITE}/`, identifier: SELSKAP.orgnr.replace(/\s/g, ''), address: { '@type': 'PostalAddress', streetAddress: SELSKAP.gate, postalCode: SELSKAP.postnr, addressLocality: SELSKAP.poststed, addressCountry: 'NO' } };
const SITE_ID = `${SITE}/#site`;
const COUNTRY = { nb: 'Norge', nn: 'Noreg' } as const;

/** WebSite med nettstedsnavnet på sidens språk. */
export const websiteLd = (L: Lang) => ({ '@type': 'WebSite', '@id': SITE_ID, name: t(L).siteName, alternateName: HOST, url: `${SITE}/`, inLanguage: ['nb', 'nn'], publisher });

export const placeLd = (p: Spot, L: Lang) => ({
  '@type': 'Place',
  '@id': `${SITE}/${p.slug}#sted`,
  name: p.name,
  geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lon },
  containedInPlace: { '@type': 'Country', name: COUNTRY[L] },
});

/** Side + sti (vaer.agdir.no › …). `crumbs` uten forsiden, den siste er denne siden. */
export function pageLd(path: string, name: string, description: string, crumbs: [string, string][], about?: Record<string, unknown>) {
  const L = langOf(path);
  const url = `${SITE}${href(L, path)}`;
  return [
    { '@type': 'WebPage', '@id': url, url, name, description, inLanguage: L, isPartOf: { '@id': SITE_ID }, publisher: { '@id': publisher['@id'] }, ...(about ? { about } : {}) },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [[t(L).siteName, '/'], ...crumbs].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `${SITE}${href(L, u)}` })),
    },
  ];
}

/** Bygd/by med kommune og fylke som `containedInPlace`-kjede. */
export function localityLd(v: { slug: string; n: string; lat: number; lon: number }, muniName: string | undefined, countyName: string | undefined, L: Lang) {
  const country = { '@type': 'Country', name: COUNTRY[L] };
  const county = countyName ? { '@type': 'AdministrativeArea', name: countyName, containedInPlace: country } : null;
  const municipality = muniName ? { '@type': 'AdministrativeArea', name: muniName, containedInPlace: county ?? country } : null;
  return {
    '@type': 'Place',
    '@id': `${SITE}/${v.slug}#sted`,
    name: v.n,
    geo: { '@type': 'GeoCoordinates', latitude: v.lat, longitude: v.lon },
    containedInPlace: municipality ?? county ?? country,
  };
}

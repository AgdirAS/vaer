// Alle bosatte steder (src/data/localities.json fra scripts/localities.ts, Kartverket-data): navn, "i/på X",
// kommune / fylke, naboer og nærmeste by med egne værdata. KUN ved bygg (statiske sider, sitemap, /steder.json) og i tester:
// workeren skal aldri importere denne filen (da kommer hele listen inn i _worker.js); den bruker src/lib/localities-edge.ts.
// Det som ikke trenger listen, ligger i src/lib/locality-base.ts og eksporteres videre herfra.
import data from '../data/localities.json';
import type { Place } from '../data/places';
import * as base from './locality-base';
import { km, placeSlugs, type Locality } from './locality-base';

export * from './locality-base';

export const localities = data.localities as Locality[];

export const parseLocalityPath = (param: string | undefined) => base.parseLocalityPath(localities, param);

/** Kartverket-stedet til et kuratert sted. Finnes det ikke der (fjell, skisenter, nasjonalpark …), lages et med
 *  kommune og fylke fra nærmeste Kartverket-sted, så siden kan vise naboer og «i X kommune». */
export function localityOfPlace(p: Place): Locality {
  const v = base.localityBySlug(localities, p.slug);
  if (v) return v;
  let near = localities[0]!, d = Infinity;
  for (const x of localities) { const k = km(p, x); if (k < d) { d = k; near = x; } }
  return { k: `place:${p.slug}`, n: p.name, slug: p.slug, t: p.kind === 'by' ? 'by' : 'tettsted', muni: near.muni, county: near.county, lat: p.lat, lon: p.lon };
}
/** For bygdesider: alle steder som ikke har sin egen fulle side. */
export const pageLocalities = localities.filter((v) => !placeSlugs.has(v.slug));

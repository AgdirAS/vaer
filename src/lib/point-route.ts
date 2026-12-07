// Felles for punktsidene på begge språk (src/pages/{sted,adresse,punkt}/… og nn/…): hva adressen peker på.
// Et stedsnavn vi allerede har som bygd, sendes til bygdesiden (301); punkter utenfor Norge og ukjente navn gir 404.
import type { AstroGlobal } from 'astro';
import { addressById, placeByNumber, pointAt } from './geo-edge';
import { parsePointPath, type Point } from './kartverket';
import { pointId, pointPlace } from './grid-cells';
import { slugOfStedsnummer } from './locality-base';
import { edgeLocalities } from './localities-edge';
import { waitUntilOf } from './site';
import { href, langOf } from '../i18n';

const inNorway = (p: { lat: number; lon: number }) => !!pointPlace(pointId(p.lat, p.lon));

/** Punktet for siden, en Response (404 eller 301) som siden skal returnere. Setter noindex og nettleserbuffer. */
export async function pointFor(Astro: AstroGlobal, kind: Point['kind']): Promise<Point | Response> {
  const wu = waitUntilOf(Astro.locals), { params } = Astro;
  let p: Point | null = null;
  if (kind === 'sted') {
    const raw = String(params.nr ?? '');
    if (!/^[1-9]\d{0,8}$/.test(raw)) return new Response(null, { status: 404 });
    const slug = slugOfStedsnummer(await edgeLocalities(), raw);
    if (slug) return Astro.redirect(href(langOf(Astro.url), `/${slug}`), 301);
    p = await placeByNumber(Number(raw), wu);
  } else if (kind === 'adresse') {
    p = await addressById(String(params.id ?? ''), wu);
  } else {
    const c = parsePointPath(String(params.lat ?? ''), String(params.lon ?? ''));
    p = c && inNorway(c) ? await pointAt(c.lat, c.lon, wu) : null;
  }
  if (!p || !inNorway(p)) return new Response(null, { status: 404 });
  try {
    Astro.response.headers.set('X-Robots-Tag', 'noindex, follow');
    Astro.response.headers.set('Cache-Control', 'public, max-age=300');
  } catch { /* allerede sendt */ }
  return p;
}

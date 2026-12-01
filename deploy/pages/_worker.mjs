// Cloudflare Pages _worker.js (advanced mode): scripts/pages.sh legger den i dist/client/_worker.js/index.js ved siden av
// Astro-serverkoden (dist/server). Én portvakt for alt som er dynamisk:
//  - /data/*: vær fra met.no (Astro src/pages/data/[name].ts, egen hurtigbuffer i src/lib/data-edge.ts);
//  - alt annet først som statisk (byer, fylker, sol, fiske ... på begge språk; _headers og _redirects håndteres av ASSETS);
//  - hvis den statiske siden mangler (404), rendrer Astro ved behov: bygder /<sted> og /<sted>/fiske (src/pages/[...locality].astro),
//    nynorsk /nn/<sted> og /nn/<sted>/fiske (src/pages/nn/[...locality].astro). Statiske /nn-sider som /nn/oslo er STATISKE,
//    så de går til ASSETS på samme måte som bokmål.
//    Ferdig HTML lagres der i kantens hurtigbuffer (Cache API, separat i hvert datasenter): ferskt til HTML_TTL (HIT), deretter til
//    STALE_TTL stale-while-revalidate (STALE: gammel straks, ny i bakgrunnen), slik at bare det aller første besøket er tregt.
//    Nettleseren får max-age=300.
// _routes.json (scripts/pages.sh) utelater byer, bilder og noen /nn-sider, slik at de aldri kaller denne koden (grense på
// 100 regler: de øvrige statiske /nn-sidene går gjennom denne koden, som straks sender dem videre til ASSETS).
// STATIC_PAGES: stiene til alle .html-sider fra bygget (scripts/pages.sh). Vi spør ikke ASSETS for stedsstier: når mappen <sted>/ finnes
// ved siden av, kan Pages svare på /<sted> med en gammel statisk side (s-maxage=604800, uten våre headere), og sonens
// hurtigbuffer kan holde på den selv etter purge.
import astro from './entry.mjs';
import STATIC_PAGES from './static-pages.mjs';
import BUILD from './build-id.mjs';

const HTML_TTL = 3600, STALE_TTL = 86400;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/data/')) return astro.fetch(request, env, ctx);

    const p = url.pathname;
    const isLocality = !p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p) && !STATIC_PAGES.has(p);
    if (!isLocality || (request.method !== 'GET' && request.method !== 'HEAD')) {
      const asset = await env.ASSETS.fetch(request);
      if (asset.status !== 404 || (request.method !== 'GET' && request.method !== 'HEAD')) return asset;
    }

    // Ved behov: hurtigbuffer etter sti (uten ?s= osv., innholdet avhenger ikke av dem) og bygg: etter en publisering
    // (ny kode, nye bilder) gis aldri sider fra forrige bygg.
    const cache = caches.default;
    const key = new Request(`${url.origin}${url.pathname}?b=${BUILD}`);
    const origin = new Request(`${url.origin}${url.pathname}`);
    const render = async () => {
      const res = await astro.fetch(new Request(origin, request), env, ctx);
      if (res.status !== 200) return res;
      const stored = new Response(res.body, res);
      stored.headers.set('Cache-Control', `public, max-age=${STALE_TTL}`);
      stored.headers.set('X-Gen', String(Date.now()));
      ctx.waitUntil(cache.put(key, stored.clone()));
      return stored;
    };

    const hit = await cache.match(key);
    if (hit) {
      const age = Date.now() - Number(hit.headers.get('X-Gen') ?? 0);
      if (age < HTML_TTL * 1e3) return withHeaders(hit, 'HIT', url);
      if (age < STALE_TTL * 1e3) {
        ctx.waitUntil(render().catch(() => {}));
        return withHeaders(hit, 'STALE', url);
      }
    }
    const res = await render();
    if (res.status === 200) return withHeaders(res, 'MISS', url);
    // Omdirigering fra siden selv (f.eks. /sted/<nr> for en bygd vi har → /<bygd>): sendes videre som den er.
    if (res.status >= 301 && res.status <= 308) return res;
    // Ikke en bygd: _redirects og 404.html håndteres av ASSETS.
    return isLocality ? env.ASSETS.fetch(request) : res;
  },
};

// Kort hurtigbuffer for nettleseren (5 min), som for statiske sider; sikkerhetsheadere som i _headers.
function withHeaders(res, state, url) {
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'public, max-age=300');
  out.headers.set('X-Vaer-Cache', state);
  out.headers.set('Strict-Transport-Security', 'max-age=31536000');
  out.headers.set('X-Content-Type-Options', 'nosniff');
  out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  out.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  out.headers.set('Content-Security-Policy', "frame-ancestors 'self'; base-uri 'self'; object-src 'none'");
  if (url.hostname.endsWith('.pages.dev')) out.headers.set('X-Robots-Tag', 'noindex');
  return out;
}

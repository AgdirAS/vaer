# Astro-free rebuild of vaer.agdir.no: design

Status: draft for owner review (2026-12-07). Builds on branch `worker-localities-asset`.

## Why

The Cloudflare Pages worker is 1.1 MB (1.8 MB before the locality data was moved out) because it bundles the
Astro runtime (~490 KB) and every page component to server-render ~4,700 locality pages on demand. On the Free
plan (10 ms CPU per request) this caused ~21,000 `exceededResources` errors from 1 to 5 Dec 2026. The browser
already draws all weather from `/data/*`; server rendering only adds the first paint and SEO text. On the browser
side a locality page ships ~300 KB of code and markup (77 KB of CSS for one page) against a ~100 KB landscape image.

## Goals

1. Remove Astro completely (build and worker). No runtime framework in the browser or the worker.
2. Worker = router + `/data` proxy + edge cache. Target: bundle < 100 KB, p99 CPU per page request < 5 ms.
3. Pages look the same as today: verified by pixel comparison (see Verification).
4. Search visibility where it matters: the 35 curated cities and the 76 non-curated Kartverket towns (`t: 'by'`)
   are static HTML with real, unique content. The other ~4,600 places stay `noindex, follow`.
5. Hashed static assets (CSS, JS, images, fonts) cached for a year; HTML short-lived.

## Non-goals

- Visual redesign. Same look, same features, same URLs, same nb/nn split.
- CSS/JS size diet beyond what falls out of the rewrite (separate follow-up, with a size budget).
- Indexing the ~4,600 small places (near-duplicate template pages would not be indexed and could hurt the site).
- Live weather in the HTML of prebuilt pages beyond what the hourly build already puts there today.

## Decisions (agreed with the owner)

| Topic | Decision |
|---|---|
| Scope | Drop Astro entirely; one cut-over ("big bang"). |
| Templates | Typed JSX rendered to strings by a small in-repo `jsx()` runtime (auto-escaping, typed props). No framework dependency. |
| CSS | Vanilla CSS: design tokens as custom properties, cascade layers, native nesting; one site sheet plus small per-page-type sheets. |
| Client JS | Existing framework-free TS (`src/lib/weather-page/`, `src/lib/landscape/` …) bundled with `Bun.build`. |
| Small places (~4,600) | One prebuilt shell per page type; the browser fills everything. Worker does no HTML rewriting. |
| Towns (76 `by` localities) | Prebuilt static pages: nb + nn × weather page + `/fiske` = 304 files. |
| Town content | Generated once by Claude Haiku 5.5 from Wikipedia, stored in the repo, reviewed by the owner. |
| Release | Nothing is pushed or deployed until pixel comparison passes and the owner approves. |

## Architecture

### Build (`bun scripts/build.ts`)

Replaces `astro build` + `scripts/pages.sh`. Steps:

1. **Assets:** copy `public/`; hash and copy images (place and scene AVIF/WebP, OG images stay unhashed under
   `/img/og/`), fonts; produce a manifest `{ sourcePath → /_astro/<name>.<hash>.<ext> }` used by templates and by
   `place-images.ts` (today Vite's `import.meta.glob` does this).
2. **Client bundles:** `Bun.build` with code splitting for the browser entry points (weather page, search, fishing
   calendar, measurements, share, header, county map …), minified, hashed.
3. **CSS:** concatenate `src/styles/` (tokens, base, components, per-page-type sheets) per page type, minify,
   hash. Each page links the site sheet plus its page-type sheet.
4. **Pages:** render every static route to `dist/client/**.html` (`build.format: 'file'` equivalent:
   `/oslo` → `oslo.html`), nb and nn, from the same data and route list as today (cities, counties, `/sol`,
   `/maane`, `/fiske`, fishing calendar, `/klima` + metrics, `/steder`, legal pages, 404, sitemaps,
   `steder.json`, `steder-alle.json`, `klima.csv`).
5. **Towns:** render the 76 towns (nb + nn, page + `/fiske`) with build-time data from `.data/` as the cities do.
6. **Shells:** render one shell per on-demand page type and language into `dist/client/_shell/`:
   `locality`, `locality-fishing`, `point` (× nb, nn). Shells contain the full page chrome, landscape container and
   empty slots marked with `data-fill="…"`.
7. **Worker:** `Bun.build` of `src/worker/index.ts` → `dist/client/_worker.js` (single file).
8. **Routing files:** `_routes.json` (as today: include `/*`, exclude assets and as many static pages as the
   100-rule limit allows, so most static requests never reach the worker), `_headers` (immutable for `/_astro/*`, `/img/*` hashed; `max-age=300` for HTML), `_redirects`.
9. **Checks:** fail the build if a template references a missing asset, if an nn string is missing (TS types, as
   today), or if the worker bundle exceeds 100 KB.

Dev: `bun scripts/build.ts --watch` (incremental: re-render touched page types) and
`wrangler pages dev dist/client` for the real runtime. `/dev` (desktop + phone frame) and the horizon editor keep
working as dev-only pages served by a small dev-only Bun server.

### Templates

- `src/jsx/runtime.ts`: `jsx`, `jsxs`, `Fragment` returning an `Html` string wrapper; text children and attribute
  values are escaped; `raw()` for trusted HTML (JSON-LD, inline SVG from build data). tsconfig `jsx: react-jsx`,
  `jsxImportSource` pointing at it.
- Each `.astro` component becomes a `.tsx` function `(props) => Html` in `src/views/`. Scoped CSS moves into
  `src/styles/` under the component's class prefix (no generated `data-astro-cid-*` attributes).
- Pages are route modules in `src/routes/` exporting `paths(): {path, props}[]` and `render(props, L)`; the build
  iterates them. nn routes reuse the nb module with `L = 'nn'` instead of wrapper files.

### Worker (`src/worker/`)

Order of checks per request:

1. `/data/*`: the existing handlers (`data-edge`, `nowcast-edge`, `sea-edge`, `nve-edge`, `kp-edge`,
   `alerts-edge`, `nibio-edge`, `geo-edge` search) moved off Astro's `APIRoute` to plain
   `(request, env, ctx) => Response`, keeping `swr` edge caching. New: `/data/locality/<slug>.json`.
2. On-demand pages, matched by pattern (no rendering):
   - `/<slug>`, `/<slug>/fiske`, `/nn/…`: if the slug is a small place (in the locality list, loaded once per
     isolate from `/steder-alle.json` via `src/lib/localities-edge.ts`, and neither a curated place nor one of the
     76 towns), serve the matching shell with `X-Robots-Tag: noindex, follow`. Otherwise fall through to ASSETS,
     which serves the static page (city, county, town) or `404.html`.
   - `/sted/<nr>`: 301 to `/<slug>` if the stedsnummer is a known locality, else the point shell.
   - `/adresse/<id>`, `/punkt/<lat>/<lon>`: validate syntax and that the point is inside Norway (pure functions,
     unchanged), then serve the point shell. Kartverket lookups move to the browser via `/data`.
3. Everything else: `env.ASSETS.fetch(request)`.

Shell responses are served from ASSETS directly (they are static), so the worker never builds HTML and needs no
HTML cache or build ID. The hourly-deploy cache flush disappears.

### Browser rendering of shells

A shell is the page chrome (`Base` + header) with an empty `<main data-shell="locality|locality-fishing|point">`.
`src/client/shell.ts` renders the page body in the browser with **the same JSX views** the build uses (the string
renderer in `src/jsx/` is plain TS with built-in escaping, so it runs in both places). This guarantees the same
markup as a prebuilt page, which is what the pixel comparison checks. Flow:

1. Read the URL; fetch in parallel the place document and the forecast:
   - `/data/locality/<slug>.json` (worker, edge-cached a week): `{ v, neighbours, siblings, sea }` computed by
     `locality-base.ts` helpers (the full locality list never reaches the browser);
   - `/data/point/<kind>/<id>.json` (worker, edge-cached, wraps the existing `geo-edge` lookups):
     `{ point, alt, near, nearKm, neighbours, siblings }`;
   - then `/data/<cell|pointId>.json` as today.
2. Build the same props the server-side page built (title, crumbs, scene, `Spot`, …) with the same pure functions,
   render the body view into `<main>`, set `document.title`, meta description and canonical, then call
   `initWeatherPage` (or the fishing page init) as today.

Sun times are computed in the browser from the frozen-or-real clock, as on any page.

### Town content (Claude Haiku 5.5)

One-off script `scripts/town-texts.ts`, run by hand, output committed as `src/data/towns/<slug>.ts`
(`{ about: {nb, nn}, fishing: {nb, nn} | null, sources: string[] }`), the same pattern as `about` for curated
places.

1. **Match:** for each of the 76 towns find the Wikidata item for the *town* (not the municipality): Wikidata
   geosearch within 5 km of the Kartverket point, instance of town / urban area / village, label matching the
   Kartverket name. Unmatched or ambiguous towns are listed for the owner and fall back to the municipality
   article, labelled as such.
2. **Fetch:** plain-text extracts of the nb and nn Wikipedia articles (`action=query&prop=extracts&explaintext`)
   for the town and its municipality, with an identifying User-Agent. No other sources (municipality websites
   vary too much to parse reliably).
3. **Generate:** `claude-haiku-5-5` via `@anthropic-ai/sdk` (dev dependency), Message Batches API (half price),
   structured output (`output_config.format`, JSON schema) with: `about_nb`, `about_nn` (120–200 words each:
   location, landscape, sea/fjord/lake, climate-relevant geography, what the place is known for), `fishing_nb`,
   `fishing_nn` (only waters named in the source; `null` if none), and `facts` (each a short verbatim quote from the
   source backing a claim). System prompt: write only from the provided text, real nynorsk, no superlatives or
   tourist-brochure tone, no facts that are not in the source.
4. **Verify (script):** every `facts` quote must occur verbatim in the fetched source; numbers in the texts must
   appear in the source; otherwise the town is regenerated once and then flagged. Owner reviews the generated
   files as a normal git diff before they are used.
5. **Attribution:** texts derived from Wikipedia are CC BY-SA 4.0: pages show «Kilde: Wikipedia (CC BY-SA 4.0)»
   with a link; NOTICE.md lists it.

Cost estimate: 76 towns × ~6k input + ~1.5k output tokens at batch prices ≈ well under $0.10. The script prints
the token estimate and asks for confirmation before submitting the batch.

The texts appear on the town page (below the landscape, in the place-info section) and on its `/fiske` page.
Curated cities keep their existing hand-written `about`.

## Error handling

- Locality list fails to load in the worker (ASSETS error): on-demand page requests return 503 with
  `Retry-After: 30`; `/data` routes that do not need the list keep working. The load promise is reset so the next
  request retries.
- `/data/locality` or `/data/point` fails in the browser: the shell shows the existing «ingen data» state with the
  place name from the URL slug; the weather still loads from `/data/<cell>.json` when the cell is derivable.
- Unknown slug: the worker falls through to ASSETS, which serves `404.html` with status 404 (as today).
- Town text missing for a town: the page renders without the text block (build warns, does not fail).

## Verification (before anything is pushed)

1. Existing unit tests move over (`bun test`); routing tests target the worker's pure route matcher; new tests for
   the `jsx()` runtime (escaping) and the shell filler (with a DOM shim).
2. **Pixel comparison, per page type, not per page.** Run the current production build (from `main`) and the new
   build side by side under `wrangler pages dev`. Playwright (dev dependency) with: frozen clock
   (`page.clock`), all `/data/*` requests answered from recorded fixtures (`tests/fixtures/pixel/`), `?t=` pinned,
   landscape animation stopped (`?fps=` / paused clock), fonts loaded before capture. pixelmatch on full-page
   screenshots.
   - Page types (one representative URL each): home, city, city `/sol`, city `/fiske`, fishing calendar, `/fiske`,
     `/sol`, `/maane`, `/klima`, climate metric, `/steder`, county, town (old SSR page vs new static page, town text
     block masked), town `/fiske`, small locality (old SSR vs new shell), small locality `/fiske`, `/sted`,
     `/adresse`, `/punkt`, legal page, 404.
   - Each in nb and nn, at three viewports: phone 390×844, tablet 820×1180, desktop 1440×900 ("levels" read as
     viewport sizes; adjust if the owner meant something else).
   - Pass: ≤ 0.1 % differing pixels per screenshot (anti-aliasing tolerance). Failures produce a diff image set
     for review.
3. Worker checks: bundle size < 100 KB; local CPU profile of 1,000 mixed requests with p99 < 5 ms.
4. SEO check: town and city pages contain title, description, h1, canonical, JSON-LD and the town text in the raw
   HTML (curl, no JS); shells contain `noindex`.

Only after all of this passes does the owner decide on push/deploy.

## Migration notes

- `astro`, `@astrojs/cloudflare`, `@astrojs/check` are removed; `tsc --noEmit` replaces `astro check`
  (`noUnusedLocals`/`Parameters` stay on). knip config updated for the new entry points.
- CI (`ci.yml`, `deploy.yml`) switches to `bun scripts/build.ts`; the hourly deploy stays (it refreshes build-time
  weather on static pages) and becomes cheaper because the worker no longer flushes caches.
- CLAUDE.md, README.md, CONTRIBUTING.md and the project skills (`ny-side`, `ny-sted`, `kjor-lokalt`) are updated
  in the same change.

## Open questions for the owner

1. "All levels" in the pixel comparison: read as phone/tablet/desktop viewports. Correct?
2. Should the town texts also go on the 34 `by` towns that are already curated cities, or do those keep only their
   hand-written `about`? (Spec: keep only the hand-written text.)

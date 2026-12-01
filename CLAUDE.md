# CLAUDE.md

Guidance for Claude Code when working in this repository.

# Været fra Agdir (vaer.agdir.no)

Norwegian weather as a living landscape: real sun and moon from coordinates (including polar night and midnight sun in the north), clouds, precipitation, fog, windsock, grass, a 48 h and day slider. 35 curated places with their own page (one folder each in `src/data/places/<slug>/`), ~4,700 places from Kartverket rendered on demand, and `/` is a map (text on the left, Norway relief map on the right, Svalbard as an inset).

- Owner: **Agdir Drift AS** (org.nr. 921 893 639, Arendal; `src/lib/contact.ts`). Contact hei@agdir.no.
- Repo: `AgdirAS/vaer`, public. Code is MIT; images, texts and the Agdir name are not (see LICENSE, NOTICE.md).
- Logo: the Agdir mark (two triangles from agdir.no) + "Været" with a small orange "fra Agdir" (nn "frå Agdir") under it (`src/components/Header.astro`); footer "Et produkt fra Agdir" (`src/components/Agdir.astro`).
- Site name: `siteName` in `src/i18n/common.ts` ("Været fra Agdir" / "Været frå Agdir"). `Base.astro` appends " · <siteName>" to every <title> and og:title, so pages pass only their own part; never hard-code the suffix.

## Language rules (strict)
- Reply to the owner in English.
- **File names, exported identifiers and data keys: English** (local variables and i18n keys may use Norwegian domain words; URLs stay Norwegian). Comments, commit messages, PR text and contributor docs (CONTRIBUTING.md, scripts/README.md, skills): Norwegian bokmål. README.md and this file: English. UI: Norwegian only (bokmål + nynorsk).
- No other languages anywhere in the repo (code, data, file names, docs, commits).
- Commits and PRs: no `Co-Authored-By` or other Claude attribution lines.

## Bokmål (nb) and nynorsk (nn)
- nb at the root (`/oslo`), nn under `/nn/` (`/nn/oslo`); same paths in both. `src/i18n/index.ts`: `langOf(Astro.url | location)`, `href(L, path)`, `dict(nb, nn)`, `tx(L, nb, nn)`, `INTL[L]`.
- nn pages are thin files in `src/pages/nn/**` that import the nb page as a component (Astro's i18n fallback rewrite does not work in a static build). Every new page needs an nn wrapper too (skill `ny-side`).
- Texts by area in `src/i18n/*.ts` (weather = city page, home, places, sky, sun, fishing, climate, measurements, common). The nn type equals the nb type, so a missing nynorsk string is an `astro check` error. Nynorsk must be real nynorsk (ikkje, vêret, i morgon, kjem…).
- Language switch `src/components/LanguageSwitch.astro` (PageLayout footer and the city page credit line); no cookies, no redirects.

## Commands
```bash
bun install
bun dev            # http://localhost:4331 (/dev shows desktop + phone; ?solo without the frame). Data: bun run weather → .data/*.json
bun run build      # astro check + dist/
bun run data       # this hour's data from vaer.agdir.no/data → .data/ (no met.no requests)
bun run check      # astro check (types + missing nynorsk strings); noUnusedLocals/Parameters on
bun test           # tests/ (time zones, sun/moon, met.no parsing, routing, edge cache, fishing rules)
bun run lint       # knip: unused files, exports, dependencies (knip.json)
bun run verify     # check + test + lint, same as CI (.github/workflows/ci.yml)
bun run deploy     # data + build + scripts/pages.sh + wrangler pages deploy (project ${PAGES_PROJECT:-agdir-vaer})
```
Local production check: `bun run build && bash scripts/pages.sh && cd dist && ../node_modules/.bin/wrangler pages dev client` (skill `kjor-lokalt`).

## Architecture
Astro static build (`output: 'static'`, `build.format: 'file'`, `trailingSlash: 'never'`) with `@astrojs/cloudflare`. Only localities (`src/pages/[...locality].astro`: `/<sted>`, `/<sted>/fiske`, plus the nn wrapper) and `/data` render on demand. `scripts/pages.sh` assembles `_worker.js`, `_routes.json` (100-rule limit: shared pages in both languages are excluded first, then as many cities as fit; the worker serves the remaining static pages from ASSETS) and `wrangler.toml`. Worker cache header `X-Vaer-Cache: HIT|STALE|MISS`.

- **Places (curated):** one folder per place, `src/data/places/<slug>/` (folder name = slug = URL): `index.ts` exports `place: PlaceData` (name, loc, lat, lon, `kind`, optional region/zone/coast/map/side/image/seasons/horizon/pages), optional `about` (nb + nn) and `poster` (image prompt), plus landscape images `<season>-day|night[-960].webp`. Loaded automatically by `src/data/places.ts` (`import.meta.glob` in Vite; `Bun.Glob` in scripts, since Bun has no import.meta.glob). Only `place` reaches the browser; `about`/`poster` via `src/data/place-texts.ts` (build only), images via `src/data/place-images.ts` (hashed `/_astro/` URLs). `kind`: by, tettsted, fjell, øy, hytteområde, skisenter, nasjonalpark; it sets sub-pages (`PAGES_BY_KIND`: mountains/ski/national parks get `/sol` but no `/fiske`). All curated places are in the sitemap and indexable; places not in Kartverket get municipality/county from the nearest locality (`localityOfPlace`). `cities` = places with kind 'by' (nearest-city forecast for localities). How-to: CONTRIBUTING.md, skill `ny-sted`.
- **Naming:** `places` / `Place` (`src/data/places.ts`) = the curated places; `Spot` = the minimum (slug, name, loc, lat, lon) shared with localities and grid cells. `localities` / `Locality` (`src/lib/localities.ts`, `src/data/localities.json`) = the ~4,700 Kartverket places, with `counties` and `municipalities`; `t` is `'by' | 'tettsted' | 'grend'`.
- **Shared modules:** `src/lib/site.ts` (`SITE`, `HOST`, `UA`, `waitUntilOf`; the only place the domain lives in code), `src/lib/sky/time.ts` (Oslo time, `dayKey`, `osloDay`, `crossings`, `peak`; all rise/set and twilight use it), `src/lib/edge-cache.ts` (`swr`: stale-while-revalidate for `/data` and `/data/nibio`). Language `L` is a required parameter everywhere (never default to 'nb').
- **Landscape:** `src/components/Landscape.astro` + `src/lib/landscape/` (`index.ts` core with one canvas and one rAF; sky, clouds, precipitation, lightning, fog, grass, sock modules). Places without their own image get a shared scene (`src/data/scenes.ts`: kyst, fjord, arktis, innland, fjell, vidde, oy; images in `src/data/scenes/<id>/`), chosen by `sceneFor` in `src/lib/scenes.ts` from kind, met.no grid altitude, latitude and whether the place is by the sea (`src/data/locality-sea.json` from `bun scripts/locality-sea.ts <ne_10m_coastline.geojson>`); without scene images, a hill silhouette. Season by month (`src/lib/seasons.ts`: Dec–Feb winter etc., or the place's own `seasons`), falling back to the nearest season that has an image. Horizon height per image as `horizon` in the place's `index.ts` (editor at `/dev/horizons` in dev writes it; oslo, arendal, tromso, bergen not tuned yet, issue #5).
- **City page:** `src/components/WeatherPage.astro` (layout) with child components `WeatherTimePanel`, `WeatherNow`, `WeatherStats`, `WeatherDayDialog` (each with its scoped CSS); browser logic in `src/lib/weather-page/` (`initWeatherPage`). Also `PlaceInfo.astro`, `LocalityInfo.astro`, `CountyPage.astro`). Titles via `src/lib/localities.ts` ("Været i X"; "på" only where a city's `loc` says so). Search `/steder.json` with æ/ø/å equivalence (`src/lib/search.ts`).
- **Localities:** `bun scripts/localities.ts` (rarely) → `src/data/localities.json` from Kartverket kommuneinfo + stedsnavn (by, tettsted, tettbebyggelse, grend; CC BY 4.0). Svalbard added by hand (county 21). Slugs are stable; never change them.
- **Home page:** `src/components/HomeMap.astro` + `NorwayMap.astro`: TM 15°E projection (`src/data/map-projection.ts`), outlines from Natural Earth (`scripts/map-outline.ts` → `src/data/map-outline.ts`), relief from AWS Terrain Tiles (`scripts/relief.py` → `public/img/map-no*.webp`). "Været i ord" in `src/lib/summary.ts` by 5 landsdeler (Longyearbyen is not in the summary).
- **Climate:** `scripts/climate.ts` (Open-Meteo ERA5; daily limit, rerun and it resumes from the partial file) → `src/data/climate.json`. As of 2026-12-01 only 19/35 places; thermal summer > 10 °C (Norwegian convention).
- **Fishing:** solunar periods in `src/lib/fishing.ts`; rules in `src/data/fishing-rules.ts` from Fiskeridirektoratet (sea: minstemål, fredning, Oslofjorden, kveite, hummer, export quota) with sources; freshwater pointers (fiskeravgift, fiskekort, inatur.no, Lakseregisteret). **Check every January** (skill `fiskeregler`). For places by the sea, `/data/sea/<slug|cell>.json` (`src/lib/sea.ts` + `sea-edge.ts`: Kartverket tides + MET Oceanforecast waves and sea temperature) adds a «Havet» line to the fishing panel and two rating reasons (tide turning in a major period +0.5, waves ≥ 2.5 m −0.5).
- **Data:** only through `/data` (worker, `src/lib/data-edge.ts`, met.no User-Agent `vaer.agdir.no/1.0 (+https://vaer.agdir.no)`), never from the browser to met.no. `/data/<slug>.json`, `/data/<cell>.json` (grid cells for localities, `src/lib/grid-cells.ts`), `/data/summary.json`, `/data/nowcast/<slug|cell>.json` (MET Nowcast radar, next 90 min in 5-min steps, `src/lib/nowcast.ts` + `nowcast-edge.ts`; the precipitation chip says «Regn om ca. 15 min» and falls back to the hourly note; 422 outside coverage, e.g. Svalbard), `/data/kp.json` (NOAA SWPC Kp forecast, `src/lib/aurora.ts` + `kp-edge.ts`: Kp needed by latitude, chance = activity × darkness × clear sky; drawn in the sky by `src/lib/landscape/aurora.ts`, test with `?nordlys=1`; green chip in `weather-page/aurora-chip.ts`), `/data/nve.json` (NVE flood + landslide above green, whole country, `src/lib/nve.ts` + `nve-edge.ts`, Norwegian local times → UTC, daily warnings merged), `/data/avalanche/<slug|cell>.json` (NVE avalanche danger by coordinates; level 2 only on mountain pages (`data-mountain` = scene fjell/vidde), 3+ everywhere); per-place kinds share `src/pages/data/[kind]/[name].ts`; all warnings become the same `Alert` shape, `/data/alerts.json` (official MET warnings, MetAlerts 2.0, `src/lib/alerts-edge.ts` + `src/lib/metalerts.ts`: land warnings matched by municipality number, marine warnings for coastal places within 15 km of the area; shown as chips by `src/lib/weather-page/official-alerts.ts` and hide our own computed warning of the same kind). Build-time copies in `.data/` (`scripts/data.sh`, `src/lib/data-fs.ts`). Time zone Europe/Oslo.
- **Landscape images:** `OPENAI_API_KEY=… SEASON=winter bun scripts/gen-landscape.ts <slug>` (gpt-image-1.5, 1930s Norwegian travel-poster style, transparent sky, night made from day; ~$0.45 per place) → `design/src/` → `python3 scripts/landscape-finish.py <slug>` → `src/data/places/<slug>/`. Done: oslo, arendal, tromso, bergen (winter). Descriptions are `poster` in each place's `index.ts`. **Ask the owner before generating (cost)**; skill `byplakat`. Chroma-key models were rejected (bad edges). `bun scripts/gen-landscape.ts <slug> prompt` prints prompts for ChatGPT users. Shared scenes: `bun scripts/gen-landscape.ts scene:<id>` (or `scenes`), then `landscape-finish.py scene-<id>`. An image needs a place folder (a Kartverket locality gets one by becoming a curated place). Script overview in `scripts/README.md`.
- **NIBIO stations:** `src/components/Measurements.astro` (on locality pages, button "Vis målinger") → `/data/nibio/<id>.json` (`src/lib/nibio-edge.ts`: 4 metrics in parallel from lmt.nibio.no/services/rest/vips/getdata, 2010–today, ~2–10 s; cached until Oslo midnight + 7 d stale). Nearest of 90 LMT stations from `src/data/nibio-stations.json` (`bun scripts/nibio-stations.ts`, IPM Decisions catalogue), max 60 km. Many stations do not measure precipitation in winter.
- **Agdir mark and images:** `scripts/agdir_mark.py` draws the mark; icons with `python3 scripts/icons.py`; OG images (`scripts/og-data.ts | python3 scripts/og.py`, run in CI) carry the same logo in the corner and are written to `public/img/og/<slug>.jpg`, `<slug>-landscape.jpg`, `<slug>-fishing.jpg`, `fishing.jpg`.
- **Legal pages:** `/om-oss`, `/vilkar`, `/personvern`, `/informasjonskapsler` (GDPR, personopplysningsloven, ekomloven § 3-15, Datatilsynet; no analytics). Browser storage keys (`vaer-recent`, `vaer-install`, `vaer-session`) are listed on `/informasjonskapsler`; keep that page in sync.

## Project skills (`.claude/skills/`)
`ny-side` (new page nb+nn), `ny-sted` (new curated place), `byplakat` (landscape image, costs money), `fiskeregler` (yearly rules check), `kjor-lokalt` (run locally / production check).

## Hosting
Cloudflare Pages project `agdir-vaer` in Agdir's Cloudflare account; custom domain vaer.agdir.no (CNAME in the agdir.no zone); vaeret.agdir.no → 301 to vaer.agdir.no (Redirect Rule in the agdir.no zone). Secrets live in the GitHub environment `production` (main only); forks do not deploy (SECURITY.md). CI `.github/workflows/deploy.yml`: push to main and every hour deploys to Pages (token has Pages Edit only, Agdir account). IndexNow key `public/83b39ab03e6882e231ba119fe6ce793c.txt`.

## Open work
Tracked as GitHub issues (AgdirAS/vaer #1–#5): landscape images for places without one (all 35 have a `poster`), climate for 16 places, relief slices for /klima, horizon tuning.

## Repo hygiene
CI (`ci.yml`: check, test, knip, build on every PR), `codeql.yml`, `scorecard.yml`, `deploy.yml`; all actions pinned to commit SHAs, `persist-credentials: false`; Dependabot (bun, actions, pip). Secret scanning + push protection on. Bun version from `packageManager` in package.json; Python deps in `scripts/requirements.txt`. Community files: CODE_OF_CONDUCT.md, SECURITY.md, .github/ISSUE_TEMPLATE, pull_request_template.md.

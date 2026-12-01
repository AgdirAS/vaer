<div align="center">

# Været fra Agdir

**Været i Norge som et levende landskap** · [vaer.agdir.no](https://vaer.agdir.no)

[![CI](https://github.com/AgdirAS/vaer/actions/workflows/ci.yml/badge.svg)](https://github.com/AgdirAS/vaer/actions/workflows/ci.yml)
[![Deploy](https://github.com/AgdirAS/vaer/actions/workflows/deploy.yml/badge.svg)](https://github.com/AgdirAS/vaer/actions/workflows/deploy.yml)
[![CodeQL](https://github.com/AgdirAS/vaer/actions/workflows/codeql.yml/badge.svg)](https://github.com/AgdirAS/vaer/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/AgdirAS/vaer/badge)](https://scorecard.dev/viewer/?uri=github.com/AgdirAS/vaer)
[![Website](https://img.shields.io/website?url=https%3A%2F%2Fvaer.agdir.no&label=vaer.agdir.no)](https://vaer.agdir.no)

[![Astro](https://img.shields.io/badge/Astro-7-BC52EE?logo=astro&logoColor=white)](https://astro.build)
[![Bun](https://img.shields.io/badge/Bun-1.4-000000?logo=bun&logoColor=white)](https://bun.sh)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-F38020?logo=cloudflare&logoColor=white)](https://pages.cloudflare.com)
[![Språk](https://img.shields.io/badge/spr%C3%A5k-bokm%C3%A5l%20%2B%20nynorsk-BA0C2F)](src/i18n)
[![No cookies](https://img.shields.io/badge/cookies-none-success)](https://vaer.agdir.no/informasjonskapsler)

[![License: MIT](https://img.shields.io/github/license/AgdirAS/vaer?color=blue)](LICENSE)
[![Stars](https://img.shields.io/github/stars/AgdirAS/vaer?style=flat&logo=github)](https://github.com/AgdirAS/vaer/stargazers)
[![Issues](https://img.shields.io/github/issues/AgdirAS/vaer)](https://github.com/AgdirAS/vaer/issues)
[![Last commit](https://img.shields.io/github/last-commit/AgdirAS/vaer)](https://github.com/AgdirAS/vaer/commits/main)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)](CONTRIBUTING.md)

<img src=".github/assets/landscape.webp" alt="The Arendal page playing the forecast: rain at night, a grey winter day, dusk and clear night, with the sun, moon, sky and weather changing over the 1930s travel-poster landscape" width="720">

</div>

The weather in Norway drawn as a living landscape: the real sun and moon for the place's coordinates (including polar
night and midnight sun), clouds, rain, snow, fog, a windsock and grass, with a 48‑hour and daily slider. 35 hand‑curated
places have their own page, about 4,700 places from Kartverket are rendered on demand, and the front page is a relief map
of Norway with Svalbard in an inset. The interface is in Bokmål and Nynorsk.

Made by [Agdir](https://agdir.no) (Agdir Drift AS, Arendal).

## Features

- **Live landscape** on one `<canvas>`: sky colour from the sun's altitude, the sun's arc for the day, the moon with its
  phase, clouds, precipitation, fog, thunder, a windsock and frost on the grass
- **35 hand‑made posters** in the style of 1930s Norwegian travel posters, and 7 shared scenes (coast, fjord, Arctic,
  inland, mountain, national park, island) chosen by location and altitude for the ~4,700 other places
- **Northern lights** in the sky when the Kp forecast, darkness and a clear sky allow it, with a «God sjanse for nordlys ca. kl. 22» hint
- **Correct in the Arctic**: polar night, midnight sun and days with only a sunrise or only a sunset
- **Forecast** from MET Norway: now, 48 hours and the days ahead, what to wear, the official warnings for the place (MET weather warnings and NVE flood, landslide and avalanche
  warnings), and radar
  nowcasting: «Regn om ca. 15 min»
- **Fishing calendar** with solunar periods, tides, waves and sea temperature for places by the sea, and the sea
  fishing rules from Fiskeridirektoratet
- **Any address or place name**: search every street address and every official place name in Norway (farms, cabin
  areas, mountains, lakes) from Kartverket, and get a forecast for that exact spot, corrected for its altitude
- **Climate** for the curated places from ERA5, and **station measurements** from NIBIO for any place
- **Private by design**: no cookies, no analytics, no third‑party scripts or fonts; the browser never talks to met.no

## Quick start

Requirements: [Bun](https://bun.sh) 1.4 or newer. Python 3 with Pillow is only needed for the image scripts.

```bash
git clone https://github.com/AgdirAS/vaer.git && cd vaer
bun install
bun run data       # this hour's weather from vaer.agdir.no/data into .data/ (no API key, no requests to met.no)
bun dev            # http://localhost:4331  (/dev shows desktop + phone; ?solo without the frame)
```

| Command | What it does |
|---|---|
| `bun run check` | Types and missing Nynorsk strings (`astro check`) |
| `bun test` | Unit tests (`tests/`): time zones, sun and moon, met.no parsing, routing, edge cache, fishing rules |
| `bun run lint` | Unused files, exports and dependencies ([knip](https://knip.dev)) |
| `bun run verify` | All three above; the same as CI |
| `bun run build` | Check + static build into `dist/` |
| `bun run weather` | Weather straight from MET Norway (maintainers; respects `Expires`) |

To try the production worker (`/data`, on‑demand pages, edge cache) locally:

```bash
bun run build && bash scripts/pages.sh && cd dist && ../node_modules/.bin/wrangler pages dev client
```

## How it works

[Astro](https://astro.build) builds static HTML for the 35 curated places, the counties and the shared pages, and
deploys it to **Cloudflare Pages**. Only two kinds of request reach the Pages worker (`deploy/pages/_worker.mjs`):

- **`/data/*.json`** fetches the forecast from MET Norway with an identifying `User-Agent`, caches it at the edge until
  MET Norway's `Expires` and then serves it stale‑while‑revalidate (`src/lib/edge-cache.ts`). MET Norway sees at most
  one request per place per hour per data centre.
- **`/<place>`** for the ~4,700 Kartverket places is rendered on demand and cached at the edge for an hour.

In the browser the page loads `/data/<place>.json` and redraws the landscape with fresh data. Sun and moon positions,
rise and set times, twilight and moon phases are computed locally from the coordinates (`src/lib/sky/`).

| Path | What |
|---|---|
| `src/components/WeatherPage.astro`, `src/lib/weather-page/` | Place page: landscape, now, hours, days, slider |
| `src/lib/landscape/` | Landscape renderer (sky, sun, moon, clouds, precipitation, grass, windsock) |
| `src/lib/sky/` | Sun and moon positions, phases, Oslo time and rise/set crossings |
| `src/lib/metno.ts`, `data-edge.ts`, `edge-cache.ts` | MET Norway → JSON, `/data` at the edge, stale‑while‑revalidate |
| `src/components/HomeMap.astro`, `NorwayMap.astro` | Front page with the relief map |
| `src/data/places/<slug>/` | One folder per curated place: data, texts, landscape images |
| `src/data/` | Kartverket localities, climate, fishing rules, map outline |
| `src/i18n/*.ts` | Bokmål and Nynorsk texts; a missing Nynorsk string is a type error |
| `src/pages/nn/**` | Thin Nynorsk wrappers around the Bokmål pages |
| `scripts/` | Data, maps, OG images and deploy helpers ([scripts/README.md](scripts/README.md)) |
| `tests/` | `bun test` |

Code identifiers are in English, comments and commit messages in Norwegian (Bokmål), and all user‑facing text in Bokmål
and Nynorsk.

## Contributing

Contributions are welcome, especially **landscape images for your own town** and **new places**. Everything for a place
lives in one folder. See [CONTRIBUTING.md](CONTRIBUTING.md) (in Norwegian) and the
[good first issues](https://github.com/AgdirAS/vaer/labels/good%20first%20issue). Please follow the
[code of conduct](CODE_OF_CONDUCT.md), and report security issues privately as described in [SECURITY.md](SECURITY.md).

## Data and attribution

- Weather forecast: [MET Norway](https://api.met.no) Locationforecast 2.0, CC BY 4.0
- Place names, addresses and heights: [Kartverket](https://www.kartverket.no) stedsnavn, adresser, høydedata and kommuneinfo, CC BY 4.0
- Climate: [Open-Meteo](https://open-meteo.com) ERA5 archive, CC BY 4.0
- Station measurements: [NIBIO Landbruksmeteorologisk tjeneste](https://lmt.nibio.no) (LMT)
- Relief: [Natural Earth](https://www.naturalearthdata.com) and [AWS Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- Sun and moon formulas: [SunCalc](https://github.com/mourner/suncalc) (BSD‑2) and J. Meeus, *Astronomical Algorithms*
- Tides: [Kartverket](https://www.kartverket.no/til-sjos/se-havniva), CC BY 4.0; waves and sea temperature: MET Norway Oceanforecast
- Flood, landslide and avalanche warnings: [NVE Varsom](https://www.varsom.no) (NLOD)
- Northern lights: planetary Kp index forecast from [NOAA SWPC](https://www.swpc.noaa.gov) (public domain)
- Lunar eclipses: NASA GSFC
- Fishing rules: Fiskeridirektoratet (checked every January; see `src/data/fishing-rules.ts`)

## Deploying your own fork

Pushes to `main` and an hourly cron run `.github/workflows/deploy.yml`, which builds the site and deploys it with
`wrangler pages deploy`. In a fork the workflow only builds. It deploys only after you set it up:

1. Create a Cloudflare Pages project (Direct Upload), e.g. `my-vaer`.
2. Create a Cloudflare API token with **Account → Cloudflare Pages → Edit** only.
3. In your fork go to **Settings → Environments → New environment** `production`, limit deployment branches to `main`,
   and add the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Add a repository variable `PAGES_PROJECT=my-vaer`.
4. Change the repository check `AgdirAS/vaer` in `deploy.yml` to your repository.
5. Replace the domain in three places: `HOST` in `src/lib/site.ts` (pages, the Astro `site`, share links and the
   MET Norway `User-Agent`), `SITE` in `deploy.yml` (OG images, sitemap and IndexNow scripts) and `public/robots.txt`.
6. Replace the operator details in `src/lib/contact.ts` and the legal pages (`/om-oss`, `/vilkar`, `/personvern`).
   Those pages describe Agdir Drift AS and must not be published unchanged under another name.

See [SECURITY.md](SECURITY.md) for how secrets are kept out of reach of forks and pull requests.

## License

The code is [MIT](LICENSE). Images, site texts, the legal pages and the Agdir name and logo are not covered by it; see
[NOTICE.md](NOTICE.md).

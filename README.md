# Været fra Agdir

**Været i Norge som et levende landskap.** The weather in Norway drawn as a living landscape: the real sun and moon for the
place's coordinates (including polar night and midnight sun), clouds, rain, snow, fog, a windsock and grass, a 48‑hour and
daily slider. 35 hand-curated places (one folder each in `src/data/places/`) have their own page, and about 4,700 places from Kartverket are rendered on demand. The front page
is a relief map of Norway, with Svalbard in an inset. The interface is available in Bokmål and Nynorsk.

Live: **https://vaer.agdir.no** · Made by [Agdir](https://agdir.no) (Agdir Drift AS, Arendal).

## Stack

- [Astro](https://astro.build) static build, deployed to **Cloudflare Pages** (`@astrojs/cloudflare`)
- Only the long‑tail places (`/<place>`, `/<place>/fiske`) and `/data` (weather JSON) run in the Pages worker; everything else is static HTML
- One `<canvas>` and one `requestAnimationFrame` loop for the landscape (`src/lib/landscape.ts`)
- No cookies, no analytics, no third‑party scripts or fonts
- [Bun](https://bun.sh) for scripts and package management

## Run locally

```bash
bun install
bun run weather    # optional: fetch current met.no data into .data/
bun dev            # http://localhost:4331  (?solo = without the dev frame)
bun run check      # astro check (types + missing Nynorsk strings)
bun run build      # check + build into dist/
```

To test the production worker locally:

```bash
bun run build && bash scripts/pages.sh && cd dist && ../node_modules/.bin/wrangler pages dev client
```

## Layout

| Path | What |
|---|---|
| `src/components/WeatherPage.astro` | City page (landscape, forecast, slider) |
| `src/components/HomeMap.astro`, `NorwayMap.astro` | Front page with the relief map |
| `src/lib/landscape.ts` | Landscape renderer (sky, sun, moon, weather) |
| `src/lib/sun.ts`, `weather.ts`, `facts.ts` | Sun and moon positions, rise/set, twilight, polar night |
| `src/i18n/*.ts` | Bokmål (`nb`) and Nynorsk (`nn`) texts. A missing Nynorsk string is a type error |
| `src/pages/nn/**` | Thin Nynorsk wrappers around the Bokmål pages |
| `src/data/places/<slug>/` | One folder per curated place: data, texts, landscape images (see CONTRIBUTING.md) |
| `src/data/` | Kartverket localities, climate, fishing rules |
| `scripts/` | Data, maps, OG images, deploy helpers (see [scripts/README.md](scripts/README.md)) |
| `deploy/pages/` | Pages worker, headers, redirects |

Code identifiers are in English; comments are in Norwegian.
All user‑facing text is Norwegian.

## Data and attribution

- Weather forecast: [MET Norway](https://api.met.no) Locationforecast 2.0, CC BY 4.0. It is always fetched server‑side through `/data`, never from the browser, with a `User-Agent` identifying the site (MET Norway requires this)
- Place names and coordinates: [Kartverket](https://www.kartverket.no) stedsnavn / kommuneinfo, CC BY 4.0
- Climate: [Open-Meteo](https://open-meteo.com) ERA5 archive, CC BY 4.0
- Station measurements: [NIBIO Landbruksmeteorologisk tjeneste](https://lmt.nibio.no) (LMT), fetched on demand through `/data/nibio/<id>.json`
- Relief: [Natural Earth](https://www.naturalearthdata.com) and [AWS Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)
- Lunar eclipses: NASA GSFC
- Fishing rules: Fiskeridirektoratet (checked every January; see `src/data/fishing-rules.ts`)

## Deploying your own fork

Pushes to `main` and an hourly cron run `.github/workflows/deploy.yml`, which builds the site and deploys it with
`wrangler pages deploy`. In a fork the workflow only builds. It deploys only after you set it up:

1. Create a Cloudflare Pages project (Direct Upload), e.g. `my-vaer`.
2. Create a Cloudflare API token with **Account → Cloudflare Pages → Edit** only.
3. In your fork go to **Settings → Environments → New environment** `production`, limit deployment branches to `main`, and add the secrets
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Add a repository variable `PAGES_PROJECT=my-vaer`.
4. Change the repository check `AgdirAS/vaer` in `deploy.yml` to your repository.
5. Replace the domain `vaer.agdir.no` with your own (`grep -rn vaer.agdir.no`). It is used in `astro.config.mjs`, `src/lib/seo.ts`,
   the MET Norway `User-Agent` (`src/lib/metno.ts`), share links, sitemap/IndexNow scripts and the legal pages.
6. Replace the operator details in `src/lib/contact.ts` and the legal pages (`/om-oss`, `/vilkar`, `/personvern`).
   Those pages describe Agdir Drift AS and must not be published unchanged under another name.

See [SECURITY.md](SECURITY.md) for how secrets are kept out of reach of forks and pull requests.

## License

The code is [MIT](LICENSE). Images, site texts, the legal pages and the Agdir name and logo are not covered by it. See the
scope note in [NOTICE.md](NOTICE.md). Want to add a picture of your own town? See [CONTRIBUTING.md](CONTRIBUTING.md).

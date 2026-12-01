# Skript

Hjelpeskript for data, kart, bilder og publisering. Kjør dem fra rotmappen. TypeScript-skriptene kjøres med
[Bun](https://bun.sh) (`bun scripts/<navn>.ts`) og Python-skriptene med Python 3 og [Pillow](https://pypi.org/project/pillow/)
(`pip install pillow`).

Resultatene av de fleste skriptene ligger allerede i repoet. Du trenger dem bare når du skal oppdatere data eller lage nye bilder.

## Brukes ved hvert bygg (GitHub Actions, `.github/workflows/deploy.yml`)

| Skript | Hva det gjør |
|---|---|
| `data.sh` | Laster ned denne timens værdata fra `vaer.agdir.no/data` til `.data/`, slik at bygget kan bake været inn i HTML. Feiler det, bygges siden uten data. |
| `og-data.ts` + `og.py` | Lager OG-bilder (forhåndsvisning i sosiale medier) for hver by med været akkurat nå: `bun scripts/og-data.ts \| python3 scripts/og.py` → `public/img/og/`. |
| `sitemap-urls.sh` | Skriver ut alle adressene i den publiserte sitemapen, én per linje. Brukes før publisering for å finne nye adresser. |
| `pages.sh` | Etter `bun run build`: setter sammen Cloudflare Pages-pakken i `dist/client` (`_worker.js`, `_routes.json`, `wrangler.toml`). |
| `indexnow.sh` | Etter publisering: varsler IndexNow (Bing m.fl.) om adresser som er nye siden forrige publisering. |

## Lokal utvikling

| Skript | Hva det gjør |
|---|---|
| `weather.ts` | `bun run weather`: henter været fra MET Norway for alle byene til `.data/`, slik at `bun dev` har data. Følger met.no-vilkårene (User-Agent, Expires). |

## Data (kjøres sjelden, for hånd; resultatet sjekkes inn)

| Skript | Resultat | Kilde |
|---|---|---|
| `localities.ts` | `src/data/localities.json`: fylker, kommuner og ~4 700 steder (by, tettsted, grend) med koordinater | Kartverket stedsnavn og kommuneinfo (CC BY 4.0) |
| `climate.ts` | `src/data/climate.json`: klima for de kuraterte stedene, siste 10 hele år | Open-Meteo ERA5 (CC BY 4.0). Har døgngrense; kjør på nytt neste dag, så fortsetter det fra den delvise filen |
| `nibio-stations.ts` | `src/data/nibio-stations.json`: NIBIO LMT-stasjonene med koordinater | IPM Decisions-katalogen (NIBIO) |

## Kart (kjøres sjelden)

| Skript | Resultat |
|---|---|
| `map-outline.ts` | `src/data/map-outline.ts`: Norges kontur, innsjøer og nabolandene til forsidekartet, fra Natural Earth 10m (`bun scripts/map-outline.ts <mappe med ne_10m_*.geojson>`) |
| `relief.py` | `public/img/map-no*.webp`: relieffkartet på forsiden (fastlandet + Svalbard), fra AWS Terrain Tiles. Flisene lastes ned automatisk |
| `relief-slices.py` | Relieff i snitt (3D-profiler) til klimasiden. Krever flisene fra `relief.py` |

## Landskapsbilder (se også [CONTRIBUTING.md](../CONTRIBUTING.md))

| Skript | Hva det gjør |
|---|---|
| `gen-landscape.ts` | Lager dag- og nattbilde for et sted med OpenAI-bildemodellen (`OPENAI_API_KEY=… bun scripts/gen-landscape.ts <slug>`) ut fra `poster` i stedsfilen, eller skriver ut promptene for ChatGPT (`bun scripts/gen-landscape.ts <slug> prompt`). Kilde-PNG havner i `design/src/` (ikke i git) |
| `landscape-finish.py` | Gjør PNG-ene i `design/src/` om til WebP i to størrelser i stedets mappe `src/data/places/<slug>/` og retter nattbildet med dagbildets alfakanal (`python3 scripts/landscape-finish.py <slug>`) |

## Logo og ikoner

| Skript | Hva det gjør |
|---|---|
| `agdir_mark.py` | Agdir-merket (to trekanter) tegnet med Pillow; brukes av `icons.py` og `og.py` |
| `icons.py` | App-ikonene `public/img/icon-*.png` og `public/apple-touch-icon.png` med Agdir-merket (`python3 scripts/icons.py`) |

## Andre filer

- `fonts/`: Bricolage Grotesque til OG-bildene (SIL Open Font License, se `fonts/OFL.txt`).

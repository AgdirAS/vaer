---
name: ny-sted
description: Legg til et nytt kuratert sted med egen værside på vaer.agdir.no (by, tettsted, fjell, øy, hytteområde, skisenter, nasjonalpark) som en mappe i src/data/places/. Bruk når noen vil ha et sted på kartet / med egen side, f.eks. «legg til Egersund», «ny by Florø», «side for Galdhøpiggen».
---

# Nytt sted

Hvert kuratert sted er én mappe `src/data/places/<slug>/` med `index.ts` (data og tekster) og eventuelle landskapsbilder.
Mappen leses inn automatisk (`src/data/places.ts`); ingenting annet skal registreres. Stedet får egen side, data i `/data`,
undersider etter type, plass i sitemap, og (valgfritt) merke på forsidekartet og plass i «Været i ord».

De ~4 700 Kartverket-stedene (`src/data/localities.json`) har allerede sider ved forespørsel (noindex for tettsted/grend).
Spør derfor først om stedet trenger en egen mappe, eller om stedssiden som finnes fra før (`/<slug>`) holder.

## 1. Slug
- Finnes stedet i `src/data/localities.json` (søk på navnet), **bruk samme slug**, ellers får samme sted to adresser.
- Ellers: små bokstaver, æ → ae, ø → o, å → a, bindestrek. Sjekk at den ikke kolliderer med et fylke eller en side under `src/pages`.
- Slugger endres aldri etterpå.

## 2. `src/data/places/<slug>/index.ts`
Kopier `arendal/index.ts`. Felter og typer: `src/data/places.ts` (`PlaceData`); eksempel og tabell: CONTRIBUTING.md («Nytt sted»).
- `loc`: «i X» eller «på X», som det sies lokalt. Er du usikker, spør.
- `lat`/`lon`: høyst 4 desimaler (met.no-krav).
- `kind`: bestemmer undersider (`PAGES_BY_KIND`); `pages` overstyrer.
- `region` bare for fastlandet (ikke Svalbard). `zone` fra `src/data/climate-zones.ts`. `coast: true` ved saltvann.
- `map: 'big'` bare for de største byene; `side` hvis merket kolliderer (sjekk forsidekartet visuelt).
- `about` (nb + ekte nynorsk): forsiktige fakta, kontroller mot Store norske leksikon / kommunen.

## 3. Klima (valgfritt)
```bash
bun scripts/climate.ts
```
Open-Meteo har en døgngrense. Skriptet fortsetter fra den delvise filen; blir det avbrutt, kjør det igjen neste dag.

## 4. Landskapsbilde (valgfritt)
Uten eget bilde viser siden en felles scene etter stedstype og beliggenhet (src/lib/scenes.ts), og det er greit. Bilde: skillen `byplakat` (koster penger, spør eieren først).
Eller `image: '<annen slug>'` for å låne et annet steds bilde.

## 5. Kontroll
```bash
bun run check
bun dev                  # /<slug>, /nn/<slug>, /<slug>/sol (og /fiske hvis typen har det), forsiden (merke + «Været i ord»)
bun run build && bash scripts/pages.sh   # se «byer direkte X/N» i _routes.json-linjen
```
Med mange steder får ikke alle plass direkte i `_routes.json`. De fungerer likevel, men via worker. Det er ok, bare nevn det.
Titler som «Oslo og N byer» på /sol teller alle steder med sol-side; nevn det hvis mange ikke-byer kommer til.

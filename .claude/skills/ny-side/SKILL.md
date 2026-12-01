---
name: ny-side
description: Legg til en ny side på vaer.agdir.no (bokmål + nynorsk). Bruk når noen vil lage en ny side eller rute under src/pages, f.eks. «lag en side for X», «ny side /tidevann».
---

# Ny side (nb + nn)

Hver side finnes på to språk med samme adresse: bokmål i roten (`/x`), nynorsk under `/nn/x`.
Gå gjennom alle punktene; det som oftest glemmes er nn-innpakningen og `_routes.json`.

## 1. Bokmålssiden
- `src/pages/<navn>.astro`. Bruk `src/layouts/PageLayout.astro` som de andre sidene.
- Språk: `const L = langOf(Astro.url)` fra `src/i18n/index.ts`. Lenker alltid med `href(L, '/sti')`, aldri hardkodet `/nn/…`.
- Ingen brukertekst rett i malen. All tekst skal ligge i `src/i18n/`.

## 2. Tekster i `src/i18n/<område>.ts`
- Bruk et eksisterende område hvis det passer (weather, home, places, sky, sun, fishing, climate, measurements, common), ellers lag en ny fil etter samme mønster med `dict(nb, nn)`.
- nn-objektet har samme type som nb, så en tekst som mangler på nynorsk gir feil i `bun run check`. Ikke omgå det med `as any` eller ved å kopiere bokmålsteksten.
- Nynorsken skal være ekte nynorsk, ikke bokmål med noen få ord byttet ut: *ikkje, kjem, vêret, i morgon, frå, no, berre, sjå, korleis, kva, eit/ei, -ar/-ane i fleirtal*. Hvis du er usikker, spør heller enn å gjette.
- Datoer og tall formateres med `INTL[L]`, ikke `toLocaleString('nb-NO')`.

## 3. Nynorsk-innpakning
`src/pages/nn/<samme sti>.astro`, nøyaktig slik (juster `../` etter dybden):
```astro
---
import Page from '../<navn>.astro';
---
<Page {...Astro.props} />
```
Har siden `getStaticPaths`, skal innpakningen eksportere den samme (se `src/pages/nn/[place].astro`).
Astros i18n-fallback fungerer ikke i statisk bygg, så innpakningen er nødvendig.

## 4. Ruting og sitemap
- **`scripts/pages.sh`**: hvis siden er statisk, legg stien i `pages`-listen i `_routes.json`-blokken. Taket er 100 regler. Hver felles side tar 2 regler (nb + nn), og byene fyller resten. Se på linjen `_routes.json: N unntak, byer direkte X/35` etter `bash scripts/pages.sh` og si fra hvis antallet byer går ned.
- **`src/lib/sitemap.ts`**: legg stien i `GROUPS.main` hvis siden skal indekseres. hreflang for nb/nn legges på automatisk.
- Server-sider (`export const prerender = false`) kjøres i `_worker.js` og skal ikke i `pages`-listen.

## 5. Kontroll
```bash
bun run check                      # typer, inkludert manglende nynorsk
bun run build && bash scripts/pages.sh
```
Åpne både `/x` og `/nn/x` i `bun dev` (http://localhost:4331), og sjekk at språkvelgeren i bunnteksten (`LanguageSwitch.astro`) peker riktig vei begge steder.

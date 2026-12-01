---
name: byplakat
description: Lag landskapsbilde (1930-talls norsk reiseplakat, dag + natt) for et sted på vaer.agdir.no med scripts/gen-landscape.ts. Bruk når noen vil ha bilde/plakat/landskap for en by eller et sted, eller en ny årstid.
---

# Landskapsbilde for et sted

Bildet er bare forgrunnen. Himmel, sol, måne, skyer, nedbør og gress tegner siden selv (`src/components/Landscape.astro`).
Bildet hører til et sted med egen mappe `src/data/places/<slug>/` (lag den først med skillen `ny-sted` hvis den mangler).
Bildene legges i samme mappe, og `src/data/place-images.ts` finner dem på filnavnet (`<årstid>-day|night[-960].webp`).

## 0. Spør før du bruker penger
Ett sted koster **ca. 0,45 $** (dag + natt, gpt-image-1.5 high) på eierens OpenAI-konto. **Ikke kjør med `OPENAI_API_KEY`
uten at brukeren har sagt ja i denne samtalen**, og si prisen. `all` lager bilder for alle steder uten bilde: oppgi totalprisen og få et uttrykkelig ja.

Gratis alternativ: `bun scripts/gen-landscape.ts <slug> prompt` skriver ut promptene, og brukeren kan lage bildene selv i ChatGPT (se CONTRIBUTING.md).

## 1. Bildebeskrivelse
`export const poster = '…'` i `src/data/places/<slug>/index.ts`: en engelsk setning med 3–6 kjente landemerker sett fra ett utsiktspunkt
(se `oslo` og `arendal`). Ekte bygninger og landskap, ingen tekst eller logoer. Foreslå teksten for brukeren før generering.
Ikke endre `STYLE`. Den er godkjent, og en endring betyr at alle bildene må lages på nytt.

## 2. Generering
```bash
OPENAI_API_KEY=… SEASON=winter bun scripts/gen-landscape.ts <slug>        # dag, deretter natt fra dagbildet
OPENAI_API_KEY=… bun scripts/gen-landscape.ts <slug> night                # bare natt på nytt
```
Årstider: `winter`, `spring`, `summer`, `autumn`. Kilde-PNG havner i `design/src/<slug>-<årstid>-day|night.png` (ikke i git).
Se på begge bildene (Read-verktøyet) før du går videre: himmelen skal være gjennomsiktig, uten tekst, rammer eller merkelige kanter.

## 3. Til nettsiden
```bash
python3 scripts/landscape-finish.py <slug>      # → src/data/places/<slug>/*.webp (1536 og 960 px), retter alfakanalen på nattbildet
```

## 4. Horisont
I `bun dev` åpner du `http://localhost:4331/dev/horizons`, justerer horisontlinjen for bildet og lagrer (`horizon: N` i stedets `index.ts`).
Sjekk deretter `/<slug>` om dagen og om natten (tidsglideren) og på mobilbredde.

## Ikke
- Gemini eller andre modeller med chroma key (grønn bakgrunn). Det er prøvd, og kantene ble dårlige.
- Ikke legg PNG-filer i stedets mappe, bare WebP fra `landscape-finish.py`.

---
name: fiskeregler
description: Årlig kontroll av fritidsfiskereglene i src/data/fishing-rules.ts mot Fiskeridirektoratet, Tolletaten og Miljødirektoratet. Bruk i januar, eller når noen spør om minstemål, fredning eller fiskeregler er oppdatert.
---

# Årlig kontroll av fiskeregler

Reglene endres vanligvis fra 1. januar. Siden viser dem som fakta, så feil kan få noen til å bryte loven.
**Bare det kildene faktisk sier skal inn. Ikke fyll inn fra hukommelsen.**

## 1. Åpne hver kilde
Alle URL-ene står i `SOURCES_RAW` i `src/data/fishing-rules.ts`. Åpne hver av dem (web-fetch). Kan en side ikke åpnes eller har flyttet,
si det. Ikke hopp over den stille, og ikke gjett ny URL uten å kontrollere den.

## 2. Sammenlign for hver art i `src/data/fishing-rules.ts`
- `min` og `minNote`: minstemål og regionale unntak (f.eks. sør/nord for 62° N, Rogaland-grensen for krabbe)
- `closedSeasons`: fredningstider (`from`/`to` som `MM-DD`) og `where`
- `never`: totalfredede arter
- hummer: sesongstart, antall teiner, påmelding
- Oslofjorden: forbudssoner og -perioder
- `note`-tekstene, hvis de nevner tall eller datoer
- utførselskvote (Tolletaten) og fiskeravgift (Miljødirektoratet)

Lag en tabell for brukeren: **art | felt | nå i koden | ifølge kilden | kilde-URL**, bare med forskjellene.

## 3. Endre
- Etter at brukeren har godkjent tabellen.
- Tekster er `[bokmål, nynorsk]`. Oppdater begge, på ekte nynorsk (ikkje, frå, fredinga gjeld …).
- Sett `CHECKED` og datoen i toppkommentaren til dagens dato, også hvis ingenting har endret seg (da er kontrollen gjort).
- Nye arter: følg formen til de eksisterende. Brukertekster for vann og liknende ligger i `src/i18n/fishing.ts`.

## 4. Kontroll
```bash
bun run check
bun dev     # http://localhost:4331/fiske og /nn/fiske, og en kystby, f.eks. /arendal/fiske
```
Commit-melding på bokmål, f.eks. «Fiskeregler kontrollert 2027-01-xx: …».

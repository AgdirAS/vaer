# Bidra til Været fra Agdir

Takk for at du vil bidra! Du kan gjøre to ting for ditt eget sted:

- **[Nytt sted](#nytt-sted)**: gi et sted sin egen side med omtale, merke på kartet og plass i «Været i ord». Det kan være
  en by, men også et fjell, en øy, et skisenter, et hytteområde eller en nasjonalpark.
- **[Bilde av ditt sted](#bilde-av-ditt-sted)**: et landskapsbilde i samme stil som resten. Har et sted ikke noe eget bilde,
  viser siden et felles landskap (kyst, fjord, innland, fjell …).

Alt som hører til et sted, ligger i **én mappe**: `src/data/places/<slug>/`.

```
src/data/places/arendal/
  index.ts                  # dataene: navn, koordinater, type, omtale, bildebeskrivelse
  winter-day.webp           # landskapsbildet (valgfritt), dag og natt
  winter-day-960.webp       #   … og mindre utgaver for mobil
  winter-night.webp
  winter-night-960.webp
```

Steder uten eget bilde viser et felles landskap som passer stedet (kystbygd, fjordbygd, innland, fjell, nasjonalpark,
øy eller arktisk kyst), men et eget bilde er alltid bedre.

Kode, tekstrettelser og nynorsk er også velkomne. Se [Annen kode](#annen-kode) nederst.

## Nytt sted

### 1. Finn slug-en

Slug-en er mappenavnet og adressen: `vaer.agdir.no/`**`lillesand`** → `lillesand`. Små bokstaver, a–z, 0–9 og bindestrek
(æ → ae, ø → o, å → a).

Finnes stedet allerede på vaer.agdir.no (søk etter det), **må du bruke samme slug** som i adressen der. Ellers får
samme sted to adresser. Slug-er endres aldri etterpå.

### 2. Lag mappen og `index.ts`

Kopier en eksisterende mappe (f.eks. `src/data/places/arendal/`) uten bildene, og fyll inn:

```ts
// Lillesand. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Lillesand',
  loc: 'i Lillesand',        // «i» eller «på», slik det sies lokalt (på Hamar, på Røros, i Bergen)
  lat: 58.2496,              // høyst 4 desimaler
  lon: 8.3779,
  kind: 'by',                // by, tettsted, fjell, øy, hytteområde, skisenter, nasjonalpark
  region: 'sorlandet',       // landsdel i «Været i ord» (ostlandet, sorlandet, vestlandet, trondelag, nord-norge)
  zone: 'skagerrak',         // klimaområde (src/data/climate-zones.ts)
  coast: true,               // ved saltvann
  map: 'small',              // merke på forsidekartet: 'big' eller 'small'; utelat = ikke på kartet
};

// Kort omtale (valgfri), på bokmål og ekte nynorsk. Forsiktige fakta, kontroller mot Store norske leksikon.
export const about: PlaceTexts = {
  nb: 'Lillesand er en liten, hvit trehusby ved Skagerrak …',
  nn: 'Lillesand er ein liten, kvit trehusby ved Skagerrak …',
};
```

Bare `name`, `loc`, `lat`, `lon` og `kind` er påkrevd. Andre felter (alle valgfrie):

| Felt | Hva |
|---|---|
| `side` | Hvilken side av punktet navnet står på kartet (`'l'`, `'r'`, `'t'`, `'b'`) hvis det kolliderer med et nabomerke |
| `pages` | Undersider: `['sol', 'fiske']`. Standard etter type: fjell, skisenter og nasjonalpark får bare `sol` |
| `image` | Bruk bildet til et annet sted (slug), f.eks. `'oslo'` |
| `seasons` | Egne måneder for bildets årstider, f.eks. `{ winter: [11, 4] }` (november–april) der snøen ligger lenge |
| `horizon` | Horisonten i bildet; settes med `/dev/horizons` (se under), ikke for hånd |
| `poster` | Beskrivelse av landskapsbildet på engelsk (se [Bilde av ditt sted](#bilde-av-ditt-sted)) |

Et sted som ikke finnes hos Kartverket (fjell, skisenter, nasjonalpark), får kommune og fylke fra nærmeste sted.

### 3. Sjekk

```bash
bun install
bun run data                 # timens værdata fra vaer.agdir.no/data til .data/ (uten API-nøkkel)
bun run verify               # typer og tekster (nb + nn), tester og ubrukt kode
bun dev                      # http://localhost:4331/lillesand og /nn/lillesand, og forsiden (kartet)
```

Et nytt sted har ikke data på vaer.agdir.no før det er publisert. Vil du se været på det lokalt, kjør `bun run weather`
(henter direkte fra met.no; kjør det ikke oftere enn nødvendig). Klimatabellen (`bun scripts/climate.ts`) tar vi ellers.

## Bilde av ditt sted

Alle bildene skal se ut som én serie: **en norsk reiseplakat fra 1930-tallet** (litografi med flate farger og enkle former),
med **gjennomsiktig himmel**. Siden tegner himmelen, sola, månen, skyene, regnet og snøen selv bak bildet og over det.
Derfor gjelder reglene nedenfor helt presist.

### 1. Stedet må ha en mappe

Bildet hører til et sted med egen mappe i `src/data/places/<slug>/`. Har stedet ingen ennå, lag den først
(se [Nytt sted](#nytt-sted)).

### 2. Beskriv landemerkene

Legg til `poster` i stedets `index.ts`, på engelsk: hvor man ser fra, de 3–6 mest kjente landemerkene, og vann, åser og
øyer rundt. Se på `oslo` og `arendal` som eksempler.

```ts
export const poster =
  'the small white wooden town of Lillesand on the Skagerrak coast, seen across the harbour: …';
```

Beskriv det folk kjenner igjen. Det er en plakat, ikke et kart, så nøyaktig geografi er ikke viktig.

### 3. Lag dag- og nattbildet

Du kan bruke **OpenAI API** (rask, ca. 0,45 $ per sted) eller **ChatGPT** (uten API-nøkkel).

**Med API:**

```bash
OPENAI_API_KEY=sk-… bun scripts/gen-landscape.ts lillesand                 # vinter (standard)
OPENAI_API_KEY=sk-… SEASON=summer bun scripts/gen-landscape.ts lillesand   # sommer
```

Skriptet lager dagbildet først og deretter nattbildet som en redigering av dagbildet, slik at komposisjonen blir den samme.

**Med ChatGPT:**

```bash
bun scripts/gen-landscape.ts lillesand prompt
```

Dette skriver ut to prompter:

1. Lim inn den første prompten i ChatGPT og be om et **liggende bilde (3:2) med gjennomsiktig bakgrunn** (transparent background, PNG).
2. Last opp dagbildet du fikk, og lim inn den andre prompten (nattbildet). Be igjen om samme størrelse og gjennomsiktig bakgrunn.

Ikke bruk andre stiler, andre modeller eller ekstra ønsker. Da passer bildet ikke inn i serien.

### 4. Krav til bildet

Prompten ber om alt dette, men sjekk resultatet før du sender det:

- [ ] **1536 × 1024 px** (3:2, liggende), PNG.
- [ ] **Himmelen er helt gjennomsiktig**, rent skåret langs åser, trær, tak og tårn. Ingen sol, måne, skyer, fugler eller stjerner.
- [ ] Vann og land er helt dekkende, uten hull.
- [ ] Horisonten (åsene bak stedet) ligger omtrent **55 %** ned i bildet.
- [ ] **Nederste fjerdedel** er en enkel, mørkere forgrunn (svaberg, gress, snø). Der står teksten på siden.
- [ ] **Ingen** tekst, bokstaver, logoer, vannmerker, mennesker, biler, båter eller ramme.
- [ ] Nattbildet har **samme komposisjon** som dagbildet, bare med nattlys (gule vinduer, gatelys).
- [ ] Årstiden stemmer: `winter`, `spring`, `summer` eller `autumn`. Begynn gjerne med vinter.

### 5. Filnavn og mapper

Legg kildebildene her. Mappen er ikke med i git:

```
design/src/<slug>-<årstid>-day.png
design/src/<slug>-<årstid>-night.png      # f.eks. design/src/lillesand-winter-night.png
```

Gjør dem om til WebP for siden:

```bash
pip install pillow
python3 scripts/landscape-finish.py lillesand
```

Det gir fire filer i stedets mappe, og det er disse som skal med i pull requesten:

```
src/data/places/lillesand/winter-day.webp
src/data/places/lillesand/winter-day-960.webp
src/data/places/lillesand/winter-night.webp
src/data/places/lillesand/winter-night-960.webp
```

Siden finner bildene selv ut fra filnavnet. Du trenger ikke registrere dem noe annet sted. Hvilken årstid som vises, følger
måneden (des–feb vinter, mar–mai vår, jun–aug sommer, sep–nov høst, eller `seasons` i `index.ts`); mangler årstiden,
brukes den nærmeste som finnes.

### 6. Juster horisonten

```bash
bun install
bun dev
```

Åpne `http://localhost:4331/dev/horizons`, velg stedet ditt og dra linjen til åslinjen bak stedet (piltastene flytter 1 px,
med Shift 10 px). Verdien lagres som `horizon` i stedets `index.ts`. Så stemmer solen og månen med landskapet.

Se resultatet på `http://localhost:4331/lillesand?solo`, gjerne både dag og natt (glidebryteren nederst).

### 7. Send en pull request

Pull requesten skal inneholde:

- stedets mappe `src/data/places/<slug>/`: `index.ts` (med `poster` og `horizon`) og de fire `.webp`-filene

**Ikke** legg ved PNG-ene fra `design/src/` eller API-nøkler.

Skriv i beskrivelsen hvilket sted og hvilken årstid det er, og om du brukte API-et eller ChatGPT. Legg gjerne ved et skjermbilde.

**Rettigheter:** Når du sender et bilde, bekrefter du at du har laget det selv med verktøyene over, og at du har rett til å
dele det. Du gir Agdir Drift AS en vederlagsfri, varig og ubegrenset rett til å bruke og publisere det på vaer.agdir.no og
i tilknytning til tjenesten. Bilder er ikke omfattet av MIT-lisensen for koden (se [NOTICE.md](NOTICE.md)).

## Annen kode

- Krav: [Bun](https://bun.sh) 1.4 eller nyere; Python 3 bare for bildeskriptene (`pip install -r scripts/requirements.txt`).
- Kjør `bun run verify` før du sender. Det er det samme som CI kjører: typene, at alle tekster finnes på både bokmål og
  nynorsk (`astro check`), testene (`bun test`, mappen `tests/`) og ubrukt kode og avhengigheter (`knip`).
- Ny logikk (tid, sol og måne, data, adresser) bør ha en test i `tests/`.
- Språk (`L`) er alltid et påkrevd argument; ingen funksjon faller stille tilbake til bokmål.
- Adressen (`SITE`, `HOST`) og User-Agent kommer fra `src/lib/site.ts`, Oslo-tid og sol/måne-kryssinger fra `src/lib/sky/time.ts`.
- All tekst på siden ligger i `src/i18n/*.ts`. Nynorsk skal være ekte nynorsk (ikkje, vêret, i morgon, kjem …).
- Kommentarer og commit-meldinger skriver vi på norsk (bokmål).
- Navn i koden (variabler, funksjoner, filer) skriver vi på engelsk, kommentarer på norsk.
- Værdata hentes alltid via vår egen `/data`, aldri fra nettleseren direkte til met.no eller NIBIO (personvern).
- Sikkerhetsproblemer skal ikke meldes som issue. Se [SECURITY.md](SECURITY.md).
- Vi følger [retningslinjene for oppførsel](CODE_OF_CONDUCT.md).

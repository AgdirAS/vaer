<!-- Takk for bidraget! Se CONTRIBUTING.md. Sikkerhetsproblemer meldes ikke her, se SECURITY.md. -->

## Hva og hvorfor

<!-- Kort: hva endres, og hvorfor. Lenk til issue hvis det finnes ett (Fixes #123). -->

## Type

- [ ] Nytt sted (`src/data/places/<slug>/`)
- [ ] Landskapsbilde
- [ ] Feilretting
- [ ] Ny funksjon eller side
- [ ] Tekst / nynorsk / dokumentasjon

## Sjekkliste

- [ ] `bun run verify` går gjennom (typer, tester, ubrukt kode)
- [ ] Sett i nettleseren med `bun dev`, på bokmål og nynorsk (`/nn/…`)
- [ ] Nye tekster finnes på både bokmål og ekte nynorsk (`src/i18n/*.ts`)
- [ ] Ny side har nynorsk-innpakning i `src/pages/nn/`
- [ ] Ny nettleserlagring er ført opp på `/informasjonskapsler`

### Bare for landskapsbilder

- [ ] Fire `.webp`-filer i stedets mappe (`<årstid>-day`, `-day-960`, `-night`, `-night-960`), ingen PNG
- [ ] `poster` og `horizon` er satt i `index.ts`
- [ ] Gjennomsiktig himmel, ingen tekst, logoer, mennesker eller ramme (CONTRIBUTING.md, punkt 4)
- [ ] Jeg har laget bildet selv og gir Agdir Drift AS rett til å bruke det (CONTRIBUTING.md, punkt 7)

## Skjermbilde

<!-- Gjerne før/etter, både dag og natt for bilder. -->

---
name: kjor-lokalt
description: Start vaer.agdir.no lokalt og se en endring i nettleseren, eller test Cloudflare Pages-bygget (worker, /data, cache) før publisering. Bruk når noen vil kjøre, starte, se, ta skjermbilde av eller teste siden lokalt.
---

# Kjøre lokalt

## Utvikling
```bash
bun install
bun run weather      # henter været for byene fra met.no til .data/ (uten dette er sidene tomme)
bun dev              # http://localhost:4331
```
- `http://localhost:4331/dev`: siden i ramme for datamaskin og mobil samtidig. Legg til `?solo` på en adresse for å se den uten ramme.
- `/dev/horizons`: horisontredigering for landskapsbildene (bare i dev).
- Nynorsk: samme adresse med `/nn` foran (`/nn/oslo`).
- Tidsglideren (48 t og dager) og natt/dag testes best på en by med bilde: `/oslo`, `/arendal`. Mørketid og midnattssol: `/tromso`, `/longyearbyen`.
- Skjermbilde: chrome-devtools MCP hvis det er tilgjengelig, ellers be brukeren se selv.

## Som i produksjon (Cloudflare Pages)
`bun dev` kjører ikke `_worker.js`, `_routes.json` eller cachen. Test slik når du endrer `deploy/pages/`, `scripts/pages.sh`, `/data` eller sider ved forespørsel:
```bash
bun run build && bash scripts/pages.sh && cd dist && ../node_modules/.bin/wrangler pages dev client
```
Sjekk deretter (porten skrives ut av wrangler, vanligvis 8788):
```bash
curl -sI localhost:8788/oslo | grep -i x-vaer-cache          # kjør to ganger: MISS, så HIT
curl -s localhost:8788/data/oslo.json | head -c 300           # værdata via worker
curl -sI localhost:8788/nn/arendal                            # nn-side fra ASSETS
curl -sI localhost:8788/<et-tettsted>                         # side ved forespørsel ([...locality].astro)
```
I nettleserens nettverksfane skal det **aldri** gå forespørsler direkte til `api.met.no`. Alt skal gå via `/data`.

## Publisering
`bun run deploy` krever tilgang til Agdirs Cloudflare-konto. Vanligvis publiserer GitHub Actions ved push til `main` og hver time.
Ikke publiser fra en lokal maskin uten at brukeren ber om det.

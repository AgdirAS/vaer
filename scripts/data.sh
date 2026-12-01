#!/bin/bash
# Laster ned timens værdata (JSON) til .data/ (ikke public/: da ville Astro lagt dem i listen over statiske filer og worker gitt 404 på /data/*.json), slik at bygget kan bake dem inn i HTML (src/lib/weather-text.ts).
# Kilde: vaer.agdir.no/data (_worker.js fra met.no, src/pages/data). Feiler det (siden er ikke publisert ennå), bygger vi uten data, som med gamle data.
set -uo pipefail
cd "$(dirname "$0")/.."
BASE="${DATA_URL:-https://vaer.agdir.no/data}"  # DATA_URL: annen kilde, f.eks. en lokal wrangler pages dev
mkdir -p .data
slugs=$(bun -e 'import { places } from "./src/data/places"; console.log(places.map((p) => p.slug).join("\n"))')
for s in summary $slugs; do
  curl -fsS --retry 2 -o ".data/$s.json.tmp" "$BASE/$s.json" && mv ".data/$s.json.tmp" ".data/$s.json" || { rm -f ".data/$s.json.tmp"; echo "mangler: $s" >&2; }
  sleep 1.1  # rate limit i sonen for /data/*: 10 forespørsler / 10 s per IP
done

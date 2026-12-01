#!/bin/bash
# Alle adresser fra https://vaer.agdir.no/sitemap.xml (indeks eller enkelt urlset), én per linje.
set -euo pipefail
BASE="${1:-${SITE:-https://vaer.agdir.no}/sitemap.xml}"
locs() { curl -fsS "$1" | grep -oE '<loc>[^<]+' | sed 's/<loc>//'; }
if curl -fsS "$BASE" | grep -q '<sitemapindex'; then
  for s in $(locs "$BASE"); do locs "$s"; done
else
  locs "$BASE"
fi

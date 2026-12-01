#!/bin/bash
# Varsler IndexNow (Bing, Yandex m.fl.) om nye sitemap-adresser: de som ikke fantes i sitemap før publiseringen
# ($1 = liste over tidligere adresser, utdata fra scripts/sitemap-urls.sh). Uten $1 sendes bare hovedsidene.
# Sender ikke alle adresser etter hver push: IndexNow er ment for endringer, ikke for å gjenta hele nettstedet.
set -euo pipefail
cd "$(dirname "$0")/.."
SITE="${SITE:-https://vaer.agdir.no}"
key=$(basename "$(ls public/*.txt | grep -E '/[0-9a-f]{32}\.txt$' | head -1)" .txt)
now=$(mktemp); bash scripts/sitemap-urls.sh "$SITE/sitemap.xml" > "$now"
if [ -n "${1:-}" ] && [ -s "$1" ]; then
  new=$(comm -13 <(sort "$1") <(sort "$now"))
else
  new=$(curl -fsS "$SITE/sitemap-main.xml" | grep -oE '<loc>[^<]+' | sed 's/<loc>//')
fi
n=$(grep -c . <<<"$new" || true)
if [ "$n" = 0 ]; then echo "IndexNow: ingen nye adresser"; exit 0; fi
# Én forespørsel med opptil 10 000 adresser.
urls=$(head -10000 <<<"$new" | jq -R . | jq -sc .)
body=$(jq -nc --arg k "$key" --arg s "$SITE" --argjson u "$urls" '{host:($s|sub("^https://";"")),key:$k,keyLocation:($s+"/"+$k+".txt"),urlList:$u}')
code=$(curl -sS -o /dev/null -w '%{http_code}' -H 'content-type: application/json; charset=utf-8' -d "$body" https://api.indexnow.org/indexnow)
echo "IndexNow: $code ($n nye adresser)"

#!/usr/bin/env bash
# Etter `bun run build`: setter sammen Cloudflare Pages-publiseringen i dist/client (statiske sider + _worker.js med Astro-serverkode
# for steder og /data). Prosjekt: PAGES_PROJECT (standard agdir-vaer). Publiser: cd dist && wrangler pages deploy (dist/wrangler.toml).
set -euo pipefail
cd "$(dirname "$0")/.."
c=dist/client
cp deploy/pages/_headers deploy/pages/_redirects "$c/"
# /data skal alltid være live via _worker.js; en kopi fra bygget (scripts/data.sh) ville bare vært utdatert.
rm -rf "$c/data" "$c/_worker.js"
# /dev (src/pages/dev.astro) og /dev/* (horisontredigering) er bare for lokal utvikling.
rm -rf "$c/dev.html" "$c/dev"
mkdir -p "$c/_worker.js"
# Alle server-.mjs med mappestruktur (rsync, siden cp på macOS ikke kjenner --parents).
rsync -a --prune-empty-dirs --include='*/' --include='*.mjs' --exclude='*' dist/server/ "$c/_worker.js/"
cp deploy/pages/_worker.mjs "$c/_worker.js/index.js"
# Stier til statiske sider for workeren (så ASSETS ikke spørres om stedsstier, se _worker.mjs).
(cd "$c" && find . -name '*.html' ! -name '404.html' ! -path './_worker.js/*' | sed 's|^\.||; s|\.html$||' | sort) |
  bun -e 'const l = (await Bun.stdin.text()).split("\n").filter(Boolean); console.log(`export default new Set(${JSON.stringify(l)});`)' > "$c/_worker.js/static-pages.mjs"
# Bygg-ID i workerens hurtigbuffernøkkel: hver publisering begynner med ferske bygdesider (ingen manuell tømming).
echo "export default '$(date -u +%Y%m%d%H%M%S)';" > "$c/_worker.js/build-id.mjs"

# _routes.json: hvor _worker.js ikke kalles i det hele tatt (rent statisk, uten å telle som Functions-forespørsel). Sammen med include
# maks. 100 regler, derfor etter prioritet: felles sider på begge språk, så byer (de store først) i nb og nn,
# så langt det er plass. Det som ikke får plass, fungerer likevel via _worker.js (STATIC_PAGES → ASSETS), bare med worker-kall.
# /nn/* kan ikke ekskluderes samlet: /nn/<sted> tegnes av _worker.js ved forespørsel.
bun -e '
import { places } from "./src/data/places";
import { SHARED_PAGES } from "./src/lib/sitemap";
import { readdirSync } from "node:fs";
const txt = readdirSync("public").filter((f) => f.endsWith(".txt")).map((f) => `/${f}`); // robots.txt, IndexNow-nøkkel
// Felles sider (src/lib/sitemap.ts), undermappene deres og to datafiler som bare finnes på bokmål.
const pages = [...SHARED_PAGES, "/fiske/*", "/klima/*", "/klima.csv", "/steder.json"];
const nn = (p) => (p === "/" ? "/nn" : `/nn${p}`);
const exclude = ["/_astro/*", "/img/*", "/favicon.svg", "/apple-touch-icon.png", "/manifest.webmanifest", ...txt, "/sitemap*", ...pages, ...pages.filter((p) => p !== "/klima.csv" && p !== "/steder.json").map(nn)];
const city = [...places].sort((a, b) => Number(!!b.big) - Number(!!a.big)).flatMap((p) => [`/${p.slug}`, `/${p.slug}/*`, nn(`/${p.slug}`), nn(`/${p.slug}/*`)]);
for (const r of city) { if (exclude.length >= 99) break; exclude.push(r); }
await Bun.write("'"$c"'/_routes.json", JSON.stringify({ version: 1, include: ["/*"], exclude }, null, 1));
console.log(`_routes.json: ${exclude.length} unntak, byer direkte (nb+nn) ${Math.floor(city.filter((r) => exclude.includes(r)).length / 4)}/${places.length}`);
'
cat > dist/wrangler.toml <<TOML
name = "${PAGES_PROJECT:-agdir-vaer}"
pages_build_output_dir = "client"
compatibility_date = "2026-11-21"
TOML
# Astro-adapteren legger igjen .wrangler/deploy/config.json (for Workers-publisering); Pages trenger den ikke.
rm -rf .wrangler/deploy
echo "pages: $(find "$c" -type f | wc -l) filer, worker $(du -sh "$c/_worker.js" | cut -f1)"

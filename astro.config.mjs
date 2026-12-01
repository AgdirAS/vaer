// @ts-check
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import { SITE } from './src/lib/site.ts';

// Kun `bun dev`: horisontredigereren (/dev/horizons) leser og skriver `horizon: N` i stedsfilen
// (src/data/places/<slug>/index.ts) via dette mellomleddet (GET/POST /__horizons).
// Den finnes ikke i bygg og publisering (apply: 'serve'), og selve siden slettes av scripts/pages.sh.
const PLACES = 'src/data/places';
const placeFile = (/** @type {string} */ slug) => `${PLACES}/${slug}/index.ts`;
const readHorizons = () => Object.fromEntries(readdirSync(PLACES).flatMap((slug) => {
  try { const m = readFileSync(placeFile(slug), 'utf8').match(/^  horizon: (\d+),$/m); return m ? [[slug, Number(m[1])]] : []; } catch { return []; }
}));
const horizonsSave = {
  name: 'horizons-save',
  apply: 'serve',
  /** @param {import('vite').ViteDevServer} server */
  configureServer(server) {
    server.middlewares.use('/__horizons', (req, res) => {
      res.setHeader('content-type', 'application/json');
      if (req.method === 'POST') {
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          try {
            const { slug, y } = JSON.parse(body);
            if (!/^[a-z0-9-]+$/.test(slug) || (y !== null && !Number.isFinite(y))) throw new Error('bad');
            const file = placeFile(slug);
            let src = readFileSync(file, 'utf8').replace(/^  horizon: \d+,\n/m, '');
            // Ny linje sist i `place`-objektet (før første linje som bare er "};").
            if (y !== null) src = src.replace(/^};$/m, `  horizon: ${Math.round(y)},\n};`);
            writeFileSync(file, src);
            res.end(JSON.stringify(readHorizons()));
          } catch { res.statusCode = 400; res.end('{"error":"bad request"}'); }
        });
      } else res.end(JSON.stringify(readHorizons()));
    });
  },
};

// Statisk bygg (byer, fylker, sol, fiske m.m., på begge språk); bygdesider (/<sted>, /<sted>/fiske, /nn/…) rendres ved behov
// av src/pages/[...locality].astro i Cloudflare Pages _worker.js (deploy/pages/_worker.mjs, scripts/pages.sh), med hurtigbuffer i kanten.
export default defineConfig({
  site: SITE,
  output: 'static',
  adapter: cloudflare({ prerenderEnvironment: 'node', imageService: 'passthrough' }),
  trailingSlash: 'never',
  build: { format: 'file' },
  devToolbar: { enabled: false },
  server: { port: 4331 },
  vite: { plugins: [horizonsSave] },
});

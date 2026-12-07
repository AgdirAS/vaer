# Astro-free rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Astro with a typed-JSX string renderer, a Bun build script and a router-only Pages worker, without visible change, verified by per-page-type pixel comparison, and add Haiku-written texts to 76 static town pages.

**Architecture:** `bun scripts/build.ts` renders every static page (and one shell per on-demand page type) from `.tsx` views with `src/jsx/` (escaping string renderer), bundles client TS with `Bun.build`, concatenates vanilla CSS per page, hashes assets. `src/worker/` routes `/data/*` to the existing framework-free handlers and serves shells from ASSETS; shells render their body in the browser with the same views. Spec: `docs/superpowers/specs/2026-12-07-astro-free-rebuild-design.md`.

**Tech Stack:** Bun 1.4 (runtime, test, bundler), TypeScript (`tsc --noEmit`), Cloudflare Pages (`wrangler pages dev/deploy`), Playwright + pixelmatch + pngjs (dev only, pixel comparison), `@anthropic-ai/sdk` (dev only, town texts, `claude-haiku-5-5`).

**Repo rules (from CLAUDE.md, apply to every task):** comments, commit messages and contributor docs in Norwegian bokmål; identifiers and file names in English; UI text in nb + nn only; **no `Co-Authored-By` or Claude attribution in commits**; never push (owner decides after verification). Work on branch `worker-localities-asset`.

**About code completeness:** tasks that create new infrastructure show complete code. Porting the 74 `.astro` files is mechanical: Task 7 defines the exact translation rules and shows a fully worked example; port tasks list every file they cover and are verified by type check + pixel comparison, not by restating 5,000 lines of markup.

---

## File structure

New:
- `src/jsx/jsx-runtime.ts`, `src/jsx/jsx-dev-runtime.ts`: string JSX runtime (`Html`, `jsx`, `jsxs`, `Fragment`, `raw`, `cx`).
- `src/jsx/page.ts`: per-page render context (`withPage`, `page()`): language, path, collected styles/scripts.
- `src/views/**.tsx`: one view per former component/layout (same names).
- `src/routes/**.tsx`: one module per page type exporting `route: Route` (paths + render).
- `src/styles/` (exists: `global.css`) + `src/styles/components/<Name>.css` + `src/styles/order.ts`.
- `src/client/<name>.ts`: browser entry points (former `<script>` blocks) + `src/client/shell.ts`.
- `src/worker/index.ts`, `src/worker/router.ts`, `src/worker/data.ts`, `src/worker/json.ts`.
- `src/lib/locality-json.ts`, `src/lib/point-json.ts`: data for shells.
- `src/data/towns.ts` + `src/data/towns/<slug>.ts`: town texts.
- `scripts/build.ts` + `scripts/build/{assets,css,client,pages,routing,worker,manifest}.ts`.
- `scripts/town-texts.ts`.
- `tests/pixel/{pages.ts,record.ts,run.ts,serve.sh}`, `tests/fixtures/pixel/`.
- Tests: `tests/jsx.test.ts`, `tests/router.test.ts`, `tests/locality-json.test.ts`, `tests/build-assets.test.ts`, `tests/town-texts.test.ts`.

Removed at the end: `src/pages/`, `src/components/`, `src/layouts/`, `astro.config.mjs`, `deploy/pages/_worker.mjs`, `scripts/pages.sh`, `src/cloudflare-workers.d.ts` (replaced by worker env types), Astro dependencies.

Kept unchanged (framework-free): `src/lib/**` (except `point-route.ts`, replaced), `src/i18n/**`, `src/data/**`.

---

## Phase 0: Pixel baseline (safety net first)

### Task 1: Pixel comparison harness, validated against the current site

**Files:**
- Create: `tests/pixel/pages.ts`, `tests/pixel/record.ts`, `tests/pixel/run.ts`, `tests/pixel/serve.sh`
- Modify: `package.json` (devDependencies, scripts), `.gitignore`

- [ ] **Step 1: Install dev dependencies**

Run:
```bash
cd /Users/e/dev/agdir/finvaer
bun add -d playwright@1 pixelmatch@7 pngjs@7 @types/pngjs
bunx playwright install chromium
```
Expected: packages added to `devDependencies`, Chromium downloaded.

- [ ] **Step 2: Page-type list** — create `tests/pixel/pages.ts`

Pick real slugs once and keep them fixed (`agassaeter` = a small grend, `grimstad`-like town: pick the first `t: 'by'` in `pageLocalities` printed by the command in the comment).

```ts
// Én representativ side per sidetype for pikselsammenligningen (gammelt bygg mot nytt), på begge språk og tre skjermstørrelser.
// Byen (TOWN) er første Kartverket-by uten egen kuratert side:
//   bun -e "import { pageLocalities } from './src/lib/localities'; console.log(pageLocalities.find((v) => v.t === 'by')!.slug)"
export const TOWN = 'askim';
export const SMALL = 'agassaeter';

export type PixelPage = { id: string; path: string; mask?: string[] };

export const PAGES: PixelPage[] = [
  { id: 'home', path: '/' },
  { id: 'city', path: '/oslo' },
  { id: 'city-sol', path: '/oslo/sol' },
  { id: 'city-fiske', path: '/oslo/fiske' },
  { id: 'fishing-calendar', path: '/fiske/kalender' },
  { id: 'fiske', path: '/fiske' },
  { id: 'sol', path: '/sol' },
  { id: 'maane', path: '/maane' },
  { id: 'klima', path: '/klima' },
  { id: 'klima-metric', path: '/klima/temperatur' },
  { id: 'steder', path: '/steder' },
  { id: 'county', path: '/agder' },
  // Bysidene får ny tekst fra Haiku i det nye bygget: blokken maskeres.
  { id: 'town', path: `/${TOWN}`, mask: ['[data-town-text]'] },
  { id: 'town-fiske', path: `/${TOWN}/fiske`, mask: ['[data-town-text]'] },
  { id: 'small', path: `/${SMALL}` },
  { id: 'small-fiske', path: `/${SMALL}/fiske` },
  { id: 'sted', path: '/sted/668391' },
  { id: 'adresse', path: '/adresse/4213-1036-1' },
  { id: 'punkt', path: '/punkt/59,913/10,752' },
  { id: 'legal', path: '/personvern' },
  { id: '404', path: '/finnes-ikke-xyz' },
];

export const LANGS = ['nb', 'nn'] as const;
export const VIEWPORTS = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } } as const;

export const nnPath = (p: string) => (p === '/' ? '/nn' : `/nn${p}`);
```

Before committing, check every path returns 200 (or 404 for `404`) on production:
```bash
for p in / /oslo /oslo/sol /oslo/fiske /fiske/kalender /fiske /sol /maane /klima /klima/temperatur /steder /agder /askim /askim/fiske /agassaeter /agassaeter/fiske /sted/668391 /adresse/4213-1036-1 /punkt/59,913/10,752 /personvern; do printf '%s %s\n' "$(curl -s -o /dev/null -w '%{http_code}' "https://vaer.agdir.no$p")" "$p"; done
```
Expected: all `200`. Replace any path that is not (e.g. the climate metric name: `ls src/pages/klima` / the metric list in `src/lib/climate.ts`).

- [ ] **Step 3: Fixture recorder** — create `tests/pixel/record.ts`

Records every `/data/*` response the pages request from production into `tests/fixtures/pixel/`, so both builds see identical data.

```ts
// Tar opp alle /data-svar sidene ber om (fra produksjon) til tests/fixtures/pixel/, slik at gammelt og nytt bygg får samme data.
// Kjøres sjelden: bun tests/pixel/record.ts
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { LANGS, PAGES, VIEWPORTS, nnPath } from './pages';

const ORIGIN = 'https://vaer.agdir.no';
const DIR = 'tests/fixtures/pixel';
mkdirSync(DIR, { recursive: true });
export const fixtureName = (url: URL) => `${url.pathname.replace(/^\/data\//, '').replace(/[^a-z0-9.-]+/gi, '_')}${url.search ? `_${url.search.slice(1).replace(/[^a-z0-9]+/gi, '_')}` : ''}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: VIEWPORTS.desktop });
page.on('response', async (r) => {
  const url = new URL(r.url());
  if (url.origin !== ORIGIN || !url.pathname.startsWith('/data/') || r.status() !== 200) return;
  writeFileSync(`${DIR}/${fixtureName(url)}`, await r.body());
});
for (const p of PAGES) for (const L of LANGS) {
  await page.goto(`${ORIGIN}${L === 'nn' ? nnPath(p.path) : p.path}`, { waitUntil: 'networkidle' });
}
await browser.close();
console.log('fixtures:', DIR);
```

Run: `bun tests/pixel/record.ts && ls tests/fixtures/pixel | wc -l`
Expected: dozens of files (`oslo.json`, `nowcast_oslo.json`, `alerts.json`, …).

- [ ] **Step 4: Server script** — create `tests/pixel/serve.sh`

```bash
#!/usr/bin/env bash
# Starter et ferdig Pages-bygg (mappe med client/ eller dist/client) på en port: tests/pixel/serve.sh <dist-mappe> <port>
set -euo pipefail
cd "$1"
exec ../node_modules/.bin/wrangler pages dev client --port "$2" --log-level warn 2>/dev/null || exec npx wrangler pages dev client --port "$2" --log-level warn
```
Run: `chmod +x tests/pixel/serve.sh`

- [ ] **Step 5: Comparison runner** — create `tests/pixel/run.ts`

```ts
// Sammenligner to kjørende bygg side for side: bun tests/pixel/run.ts <gammel-url> <ny-url>
// Fryst klokke (i dag kl. 12 Oslo-tid, samme dato som byggene), /data fra tests/fixtures/pixel (unntatt de nye
// /data/locality og /data/point, som går til det nye bygget), landskapet stoppet. Skriver diff-bilder til tests/pixel/out/.
import { chromium, type Page } from 'playwright';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { LANGS, PAGES, VIEWPORTS, nnPath } from './pages';
import { fixtureName } from './record';

const [oldBase, newBase] = process.argv.slice(2);
if (!oldBase || !newBase) throw new Error('bruk: bun tests/pixel/run.ts <gammel-url> <ny-url>');
const ONLY = process.env.PIXEL_ONLY?.split(',');
const MAX_RATIO = 0.001; // 0,1 % ulike piksler
const OUT = 'tests/pixel/out';
mkdirSync(OUT, { recursive: true });

const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' });
const FROZEN = new Date(`${today}T12:00:00+01:00`);

async function shot(page: Page, base: string, path: string, mask: string[]): Promise<Buffer> {
  await page.clock.install({ time: FROZEN });
  await page.route('**/data/**', async (route) => {
    const url = new URL(route.request().url());
    if (/^\/data\/(locality|point)\//.test(url.pathname)) return route.continue();
    const f = `tests/fixtures/pixel/${fixtureName(url)}`;
    if (!existsSync(f)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: readFileSync(f) });
  });
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.clock.runFor(3000); // ett par bilder i landskapet, så står klokken
  await page.clock.pauseAt(new Date(FROZEN.getTime() + 4000));
  return page.screenshot({ fullPage: true, animations: 'disabled', mask: mask.map((m) => page.locator(m)) });
}

const browser = await chromium.launch();
let failed = 0, total = 0;
for (const p of PAGES.filter((x) => !ONLY || ONLY.includes(x.id))) {
  for (const L of LANGS) {
    for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
      const path = L === 'nn' ? nnPath(p.path) : p.path;
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const a = PNG.sync.read(await shot(await ctx.newPage(), oldBase, path, p.mask ?? []));
      const b = PNG.sync.read(await shot(await ctx.newPage(), newBase, path, p.mask ?? []));
      await ctx.close();
      const w = Math.max(a.width, b.width), h = Math.max(a.height, b.height);
      const pad = (img: PNG) => { const o = new PNG({ width: w, height: h }); PNG.bitblt(img, o, 0, 0, img.width, img.height, 0, 0); return o; };
      const pa = pad(a), pb = pad(b), diff = new PNG({ width: w, height: h });
      const n = pixelmatch(pa.data, pb.data, diff.data, w, h, { threshold: 0.1 });
      const ratio = n / (w * h);
      const ok = ratio <= MAX_RATIO && a.height === b.height;
      total++;
      const id = `${p.id}-${L}-${vpName}`;
      if (!ok) {
        failed++;
        writeFileSync(`${OUT}/${id}-old.png`, PNG.sync.write(pa));
        writeFileSync(`${OUT}/${id}-new.png`, PNG.sync.write(pb));
        writeFileSync(`${OUT}/${id}-diff.png`, PNG.sync.write(diff));
      }
      console.log(`${ok ? 'OK  ' : 'FEIL'} ${id} ${(ratio * 100).toFixed(3)} %${a.height !== b.height ? ` høyde ${a.height}→${b.height}` : ''}`);
    }
  }
}
await browser.close();
console.log(`${total - failed}/${total} like`);
process.exit(failed ? 1 : 0);
```

- [ ] **Step 6: Build the baseline from `main` in a separate worktree**

```bash
cd /Users/e/dev/agdir/finvaer
git worktree add ../finvaer-baseline main
cd ../finvaer-baseline && bun install && cp -r ../finvaer/.data . && bun run build && bash scripts/pages.sh
```
Expected: `../finvaer-baseline/dist/client` exists. (Uses the same `.data/` as the candidate so build-time weather matches.)

- [ ] **Step 7: Validate the harness: baseline against itself must be 100 % equal**

```bash
cd /Users/e/dev/agdir/finvaer
tests/pixel/serve.sh ../finvaer-baseline/dist 8801 & tests/pixel/serve.sh ../finvaer-baseline/dist 8802 & sleep 8
bun tests/pixel/run.ts http://localhost:8801 http://localhost:8802; kill %1 %2
```
Expected: `126/126 like` (21 pages × 2 languages × 3 viewports). If anything differs here, the page is not deterministic: fix the harness (extra clock pause, mask a random element), not the site. Record any masks needed in `pages.ts`.

- [ ] **Step 8: Gitignore and commit**

Add to `.gitignore`:
```
tests/pixel/out/
```
Add to `package.json` scripts: `"pixel": "bun tests/pixel/run.ts http://localhost:8801 http://localhost:8802"`.

```bash
git add tests/pixel tests/fixtures/pixel package.json bun.lock .gitignore
git commit -m "Pikselsammenligning per sidetype (gammelt mot nytt bygg) med frosne data og klokke"
```

---

## Phase 1: Foundations

### Task 2: String JSX runtime

**Files:**
- Create: `src/jsx/jsx-runtime.ts`, `src/jsx/jsx-dev-runtime.ts`
- Modify: `tsconfig.json`
- Test: `tests/jsx.test.ts`

- [ ] **Step 1: Write the failing test** — `tests/jsx.test.ts`

```tsx
import { describe, expect, test } from 'bun:test';
import { Fragment, cx, raw, render } from '../src/jsx/jsx-runtime';

describe('JSX til streng', () => {
  test('escaper tekst og attributter', () => {
    expect(render(<p title={'a"b<c'}>{'<script>&'}</p>)).toBe('<p title="a&quot;b&lt;c">&lt;script&gt;&amp;</p>');
  });
  test('raw sendes uendret', () => {
    expect(render(<div>{raw('<b>x</b>')}</div>)).toBe('<div><b>x</b></div>');
  });
  test('boolske og tomme attributter', () => {
    expect(render(<input disabled hidden={false} value={undefined} />)).toBe('<input disabled>');
  });
  test('void-elementer, tall, lister og fragmenter', () => {
    expect(render(<><br />{1}{[<i>a</i>, null, false, <i>b</i>]}</>)).toBe('<br>1<i>a</i><i>b</i>');
  });
  test('komponenter med children', () => {
    const Box = ({ children }: { children?: unknown }) => <section>{children}</section>;
    expect(render(<Box><span>x</span></Box>)).toBe('<section><span>x</span></section>');
  });
  test('cx slår sammen klasser', () => {
    expect(cx('a', false, 'b', { c: true, d: false }, null)).toBe('a b c');
  });
  test('Fragment er eksportert', () => {
    expect(render(Fragment({ children: ['x', 'y'] }))).toBe('xy');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/jsx.test.ts`
Expected: FAIL (cannot resolve `../src/jsx/jsx-runtime`).

- [ ] **Step 3: Implement the runtime** — `src/jsx/jsx-runtime.ts`

```ts
// JSX som ren streng (ingen DOM, intet rammeverk): brukes av bygget (scripts/build.ts) og i nettleseren (skallsidene,
// src/client/shell.ts). All tekst og alle attributter escapes; `raw()` bare for HTML vi selv har laget (JSON-LD, SVG fra bygget).
export class Html {
  constructor(readonly value: string) {}
  toString() { return this.value; }
}

type Child = Html | string | number | boolean | null | undefined | Child[];
type Props = Record<string, unknown> & { children?: Child };
type Component = (props: any) => Html;

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]!);

/** HTML som allerede er trygg (laget av oss): settes inn uten escaping. */
export const raw = (s: string) => new Html(s);

function children(c: Child): string {
  if (c == null || c === false || c === true) return '';
  if (c instanceof Html) return c.value;
  if (Array.isArray(c)) return c.map(children).join('');
  return escape(String(c));
}

function attrs(props: Props): string {
  let out = '';
  for (const [k, v] of Object.entries(props)) {
    if (k === 'children' || v == null || v === false) continue;
    out += v === true ? ` ${k}` : ` ${k}="${escape(v instanceof Html ? v.value : String(v))}"`;
  }
  return out;
}

export function jsx(type: string | Component, props: Props): Html {
  if (typeof type === 'function') return type(props);
  const open = `<${type}${attrs(props)}>`;
  if (VOID.has(type)) return new Html(open);
  return new Html(`${open}${children(props.children)}</${type}>`);
}
export const jsxs = jsx;
export const Fragment = (props: { children?: Child }) => new Html(children(props.children));

/** Klasser fra strenger og { klasse: betingelse } (som Astros class:list). */
export function cx(...parts: (string | false | null | undefined | Record<string, unknown>)[]): string {
  return parts.flatMap((p) => (!p ? [] : typeof p === 'string' ? [p] : Object.entries(p).filter(([, v]) => v).map(([k]) => k))).join(' ');
}

export const render = (h: Html | Child) => (h instanceof Html ? h.value : children(h));

export namespace JSX {
  export type Element = Html;
  export interface IntrinsicElements { [name: string]: Record<string, unknown> }
  export interface ElementChildrenAttribute { children: {} }
}
```

`src/jsx/jsx-dev-runtime.ts`:
```ts
// Bun bruker jsxDEV i utviklingsmodus; samme kjøretid.
export { Fragment, jsx as jsxDEV, type JSX } from './jsx-runtime';
```

- [ ] **Step 4: Point TypeScript and Bun at it** — `tsconfig.json`

```json
{
  "extends": "astro/tsconfigs/strict",
  "include": [".astro/types.d.ts", "**/*"],
  "exclude": ["dist"],
  "compilerOptions": {
    "types": ["bun"],
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "jsx": "react-jsx",
    "jsxImportSource": "vaer-jsx",
    "paths": {
      "vaer-jsx/jsx-runtime": ["./src/jsx/jsx-runtime.ts"],
      "vaer-jsx/jsx-dev-runtime": ["./src/jsx/jsx-dev-runtime.ts"]
    }
  }
}
```
(`extends`/`.astro` lines are replaced in Task 22 when Astro goes.)

- [ ] **Step 5: Run tests**

Run: `bun test tests/jsx.test.ts`
Expected: 7 pass.

- [ ] **Step 6: Commit**

```bash
git add src/jsx tests/jsx.test.ts tsconfig.json
git commit -m "JSX-kjøretid som lager strenger (escaping, raw, cx), for bygget og nettleseren"
```

### Task 3: Page render context

**Files:**
- Create: `src/jsx/page.ts`
- Test: `tests/jsx.test.ts` (append)

- [ ] **Step 1: Write the failing test** (append to `tests/jsx.test.ts`)

```tsx
import { page, withPage } from '../src/jsx/page';

describe('sidekontekst', () => {
  test('språk, sti og innsamlede stiler/skript', () => {
    const View = () => { page().styles.add('Header'); page().scripts.add('header'); return <p>{page().L}{page().path}</p>; };
    const { html, ctx } = withPage({ L: 'nn', path: '/oslo' }, () => <View />);
    expect(render(html)).toBe('<p>nn/oslo</p>');
    expect([...ctx.styles]).toEqual(['Header']);
    expect([...ctx.scripts]).toEqual(['header']);
  });
  test('page() utenfor en side kaster', () => {
    expect(() => page()).toThrow();
  });
});
```

- [ ] **Step 2: Run to fail** — `bun test tests/jsx.test.ts` → FAIL (module not found).

- [ ] **Step 3: Implement** — `src/jsx/page.ts`

```ts
// Konteksten for siden som tegnes nå (erstatter Astro.url og Astro.props-kjeden): språk, sti, og hvilke stilark og
// nettleserskript komponentene på siden trenger. Tegningen er synkron, så én variabel holder (både i bygget og nettleseren).
import type { Lang } from '../i18n';
import type { Html } from './jsx-runtime';

export type PageCtx = { L: Lang; path: string; styles: Set<string>; scripts: Set<string> };
let current: PageCtx | null = null;

export function page(): PageCtx {
  if (!current) throw new Error('page() brukt utenfor withPage');
  return current;
}

/** Tegner `fn` med sidekontekst. Barn tegnes før forelderen (JSX evaluerer argumentene først), så Base ser alt som er samlet inn. */
export function withPage(init: { L: Lang; path: string }, fn: () => Html): { html: Html; ctx: PageCtx } {
  const prev = current;
  const ctx: PageCtx = { ...init, styles: new Set(), scripts: new Set() };
  current = ctx;
  try { return { html: fn(), ctx }; } finally { current = prev; }
}
```

- [ ] **Step 4: Run** — `bun test tests/jsx.test.ts` → all pass.

- [ ] **Step 5: Commit**

```bash
git add src/jsx/page.ts tests/jsx.test.ts
git commit -m "Sidekontekst for visningene (språk, sti, stilark og skript per side)"
```

**Important ordering note for Base:** `Base` must render `<head>` *after* children have run. Because `jsx(Base, { children: jsx(Page…) })` evaluates `children` first, `page().styles` is complete when `Base` runs. Never call a child view lazily inside Base.

### Task 4: Asset pipeline (hashing + manifest)

**Files:**
- Create: `scripts/build/assets.ts`, `scripts/build/manifest.ts`
- Test: `tests/build-assets.test.ts`

- [ ] **Step 1: Failing test** — `tests/build-assets.test.ts`

```ts
import { describe, expect, test } from 'bun:test';
import { mkdtempSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hashedName, copyHashed } from '../scripts/build/assets';

describe('ressurser med hash', () => {
  test('navn med innholdshash', () => {
    expect(hashedName('winter-day.avif', new TextEncoder().encode('abc'))).toMatch(/^winter-day\.[a-z0-9]{8}\.avif$/);
  });
  test('kopierer og gir adresse', async () => {
    const src = mkdtempSync(join(tmpdir(), 'vaer-')), out = mkdtempSync(join(tmpdir(), 'vaer-'));
    mkdirSync(join(src, 'oslo'));
    writeFileSync(join(src, 'oslo', 'winter-day.webp'), 'x');
    const url = await copyHashed(join(src, 'oslo', 'winter-day.webp'), out);
    expect(url).toMatch(/^\/_astro\/winter-day\.[a-z0-9]{8}\.webp$/);
    expect(existsSync(join(out, url))).toBe(true);
  });
});
```

- [ ] **Step 2: Run to fail** — `bun test tests/build-assets.test.ts` → FAIL.

- [ ] **Step 3: Implement** — `scripts/build/assets.ts`

```ts
// Ressurser med innholdshash i navnet (/_astro/<navn>.<hash>.<ext>, samme mappe som før, så _headers og hurtigbuffer
// fortsetter å gjelde): bilder, fonter, CSS og JS. Hashen gjør at de kan bufres i ett år (immutable).
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

export function hashedName(file: string, bytes: Uint8Array): string {
  const ext = extname(file), stem = basename(file, ext);
  const h = Bun.hash(bytes).toString(36).padStart(8, '0').slice(0, 8);
  return `${stem}.${h}${ext}`;
}

/** Kopierer `src` til `<out>/_astro/` med hash; gir adressen. */
export async function copyHashed(src: string, out: string): Promise<string> {
  const name = hashedName(src, readFileSync(src));
  mkdirSync(join(out, '_astro'), { recursive: true });
  copyFileSync(src, join(out, '_astro', name));
  return `/_astro/${name}`;
}

/** Skriver en tekstressurs (CSS/JS) med hash; gir adressen. */
export async function writeHashed(name: string, body: string, out: string): Promise<string> {
  const file = hashedName(name, new TextEncoder().encode(body));
  mkdirSync(join(out, '_astro'), { recursive: true });
  await Bun.write(join(out, '_astro', file), body);
  return `/_astro/${file}`;
}
```

`scripts/build/manifest.ts` (image manifest consumed by `src/data/place-images.ts`):
```ts
// Bildeadressene (kilde → /_astro/...) for steder og felles scener; skrives til src/data/image-manifest.gen.json før sidene
// tegnes, og leses av src/data/place-images.ts (erstatter Vites import.meta.glob).
import { Glob } from 'bun';
import { copyHashed } from './assets';

export async function buildImageManifest(out: string): Promise<Record<string, string>> {
  const m: Record<string, string> = {};
  for (const pattern of ['places/*/*.{webp,avif}', 'scenes/*/*.{webp,avif}']) {
    for await (const f of new Glob(pattern).scan('src/data')) m[`./${f}`] = await copyHashed(`src/data/${f}`, out);
  }
  await Bun.write('src/data/image-manifest.gen.json', JSON.stringify(m, Object.keys(m).sort()));
  return m;
}
```

- [ ] **Step 4: Switch `place-images.ts` from `import.meta.glob` to the manifest**

Modify `src/data/place-images.ts:13`:
```ts
// Adressene kommer fra bygget (scripts/build/manifest.ts → image-manifest.gen.json).
import manifest from './image-manifest.gen.json';
const files: Record<string, string> = manifest;
```
and replace each later use of `files[path]` (was `{ src }` objects via `import: 'default'` → strings already) so the value is the URL string. Add `src/data/image-manifest.gen.json` to `.gitignore` and generate it once for the type checker: `bun -e "import { buildImageManifest } from './scripts/build/manifest'; await buildImageManifest('/tmp/vaer-assets')"`.

- [ ] **Step 5: Same for `places.ts` and `place-texts.ts`**: drop the `import.meta.glob` branch, keep the Bun branch only (the build runs in Bun). For the browser, places data is imported from a generated file:

In `src/data/places.ts` replace lines 83–87 with:
```ts
// Bygget og skriptene kjører i Bun og leser mappene direkte. Nettleseren får bare `place`-dataene fra places.gen.json,
// som bygget skriver (scripts/build/manifest.ts), så tekstene (about/poster) aldri havner i nettleserens JavaScript.
import generated from './places.gen.json';
const data: Record<string, PlaceData> = typeof Bun === 'undefined'
  ? (generated as Record<string, PlaceData>)
  : Object.fromEntries(Object.entries(bunPlaceModules()).map(([k, m]) => [k, m.place]));
```
Append to `buildImageManifest` (rename the file's export list accordingly):
```ts
export async function writePlacesData(): Promise<void> {
  const { bunPlaceModules } = await import('../../src/data/places');
  const data = Object.fromEntries(Object.entries(bunPlaceModules()).map(([k, m]) => [k, m.place]));
  await Bun.write('src/data/places.gen.json', JSON.stringify(data));
}
```
Add `src/data/places.gen.json` to `.gitignore`. In `src/data/place-texts.ts` keep only the Bun branch.

- [ ] **Step 6: Run tests + type check**

Run: `bun test && bunx tsc --noEmit -p .`
Expected: tests pass; tsc may still report Astro-file errors only (`.astro` files are not checked by tsc). No errors in `src/data/*.ts`.

- [ ] **Step 7: Commit**

```bash
git add scripts/build src/data/place-images.ts src/data/places.ts src/data/place-texts.ts tests/build-assets.test.ts .gitignore
git commit -m "Bildeadresser med hash fra bygget i stedet for import.meta.glob"
```

### Task 5: CSS pipeline

**Files:**
- Create: `scripts/build/css.ts`, `src/styles/order.ts`, `src/styles/components/` (filled during porting)
- Test: `tests/build-assets.test.ts` (append)

- [ ] **Step 1: Failing test** (append)

```ts
import { cssBundle } from '../scripts/build/css';

describe('CSS per side', () => {
  test('global først, så komponentene i fast rekkefølge, uansett innsamlingsrekkefølge', () => {
    const order = ['Header', 'WeatherPage'];
    const read = (n: string) => `/*${n}*/`;
    expect(cssBundle(new Set(['WeatherPage', 'Header']), order, read)).toBe('/*global*/\n/*Header*/\n/*WeatherPage*/');
  });
});
```

- [ ] **Step 2: Run to fail.**

- [ ] **Step 3: Implement** — `scripts/build/css.ts`

```ts
// Ett stilark per kombinasjon av komponenter på en side: global.css + komponentenes CSS i fast rekkefølge (src/styles/order.ts,
// samme rekkefølge som Astro la dem ut, så kaskaden blir lik). scripts/build.ts lagrer hver kombinasjon én gang, med hash.
export function cssBundle(used: Set<string>, order: string[], read: (name: string) => string): string {
  const missing = [...used].filter((n) => !order.includes(n));
  if (missing.length) throw new Error(`mangler i src/styles/order.ts: ${missing.join(', ')}`);
  return [read('global'), ...order.filter((n) => used.has(n)).map(read)].join('\n');
}
```
CSS is written unminified (minification belongs to the later payload diet, not this spec).

`src/styles/order.ts`:
```ts
// Rekkefølgen komponentenes CSS står i (lik Astros bygg, sjekket mot dist/_astro/*.css før overgangen). Nye komponenter legges til her.
export const CSS_ORDER: string[] = [];
```
(Filled while porting; Task 7 explains how to get the exact order.)

- [ ] **Step 4: Run** — `bun test tests/build-assets.test.ts` → pass.

- [ ] **Step 5: Commit**

```bash
git add scripts/build/css.ts src/styles/order.ts tests/build-assets.test.ts
git commit -m "Stilark per side: global.css og komponent-CSS i fast rekkefølge, med hash"
```

### Task 6: Client bundles

**Files:**
- Create: `scripts/build/client.ts`, `src/client/` (entries filled while porting)

- [ ] **Step 1: Implement** — `scripts/build/client.ts`

```ts
// Nettleserens JavaScript: hver fil i src/client/ er et inngangspunkt (tidligere <script> i en komponent). Bun.build med
// deling av felles kode; navn med hash. Gir { inngang → adresse }.
import { Glob } from 'bun';

export async function buildClient(out: string): Promise<Record<string, string>> {
  const entries = [...new Glob('*.ts').scanSync('src/client')].map((f) => `src/client/${f}`);
  const r = await Bun.build({
    entrypoints: entries, outdir: `${out}/_astro`, target: 'browser', format: 'esm', splitting: true, minify: true,
    naming: { entry: '[name].[hash].[ext]', chunk: 'c.[hash].[ext]', asset: '[name].[hash].[ext]' },
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  if (!r.success) throw new AggregateError(r.logs, 'klientbygget feilet');
  const map: Record<string, string> = {};
  for (const o of r.outputs) if (o.kind === 'entry-point') map[o.path.split('/').pop()!.split('.')[0]!] = `/_astro/${o.path.split('/').pop()}`;
  return map;
}
```

- [ ] **Step 2: Smoke test with one entry**

Create `src/client/header.ts` from the `<script>` in `src/components/Header.astro` (copy the script body verbatim; imports become relative to `src/client/`). Run:
```bash
bun -e "import { buildClient } from './scripts/build/client'; console.log(await buildClient('/tmp/vaer-client'))"
```
Expected: `{ header: "/_astro/header.<hash>.js" }`.

- [ ] **Step 3: Commit**

```bash
git add scripts/build/client.ts src/client/header.ts
git commit -m "Nettleserskript bygges med Bun.build (inngang per komponent, delte biter)"
```

---

## Phase 2: Port views and routes

### Task 7: Translation rules + worked example (`Agdir`) + `Route` type + page renderer

**Files:**
- Create: `src/views/Agdir.tsx`, `src/routes/types.ts`, `scripts/build/pages.ts`
- Create: `src/styles/components/` CSS files as components are ported

**Translation rules (apply to every `.astro` file):**

| Astro | New |
|---|---|
| frontmatter `---…---` | function body of the view |
| `Astro.props` | function parameter (typed `Props`) |
| `langOf(Astro.url)` | `page().L` |
| `Astro.url.pathname` | `page().path` |
| `<slot />` | `{children}` (`children?: Html` in Props) |
| `<slot name="head" />` / `Astro.slots.has('x')` | prop `head?: Html` / `props.head != null` |
| `set:html={s}` | child `{raw(s)}` (only for strings we build: JSON-LD, SVG paths, i18n strings that contain markup) |
| `class:list={[...]}` | `class={cx(...)}` |
| `{cond && <X/>}`, `.map()` | unchanged |
| `<style>…</style>` | move to `src/styles/components/<Name>.css`; replace `:global(X)` with `X`; add `page().styles.add('<Name>')` at the top of the view; add `'<Name>'` to `CSS_ORDER` |
| `<style is:global>` | append to `src/styles/global.css` (in the same position) |
| `<script>…</script>` | move body to `src/client/<kebab-name>.ts`; in the view call `page().scripts.add('<kebab-name>')` |
| `<script is:inline set:html>` | `<script>{raw(...)}</script>` in the view |
| `getStaticPaths()` + page file | `src/routes/<name>.tsx` exporting `route` (Task 7 Step 3) |
| `src/pages/nn/*` wrapper files | deleted: every route renders for `L` in `['nb','nn']` |
| `import x from '…woff2?url'` | `asset('…')` lookup from the build's manifest (`page`-independent, see Base in Task 8) |
| `Astro.redirect` / `new Response(null, {status:404})` | not in static routes; on-demand routes move to the worker (Task 15) |

**CSS order:** before porting, list the order Astro emits: `ls -1 ../finvaer-baseline/dist/client/_astro/*.css` and, for the city page, `grep -o '/_astro/[^"]*\.css' ../finvaer-baseline/dist/client/oslo.html`. Components appear in import order (layout first, then page components in source order). `CSS_ORDER` must follow that: `Header, LanguageSwitch, Install, Share, Search, Landscape, WeatherTimePanel, WeatherNow, WeatherStats, WeatherDayDialog, WeatherAlertDialog, WeatherPage, PlaceInfo, LocalityInfo, Measurements, …` — verify against the baseline files and adjust before Task 8's pixel run.

**Scoping caveat:** Astro's scoping adds an attribute selector (+0,1,0 specificity). After moving CSS out, a rule that relied on that extra specificity may lose to a global rule. Before porting each component run
`grep -ho '^\s*\.[a-z][a-z0-9-]*' src/components/*.astro | sort | uniq -d` to list class names defined in more than one component; namespace any duplicates with the component prefix during the port. The pixel run is the final check.

- [ ] **Step 1: Worked example** — `src/views/Agdir.tsx` from `src/components/Agdir.astro`

```tsx
// "Et produkt fra Agdir": lenke til eieren nederst på alle sider (PageLayout-bunntekst, kredittraden på forsiden og bysiden).
import { page } from '../jsx/page';
import { t } from '../i18n/common';

export function Agdir() {
  return <span class="agdir">{t(page().L).madeBy} <a href="https://agdir.no/" rel="noopener">Agdir</a></span>;
}
```
(No `<style>`/`<script>` in this component, so no CSS/JS registration.)

- [ ] **Step 2: Route type** — `src/routes/types.ts`

```ts
// En sidetype: hvilke stier den har (per språk) og hvordan en side tegnes. Bygget (scripts/build/pages.ts) går gjennom alle.
import type { Html } from '../jsx/jsx-runtime';
import type { Lang } from '../i18n';

export type Route<P = unknown> = {
  /** Bare for logg og feilmeldinger. */
  id: string;
  /** Stier uten språkprefiks ('/oslo'); bygget lager nb i roten og nn under /nn. `langs` begrenser (f.eks. sitemap bare én gang). */
  paths(): Promise<{ path: string; props: P }[]> | { path: string; props: P }[];
  render(props: P): Html;
  langs?: Lang[];
  /** 'html' (standard) eller rå fil (sitemap, json, csv): da gir render teksten. */
  kind?: 'html' | 'file';
};
```

- [ ] **Step 3: Page renderer** — `scripts/build/pages.ts`

```ts
// Tegner alle sidetyper til dist/client: /oslo → oslo.html, / → index.html, /nn → nn.html (som build.format 'file' i Astro).
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { withPage } from '../../src/jsx/page';
import { href, type Lang } from '../../src/i18n';
import type { Route } from '../../src/routes/types';

export const fileOf = (url: string, kind: 'html' | 'file') =>
  kind === 'file' ? url.slice(1) : url === '/' ? 'index.html' : `${url.slice(1)}.html`;

export async function renderRoutes(routes: Route<any>[], out: string, onPage: (ctx: { styles: Set<string>; scripts: Set<string> }) => void): Promise<string[]> {
  const written: string[] = [];
  for (const r of routes) {
    for (const { path, props } of await r.paths()) {
      for (const L of r.langs ?? (['nb', 'nn'] as Lang[])) {
        const url = href(L, path);
        const { html, ctx } = withPage({ L, path: url }, () => r.render(props));
        onPage(ctx);
        const file = join(out, fileOf(url, r.kind ?? 'html'));
        mkdirSync(dirname(file), { recursive: true });
        await Bun.write(file, (r.kind ?? 'html') === 'html' ? `<!DOCTYPE html>${html.value}` : html.value);
        written.push(file);
      }
    }
  }
  return written;
}
```
Asset URLs for CSS/JS are resolved inside `Base` via a build-provided registry (Task 8), not here.

- [ ] **Step 4: Commit**

```bash
git add src/views/Agdir.tsx src/routes/types.ts scripts/build/pages.ts
git commit -m "Porteringsregler, Route-typen og sidetegneren; Agdir som første visning"
```

### Task 8: Layouts and shared chrome + build orchestrator + first pixel run

**Files:**
- Create: `src/views/Base.tsx`, `src/views/PageLayout.tsx`, `src/views/{Install,Header,LanguageSwitch,Share,Search,Legal}.tsx`, matching `src/styles/components/*.css`, `src/client/{install,header,search,share,page-layout,base}.ts` (only for files that had `<script>`)
- Create: `src/jsx/assets.ts`, `scripts/build.ts`, `src/routes/legal.tsx`, `src/routes/not-found.tsx`

- [ ] **Step 1: Asset registry used by Base** — `src/jsx/assets.ts`

```ts
// Adresser for stilark, skript og fonter som bygget har laget (hash i navnet). Bygget fyller registeret før sidene tegnes.
export type AssetRegistry = { css(used: Set<string>): string; js(entry: string): string; file(key: string): string };
let reg: AssetRegistry | null = null;
export const setAssets = (r: AssetRegistry) => { reg = r; };
export const assets = (): AssetRegistry => { if (!reg) throw new Error('assets ikke satt'); return reg; };
```
The CSS writer from Task 5 is async; make the registry synchronous by building CSS bundles **after** rendering: `Base` emits a placeholder `<!--css:<sorted keys>-->`; `scripts/build.ts` replaces placeholders after all pages are rendered (one bundle per distinct key). Base therefore uses:
```tsx
{raw(`<link rel="stylesheet" href="__CSS__${[...page().styles].sort().join(',')}__">`)}
```
and `build.ts` rewrites `__CSS__<keys>__` in each written HTML file to the hashed URL. Scripts: `assets().js(name)` (client bundles are built before pages, so these are known).

- [ ] **Step 2: Port `Base.astro` → `src/views/Base.tsx`** following the rules. Font files: `assets().file('figtree-latin')` / `assets().file('bricolage-latin')`, registered by the build from `node_modules/@fontsource-variable/{figtree,bricolage-grotesque}/files/*-latin-wght-normal.woff2` via `copyHashed`. The fontsource CSS imports (`@fontsource-variable/*/wght.css`) become a `fonts` entry in `CSS_ORDER` placed before `global`: copy the two CSS files into `src/styles/components/fonts.css` at build time with their `url(./files/...)` rewritten to the hashed font URLs (do this in `scripts/build.ts`, Step 5). Scripts collected in `page().scripts` render at the end of `<body>` as `<script type="module" src={assets().js(name)}>`. The dev-only inline script (`import.meta.env.DEV`) is dropped (the `/dev` frame moves to the dev server, Task 21).

- [ ] **Step 3: Port** `PageLayout`, `Install`, `Header`, `LanguageSwitch`, `Share`, `Search`, `Legal` (rules table). Each `<script>` → `src/client/<kebab>.ts`.

- [ ] **Step 4: First routes** — `src/routes/legal.tsx` (om-oss, vilkar, personvern, informasjonskapsler: read `src/pages/{om-oss,vilkar,personvern,informasjonskapsler}.astro` and port them as four `route`s or one route with four paths) and `src/routes/not-found.tsx` (`langs: ['nb']`, path `/404`, plus `/nn/404` if the old build had it: check `ls ../finvaer-baseline/dist/client/*404*`).

- [ ] **Step 5: Build orchestrator** — `scripts/build.ts`

```ts
// Bygger hele nettstedet til dist/client (erstatter astro build + scripts/pages.sh). bun scripts/build.ts
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { copyHashed, writeHashed } from './build/assets';
import { buildImageManifest, writePlacesData } from './build/manifest';
import { buildClient } from './build/client';
import { cssBundle } from './build/css';
import { renderRoutes } from './build/pages';
import { writeRouting } from './build/routing';
import { buildWorker } from './build/worker';
import { setAssets } from '../src/jsx/assets';
import { CSS_ORDER } from '../src/styles/order';
import { ROUTES } from '../src/routes';

const OUT = 'dist/client';
const t0 = Date.now();
rmSync('dist', { recursive: true, force: true });
cpSync('public', OUT, { recursive: true });

await writePlacesData();
await buildImageManifest(OUT);
const js = await buildClient(OUT);
const fonts: Record<string, string> = {
  'figtree-latin': await copyHashed('node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', OUT),
  'bricolage-latin': await copyHashed('node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2', OUT),
};
await writeFontCss(fonts);
setAssets({ css: () => { throw new Error('css via plassholder'); }, js: (e) => js[e] ?? fail(`ukjent skript ${e}`), file: (k) => fonts[k] ?? fail(`ukjent fil ${k}`) });

const files = await renderRoutes(ROUTES, OUT, () => {});
// Stilark: én fil per sett med komponenter, plassholderne erstattes.
const urls = new Map<string, string>();
const read = (n: string) => readFileSync(n === 'global' ? 'src/styles/global.css' : `src/styles/components/${n}.css`, 'utf8');
for (const f of files.filter((x) => x.endsWith('.html'))) {
  let html = readFileSync(f, 'utf8');
  for (const m of html.matchAll(/__CSS__([^_]*)__/g)) {
    const key = m[1]!;
    if (!urls.has(key)) urls.set(key, await writeHashed('s.css', cssBundle(new Set(key ? key.split(',') : []), ['fonts', ...CSS_ORDER], read), OUT));
    html = html.replaceAll(m[0], urls.get(key)!);
  }
  writeFileSync(f, html);
}
await writeRouting(OUT);
await buildWorker(OUT);
console.log(`bygg: ${files.length} filer, ${urls.size} stilark, ${Object.keys(js).length} skript, ${((Date.now() - t0) / 1000).toFixed(1)} s`);

function fail(msg: string): never { throw new Error(msg); }
async function writeFontCss(f: Record<string, string>) {
  const css = ['figtree', 'bricolage-grotesque'].map((n) => readFileSync(`node_modules/@fontsource-variable/${n}/wght.css`, 'utf8')).join('\n')
    .replace(/url\(\.\/files\/figtree-latin-wght-normal\.woff2\)/g, `url(${f['figtree-latin']})`)
    .replace(/url\(\.\/files\/bricolage-grotesque-latin-wght-normal\.woff2\)/g, `url(${f['bricolage-latin']})`);
  // Øvrige tegnsett (latin-ext, kyrillisk …) kopieres også, med samme omskriving per fil.
  let out = css;
  for (const m of css.matchAll(/url\(\.\/files\/([^)]+)\)/g)) {
    const pkg = m[1]!.startsWith('figtree') ? 'figtree' : 'bricolage-grotesque';
    out = out.replaceAll(m[0], `url(${await copyHashed(`node_modules/@fontsource-variable/${pkg}/files/${m[1]}`, OUT)})`);
  }
  await Bun.write('src/styles/components/fonts.css', out);
}
```
Create `src/routes/index.ts`:
```ts
// Alle sidetyper bygget tegner. Rekkefølgen spiller ingen rolle.
import type { Route } from './types';
import { legalRoutes } from './legal';
import { notFound } from './not-found';
export const ROUTES: Route<any>[] = [...legalRoutes, notFound];
```
Create stubs so this task builds; Tasks 15–16 fill them:
`scripts/build/routing.ts`:
```ts
// _headers, _redirects og _routes.json (fylles ut i oppgave 16).
import { cpSync } from 'node:fs';
export async function writeRouting(out: string): Promise<void> {
  cpSync('deploy/pages/_headers', `${out}/_headers`);
  cpSync('deploy/pages/_redirects', `${out}/_redirects`);
}
```
`scripts/build/worker.ts`:
```ts
// Workeren (src/worker/index.ts) som én fil, dist/client/_worker.js (fylles ut i oppgave 15).
export async function buildWorker(_out: string): Promise<void> {}
```
Add `src/styles/components/fonts.css` to `.gitignore`.

- [ ] **Step 6: Build and pixel-check the legal pages and 404**

```bash
bun scripts/build.ts
tests/pixel/serve.sh ../finvaer-baseline/dist 8801 & tests/pixel/serve.sh dist 8802 & sleep 8
PIXEL_ONLY=legal,404 bun tests/pixel/run.ts http://localhost:8801 http://localhost:8802; kill %1 %2
```
Expected: `12/12 like`. If not, open `tests/pixel/out/*-diff.png`, fix CSS order/specificity or markup, repeat.

- [ ] **Step 7: Commit**

```bash
git add src/views src/client src/styles src/jsx/assets.ts src/routes scripts/build.ts scripts/build .gitignore
git commit -m "Base, PageLayout og felles deler portert; byggeskriptet tegner juridiske sider og 404 likt"
```

### Task 9: Weather page views

**Files:** port `WeatherPage`, `WeatherTimePanel`, `WeatherNow`, `WeatherStats`, `WeatherDayDialog`, `WeatherAlertDialog`, `Landscape`, `PlaceInfo`, `LocalityInfo`, `Measurements` → `src/views/*.tsx` + CSS + `src/client/{weather-page,measurements}.ts`.

- [ ] **Step 1:** Port the ten components with the rules table. `LocalityInfo` keeps the `all: readonly Locality[]` prop added on this branch; `WeatherPage`'s `<script>` becomes `src/client/weather-page.ts`:
```ts
import { initWeatherPage } from '../lib/weather-page';
initWeatherPage(document.querySelector<HTMLElement>('[data-place]')!);
```
(guarded so it is a no-op on shells until the body is rendered: `const root = document.querySelector<HTMLElement>('[data-place]'); if (root) initWeatherPage(root);` and export `initWeatherPage` again from `src/client/shell.ts` for shells.)
- [ ] **Step 2:** `bunx tsc --noEmit -p .` → no errors in `src/views`.
- [ ] **Step 3:** Commit: `git commit -m "Værsidens visninger portert til JSX"`.

### Task 10: City and town routes (+ `/sol`, `/fiske` per place)

**Files:** `src/routes/place.tsx` (from `src/pages/[place].astro`), `src/routes/place-sol.tsx`, `src/routes/place-fiske.tsx`, `src/routes/place-fiske-year.tsx`; port `FishingPage`, `FishBar`, `FishDayCard`, `FishRules`, `FishToc`, `FishingCalendar` views + CSS + `src/client/{fishing-page,fish-bar,fish-toc,fishing-calendar,place-sol}.ts`.

- [ ] **Step 1:** Port. Build-time weather data comes from `src/lib/data-fs.ts` exactly as the `.astro` pages did (read `src/pages/[place].astro` frontmatter: the same calls move into `paths()` so `render` stays synchronous):
```tsx
export const placeRoute: Route<{ place: Place; data: LocalityData | null; v: Locality }> = {
  id: 'place',
  async paths() {
    return Promise.all(places.map(async (place) => ({ path: `/${place.slug}`, props: { place, data: await readPlaceData(place.slug), v: localityOfPlace(place) } })));
  },
  render: (p) => <PlacePage {...p} />,
};
```
(`readPlaceData` = the function `[place].astro` uses today from `src/lib/data-fs.ts`; check its exact name with `grep -n export src/lib/data-fs.ts`.)
- [ ] **Step 2: Towns.** Add the 76 towns to the same route family: a town renders `[...locality].astro`'s body (WeatherPage + LocalityInfo with `all={localities}`) with build-time data from `.data/` for its grid cell (`cellId(v.lat, v.lon)`), plus the town text block (Task 19; until then render nothing). Town list:
```ts
import { pageLocalities } from '../lib/localities';
export const towns = pageLocalities.filter((v) => v.t === 'by');
```
Build-time data for cells: extend `scripts/data.sh` to also fetch `/data/<cell>.json` for each town cell into `.data/` (`bun -e` loop over `towns` printing cells, then the existing curl pattern in `scripts/data.sh`).
- [ ] **Step 3:** Register routes in `src/routes/index.ts`, build, pixel-check:
```bash
bun scripts/build.ts && (tests/pixel/serve.sh ../finvaer-baseline/dist 8801 & tests/pixel/serve.sh dist 8802 & sleep 8; PIXEL_ONLY=city,city-sol,city-fiske,town,town-fiske bun tests/pixel/run.ts http://localhost:8801 http://localhost:8802; kill %1 %2)
```
Expected: `30/30 like` (town pages: old SSR vs new static; the text block is masked).
- [ ] **Step 4:** Commit: `git commit -m "By- og stedssider (inkl. 76 Kartverket-byer) tegnes statisk av bygget"`.

### Task 11: Shared pages

**Files:** routes for `/` (`index`, port `HomeMap`, `NorwayMap` + `src/client/{home-map,norway-map}.ts`), `/sol`, `/maane`, `/fiske`, `/fiske/kalender`, `/steder`, counties (`CountyPage`), `/klima` + `/klima/<metric>` (port `ClimateBar`, `ClimateChart`).

- [ ] **Step 1:** Port each page file under `src/pages/` (not `nn/`, not `data/`, not on-demand ones) to a route module; the `.astro` page's frontmatter computations go to `paths()`.
- [ ] **Step 2:** Build + `PIXEL_ONLY=home,sol,maane,fiske,fishing-calendar,steder,county,klima,klima-metric` pixel run → `54/54 like`.
- [ ] **Step 3:** Commit: `git commit -m "Felles sider (forside, sol, måne, fiske, steder, fylker, klima) portert"`.

### Task 12: Non-HTML files

**Files:** `src/routes/files.ts`: `sitemap.xml`, `sitemap-<group>.xml`, `steder.json`, `steder-alle.json`, `klima.csv` (`kind: 'file'`, `langs: ['nb']`, render returns `raw(text)`).

- [ ] **Step 1:** Port the five `.ts` endpoints: their `GET` bodies become `render`. Add the 76 towns to the sitemap only if they were there before (`src/lib/sitemap.ts` `localities: () => byer()` — they are; unchanged).
- [ ] **Step 2: Test byte-equality** against the baseline:
```bash
for f in sitemap.xml sitemap-main.xml sitemap-localities.xml sitemap-counties.xml steder.json klima.csv; do cmp -s dist/client/$f ../finvaer-baseline/dist/client/$f && echo "lik $f" || echo "ULIK $f"; done
```
Expected: all `lik` (sitemap `lastmod` may differ by date only if it uses the build time: then compare with `diff <(sed 's/<lastmod>[^<]*//' …)`).
- [ ] **Step 3:** Commit: `git commit -m "Sitemap, steder.json, steder-alle.json og klima.csv fra bygget"`.

---

## Phase 3: Worker and shells

### Task 13: Data documents for shells

**Files:**
- Create: `src/lib/locality-json.ts`, `src/lib/point-json.ts`
- Test: `tests/locality-json.test.ts`

- [ ] **Step 1: Failing test** — `tests/locality-json.test.ts`

```ts
import { describe, expect, test } from 'bun:test';
import { localities, pageLocalities } from '../src/lib/localities';
import { localityDoc } from '../src/lib/locality-json';

describe('/data/locality/<slug>.json', () => {
  const small = pageLocalities.find((v) => v.t === 'grend')!;
  test('sted med naboer og søsken', () => {
    const d = localityDoc(localities, small.slug)!;
    expect(d.v.slug).toBe(small.slug);
    expect(d.neighbours).toHaveLength(12);
    expect(d.neighbours.every((n) => n.v.k !== small.k)).toBe(true);
    expect(d.siblings.every((s) => s.muni === small.muni)).toBe(true);
    expect(typeof d.sea).toBe('boolean');
  });
  test('kuraterte steder, byer og ukjente gir null', () => {
    expect(localityDoc(localities, 'oslo')).toBeNull();
    expect(localityDoc(localities, pageLocalities.find((v) => v.t === 'by')!.slug)).toBeNull();
    expect(localityDoc(localities, 'finnes-ikke')).toBeNull();
  });
});
```

- [ ] **Step 2: Run to fail.**

- [ ] **Step 3: Implement** — `src/lib/locality-json.ts`

```ts
// Dataene et skall for et lite sted trenger (src/client/shell.ts): stedet, 12 naboer, andre steder i kommunen og om det
// ligger ved sjøen. Regnes i workeren fra stedslisten, så hele listen aldri sendes til nettleseren.
import { bySea } from './scenes';
import { localityBySlug, neighbours, placeSlugs, siblings, type Locality } from './locality-base';

export type LocalityDoc = { v: Locality; neighbours: { v: Locality; km: number }[]; siblings: Locality[]; sea: boolean };

/** null for kuraterte steder, de 76 byene (statiske sider) og ukjente slug-er. */
export function localityDoc(all: readonly Locality[], slug: string): LocalityDoc | null {
  const v = localityBySlug(all, slug);
  if (!v || placeSlugs.has(slug) || v.t === 'by') return null;
  return { v, neighbours: neighbours(all, v, 12), siblings: siblings(all, v), sea: bySea(v.slug) };
}
```
`src/lib/point-json.ts`:
```ts
// Dataene et punktskall trenger (/sted, /adresse, /punkt): punktet fra Kartverket, høyde, nærmeste bygd, naboer og søsken.
// Samme oppslag som src/lib/point-route.ts gjorde i Astro-siden, nå som JSON fra workeren.
import { addressById, heightAt, placeByNumber, pointAt } from './geo-edge';
import { parsePointPath, type Point } from './kartverket';
import { pointId, pointPlace } from './grid-cells';
import { nearestLocality, neighbours, siblings, slugOfStedsnummer, type Locality } from './locality-base';
import type { WaitUntil } from './site';

export type PointDoc = { point: Point; alt: number | null; near: Locality; nearKm: number; neighbours: { v: Locality; km: number }[]; siblings: Locality[] };
export type PointLookup = { kind: 'sted'; nr: string } | { kind: 'adresse'; id: string } | { kind: 'punkt'; lat: string; lon: string };

const inNorway = (p: { lat: number; lon: number }) => !!pointPlace(pointId(p.lat, p.lon));

/** `{ redirect }` for et stedsnummer vi har som bygd; null for ukjent eller utenfor Norge. */
export async function pointDoc(all: readonly Locality[], q: PointLookup, wu?: WaitUntil): Promise<PointDoc | { redirect: string } | null> {
  let p: Point | null = null;
  if (q.kind === 'sted') {
    if (!/^[1-9]\d{0,8}$/.test(q.nr)) return null;
    const slug = slugOfStedsnummer(all, q.nr);
    if (slug) return { redirect: `/${slug}` };
    p = await placeByNumber(Number(q.nr), wu);
  } else if (q.kind === 'adresse') {
    p = await addressById(q.id, wu);
  } else {
    const c = parsePointPath(q.lat, q.lon);
    p = c && inNorway(c) ? await pointAt(c.lat, c.lon, wu) : null;
  }
  if (!p || !inNorway(p)) return null;
  const h = await heightAt(p.lat, p.lon, wu);
  const { v: near, km: nearKm } = nearestLocality(all, p);
  const v: Locality = { k: `pt:${p.path}`, n: p.name, slug: p.path, t: 'grend', muni: p.muni, county: p.county, lat: p.lat, lon: p.lon };
  return { point: p, alt: h == null ? null : Math.max(0, Math.round(h)), near, nearKm, neighbours: neighbours(all, v, 12), siblings: siblings(all, v) };
}
```

- [ ] **Step 4: Run** — `bun test tests/locality-json.test.ts` → pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/locality-json.ts src/lib/point-json.ts tests/locality-json.test.ts
git commit -m "Datadokumenter for skallsidene: /data/locality og /data/point"
```

### Task 14: Worker router (pure)

**Files:**
- Create: `src/worker/router.ts`
- Test: `tests/router.test.ts`

- [ ] **Step 1: Failing test** — `tests/router.test.ts`

```ts
import { describe, expect, test } from 'bun:test';
import { matchRoute } from '../src/worker/router';

describe('workerens ruter', () => {
  test('/data', () => {
    expect(matchRoute('/data/oslo.json')).toEqual({ kind: 'data' });
    expect(matchRoute('/data/locality/agassaeter.json')).toEqual({ kind: 'locality-json', slug: 'agassaeter' });
    expect(matchRoute('/data/point/sted/668391.json')).toEqual({ kind: 'point-json', q: { kind: 'sted', nr: '668391' } });
    expect(matchRoute('/data/point/adresse/4213-1036-1.json')).toEqual({ kind: 'point-json', q: { kind: 'adresse', id: '4213-1036-1' } });
    expect(matchRoute('/data/point/punkt/59,913/10,752.json')).toEqual({ kind: 'point-json', q: { kind: 'punkt', lat: '59,913', lon: '10,752' } });
  });
  test('sider som kan være skall', () => {
    expect(matchRoute('/agassaeter')).toEqual({ kind: 'maybe-shell', slug: 'agassaeter', fishing: false, L: 'nb' });
    expect(matchRoute('/nn/agassaeter/fiske')).toEqual({ kind: 'maybe-shell', slug: 'agassaeter', fishing: true, L: 'nn' });
    expect(matchRoute('/sted/668391')).toEqual({ kind: 'point', L: 'nb' });
    expect(matchRoute('/nn/punkt/59,913/10,752')).toEqual({ kind: 'point', L: 'nn' });
  });
  test('alt annet er statisk', () => {
    for (const p of ['/', '/nn', '/oslo/sol', '/steder.json', '/_astro/x.js', '/a/b/c', '/agassaeter/']) expect(matchRoute(p)).toEqual({ kind: 'static' });
  });
});
```

- [ ] **Step 2: Run to fail.**

- [ ] **Step 3: Implement** — `src/worker/router.ts`

```ts
// Hva en sti er, uten oppslag: /data-ressurs, mulig skall for et lite sted, punktside, eller statisk fil.
// Om et mulig skall virkelig er et lite sted, avgjør index.ts med stedslisten (ellers går det til ASSETS: by, fylke, 404).
import type { Lang } from '../i18n';
import type { PointLookup } from '../lib/point-json';

export type Match =
  | { kind: 'data' }
  | { kind: 'locality-json'; slug: string }
  | { kind: 'point-json'; q: PointLookup }
  | { kind: 'maybe-shell'; slug: string; fishing: boolean; L: Lang }
  | { kind: 'point'; L: Lang }
  | { kind: 'static' };

const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const STATIC_WORDS = new Set(['sol', 'maane', 'fiske', 'klima', 'steder', 'om-oss', 'vilkar', 'personvern', 'informasjonskapsler', 'nn', 'data', 'img', '_astro', '_shell']);

export function matchRoute(pathname: string): Match {
  let m: RegExpExecArray | null;
  if ((m = new RegExp(`^/data/locality/(${SLUG})\\.json$`).exec(pathname))) return { kind: 'locality-json', slug: m[1]! };
  if ((m = /^\/data\/point\/sted\/(\d{1,9})\.json$/.exec(pathname))) return { kind: 'point-json', q: { kind: 'sted', nr: m[1]! } };
  if ((m = /^\/data\/point\/adresse\/([0-9a-z-]+)\.json$/i.exec(pathname))) return { kind: 'point-json', q: { kind: 'adresse', id: m[1]! } };
  if ((m = /^\/data\/point\/punkt\/(-?[\d,]+)\/(-?[\d,]+)\.json$/.exec(pathname))) return { kind: 'point-json', q: { kind: 'punkt', lat: m[1]!, lon: m[2]! } };
  if (pathname.startsWith('/data/')) return { kind: 'data' };

  const L: Lang = pathname === '/nn' || pathname.startsWith('/nn/') ? 'nn' : 'nb';
  const p = L === 'nn' ? pathname.slice(3) : pathname;
  if (/^\/(sted\/\d{1,9}|adresse\/[0-9a-z-]+|punkt\/-?[\d,]+\/-?[\d,]+)$/i.test(p)) return { kind: 'point', L };
  if ((m = new RegExp(`^/(${SLUG})(/fiske)?$`).exec(p)) && !STATIC_WORDS.has(m[1]!)) return { kind: 'maybe-shell', slug: m[1]!, fishing: !!m[2], L };
  return { kind: 'static' };
}
```

- [ ] **Step 4: Run** — `bun test tests/router.test.ts` → pass.

- [ ] **Step 5: Commit**

```bash
git add src/worker/router.ts tests/router.test.ts
git commit -m "Workerens ruter som ren funksjon, med tester"
```

### Task 15: Worker entry + `/data` handlers + bundle

**Files:**
- Create: `src/worker/index.ts`, `src/worker/data.ts`, `src/worker/env.d.ts`
- Modify: `scripts/build/worker.ts`, `src/lib/localities-edge.ts` (take ASSETS from the request env instead of `cloudflare:workers`)
- Delete: `src/cloudflare-workers.d.ts`

- [ ] **Step 1: Env types** — `src/worker/env.d.ts`

```ts
// Bindingene i Cloudflare Pages: ASSETS = de statiske filene.
export type Env = { ASSETS: { fetch(req: Request | string): Promise<Response> } };
export type Ctx = { waitUntil(p: Promise<unknown>): void };
```

- [ ] **Step 2: Localities loader takes ASSETS explicitly** — replace `load()` in `src/lib/localities-edge.ts`:

```ts
// Stedslisten i workeren, lest én gang per isolat fra /steder-alle.json via ASSETS (src/worker/index.ts sender den inn).
import type { Locality } from './locality-base';

export const LOCALITIES_PATH = '/steder-alle.json';
type Assets = { fetch(req: Request): Promise<Response> };
let loading: Promise<readonly Locality[]> | undefined;

export function edgeLocalities(assets: Assets): Promise<readonly Locality[]> {
  loading ??= (async () => {
    const r = await assets.fetch(new Request(`https://assets.local${LOCALITIES_PATH}`));
    if (!r.ok) throw new Error(`${LOCALITIES_PATH}: ${r.status}`);
    return ((await r.json()) as { localities: Locality[] }).localities;
  })().catch((e) => { loading = undefined; throw e; });
  return loading;
}
```
`geo-edge.ts` calls `edgeLocalities()` in `searchJson` and `pointAt`: add an `all: readonly Locality[]` parameter to both instead (`searchJson(q, all, wu)`, `pointAt(lat, lon, all, wu)`) and pass it from the worker; update `point-json.ts` (`pointAt(c.lat, c.lon, all, wu)`).

- [ ] **Step 3: Data handlers** — `src/worker/data.ts` (from `src/pages/data/[name].ts`, `[kind]/[name].ts`, `nibio/[id].ts`: same logic, `APIRoute` → plain function)

```ts
// /data/*: samme behandlere som før (met.no, NVE, NOAA, Kartverket, NIBIO via src/lib/*-edge.ts), uten Astro.
import { alertsJson } from '../lib/alerts-edge';
import { dataJson, dataTarget } from '../lib/data-edge';
import { searchJson } from '../lib/geo-edge';
import { kpJson } from '../lib/kp-edge';
import { nveJson } from '../lib/nve-edge';
import type { Locality } from '../lib/locality-base';
import type { WaitUntil } from '../lib/site';

export const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff', 'Strict-Transport-Security': 'max-age=31536000',
};
const text = (body: string, status: number) => new Response(body, { status });

export async function dataResponse(url: URL, all: () => Promise<readonly Locality[]>, wu: WaitUntil): Promise<Response> {
  const rest = url.pathname.slice('/data/'.length);
  if (rest === 'sok.json') {
    const body = await searchJson(url.searchParams.get('q') ?? '', await all(), wu).catch(() => null);
    return body ? new Response(body, { headers: JSON_HEADERS }) : text('Kartverket er ikke tilgjengelig', 502);
  }
  if (!rest.includes('/')) {
    const shared: Record<string, (w: WaitUntil) => Promise<string | null>> = { 'alerts.json': alertsJson, 'kp.json': kpJson, 'nve.json': nveJson };
    if (!shared[rest] && !dataTarget(rest)) return text('Ikke funnet', 404);
    const body = await (shared[rest] ? shared[rest](wu) : dataJson(rest, wu)).catch(() => null);
    return body ? new Response(body, { headers: JSON_HEADERS }) : text('met.no er ikke tilgjengelig', 502);
  }
  return kindResponse(rest, wu);
}
```
`kindResponse` = the body of `src/pages/data/[kind]/[name].ts` and `src/pages/data/nibio/[id].ts`, copied with `params.kind`/`params.name`/`params.id` taken from `rest.split('/')` and `waitUntilOf(locals)` replaced by `wu`. Copy both files' logic verbatim into this function; keep their headers and status codes.

- [ ] **Step 4: Worker entry** — `src/worker/index.ts`

```ts
// Cloudflare Pages-worker: /data (proxy med hurtigbuffer i kanten), skall for små steder og punktsider, ellers statiske filer.
// Ingen HTML tegnes her.
import { edgeLocalities } from '../lib/localities-edge';
import { localityDoc } from '../lib/locality-json';
import { pointDoc } from '../lib/point-json';
import { localityBySlug, placeSlugs, slugOfStedsnummer } from '../lib/locality-base';
import { href } from '../i18n';
import { dataResponse, JSON_HEADERS } from './data';
import { matchRoute } from './router';
import type { Ctx, Env } from './env';

const WEEK = 604800;

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const url = new URL(request.url);
    const m = matchRoute(url.pathname);
    const wu = (p: Promise<unknown>) => ctx.waitUntil(p);
    const all = () => edgeLocalities(env.ASSETS);
    try {
      switch (m.kind) {
        case 'data': return await dataResponse(url, all, wu);
        case 'locality-json': {
          const d = localityDoc(await all(), m.slug);
          return d ? json(d, `public, max-age=3600, s-maxage=${WEEK}`) : new Response('Ikke funnet', { status: 404 });
        }
        case 'point-json': {
          const d = await pointDoc(await all(), m.q, wu);
          if (!d) return new Response('Ikke funnet', { status: 404 });
          return json(d, 'public, max-age=300');
        }
        case 'point': {
          // Et stedsnummer vi har som bygd: 301 til bygdesiden (som før).
          const nr = /\/sted\/(\d+)$/.exec(url.pathname)?.[1];
          const slug = nr ? slugOfStedsnummer(await all(), nr) : undefined;
          if (slug) return Response.redirect(new URL(href(m.L, `/${slug}`), url), 301);
          return shell(env, 'point', m.L, request);
        }
        case 'maybe-shell': {
          if (placeSlugs.has(m.slug)) break;
          const v = localityBySlug(await all(), m.slug);
          if (!v || v.t === 'by') break; // byer og ukjente: statiske sider eller 404 fra ASSETS
          return shell(env, m.fishing ? 'locality-fishing' : 'locality', m.L, request);
        }
      }
    } catch {
      if (m.kind === 'maybe-shell' || m.kind === 'point') return new Response('Prøv igjen om litt', { status: 503, headers: { 'Retry-After': '30' } });
      return new Response('Feil', { status: 502 });
    }
    return env.ASSETS.fetch(request);
  },
};

const json = (d: unknown, cache: string) => new Response(JSON.stringify(d), { headers: { ...JSON_HEADERS, 'Cache-Control': cache } });

async function shell(env: Env, type: 'locality' | 'locality-fishing' | 'point', L: 'nb' | 'nn', request: Request): Promise<Response> {
  const path = L === 'nn' ? `/nn/_shell/${type}` : `/_shell/${type}`;
  const r = await env.ASSETS.fetch(new Request(new URL(path, request.url), request));
  const out = new Response(r.body, r);
  out.headers.set('X-Robots-Tag', 'noindex, follow');
  out.headers.set('Cache-Control', 'public, max-age=300');
  return out;
}
```
(`point-json` returning `{ redirect }` is followed in the browser by `shell.ts`; the page route itself already answers `/sted/<nr>` for known localities with a 301.)

- [ ] **Step 5: Bundle** — `scripts/build/worker.ts`

```ts
// Workeren som én fil: dist/client/_worker.js. Stopper bygget hvis den blir større enn 100 KB (mål i spesifikasjonen).
import { statSync } from 'node:fs';
export async function buildWorker(out: string): Promise<void> {
  const r = await Bun.build({ entrypoints: ['src/worker/index.ts'], target: 'browser', format: 'esm', minify: true, outdir: out, naming: '_worker.js' });
  if (!r.success) throw new AggregateError(r.logs, 'workerbygget feilet');
  const kb = statSync(`${out}/_worker.js`).size / 1024;
  if (kb > 100) throw new Error(`_worker.js er ${kb.toFixed(0)} KB (maks 100)`);
  console.log(`worker: ${kb.toFixed(0)} KB`);
}
```

- [ ] **Step 6: Build and smoke-test**

```bash
bun scripts/build.ts
tests/pixel/serve.sh dist 8802 & sleep 6
for u in /data/oslo.json /data/alerts.json "/data/sok.json?q=Tvedestrand" /data/locality/agassaeter.json /data/point/sted/668391.json /agassaeter /sted/703165 /finnes-ikke-xyz /oslo; do printf '%-36s ' "$u"; curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' "http://localhost:8802$u"; done; kill %1
```
Expected: `200` for data and pages (`/agassaeter` 200 serves the shell once Task 16 exists; until then 404 from ASSETS is acceptable), `/sted/703165` → `301 …/agassaeter`, `/finnes-ikke-xyz` → `404`.

- [ ] **Step 7: Commit**

```bash
git rm src/cloudflare-workers.d.ts
git add src/worker scripts/build/worker.ts src/lib/localities-edge.ts src/lib/geo-edge.ts src/lib/point-json.ts
git commit -m "Ny worker uten Astro: /data, datadokumenter for skall og ruting; maks 100 KB"
```

### Task 16: Shells + browser rendering + routing files

**Files:**
- Create: `src/routes/shells.tsx`, `src/client/shell.ts`, `src/views/LocalityBody.tsx`, `src/views/PointBody.tsx`, `src/views/LocalityFishingBody.tsx`
- Modify: `scripts/build/routing.ts`, `src/routes/index.ts`

- [ ] **Step 1: Extract page bodies.** From `src/pages/[...locality].astro` and `src/components/PointPage.astro`, move everything below the data fetching into pure views taking already-fetched data:
```tsx
// src/views/LocalityBody.tsx: brødteksten for et lite sted (samme som [...locality].astro tegnet i workeren før).
export type LocalityBodyProps = { doc: LocalityDoc; data: LocalityData | null; cell: string };
export function LocalityBody({ doc, data, cell }: LocalityBodyProps) { /* the JSX from [...locality].astro's non-fishing branch, `v = doc.v`, LocalityInfo gets neighbours/siblings from doc */ }
export function localityHead(doc: LocalityDoc, data: LocalityData | null, L: Lang): { title: string; description: string } { /* the title/description lines from [...locality].astro */ }
```
`LocalityInfo` gets two new optional props `neighboursList`/`siblingsList`; when given they are used instead of computing from `all` (so the browser needs no locality list). Same pattern for `PointBody` (from `PointPage.astro`) and `LocalityFishingBody` (the `cv` branch).

- [ ] **Step 2: Shell route** — `src/routes/shells.tsx`

```tsx
// Ett skall per sidetype og språk (dist/client/_shell/<type>-<L>.html): Base og topptekst med tom <main>, som
// src/client/shell.ts fyller i nettleseren med de samme visningene som bygget bruker.
import { Base } from '../views/Base';
import { page } from '../jsx/page';
import type { Route } from './types';

type ShellType = 'locality' | 'locality-fishing' | 'point';
export const shellRoutes: Route<ShellType>[] = (['locality', 'locality-fishing', 'point'] as const).map((type) => ({
  id: `shell-${type}`,
  paths: () => [{ path: `/_shell/${type}`, props: type }],
  render: (type) => {
    page().scripts.add('shell');
    // Stilarkene skallet trenger er de samme som en ferdig side av typen: registrer dem her.
    for (const s of SHELL_STYLES[type]) page().styles.add(s);
    return <Base title="" description="" alternates={false}><main data-shell={type} /></Base>;
  },
}));
```
`SHELL_STYLES`: the exact `page().styles` set collected when rendering a real page of that type; compute it once in the build by rendering one town page and one point page and record the sets, or list them explicitly (`['Header','Landscape','WeatherTimePanel',…]`). Use the explicit list, checked by a build assertion that compares it to the set from the town page render. The build writes `/_shell/<type>.html` (nb) and `/nn/_shell/<type>.html` (nn), which is what `shell()` in the worker requests.

- [ ] **Step 3: Browser renderer** — `src/client/shell.ts`

```ts
// Fyller et skall i nettleseren: henter stedets data og været, tegner samme visning som bygget (JSX-strengen escapes),
// setter tittel og beskrivelse, og starter værsiden. Brukes for de ~4 600 små stedene og punktsidene (noindex).
import { render } from '../jsx/jsx-runtime';
import { withPage } from '../jsx/page';
import { langOf } from '../i18n';
import { cellId, pointId } from '../lib/grid-cells';
import { LocalityBody, localityHead } from '../views/LocalityBody';
import { LocalityFishingBody } from '../views/LocalityFishingBody';
import { PointBody, pointHead } from '../views/PointBody';
import { initWeatherPage } from '../lib/weather-page';
import { initFishingPage } from '../lib/fishing-page';
import type { LocalityDoc } from '../lib/locality-json';
import type { PointDoc } from '../lib/point-json';

const main = document.querySelector<HTMLElement>('main[data-shell]')!;
const L = langOf(location);
const path = L === 'nn' ? location.pathname.slice(3) : location.pathname;
const getJson = async <T>(u: string): Promise<T | null> => { const r = await fetch(u); return r.ok ? ((await r.json()) as T) : null; };

function put(body: { value: string }, head: { title: string; description: string }) {
  main.outerHTML = body.value;
  document.title = head.title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', head.description);
}

if (main.dataset.shell === 'point') {
  const doc = await getJson<PointDoc | { redirect: string }>(`/data/point${path}.json`);
  if (doc && 'redirect' in doc) location.replace(L === 'nn' ? `/nn${doc.redirect}` : doc.redirect);
  else if (!doc) location.replace(L === 'nn' ? '/nn/404' : '/404');
  else {
    const src = pointId(doc.point.lat, doc.point.lon, doc.alt);
    const data = await getJson(`/data/${src}.json`);
    const { html } = withPage({ L, path: location.pathname }, () => PointBody({ doc, data: data as never, src }));
    put(html, pointHead(doc, data as never, L));
    initWeatherPage(document.querySelector<HTMLElement>('[data-place]')!);
  }
} else {
  const slug = path.split('/')[1]!;
  const doc = await getJson<LocalityDoc>(`/data/locality/${slug}.json`);
  if (!doc) location.replace(L === 'nn' ? '/nn/404' : '/404');
  else if (main.dataset.shell === 'locality-fishing') {
    const { html } = withPage({ L, path: location.pathname }, () => LocalityFishingBody({ doc }));
    put(html, { title: document.title, description: '' });
    initFishingPage();
  } else {
    const cell = cellId(doc.v.lat, doc.v.lon);
    const data = await getJson(`/data/${cell}.json`);
    const { html } = withPage({ L, path: location.pathname }, () => LocalityBody({ doc, data: data as never, cell }));
    put(html, localityHead(doc, data as never, L));
    initWeatherPage(document.querySelector<HTMLElement>('[data-place]')!);
  }
}
```
`initFishingPage` = the body of the former `FishingPage.astro` `<script>` exported as a function from `src/lib/fishing-page.ts` (move it there in this step; `src/client/fishing-page.ts` becomes `import { initFishingPage } from '../lib/fishing-page'; initFishingPage();`).

The fishing shell's title/description: compute in `LocalityFishingBody`'s companion `localityFishingHead(doc, L)` from the same lines in `[...locality].astro`/`FishingPage.astro` and use it instead of `{ title: document.title, description: '' }`.

- [ ] **Step 4: Routing files** — replace `scripts/build/routing.ts`

```ts
// _headers (hashede filer i ett år, HTML kort), _redirects og _routes.json (100 regler: statiske sider som ikke trenger
// workeren, slik at de aldri teller som forespørsler til den).
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { places } from '../../src/data/places';
import { SHARED_PAGES } from '../../src/lib/sitemap';

export async function writeRouting(out: string): Promise<void> {
  cpSync('deploy/pages/_redirects', `${out}/_redirects`);
  const headers = readFileSync('deploy/pages/_headers', 'utf8');
  writeFileSync(`${out}/_headers`, `${headers.trimEnd()}\n\n/_astro/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/_shell/*\n  X-Robots-Tag: noindex\n`);
  const nn = (p: string) => (p === '/' ? '/nn' : `/nn${p}`);
  const pages = [...SHARED_PAGES, '/fiske/*', '/klima/*', '/klima.csv', '/steder.json'];
  const exclude = ['/_astro/*', '/img/*', '/favicon.svg', '/apple-touch-icon.png', '/manifest.webmanifest', '/robots.txt', '/sitemap*',
    ...pages, ...pages.filter((p) => p !== '/klima.csv' && p !== '/steder.json').map(nn)];
  const city = [...places].sort((a, b) => Number(!!b.big) - Number(!!a.big)).flatMap((p) => [`/${p.slug}`, `/${p.slug}/*`, nn(`/${p.slug}`), nn(`/${p.slug}/*`)]);
  for (const r of city) { if (exclude.length >= 99) break; exclude.push(r); }
  writeFileSync(`${out}/_routes.json`, JSON.stringify({ version: 1, include: ['/*'], exclude }, null, 1));
}
```
Check: the old `_headers` from `deploy/pages/_headers` already has `/_astro/*` immutable added by the Astro adapter at build time ("Injected immutable Cache-Control for /_astro/*"); avoid a duplicate block by checking `grep -n _astro deploy/pages/_headers` first. Also copy the IndexNow `.txt` exclusion as before (`readdirSync('public').filter(f => f.endsWith('.txt'))`).

- [ ] **Step 5: Register routes, build, pixel-check shells**

Add `...shellRoutes` to `ROUTES`. Then:
```bash
bun scripts/build.ts && (tests/pixel/serve.sh ../finvaer-baseline/dist 8801 & tests/pixel/serve.sh dist 8802 & sleep 8; PIXEL_ONLY=small,small-fiske,sted,adresse,punkt bun tests/pixel/run.ts http://localhost:8801 http://localhost:8802; kill %1 %2)
```
Expected: `30/30 like`. Typical failures: missing stylesheet in `SHELL_STYLES`, a whitespace difference between Astro's and JSX output (compare `outerHTML` of `main` in both via `page.evaluate`), or server-only values (sun times) computed from a different clock.

- [ ] **Step 6: Commit**

```bash
git add src/routes src/views src/client src/lib/fishing-page.ts scripts/build/routing.ts
git commit -m "Skall for små steder og punktsider, tegnet i nettleseren med samme visninger"
```

---

## Phase 4: Town texts

### Task 17: Town matching and source fetch

**Files:**
- Create: `scripts/town-texts.ts` (part 1: match + fetch), `src/data/towns.ts`
- Test: `tests/town-texts.test.ts`

- [ ] **Step 1: Failing test** — `tests/town-texts.test.ts` (pure parts only; no network)

```ts
import { describe, expect, test } from 'bun:test';
import { pickTownItem, verifyQuotes } from '../scripts/town-texts';

describe('bytekster', () => {
  test('velger byen, ikke kommunen, innen 5 km', () => {
    const items = [
      { id: 'Q1', label: 'Grimstad', types: ['Q755707'], km: 18 }, // kommune, langt unna punktet
      { id: 'Q2', label: 'Grimstad', types: ['Q15284'], km: 0.4 }, // tettsted
    ];
    expect(pickTownItem('Grimstad', items)?.id).toBe('Q2');
    expect(pickTownItem('Grimstad', [{ id: 'Q1', label: 'Grimstad', types: ['Q755707'], km: 18 }])).toBeNull();
  });
  test('sitater må finnes ordrett i kilden', () => {
    expect(verifyQuotes(['ligger ved Skagerrak'], 'Byen ligger ved Skagerrak og har …')).toEqual([]);
    expect(verifyQuotes(['har 30 000 innbyggere'], 'Byen har 23 000 innbyggere')).toEqual(['har 30 000 innbyggere']);
  });
});
```

- [ ] **Step 2: Run to fail.**

- [ ] **Step 3: Implement part 1** — `scripts/town-texts.ts`

```ts
// Tekster for de 76 Kartverket-byene (src/data/towns/<slug>.ts), skrevet av Claude Haiku 5.5 bare fra Wikipedia-artiklene
// om byen og kommunen (nb + nn), og kontrollert: hvert faktum må ha et ordrett sitat fra kilden. Kjøres sjelden, for hånd:
//   bun scripts/town-texts.ts fetch     → .data/towns/<slug>.json (kilder)
//   bun scripts/town-texts.ts generate  → batch til Claude (spør før den sender), så src/data/towns/<slug>.ts
// Teksten er avledet fra Wikipedia (CC BY-SA 4.0): sidene viser kilden.
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { km } from '../src/lib/locality-base';
import { pageLocalities } from '../src/lib/localities';
import { municipalityOf } from '../src/lib/locality-base';
import { UA } from '../src/lib/site';

// Wikidata-typer for tettsted/by/bygd (og underklasser vi godtar). Kommune (Q755707) godtas ikke som "byen".
const TOWN_TYPES = new Set(['Q15284', 'Q515', 'Q532', 'Q3957', 'Q486972', 'Q1549591', 'Q5084', 'Q15978631']);
export type Candidate = { id: string; label: string; types: string[]; km: number };

export function pickTownItem(name: string, items: Candidate[]): Candidate | null {
  const ok = items.filter((i) => i.km <= 5 && i.label.localeCompare(name, 'nb', { sensitivity: 'base' }) === 0 && i.types.some((t) => TOWN_TYPES.has(t)));
  return ok.sort((a, b) => a.km - b.km)[0] ?? null;
}

export function verifyQuotes(quotes: string[], source: string): string[] {
  const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
  const src = norm(source);
  return quotes.filter((q) => !src.includes(norm(q)));
}

export const towns = pageLocalities.filter((v) => v.t === 'by');

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return (await r.json()) as T;
}

/** Wikidata-elementer nær punktet (geosøk 5 km) med etikett og type. */
async function candidates(lat: number, lon: number): Promise<Candidate[]> {
  const q = `SELECT ?item ?label ?type ?coord WHERE {
    SERVICE wikibase:around { ?item wdt:P625 ?coord. bd:serviceParam wikibase:center "Point(${lon} ${lat})"^^geo:wktLiteral; wikibase:radius "5". }
    ?item wdt:P31 ?type. ?item rdfs:label ?label. FILTER(LANG(?label) = "nb") }`;
  const j = await getJson<{ results: { bindings: { item: { value: string }; label: { value: string }; type: { value: string }; coord: { value: string } }[] } }>(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`);
  const by = new Map<string, Candidate>();
  for (const b of j.results.bindings) {
    const id = b.item.value.split('/').pop()!, [lo, la] = b.coord.value.replace(/Point\(|\)/g, '').split(' ').map(Number);
    const c = by.get(id) ?? { id, label: b.label.value, types: [], km: km({ lat, lon }, { lat: la!, lon: lo! }) };
    c.types.push(b.type.value.split('/').pop()!);
    by.set(id, c);
  }
  return [...by.values()];
}

/** Artikkeltitler på nb- og nn-Wikipedia for et Wikidata-element. */
async function sitelinks(id: string): Promise<{ nb?: string; nn?: string }> {
  const j = await getJson<{ entities: Record<string, { sitelinks: Record<string, { title: string }> }> }>(
    `https://www.wikidata.org/wiki/Special:EntityData/${id}.json`);
  const s = j.entities[id]!.sitelinks;
  return { nb: s.nowiki?.title, nn: s.nnwiki?.title };
}

async function extract(lang: 'no' | 'nn', title: string): Promise<string> {
  const j = await getJson<{ query: { pages: Record<string, { extract?: string }> } }>(
    `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&redirects=1&titles=${encodeURIComponent(title)}`);
  return Object.values(j.query.pages)[0]?.extract ?? '';
}

export type TownSource = { slug: string; name: string; item: string | null; fallback: boolean; urls: string[]; text: string };

async function fetchAll(): Promise<void> {
  mkdirSync('.data/towns', { recursive: true });
  const report: string[] = [];
  for (const v of towns) {
    const file = `.data/towns/${v.slug}.json`;
    if (existsSync(file)) continue;
    const item = pickTownItem(v.n, await candidates(v.lat, v.lon));
    const muniName = municipalityOf(v)?.n;
    const titles = item ? await sitelinks(item.id) : {};
    const parts: { url: string; text: string }[] = [];
    for (const [lang, t] of [['no', titles.nb], ['nn', titles.nn]] as const) if (t) parts.push({ url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(t)}`, text: await extract(lang, t) });
    if (muniName) for (const lang of ['no', 'nn'] as const) {
      const t = `${muniName} kommune`;
      const text = await extract(lang, t);
      if (text) parts.push({ url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(t)}`, text });
    }
    const src: TownSource = { slug: v.slug, name: v.n, item: item?.id ?? null, fallback: !item, urls: parts.map((p) => p.url), text: parts.map((p) => `### ${p.url}\n${p.text}`).join('\n\n') };
    await Bun.write(file, JSON.stringify(src, null, 1));
    report.push(`${item ? 'by    ' : 'KOMMUNE'} ${v.slug} ${item?.id ?? ''} ${src.text.length} tegn`);
    await Bun.sleep(500); // vær snill mot Wikidata
  }
  console.log(report.join('\n'));
}

if (import.meta.main && process.argv[2] === 'fetch') await fetchAll();
```
(Verify the `TOWN_TYPES` IDs before running: `curl -s 'https://www.wikidata.org/wiki/Special:EntityData/Q15284.json' | grep -o '"nb":{"language":"nb","value":"[^"]*"' | head -1` should print a label like "tettsted"; drop IDs that are not town/urban-area types.)

- [ ] **Step 4: Run tests** — `bun test tests/town-texts.test.ts` → pass.

- [ ] **Step 5: Fetch sources (network, free)** — `bun scripts/town-texts.ts fetch`
Expected: 76 lines; any `KOMMUNE` lines are towns without a matched town article (fallback to municipality text). Report those to the owner in the final summary.

- [ ] **Step 6: Commit** (sources live in `.data/`, which is gitignored)

```bash
git add scripts/town-texts.ts tests/town-texts.test.ts
git commit -m "Bytekster del 1: finner byens Wikidata-element og henter Wikipedia-tekst (nb og nn)"
```

### Task 18: Generate with Claude Haiku 5.5 (Batch API) + verify

**Files:**
- Modify: `scripts/town-texts.ts` (part 2), `package.json` (`@anthropic-ai/sdk` dev dependency)
- Create: `src/data/towns.ts`, `src/data/towns/<slug>.ts` (generated)

- [ ] **Step 1:** `bun add -d @anthropic-ai/sdk`

- [ ] **Step 2: Append generation** to `scripts/town-texts.ts`

```ts
import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-haiku-5-5';
const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['about_nb', 'about_nn', 'fishing_nb', 'fishing_nn', 'facts'],
  properties: {
    about_nb: { type: 'string' }, about_nn: { type: 'string' },
    fishing_nb: { type: ['string', 'null'] }, fishing_nn: { type: ['string', 'null'] },
    facts: { type: 'array', items: { type: 'string' } },
  },
} as const;

const SYSTEM = `Du skriver korte, saklige stedsomtaler for en norsk værtjeneste (vaer.agdir.no), på bokmål og på ekte nynorsk.
Bruk bare opplysninger som står i kildeteksten brukeren gir. Ikke legg til noe du vet fra andre steder, ikke gjett, ikke rund av tall.
about_nb og about_nn: 120–200 ord hver. Hvor byen ligger (landsdel, fylke, kommune), landskapet rundt (sjø, fjord, innsjø, elv, fjell),
det som har betydning for vær og klima, og hva stedet er kjent for. Ingen superlativer, ingen reklamespråk, ingen overskrifter, ingen lister.
fishing_nb og fishing_nn: 40–80 ord om fiskevann som er navngitt i kilden (sjø, fjord, elv, innsjø) og hvor de ligger i forhold til byen.
Hvis kilden ikke navngir slike vann: null.
facts: for hver påstand i tekstene, et kort ordrett utdrag (5–20 ord) kopiert tegn for tegn fra kildeteksten som belegger den.
Nynorsk skal være ekte nynorsk (ikkje, kjem, vêret, i morgon, fjorden …), ikke bokmål med enkelte ord byttet.`;

export type TownText = { about: { nb: string; nn: string }; fishing: { nb: string; nn: string } | null; sources: string[]; municipalityFallback: boolean };

function townFile(t: TownText): string {
  return `// Generert av scripts/town-texts.ts (Claude Haiku 5.5 fra Wikipedia, CC BY-SA 4.0). Gjennomgått av eier før bruk.\n` +
    `import type { TownText } from '../towns';\nexport const text: TownText = ${JSON.stringify(t, null, 2)};\n`;
}

const numbersOk = (text: string, source: string) => (text.match(/\d[\d  ,.]*\d|\d/g) ?? []).every((n) => source.replace(/\s/g, '').includes(n.replace(/\s/g, '')));

async function generate(onlySlugs?: string[]): Promise<void> {
  const sources = towns.filter((v) => !onlySlugs || onlySlugs.includes(v.slug))
    .map((v) => JSON.parse(readFileSync(`.data/towns/${v.slug}.json`, 'utf8')) as TownSource);
  const client = new Anthropic();
  const requests = sources.map((s) => ({
    custom_id: s.slug,
    params: {
      model: MODEL, max_tokens: 4000, system: SYSTEM,
      output_config: { format: { type: 'json_schema' as const, schema: SCHEMA } },
      messages: [{ role: 'user' as const, content: `Sted: ${s.name}${s.fallback ? ' (kilden handler om kommunen, ikke selve byen: skriv om byen bare det kilden sier om den)' : ''}\n\nKildetekst:\n${s.text.slice(0, 60000)}` }],
    },
  }));
  const est = await client.messages.countTokens({ model: MODEL, system: SYSTEM, messages: requests[0]!.params.messages });
  console.log(`${requests.length} forespørsler, ~${est.input_tokens} inndata-tokens for den første. Batch-pris for Haiku 5.5 er halv listepris (0,10/0,50 USD per MTok).`);
  if (prompt('Send batchen? (ja/nei)') !== 'ja') return;
  const batch = await client.messages.batches.create({ requests });
  let b = batch;
  while (b.processing_status !== 'ended') { await Bun.sleep(30_000); b = await client.messages.batches.retrieve(batch.id); console.log(b.processing_status, b.request_counts); }
  const failed: string[] = [];
  mkdirSync('src/data/towns', { recursive: true });
  for await (const r of await client.messages.batches.results(batch.id)) {
    const src = sources.find((s) => s.slug === r.custom_id)!;
    if (r.result.type !== 'succeeded' || r.result.message.stop_reason !== 'end_turn') { failed.push(`${r.custom_id}: ${r.result.type}`); continue; }
    const block = r.result.message.content.find((c) => c.type === 'text');
    const out = JSON.parse(block && block.type === 'text' ? block.text : '{}') as { about_nb: string; about_nn: string; fishing_nb: string | null; fishing_nn: string | null; facts: string[] };
    const bad = verifyQuotes(out.facts, src.text);
    const texts = [out.about_nb, out.about_nn, out.fishing_nb ?? '', out.fishing_nn ?? ''];
    if (bad.length || !texts.every((t) => numbersOk(t, src.text))) { failed.push(`${r.custom_id}: ${bad.length} sitater uten belegg${texts.every((t) => numbersOk(t, src.text)) ? '' : ', tall uten belegg'}`); continue; }
    const t: TownText = { about: { nb: out.about_nb, nn: out.about_nn }, fishing: out.fishing_nb && out.fishing_nn ? { nb: out.fishing_nb, nn: out.fishing_nn } : null, sources: src.urls, municipalityFallback: src.fallback };
    await Bun.write(`src/data/towns/${r.custom_id}.ts`, townFile(t));
  }
  console.log(`ferdig: ${sources.length - failed.length} skrevet, ${failed.length} avvist\n${failed.join('\n')}`);
  if (failed.length) console.log(`Kjør på nytt for de avviste: bun scripts/town-texts.ts generate ${failed.map((f) => f.split(':')[0]).join(' ')}`);
}

if (import.meta.main && process.argv[2] === 'generate') await generate(process.argv.slice(3).length ? process.argv.slice(3) : undefined);
```

- [ ] **Step 3: Loader** — `src/data/towns.ts`

```ts
// Tekster for de 76 Kartverket-byene (scripts/town-texts.ts). Bare ved bygg; mangler en by, vises siden uten tekstblokk.
import { Glob } from 'bun';

export type TownText = { about: { nb: string; nn: string }; fishing: { nb: string; nn: string } | null; sources: string[]; municipalityFallback: boolean };
declare const require: (id: string) => { text: TownText };

const texts = new Map<string, TownText>(
  [...new Glob('*.ts').scanSync(`${import.meta.dir}/towns`)].map((f) => [f.replace(/\.ts$/, ''), require(`./towns/${f}`).text]),
);
export const townText = (slug: string) => texts.get(slug);
```

- [ ] **Step 4: Credentials and run (costs money: ask the owner first)**

Tell the owner: run `! ant auth login` (or set `ANTHROPIC_API_KEY`); then run `bun scripts/town-texts.ts generate`. The script prints the estimate and waits for `ja`. Expected: 76 files in `src/data/towns/`, or a list of rejected towns to rerun once. A town still rejected after one rerun gets no text (the page renders without the block) and is listed for the owner.

- [ ] **Step 5: Commit for owner review** (the owner reads the texts in the diff before Task 19 uses them)

```bash
git add scripts/town-texts.ts src/data/towns.ts src/data/towns package.json bun.lock
git commit -m "Bytekster del 2: generert med Claude Haiku 5.5 fra Wikipedia og kontrollert mot kilden"
```

### Task 19: Town text block on town pages

**Files:**
- Create: `src/views/TownText.tsx`, `src/styles/components/TownText.css`
- Modify: town branch of `src/routes/place.tsx` and the town `/fiske` route; `NOTICE.md`

- [ ] **Step 1: View**

```tsx
// Omtale av en Kartverket-by (src/data/towns.ts) under landskapet, med kilde (Wikipedia, CC BY-SA 4.0).
import { page } from '../jsx/page';
import type { TownText as T } from '../data/towns';

export function TownText({ text, part }: { text: T; part: 'about' | 'fishing' }) {
  const L = page().L;
  const body = part === 'about' ? text.about[L] : text.fishing?.[L];
  if (!body) return null;
  page().styles.add('TownText');
  return (
    <section class="tt" data-town-text>
      {body.split(/\n{2,}/).map((p) => <p>{p}</p>)}
      <p class="tt-src">{L === 'nn' ? 'Kjelde' : 'Kilde'}: {text.sources.map((u, i) => <>{i > 0 && ', '}<a href={u} rel="noopener">Wikipedia</a></>)} (CC BY-SA 4.0)</p>
    </section>
  );
}
```
`src/styles/components/TownText.css`: reuse the paragraph styles of `PlaceInfo` (copy its `.pi p` rules to `.tt p`; `.tt-src { font-size: 13px; opacity: 0.7; }`). Add `'TownText'` to `CSS_ORDER` after `PlaceInfo`. Components may return `null` (render nothing): update `src/jsx/jsx-runtime.ts` to `type Component = (props: any) => Html | null;` and in `jsx`: `if (typeof type === 'function') return type(props) ?? new Html('');`. Add to `tests/jsx.test.ts`:
```tsx
  test('komponent som gir null tegner ingenting', () => {
    const Nothing = () => null;
    expect(render(<div><Nothing /></div>)).toBe('<div></div>');
  });
```

- [ ] **Step 2:** Place `<TownText text={t} part="about" />` inside `LocalityInfo`'s slot on town pages (below the lead), and `part="fishing"` on the town `/fiske` page above the rules section.

- [ ] **Step 3:** `NOTICE.md`: add «Tekstene om Kartverket-byene (src/data/towns/) er laget med Claude Haiku 5.5 fra Wikipedia-artikler og er lisensiert CC BY-SA 4.0; kilden er lenket på hver side.»

- [ ] **Step 4:** Build, pixel run for `town,town-fiske` (block masked) → `12/12 like`; then check raw HTML contains the text:
```bash
curl -s http://localhost:8802/askim | grep -c 'data-town-text'
```
Expected: `1`.

- [ ] **Step 5:** Commit: `git commit -m "Bytekst og kilde på sidene for de 76 Kartverket-byene"`.

---

## Phase 5: Remove Astro, full verification

### Task 20: Remove Astro and old files

**Files:**
- Delete: `src/pages/`, `src/components/`, `src/layouts/`, `astro.config.mjs`, `deploy/pages/_worker.mjs`, `scripts/pages.sh`, `src/lib/point-route.ts`, `src/pages/steder-alle.json.ts` (ported)
- Modify: `package.json`, `tsconfig.json`, `knip.json`, `src/lib/localities.ts` comments, `src/lib/localities-edge.ts` comments

- [ ] **Step 1:** `git rm -r src/pages src/components src/layouts astro.config.mjs deploy/pages/_worker.mjs scripts/pages.sh src/lib/point-route.ts`
- [ ] **Step 2:** `bun remove astro @astrojs/cloudflare @astrojs/check`
- [ ] **Step 3:** `package.json` scripts:
```json
"dev": "bun scripts/dev.ts",
"build": "tsc --noEmit -p . && bun scripts/build.ts",
"check": "tsc --noEmit -p .",
"test": "bun test",
"lint": "knip",
"verify": "bun run check && bun test && knip",
"data": "bash scripts/data.sh",
"weather": "WEATHER_OUT=.data/oslo.json bun scripts/weather.ts",
"deploy": "bash scripts/data.sh && bun run build && cd dist && wrangler pages deploy --project-name=${PAGES_PROJECT:-agdir-vaer} --branch=main --commit-dirty=true",
"pixel": "bun tests/pixel/run.ts http://localhost:8801 http://localhost:8802"
```
(`wrangler.toml` for deploy: `scripts/build/routing.ts` writes `dist/wrangler.toml` with the same three lines `scripts/pages.sh` wrote; add that.)
- [ ] **Step 4:** `tsconfig.json`: replace `"extends": "astro/tsconfigs/strict"` with explicit strict options and drop `.astro/types.d.ts`:
```json
{
  "include": ["**/*"],
  "exclude": ["dist", "node_modules"],
  "compilerOptions": {
    "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true,
    "noUncheckedIndexedAccess": true, "skipLibCheck": true, "resolveJsonModule": true, "isolatedModules": true,
    "lib": ["ES2023", "DOM", "DOM.Iterable"], "types": ["bun"],
    "noUnusedLocals": true, "noUnusedParameters": true,
    "jsx": "react-jsx", "jsxImportSource": "vaer-jsx",
    "paths": { "vaer-jsx/jsx-runtime": ["./src/jsx/jsx-runtime.ts"], "vaer-jsx/jsx-dev-runtime": ["./src/jsx/jsx-dev-runtime.ts"] }
  }
}
```
(Compare with `node_modules/astro/tsconfigs/strict.json` before deleting it and keep any option it set that the code relies on; `noUncheckedIndexedAccess` is there because the code uses `!` after index access.)
- [ ] **Step 5:** `knip.json` entries: `scripts/*.ts`, `src/worker/index.ts`, `src/client/*.ts`, `src/routes/index.ts`, `src/data/places/*/index.ts`, `src/data/towns/*.ts`, `tests/**/*.ts`; remove `ignoreUnresolved`.
- [ ] **Step 6:** `bun run verify` → 0 errors, all tests pass, knip clean. Fix every finding (unused exports from the port, etc.).
- [ ] **Step 7:** Commit: `git commit -m "Astro fjernet: bygget, workeren og visningene er egne"`.

### Task 21: Dev server, CI, docs, skills

**Files:**
- Create: `scripts/dev.ts`
- Modify: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`, `scripts/README.md`, `.claude/skills/{ny-side,ny-sted,kjor-lokalt}/SKILL.md`

- [ ] **Step 1: Dev server** — `scripts/dev.ts`

```ts
// Lokal utvikling: bygger, starter wrangler pages dev (ekte worker og ASSETS) på 4331, og bygger på nytt ved endringer i src/.
// /dev (PC og telefon side om side) og /dev/horizons (horisontredigering) serveres av en liten Bun-server på 4332.
import { watch } from 'node:fs';
import { spawn } from 'bun';

const build = () => spawn(['bun', 'scripts/build.ts'], { stdout: 'inherit', stderr: 'inherit' }).exited;
await build();
spawn(['./node_modules/.bin/wrangler', 'pages', 'dev', 'dist/client', '--port', '4331'], { stdout: 'inherit', stderr: 'inherit' });
let timer: Timer | undefined;
watch('src', { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(build, 200); });
console.log('http://localhost:4331');
```
The `/dev` frame and horizon editor: port `src/pages/dev.astro` and `src/pages/dev/horizons.astro` (deleted in Task 20: recover them with `git show HEAD~1:src/pages/dev.astro`) into `scripts/dev/` as two static HTML files plus the `/__horizons` GET/POST handler from `astro.config.mjs`, served by `Bun.serve` on 4332 within `scripts/dev.ts`.

- [ ] **Step 2: CI**: in `ci.yml` and `deploy.yml` replace `bun run build` + `bash scripts/pages.sh` with `bun run build`; the deploy step's `cd dist && wrangler pages deploy` stays. Keep pinned action SHAs unchanged. Do **not** push; the workflows change only in the working tree.

- [ ] **Step 3: Docs**: update CLAUDE.md (Commands, Architecture: build/worker/views/routes/shells/towns; remove Astro statements), README.md, CONTRIBUTING.md (how to add a page: new view + route, nb/nn automatic), `scripts/README.md` (town-texts.ts, build.ts), skills `ny-side`, `ny-sted`, `kjor-lokalt` (commands). English for CLAUDE.md/README.md, bokmål for the rest.

- [ ] **Step 4:** `bun run verify` → clean.

- [ ] **Step 5:** Commit: `git commit -m "Utviklingsserver, CI og dokumentasjon for bygget uten Astro"`.

### Task 22: Full verification (gate before any push)

- [ ] **Step 1: Fresh build from clean state**

```bash
rm -rf dist node_modules && bun install && bun run data && bun run build
```
Expected: build log prints `worker: <100 KB`, file counts (~585 + 304 town files + 6 shells), no errors.

- [ ] **Step 2: Full pixel run (all page types, nb + nn, three viewports)**

```bash
tests/pixel/serve.sh ../finvaer-baseline/dist 8801 & tests/pixel/serve.sh dist 8802 & sleep 8
bun run pixel; kill %1 %2
```
Expected: `126/126 like`. Any failure: fix and rerun this step; do not proceed with failures.

- [ ] **Step 3: Worker CPU check**

```bash
tests/pixel/serve.sh dist 8802 & sleep 6
for i in $(seq 1 200); do for u in /agassaeter /agassaeter/fiske /data/locality/agassaeter.json /sted/703165 /punkt/59,913/10,752 /oslo /askim; do curl -s -o /dev/null "http://localhost:8802$u"; done; done
kill %1
```
Then profile with `wrangler pages dev --inspector-port 9229` and Chrome DevTools (skill `cloudflare:workers-profiling`) for one `/agassaeter` and one `/data/locality/…` request. Expected: well under 5 ms CPU for shells and locality JSON (excluding the one-time list load per isolate, which is a ~550 KB `JSON.parse`, ~3 ms).

- [ ] **Step 4: SEO check (raw HTML, no JS)**

```bash
for u in /oslo /askim /nn/askim; do echo "== $u"; curl -s "http://localhost:8802$u" | grep -o -E '<title>[^<]*|<meta name="description" content="[^"]{0,60}|<link rel="canonical"[^>]*|application/ld\+json|data-town-text' | head -6; done
curl -sI http://localhost:8802/agassaeter | grep -i x-robots-tag
```
Expected: title, description, canonical, JSON-LD on all three; `data-town-text` on the town pages; `X-Robots-Tag: noindex, follow` on the small place.

- [ ] **Step 5: Size report for the owner**

```bash
ls -la dist/client/_worker.js; du -sh dist/client/_astro/*.css | sort -h | tail -3; du -sh dist/client/_astro/*.js | sort -h | tail -3
curl -s http://localhost:8802/agassaeter | wc -c; curl -s http://localhost:8802/askim | wc -c
```

- [ ] **Step 6: Clean up the baseline worktree** (after the owner has seen the results): `git worktree remove ../finvaer-baseline`.

- [ ] **Step 7: Stop.** Report to the owner: pixel results, worker size and CPU, SEO check, town texts that fell back to municipality or were rejected, and the size report. **Do not push or deploy**; the owner decides.

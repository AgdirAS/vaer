// Stale-while-revalidate i kanten (src/lib/edge-cache.ts) med en falsk Cache API i stedet for Cloudflare.
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { swr } from '../src/lib/edge-cache';

class FakeCache {
  store = new Map<string, Response>();
  async match(r: Request) { return this.store.get(r.url)?.clone(); }
  async put(r: Request, res: Response) { this.store.set(r.url, res); }
}

let cache: FakeCache;
const g = globalThis as unknown as { caches?: { default: FakeCache } };
beforeEach(() => { cache = new FakeCache(); g.caches = { default: cache }; });
afterEach(() => { delete g.caches; });

const opt = { staleMax: 60e3, keepSec: 3600 };
const counter = () => { let n = 0; return { produce: async () => ({ body: `v${++n}`, exp: Date.now() + 10e3 }), get n() { return n; } }; };

describe('swr', () => {
  test('ferskt svar hentes én gang og gis fra bufferen etterpå', async () => {
    const c = counter();
    expect(await swr('/k', c.produce, opt)).toBe('v1');
    expect(await swr('/k', c.produce, opt)).toBe('v1');
    expect(c.n).toBe(1);
  });

  test('foreldet: gammelt straks, nytt i bakgrunnen (waitUntil)', async () => {
    await cache.put(new Request('https://vaer.agdir.no/k'), new Response('gammel', { headers: { 'X-Exp': String(Date.now() - 1), 'X-Gen': String(Date.now() - 1000) } }));
    const bg: Promise<unknown>[] = [];
    const c = counter();
    expect(await swr('/k', c.produce, { ...opt, waitUntil: (p) => bg.push(p) })).toBe('gammel');
    await Promise.all(bg);
    expect(await swr('/k', c.produce, opt)).toBe('v1');
  });

  test('for gammelt: venter på nytt svar', async () => {
    await cache.put(new Request('https://vaer.agdir.no/k'), new Response('eldgammel', { headers: { 'X-Exp': '0', 'X-Gen': '0' } }));
    expect(await swr('/k', counter().produce, { ...opt, waitUntil: () => {} })).toBe('v1');
  });

  test('kilden svarer ikke: foreldet svar brukes heller enn ingenting, men ikke for gammelt', async () => {
    const fail = async () => null;
    await cache.put(new Request('https://vaer.agdir.no/a'), new Response('foreldet', { headers: { 'X-Exp': '0', 'X-Gen': String(Date.now()) } }));
    expect(await swr('/a', fail, opt)).toBe('foreldet');
    await cache.put(new Request('https://vaer.agdir.no/b'), new Response('eldgammel', { headers: { 'X-Exp': '0', 'X-Gen': '0' } }));
    expect(await swr('/b', fail, opt)).toBeNull();
  });

  test('uten Cache API (lokalt) hentes alt hver gang', async () => {
    delete g.caches;
    const c = counter();
    await swr('/k', c.produce, opt); await swr('/k', c.produce, opt);
    expect(c.n).toBe(2);
  });
});

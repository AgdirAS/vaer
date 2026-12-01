// Språk i adressen, søkenøkler med æ/ø/å, og hva /data og bygdesidene godtar (alt annet skal bli 404).
import { describe, expect, test } from 'bun:test';
import { bare, href, langOf } from '../src/i18n';
import { norm } from '../src/lib/search';
import { cellId, cellPlace } from '../src/lib/grid-cells';
import { dataTarget } from '../src/lib/data-edge';
import { localities, parseLocalityPath, placeSlugs } from '../src/lib/localities';

describe('språk i adressen', () => {
  test('langOf', () => {
    expect(langOf('/nn/oslo')).toBe('nn');
    expect(langOf('/nn')).toBe('nn');
    expect(langOf('/nn.html')).toBe('nn');
    expect(langOf('/nnn')).toBe('nb');
    expect(langOf('/oslo')).toBe('nb');
  });
  test('href og bare er hverandres omvendte', () => {
    expect(href('nn', '/oslo')).toBe('/nn/oslo');
    expect(href('nn', '/')).toBe('/nn');
    expect(href('nb', '/nn/oslo')).toBe('/oslo');
    expect(bare('/nn')).toBe('/');
    for (const p of ['/', '/oslo', '/oslo/fiske/2027']) expect(bare(href('nn', p))).toBe(p);
  });
});

describe('søkenøkkel', () => {
  test('æ, ø, å og skrivemåter uten norske bokstaver gir samme nøkkel', () => {
    expect(norm('Tromsø')).toBe(norm('tromso'));
    expect(norm('Tromsø')).toBe(norm('Tromsoe'));
    expect(norm('Ålesund')).toBe(norm('Aalesund'));
    expect(norm('Ålesund')).toBe(norm('alesund'));
  });
});

describe('/data', () => {
  test('kuraterte steder, celler i Norge og summary godtas', () => {
    expect(dataTarget('oslo.json')).toMatchObject({ slug: 'oslo' });
    expect(dataTarget('summary.json')).toBe('summary');
    expect(dataTarget(`${cellId(59.91, 10.75)}.json`)).toMatchObject({ lat: 59.9, lon: 10.8 });
  });
  test('alt annet avvises (ingen åpen met.no-mellommann)', () => {
    expect(dataTarget('oslo')).toBeNull();
    expect(dataTarget('ukjent.json')).toBeNull();
    expect(cellPlace('c400-100')).toBeNull(); // utenfor Norge
    expect(cellPlace('c599-107x')).toBeNull();
    expect(cellPlace('c780-155')).not.toBeNull(); // Svalbard
  });
});

describe('bygdesider på forespørsel', () => {
  const lokal = localities.find((v) => !placeSlugs.has(v.slug))!;
  test('/<sted> og /<sted>/fiske', () => {
    expect(parseLocalityPath(lokal.slug)).toMatchObject({ kind: 'locality', v: { slug: lokal.slug } });
    expect(parseLocalityPath(`${lokal.slug}/fiske`)).toMatchObject({ kind: 'fishing' });
  });
  test('kuraterte steder, ukjente steder og andre undersider gir 404', () => {
    expect(parseLocalityPath('oslo')).toBeNull();
    expect(parseLocalityPath('finnes-ikke-123')).toBeNull();
    expect(parseLocalityPath(`${lokal.slug}/sol/x`)).toBeNull();
    expect(parseLocalityPath(undefined)).toBeNull();
  });
});

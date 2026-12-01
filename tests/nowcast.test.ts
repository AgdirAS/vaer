// Nedbør de neste 90 min fra MET Nowcast (src/lib/nowcast.ts): når det begynner og når det gir seg.
import { describe, expect, test } from 'bun:test';
import { nowcastNote, slimNowcast, type Nowcast } from '../src/lib/nowcast';

const start = '2026-12-01T18:00:00Z', t0 = Date.parse(start);
const nc = (rate: number[]): Nowcast => ({ start, step: 5, rate });
const dry = (n: number) => Array<number>(n).fill(0), wet = (n: number) => Array<number>(n).fill(1.2);

describe('nowcastNote', () => {
  test('opphold nå, regn om 15 min', () => {
    expect(nowcastNote(nc([...dry(3), ...wet(10), ...dry(5)]), 'rain', 'nb', t0)).toBe('Regn om ca. 15 min');
    expect(nowcastNote(nc([...dry(3), ...wet(10), ...dry(5)]), 'snow', 'nn', t0)).toBe('Snø om kring 15 min');
  });
  test('regn nå, gir seg når det er opphold i minst 15 min', () => {
    // Et kort opphold (5 min) teller ikke.
    expect(nowcastNote(nc([...wet(4), 0, ...wet(3), ...dry(6)]), 'rain', 'nb', t0)).toBe('Regnet gir seg om ca. 40 min');
  });
  test('ingen endring de neste 90 min gir null (timesvarselet tar over)', () => {
    expect(nowcastNote(nc(dry(18)), 'rain', 'nb', t0)).toBeNull();
    expect(nowcastNote(nc(wet(18)), 'rain', 'nb', t0)).toBeNull();
  });
  test('tiden regnes fra nå, ikke fra starten av serien', () => {
    expect(nowcastNote(nc([...dry(6), ...wet(12)]), 'rain', 'nb', t0 + 10 * 60e3)).toBe('Regn om ca. 20 min');
  });
  test('for gamle data gir null', () => {
    expect(nowcastNote(nc([...dry(3), ...wet(15)]), 'rain', 'nb', t0 + 80 * 60e3)).toBeNull();
  });
});

describe('slimNowcast', () => {
  const body = (coverage: string) => ({ properties: { meta: { radar_coverage: coverage }, timeseries: [{ time: start, data: { instant: { details: { precipitation_rate: 0.14 } } } }] } });
  test('bare med radardekning', () => {
    expect(slimNowcast(body('ok'))).toEqual({ start, step: 5, rate: [0.1] });
    expect(slimNowcast(body('temporarily unavailable'))).toBeNull();
  });
});

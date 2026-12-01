// Nordlys (src/lib/aurora.ts): Kp etter breddegrad, mørke og skyer.
import { describe, expect, test } from 'bun:test';
import { auroraActivity, auroraChance, auroraDark, bestAurora, kpAt, kpNeeded, slimKp } from '../src/lib/aurora';

const kp = slimKp([
  { time_tag: '2026-12-01T18:00:00', kp: 2, observed: 'observed' },
  { time_tag: '2026-12-01T21:00:00', kp: 5, observed: 'predicted' },
  { bad: true },
]);
const TROMSO = { lat: 69.65, lon: 18.96 }, OSLO = { lat: 59.91, lon: 10.75 };

describe('Kp', () => {
  test('slimKp hopper over rader uten tid eller Kp, og tiden er UTC', () => {
    expect(kp).toEqual([{ t: '2026-12-01T18:00:00Z', kp: 2 }, { t: '2026-12-01T21:00:00Z', kp: 5 }]);
  });
  test('kpAt finner 3-timersblokken', () => {
    expect(kpAt(kp, Date.parse('2026-12-01T20:59:00Z'))).toBe(2);
    expect(kpAt(kp, Date.parse('2026-12-01T21:00:00Z'))).toBe(5);
    expect(kpAt(kp, Date.parse('2026-12-02T00:00:00Z'))).toBeNull();
  });
  test('lengre nord trengs mindre aktivitet', () => {
    expect(kpNeeded(TROMSO.lat)).toBe(1);
    expect(kpNeeded(78)).toBe(1);
    expect(kpNeeded(OSLO.lat)).toBeCloseTo(6.05, 1);
    expect(kpNeeded(58)).toBe(7);
  });
  test('aktivitet: 0 en Kp under det som trengs, ½ akkurat nok, 1 en over', () => {
    expect(auroraActivity(2, TROMSO.lat)).toBe(1);
    expect(auroraActivity(5, OSLO.lat)).toBe(0);
    expect(auroraActivity(6, 60)).toBe(0.5);
    expect(auroraActivity(null, TROMSO.lat)).toBe(0);
  });
});

describe('sjanse', () => {
  const evening = Date.parse('2026-12-01T21:30:00Z');
  test('mørke: ingenting i skumringen, fullt fra −12°', () => {
    expect(auroraDark(-3)).toBe(0);
    expect(auroraDark(-9)).toBe(0.5);
    expect(auroraDark(-20)).toBe(1);
  });
  test('klar himmel i Tromsø om kvelden gir full sjanse, overskyet nesten ingen', () => {
    expect(auroraChance(kp, TROMSO.lat, TROMSO.lon, evening, 0)).toBe(1);
    expect(auroraChance(kp, TROMSO.lat, TROMSO.lon, evening, 90)).toBeLessThan(0.05);
  });
  test('bestAurora velger den beste klare timen og hopper over for lave sjanser', () => {
    const hours = [
      { time: '2026-12-01T19:00:00Z', cloud: 100 },
      { time: '2026-12-01T22:00:00Z', cloud: 10 },
    ];
    const best = bestAurora(kp, TROMSO.lat, TROMSO.lon, hours, Date.parse('2026-12-01T18:30:00Z'));
    expect(best?.ms).toBe(Date.parse('2026-12-01T22:00:00Z'));
    expect(bestAurora(kp, OSLO.lat, OSLO.lon, hours, Date.parse('2026-12-01T18:30:00Z'))).toBeNull();
  });
});

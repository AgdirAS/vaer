// met.no → vaer-JSON: dagsinndeling etter Oslo-tid og overgangen fra 1-times- til 6-timersoppføringer.
import { describe, expect, test } from 'bun:test';
import { buildCity, buildSummary, type MetnoBody } from '../src/lib/metno';
import { dayKey } from '../src/lib/sky/time';

const spot = { slug: 'test', name: 'Test', loc: 'i Test', lat: 59.9, lon: 10.7 };
const now = new Date('2026-12-01T12:00:00Z');

/** Syntetisk met.no-svar: 1 h-oppføringer i `h1` timer, deretter 6 h-oppføringer, alle med 1 mm nedbør. */
function body(h1: number, h6: number): MetnoBody {
  const step = (i: number) => (i < h1 ? i : h1 + (i - h1) * 6);
  const timeseries = Array.from({ length: h1 + h6 }, (_, i) => {
    const one = i < h1;
    const next = { summary: { symbol_code: 'cloudy' }, details: { precipitation_amount: 1 } };
    return {
      time: new Date(now.valueOf() + step(i) * 3600e3).toISOString(),
      data: {
        instant: { details: { air_temperature: i % 10, wind_speed: 3, air_pressure_at_sea_level: 1013 } },
        ...(one ? { next_1_hours: next } : { next_6_hours: next }),
      },
    };
  });
  return { geometry: { coordinates: [10.7, 59.9, 12] }, properties: { timeseries } };
}

describe('buildCity', () => {
  const city = buildCity(spot, body(48, 19), { fetched: now, lastModified: null, expires: null }, now);

  test('timer beholder span 1 og 6', () => {
    expect(city.hours.filter((h) => h.span === 1)).toHaveLength(48);
    expect(city.hours.filter((h) => h.span === 6)).toHaveLength(19);
  });

  test('dager etter Oslo-tid, uten dobbelttelling av nedbør', () => {
    expect(city.days[0]!.date).toBe('2026-12-01');
    // 1. desember fra 13:00 til midnatt Oslo-tid: 11 timer à 1 mm.
    expect(city.days[0]!.precip).toBe(11);
    // En hel dag med bare 1 h-oppføringer: 24 mm.
    expect(city.days[1]!.precip).toBe(24);
  });

  test('siste dag tas ikke med hvis den har én oppføring', () => {
    // 48 × 1 h + 19 × 6 h fra 1.12. 13:00 (siste kl. 01 natt til 9.12.): siste oppføring er alene på sin dag og skal ikke bli en egen dag.
    const lastHour = dayKey(city.hours.at(-1)!.time);
    expect(city.hours.filter((h) => dayKey(h.time) === lastHour)).toHaveLength(1);
    expect(city.days.at(-1)!.date).not.toBe(lastHour);
    for (const d of city.days) expect(city.hours.filter((h) => dayKey(h.time) === d.date).length).toBeGreaterThan(1);
  });

  test('stedet og høyden over havet følger med', () => {
    expect(city.place).toEqual({ slug: 'test', name: 'Test', lat: 59.9, lon: 10.7, alt: 12 });
  });
});

describe('buildSummary', () => {
  test('48 timer fra inneværende time, bare 1 h-oppføringer', () => {
    const city = buildCity(spot, body(30, 10), { fetched: now, lastModified: null, expires: null }, now);
    const s = buildSummary([city], now);
    const row = s.places[0]!;
    expect(row.t).toHaveLength(48);
    expect(row.t.slice(0, 30).every((x) => x != null)).toBe(true);
    expect(row.t.slice(30).every((x) => x == null)).toBe(true);
  });
});

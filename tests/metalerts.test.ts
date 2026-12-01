// Farevarsler fra MET: omforming og hvilke varsler som gjelder et sted (src/lib/metalerts.ts).
// Fixture: tre virkelige varsler (1.12.2026) fra api.met.no MetAlerts 2.0 (CC BY 4.0).
import { describe, expect, test } from 'bun:test';
import { alertsFor, slimAlerts } from '../src/lib/metalerts';
import geo from './fixtures/metalerts.json';

const alerts = slimAlerts(geo);
const during = Date.parse('2026-12-01T20:00:00Z');

describe('slimAlerts', () => {
  test('nivå, type, tidsrom og kommuner', () => {
    const is = alerts.find((a) => a.event === 'Is')!;
    expect(is).toMatchObject({ level: 'yellow', kind: 'ice', sea: false, from: '2026-12-01T18:00:00+00:00' });
    expect(is.munis).toContain('1806'); // Narvik
    expect(alerts.filter((a) => a.sea).every((a) => a.kind === 'wind' && a.munis.length === 0)).toBe(true);
  });
  test('koordinatene er rundet til 3 desimaler', () => {
    const r3 = (n: number) => Math.round(n * 1000) / 1000;
    for (const a of alerts) for (const r of a.rings) for (const [x, y] of r) expect([r3(x), r3(y)]).toEqual([x, y]);
  });
});

describe('alertsFor', () => {
  test('landvarsel etter kommunenummer', () => {
    expect(alertsFor(alerts, { lat: 68.44, lon: 17.43, muni: '1806', coast: true }, during).map((a) => a.event)).toContain('Is');
    expect(alertsFor(alerts, { lat: 59.91, lon: 10.75, muni: '0301', coast: true }, during)).toHaveLength(0);
  });
  test('sjøvarsel bare for steder ved sjøen i eller nær området', () => {
    const vardo = { lat: 70.37, lon: 31.11, muni: '5634' };
    expect(alertsFor(alerts, { ...vardo, coast: true }, during).some((a) => a.sea)).toBe(true);
    expect(alertsFor(alerts, { ...vardo, coast: false }, during).some((a) => a.sea)).toBe(false);
  });
  test('utløpte varsler vises ikke', () => {
    expect(alertsFor(alerts, { lat: 68.44, lon: 17.43, muni: '1806', coast: true }, Date.parse('2026-12-03T00:00:00Z'))).toHaveLength(0);
  });
});

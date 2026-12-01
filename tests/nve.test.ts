// NVE-varsler (src/lib/nve.ts): lokaltid, døgnvarsler slått sammen, og hvilke snøskredvarsler som vises.
import { describe, expect, test } from 'bun:test';
import { mergeDays, nveAlerts, slimAvalanche, slimFloodSlide } from '../src/lib/nve';
import { osloLocal } from '../src/lib/sky/time';

const flood = (from: string, to: string, level = 2) => ({ ActivityLevel: String(level), ValidFrom: from, ValidTo: to, MunicipalityCsvString: '4601;4627;', CountyList: [{ Name: 'Vestland' }], MainText: 'Varsel om flomfare', WarningText: 'None', AdviceText: 'Rens stikkrenner.' });

describe('NVE', () => {
  test('norsk lokaltid uten tidssone blir UTC (vinter +1, sommer +2)', () => {
    expect(new Date(osloLocal('2026-12-01T07:00:00')).toISOString()).toBe('2026-12-01T06:00:00.000Z');
    expect(new Date(osloLocal('2026-07-01T07:00:00')).toISOString()).toBe('2026-07-01T05:00:00.000Z');
  });
  test('grønt nivå tas ikke med; tekst «None» blir borte', () => {
    const ws = slimFloodSlide([flood('2026-12-01T07:00:00', '2026-12-02T06:59:59'), flood('2026-12-01T07:00:00', '2026-12-02T06:59:59', 1)], 'flood');
    expect(ws).toHaveLength(1);
    expect(ws[0]).toMatchObject({ type: 'flood', level: 2, munis: ['4601', '4627'], area: 'Vestland', text: 'Varsel om flomfare', advice: 'Rens stikkrenner.' });
  });
  test('like varsler for to døgn på rad blir ett', () => {
    const ws = slimFloodSlide([flood('2026-12-01T07:00:00', '2026-12-02T06:59:59'), flood('2026-12-02T07:00:00', '2026-12-03T06:59:59')], 'flood');
    const m = mergeDays(ws);
    expect(m).toHaveLength(1);
    expect(m[0]!.to).toBe(new Date(osloLocal('2026-12-03T06:59:59')).toISOString());
    // Ulikt nivå slås ikke sammen.
    expect(mergeDays(slimFloodSlide([flood('2026-12-01T07:00:00', '2026-12-02T06:59:59'), flood('2026-12-02T07:00:00', '2026-12-03T06:59:59', 3)], 'flood'))).toHaveLength(2);
  });
  test('snøskred: faregrad 2 bare på fjellsider, 3 overalt, regioner uten varsel ikke', () => {
    const av = (n: number) => slimAvalanche([{ DangerLevel: String(n), RegionName: 'Tromsø', ValidFrom: '2026-12-01T00:00:00', ValidTo: '2026-12-01T23:59:59', MainText: 'x' }]);
    expect(slimAvalanche([{ DangerLevel: '0', RegionName: 'Oslo' }])).toHaveLength(0);
    expect(nveAlerts(av(2), 'nb', false)).toHaveLength(0);
    expect(nveAlerts(av(2), 'nb', true)[0]).toMatchObject({ level: 'yellow', event: 'Snøskred, faregrad 2 (moderat)', src: 'nve' });
    expect(nveAlerts(av(3), 'nn', false)[0]).toMatchObject({ level: 'orange', event: 'Snøskred, faregrad 3 (betydeleg)' });
  });
});

// Oslo-tid, dagsgrenser og sol/måne: det som er lettest å få galt (sommertid, mørketid, midnattssol).
import { describe, expect, test } from 'bun:test';
import { addDays, dayKey, hhmm, hourOf, osloDay, osloDayStart } from '../src/lib/sky/time';
import { moonTimes, sunTimes, twilightTimes } from '../src/lib/weather';

const TROMSO = { lat: 69.65, lon: 18.96 };
const OSLO = { lat: 59.91, lon: 10.75 };

describe('Oslo-tid', () => {
  test('dagnøkkel og time følger Oslo, ikke UTC', () => {
    expect(dayKey('2026-12-01T23:30:00Z')).toBe('2026-12-02'); // vinter: UTC+1
    expect(dayKey('2026-07-01T22:30:00Z')).toBe('2026-07-02'); // sommer: UTC+2
    expect(hourOf('2026-12-01T23:00:00Z')).toBe(0); // midnatt er 0, ikke 24
    expect(hhmm('2026-12-01T13:05:00Z')).toBe('14:05');
  });

  test('addDays krysser måneder, år og skuddår', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  test('dagens start er 23:00 UTC om vinteren og 22:00 UTC om sommeren', () => {
    expect(new Date(osloDayStart('2026-12-01')).toISOString()).toBe('2026-11-30T23:00:00.000Z');
    expect(new Date(osloDayStart('2026-07-01')).toISOString()).toBe('2026-06-30T22:00:00.000Z');
  });

  test('dagene med sommertidsskifte har 23 og 25 timer', () => {
    const hours = (key: string) => { const [a, b] = osloDay(key); return (b - a) / 3600e3; };
    expect(hours('2026-03-29')).toBe(23);
    expect(hours('2026-10-25')).toBe(25);
    expect(hours('2026-12-01')).toBe(24);
  });

  test('huskede dag/time/hhmm er lik toLocale*String rundt sommertidsskiftene', () => {
    const opt = { timeZone: 'Europe/Oslo' } as const;
    for (const from of [Date.UTC(2026, 2, 28, 12), Date.UTC(2026, 9, 24, 12), Date.UTC(1999, 11, 31, 12)]) {
      for (let t = from; t < from + 36 * 3600e3; t += 7 * 60e3 + 13e3) {
        expect(dayKey(t)).toBe(new Date(t).toLocaleDateString('sv-SE', opt));
        expect(hourOf(t)).toBe(Number(new Date(t).toLocaleString('en-GB', { ...opt, hour: '2-digit', hourCycle: 'h23' })));
        expect(hhmm(t)).toBe(new Date(t).toLocaleTimeString('en-GB', { ...opt, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
      }
    }
    expect(dayKey('ikke en dato')).toBe('Invalid Date');
  });
});

describe('Sol', () => {
  test('Oslo: oppgang og nedgang ved vintersolverv, innenfor to minutter av almanakken', () => {
    const s = sunTimes('2026-12-21', OSLO.lat, OSLO.lon);
    expect(hhmm(s.rise!)).toMatch(/^09:1[6-9]$/);
    expect(hhmm(s.set!)).toMatch(/^15:1[1-4]$/);
    expect(s.day).toBeGreaterThan(5 * 60 + 50);
    expect(s.day).toBeLessThan(6 * 60 + 5);
  });

  test('Tromsø i mørketida: ingen oppgang eller nedgang, null minutter sol', () => {
    const s = sunTimes('2026-12-21', TROMSO.lat, TROMSO.lon);
    expect(s.rise).toBeNull();
    expect(s.set).toBeNull();
    expect(s.day).toBe(0);
  });

  test('Tromsø med midnattssol: hele døgnet sol', () => {
    const s = sunTimes('2026-06-21', TROMSO.lat, TROMSO.lon);
    expect(s.rise).toBeNull();
    expect(s.set).toBeNull();
    expect(s.day).toBe(1440);
  });

  test('alle tider ligger innenfor Oslo-dagen', () => {
    for (const key of ['2026-03-29', '2026-10-25', '2026-06-21']) {
      const [a, b] = osloDay(key);
      const s = sunTimes(key, OSLO.lat, OSLO.lon), m = moonTimes(key, OSLO.lat, OSLO.lon);
      for (const d of [s.rise, s.set, m.rise, m.set]) if (d) expect(d.valueOf() >= a && d.valueOf() < b).toBe(true);
    }
  });

  test('Oslo midt på sommeren: lyse netter uten astronomisk mørke', () => {
    const [, , astro] = twilightTimes('2026-06-21', OSLO.lat, OSLO.lon, 'nb');
    expect(astro!.up).toBeNull();
    expect(astro!.down).toBeNull();
  });
});

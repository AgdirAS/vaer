// Havet (src/lib/sea.ts): tidevann fra Kartverket, bølger fra MET, og hvordan det påvirker fiskevurderingen.
import { describe, expect, test } from 'bun:test';
import { nextTides, oceanAt, parseTides, slimOcean, type Sea } from '../src/lib/sea';
import { fishDay, periods } from '../src/lib/fishing';

const XML = `<tide><locationdata><location name="Eydehavn" code="EYD"/>
<data type="prediction" unit="cm">
<waterlevel value="46.0" time="2026-12-01T02:39:00+00:00" flag="low"/>
<waterlevel value="73.2" time="2026-12-01T09:16:00+00:00" flag="high"/>
<waterlevel value="42.0" time="2026-12-01T15:36:00+00:00" flag="low"/>
</data></locationdata></tide>`;
const ARENDAL = { lat: 58.46, lon: 8.77 };

describe('havet', () => {
  test('tidevann: stasjon, flo og fjære i UTC', () => {
    const t = parseTides(XML);
    expect(t.station).toBe('Eydehavn');
    expect(t.tides).toEqual([
      { t: '2026-12-01T02:39:00.000Z', high: false, cm: 46 },
      { t: '2026-12-01T09:16:00.000Z', high: true, cm: 73 },
      { t: '2026-12-01T15:36:00.000Z', high: false, cm: 42 },
    ]);
    expect(nextTides({ ...t, ocean: [] }, Date.parse('2026-12-01T10:00:00Z'))).toEqual({ low: t.tides[2] });
  });
  test('Oceanforecast: temperatur og bølger, nærmeste time', () => {
    const ocean = slimOcean({ properties: { timeseries: [
      { time: '2026-12-01T18:00:00Z', data: { instant: { details: { sea_water_temperature: 8.24, sea_surface_wave_height: 1.66 } } } },
    ] } });
    expect(ocean).toEqual([{ t: '2026-12-01T18:00:00Z', temp: 8.2, wave: 1.7 }]);
    expect(oceanAt({ station: '', tides: [], ocean }, Date.parse('2026-12-01T19:00:00Z'))?.wave).toBe(1.7);
    expect(oceanAt({ station: '', tides: [], ocean }, Date.parse('2026-12-02T00:00:00Z'))).toBeNull();
  });
});

describe('fiskevurdering ved sjøen', () => {
  const key = '2026-12-01';
  const major = periods(key, ARENDAL.lat, ARENDAL.lon, 'nb').find((p) => p.kind === 'major')!;
  const base = fishDay(key, ARENDAL.lat, ARENDAL.lon, null, 'nb');
  test('tidevannsskifte i en hovedperiode gir pluss', () => {
    const sea: Sea = { station: 'X', tides: [{ t: major.at.toISOString(), high: true, cm: 70 }], ocean: [] };
    const f = fishDay(key, ARENDAL.lat, ARENDAL.lon, null, 'nb', sea);
    expect(f.raw).toBe(base.raw + 0.5);
    expect(f.reasons.some((r) => r.good && /tidevannet/.test(r.text))).toBe(true);
  });
  test('høye bølger om dagen gir minus', () => {
    const sea: Sea = { station: '', tides: [], ocean: [{ t: '2026-12-01T11:00:00Z', temp: 8, wave: 3.1 }] };
    const f = fishDay(key, ARENDAL.lat, ARENDAL.lon, null, 'nb', sea);
    expect(f.raw).toBe(base.raw - 0.5);
    expect(f.reasons.at(-1)?.text).toContain('3,1 m');
  });
});

// Fredningstider over årsskiftet og at bokmål og nynorsk har de samme reglene.
import { describe, expect, test } from 'bun:test';
import { activeBans, activeGeneral, generalRules, species } from '../src/data/fishing-rules';

describe('fiskeregler', () => {
  test('fredning som går over nyttår (20.12.–20.4.) gjelder både i desember og i januar', () => {
    const kveite = (key: string) => activeBans(key, 'nb').some((b) => b.l.from === '12-20' && b.l.to === '04-20');
    expect(kveite('2026-12-24')).toBe(true);
    expect(kveite('2027-01-15')).toBe(true);
    expect(kveite('2026-07-01')).toBe(false);
  });

  test('gyteområdene for torsk i sør er stengt 1.1.–30.4.', () => {
    expect(activeGeneral('2027-02-01', 'nb')).toHaveLength(1);
    expect(activeGeneral('2027-05-01', 'nb')).toHaveLength(0);
  });

  test('nb og nn har like mange arter, fredninger og regler', () => {
    const nb = species('nb'), nn = species('nn');
    expect(nn).toHaveLength(nb.length);
    nb.forEach((s, i) => expect(nn[i]!.closedSeasons?.length).toBe(s.closedSeasons?.length));
    expect(generalRules('nn')).toHaveLength(generalRules('nb').length);
  });
});

// Hvilken felles scene et sted uten eget bilde får (src/lib/scenes.ts).
import { describe, expect, test } from 'bun:test';
import { bySea, sceneFor } from '../src/lib/scenes';
import { SCENE_IDS, SCENES } from '../src/data/scenes';

describe('sceneFor', () => {
  test('stedstypen går foran alt annet', () => {
    expect(sceneFor({ lat: 61.6, lon: 8.3, kind: 'fjell', coast: false })).toBe('fjell');
    expect(sceneFor({ lat: 60.6, lon: 8.2, kind: 'skisenter', coast: false })).toBe('fjell');
    expect(sceneFor({ lat: 61.9, lon: 9.5, kind: 'nasjonalpark', coast: false })).toBe('vidde');
    expect(sceneFor({ lat: 58.9, lon: 9.9, kind: 'øy', coast: true })).toBe('oy');
  });
  test('høyt over havet er fjell, også for en bygd', () => {
    expect(sceneFor({ lat: 62.0, lon: 9.2, coast: false, alt: 950 })).toBe('fjell');
    expect(sceneFor({ lat: 62.0, lon: 9.2, coast: false, alt: 300 })).toBe('innland');
  });
  test('kysten: skjærgård i sør og øst, fjord i vest og nord, arktisk i Finnmark og på Svalbard', () => {
    expect(sceneFor({ lat: 58.46, lon: 8.77, coast: true })).toBe('kyst'); // Arendal
    expect(sceneFor({ lat: 59.91, lon: 10.75, coast: true })).toBe('kyst'); // Oslo
    expect(sceneFor({ lat: 58.97, lon: 5.73, coast: true })).toBe('fjord'); // Stavanger
    expect(sceneFor({ lat: 62.1, lon: 7.2, coast: true })).toBe('fjord'); // Geiranger
    expect(sceneFor({ lat: 70.66, lon: 23.68, coast: true })).toBe('arktis'); // Hammerfest
    expect(sceneFor({ lat: 78.22, lon: 15.65, coast: false })).toBe('arktis'); // Longyearbyen
    expect(sceneFor({ lat: 69.0, lon: 23.0, coast: false })).toBe('innland'); // Kautokeino
  });
  test('kystlisten fra Natural Earth kjenner kjente steder', () => {
    expect(bySea('geiranger')).toBe(true);
    expect(bySea('lom')).toBe(false);
  });
  test('alle scener har beskrivelse', () => {
    for (const id of SCENE_IDS) expect(SCENES[id].poster.length).toBeGreaterThan(80);
  });
});

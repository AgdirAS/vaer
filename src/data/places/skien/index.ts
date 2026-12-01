// Skien. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Skien',
  loc: 'i Skien',
  lat: 59.2096,
  lon: 9.609,
  kind: 'by',
  region: 'ostlandet',
  zone: 'oslofjord',
  coast: true,
  map: 'small',
  side: 'l',
};

export const about: PlaceTexts = {
  nb: 'Skien er en av Norges eldste byer og var i lang tid en viktig handelsby for tømmer og jern. Henrik Ibsen ble født her i 1828.',
  nn: 'Skien er ein av dei eldste byane i Noreg og var i lang tid ein viktig handelsby for tømmer og jern. Henrik Ibsen vart fødd her i 1828.',
};

export const poster =
  'the town of Skien in Telemark, seen across the river Skienselva: the tall twin-spired brick Skien Church on its hill, old wooden and brick buildings along the river, the locks of the Telemark canal, and forested hills around';

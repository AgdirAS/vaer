// Molde. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Molde',
  loc: 'i Molde',
  lat: 62.7372,
  lon: 7.1607,
  kind: 'by',
  region: 'vestlandet',
  zone: 'vestland',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Molde kalles Rosenes by og er kjent for Moldepanoramaet, utsikten over fjorden mot mange fjelltopper. Hver sommer arrangeres jazzfestivalen Moldejazz.',
  nn: 'Molde vert kalla Rosenes by og er kjend for Moldepanoramaet, utsikta over fjorden mot mange fjelltoppar. Kvar sommar vert jazzfestivalen Moldejazz skipa til.',
};

export const poster =
  'the town of Molde on the Romsdalsfjord in western Norway, seen across the fjord: the modern Molde Cathedral with its tall free-standing bell tower, the hotel and houses along the shore, the wooded hill Varden above the town, and on the far side of the fjord the famous panorama of more than 200 jagged snow-capped peaks';

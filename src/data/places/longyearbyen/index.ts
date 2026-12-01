// Longyearbyen. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Longyearbyen',
  loc: 'i Longyearbyen',
  lat: 78.2232,
  lon: 15.6267,
  kind: 'by',
  zone: 'svalbard',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Longyearbyen ble grunnlagt i 1906 som gruveby av amerikaneren John Munro Longyear og er i dag Svalbards administrative sentrum. Like ved ligger Svalbard globale frøhvelv.',
  nn: 'Longyearbyen vart grunnlagd i 1906 som gruveby av amerikanaren John Munro Longyear og er i dag det administrative sentrumet på Svalbard. Like ved ligg Svalbard globale frøkvelv.',
};

export const poster =
  'the Arctic settlement Longyearbyen on Svalbard, seen across Adventfjorden: rows of colourful wooden houses on stilts in the treeless valley, the old coal mine buildings and cable car towers on the slopes, the white Svalbard Church, and steep snow-covered flat-topped mountains and a glacier behind';

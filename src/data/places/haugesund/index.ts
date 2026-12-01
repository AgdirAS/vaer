// Haugesund. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Haugesund',
  loc: 'i Haugesund',
  lat: 59.4138,
  lon: 5.268,
  kind: 'by',
  region: 'vestlandet',
  zone: 'vestland',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Haugesund vokste fram på sildefisket på 1800-tallet. Like nord for byen står Haraldshaugen, nasjonalmonumentet over Harald Hårfagre, som samlet Norge til ett rike.',
  nn: 'Haugesund voks fram på sildefisket på 1800-talet. Like nord for byen står Haraldshaugen, nasjonalmonumentet over Harald Hårfagre, som samla Noreg til eitt rike.',
};

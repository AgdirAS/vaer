// Kristiansund. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Kristiansund',
  loc: 'i Kristiansund',
  lat: 63.1104,
  lon: 7.7279,
  kind: 'by',
  region: 'vestlandet',
  zone: 'vestland',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Kristiansund ligger på flere øyer ytterst mot havet og ble rik på klippfisk, saltet og tørket torsk som ble eksportert til Sør-Europa. I dag er byen base for oljevirksomheten i Norskehavet.',
  nn: 'Kristiansund ligg på fleire øyar ytst mot havet og vart rik på klippfisk, salta og turka torsk som vart eksportert til Sør-Europa. I dag er byen base for oljeverksemda i Norskehavet.',
};

// Halden. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Halden',
  loc: 'i Halden',
  lat: 59.1229,
  lon: 11.3875,
  kind: 'by',
  region: 'ostlandet',
  zone: 'oslofjord',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Halden ligger ved grensen mot Sverige og domineres av Fredriksten festning. Under beleiringen av festningen i 1718 falt den svenske kongen Karl XII.',
  nn: 'Halden ligg ved grensa mot Sverige og vert dominert av Fredriksten festning. Under beleiringa av festninga i 1718 fall den svenske kongen Karl XII.',
};

export const poster =
  'the town of Halden on the Swedish border, seen from the river Tista: the massive grey stone walls of Fredriksten fortress on the high rocky hill above the town, white and yellow wooden houses along the Iddefjord, and low wooded hills around';

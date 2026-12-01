// Gjøvik. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Gjøvik',
  loc: 'på Gjøvik',
  lat: 60.7957,
  lon: 10.6915,
  kind: 'by',
  region: 'ostlandet',
  zone: 'innland',
  map: 'small',
  side: 'l',
};

export const about: PlaceTexts = {
  nb: 'Gjøvik ligger på vestsiden av Mjøsa og vokste fram rundt glassverket og industrien på 1800-tallet. Fjellhallen, en idrettshall sprengt inn i fjellet, ble brukt under OL i 1994.',
  nn: 'Gjøvik ligg på vestsida av Mjøsa og voks fram kring glasverket og industrien på 1800-talet. Fjellhallen, ein idrettshall sprengd inn i fjellet, vart brukt under OL i 1994.',
};

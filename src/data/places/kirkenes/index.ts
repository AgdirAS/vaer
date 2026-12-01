// Kirkenes. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Kirkenes',
  loc: 'i Kirkenes',
  lat: 69.7271,
  lon: 30.045,
  kind: 'by',
  region: 'nord-norge',
  zone: 'finnmark',
  coast: true,
  map: 'small',
  side: 'l',
};

export const about: PlaceTexts = {
  nb: 'Kirkenes ligger ved Varangerfjorden nær grensene mot Russland og Finland og er endestasjon for Hurtigruten. Byen vokste fram rundt gruvedriften på jernmalm.',
  nn: 'Kirkenes ligg ved Varangerfjorden nær grensene mot Russland og Finland og er endestasjon for Hurtigruta. Byen voks fram kring gruvedrifta på jernmalm.',
};

export const poster =
  'the Arctic border town of Kirkenes in eastern Finnmark, seen across the harbour of the Bokfjord: low colourful houses and a white wooden church on the rocky shore, a large ore quay and coastal ships at the pier, and bare rounded hills with scattered birch trees around';

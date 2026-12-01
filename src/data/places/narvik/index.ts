// Narvik. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Narvik',
  loc: 'i Narvik',
  lat: 68.4385,
  lon: 17.4273,
  kind: 'by',
  region: 'nord-norge',
  zone: 'nord',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Narvik ble bygd som isfri utskipningshavn for svensk jernmalm, som kommer med jernbanen fra gruvene i Kiruna. Under andre verdenskrig var byen åsted for harde kamper i 1940.',
  nn: 'Narvik vart bygd som isfri utskipingshamn for svensk jernmalm, som kjem med jernbana frå gruvene i Kiruna. Under andre verdskrigen var byen åstad for harde kampar i 1940.',
};

export const poster =
  'the Arctic port town of Narvik in northern Norway, seen across the Ofotfjord: the large ore loading quay and harbour, the long Halogaland suspension bridge spanning the fjord, the town on the slopes with the ski slopes and cable car of Narvikfjellet above, and steep pyramid-shaped snowy mountains around the fjord';

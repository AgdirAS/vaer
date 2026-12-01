// Harstad. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Harstad',
  loc: 'i Harstad',
  lat: 68.7983,
  lon: 16.5417,
  kind: 'by',
  region: 'nord-norge',
  zone: 'nord',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Harstad ligger på Hinnøya, Norges største øy utenom Svalbard. Ved byen står Trondenes kirke fra middelalderen, en av de nordligste middelalderkirkene i verden.',
  nn: 'Harstad ligg på Hinnøya, den største øya i Noreg utanom Svalbard. Ved byen står Trondenes kyrkje frå mellomalderen, ei av dei nordlegaste mellomalderkyrkjene i verda.',
};

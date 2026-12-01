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

export const poster =
  'the town of Harstad on the island of Hinnoya in northern Norway, seen across the harbour: the curving modern culture house by the water, white wooden houses on the slopes, the medieval stone Trondenes Church on its point, and steep snowy mountains of Hinnoya behind';

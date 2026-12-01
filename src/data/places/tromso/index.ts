// Tromsø. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Tromsø',
  loc: 'i Tromsø',
  lat: 69.6492,
  lon: 18.9553,
  kind: 'by',
  region: 'nord-norge',
  zone: 'nord',
  coast: true,
  map: 'big',
};

export const about: PlaceTexts = {
  nb: 'Tromsø ligger på Tromsøya langt nord for polarsirkelen og har vært utgangspunkt for mange ekspedisjoner til Arktis. Ishavskatedralen på fastlandssiden er et kjent landemerke. Om vinteren er det mørketid, om sommeren midnattssol.',
  nn: 'Tromsø ligg på Tromsøya langt nord for polarsirkelen og har vore utgangspunkt for mange ekspedisjonar til Arktis. Ishavskatedralen på fastlandssida er eit kjent landemerke. Om vinteren er det mørketid, om sommaren midnattssol.',
};

export const poster =
  'the Arctic city of Tromso in northern Norway, seen across the Tromsoysundet strait: the white triangular Arctic Cathedral with its tall glass front, the long arched Tromso Bridge, the wooden houses of the city on the island, the cable car up the mountain Storsteinen, and steep snowy mountains all around';

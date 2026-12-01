// Oslo. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Oslo',
  loc: 'i Oslo',
  lat: 59.9133,
  lon: 10.7389,
  kind: 'by',
  region: 'ostlandet',
  zone: 'oslofjord',
  coast: true,
  map: 'big',
};

export const about: PlaceTexts = {
  nb: 'Oslo ble grunnlagt i middelalderen innerst i Oslofjorden. Etter bybrannen i 1624 ble byen flyttet og bygd opp på nytt under navnet Christiania, og fra 1925 heter den igjen Oslo. I dag er Oslo Norges hovedstad og største by.',
  nn: 'Oslo vart grunnlagd i mellomalderen innst i Oslofjorden. Etter bybrannen i 1624 vart byen flytta og bygd opp att under namnet Christiania, og frå 1925 heiter han igjen Oslo. I dag er Oslo hovudstaden og den største byen i Noreg.',
};

// Landskapsbildet (scripts/gen-landscape.ts): de mest kjente landemerkene, på engelsk.
export const poster =
  'Oslo seen across the inner Oslofjord: the white marble Oslo Opera House with its sloping roof running down into the water, the tall tilted Munch Museum tower beside it, the two massive brick towers of Oslo City Hall, the old stone walls of Akershus Fortress on its rocky point, a few historic facades and the slim modern towers of the Barcode district, and on the forested hills far behind the city the Holmenkollen ski jump; the fjord fills the middle with a couple of small islands';

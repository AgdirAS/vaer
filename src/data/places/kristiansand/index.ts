// Kristiansand. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Kristiansand',
  loc: 'i Kristiansand',
  lat: 58.1467,
  lon: 7.9956,
  kind: 'by',
  region: 'sorlandet',
  zone: 'skagerrak',
  coast: true,
  map: 'big',
};

export const about: PlaceTexts = {
  nb: 'Kristiansand ble grunnlagt av Christian IV i 1641 og har fortsatt det rette gatenettet fra den gang, Kvadraturen. Byen er den største på Sørlandet og har fergeforbindelse til Danmark.',
  nn: 'Kristiansand vart grunnlagd av Christian IV i 1641 og har framleis det rette gatenettet frå den gongen, Kvadraturen. Byen er den største på Sørlandet og har ferjesamband til Danmark.',
};

export const poster =
  'the southern city of Kristiansand on the Skagerrak, seen from the sea: the modern culture house Kilden with its wavy wooden facade by the water, the gothic brick Kristiansand Cathedral with its tall spire, the low round stone Christiansholm fortress, white wooden houses of Posebyen, and pine-covered skerries and islands in front';

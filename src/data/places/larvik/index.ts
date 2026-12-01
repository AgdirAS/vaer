// Larvik. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Larvik',
  loc: 'i Larvik',
  lat: 59.0533,
  lon: 10.0352,
  kind: 'by',
  region: 'ostlandet',
  zone: 'oslofjord',
  coast: true,
  map: 'small',
  side: 'l',
};

export const about: PlaceTexts = {
  nb: 'Larvik er kjent for bergarten larvikitt og for Bøkeskogen, Norges største bøkeskog. Thor Heyerdahl ble født i Larvik i 1914.',
  nn: 'Larvik er kjend for bergarten larvikitt og for Bøkeskogen, den største bøkeskogen i Noreg. Thor Heyerdahl vart fødd i Larvik i 1914.',
};

export const poster =
  'the coastal town of Larvik in southern Norway, seen across the harbour: the large ochre wooden mansion Herregarden, white wooden houses on the hillside, the long sandy bay with beech forest of Bokeskogen behind the town, and the open Skagerrak sea';

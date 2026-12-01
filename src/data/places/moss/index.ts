// Moss. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Moss',
  loc: 'i Moss',
  lat: 59.434,
  lon: 10.6577,
  kind: 'by',
  region: 'ostlandet',
  zone: 'oslofjord',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Moss ligger på østsiden av Oslofjorden og har fergeforbindelse over fjorden til Horten. I 1814 ble Mossekonvensjonen undertegnet her, avtalen som avsluttet krigen med Sverige.',
  nn: 'Moss ligg på austsida av Oslofjorden og har ferjesamband over fjorden til Horten. I 1814 vart Mossekonvensjonen underteikna her, avtalen som avslutta krigen med Sverige.',
};

export const poster =
  'the town of Moss on the Oslofjord, seen from the water: the old wooden houses and brick industrial buildings of Verket, the ferry crossing to Horten, the island of Jeloy with its green fields and manor houses, and gentle forested ridges behind';

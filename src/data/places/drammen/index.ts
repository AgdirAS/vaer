// Drammen. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Drammen',
  loc: 'i Drammen',
  lat: 59.7439,
  lon: 10.2045,
  kind: 'by',
  region: 'ostlandet',
  zone: 'oslofjord',
  coast: true,
  map: 'big',
  side: 'l',
};

export const about: PlaceTexts = {
  nb: 'Drammen ligger der Drammenselva renner ut i Drammensfjorden og vokste som utskipningshavn for tømmer fra skogene innenfor. Elva gjennom sentrum er i dag ryddet og omgitt av parker og turveier.',
  nn: 'Drammen ligg der Drammenselva renn ut i Drammensfjorden og voks som utskipingshamn for tømmer frå skogane innanfor. Elva gjennom sentrum er i dag rydda og omgjeven av parkar og turvegar.',
};

export const poster =
  'the river city of Drammen in eastern Norway, seen along the broad Drammenselva river: the curving modern pedestrian bridge Ypsilon, brick and stucco riverside buildings and the twin towers of Bragernes Church, and the forested hills of Bragernesasen with the Spiralen road tunnel above the town';

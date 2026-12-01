// Førde. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Førde',
  loc: 'i Førde',
  lat: 61.4522,
  lon: 5.8569,
  kind: 'by',
  region: 'vestlandet',
  zone: 'vestland',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Førde ligger der Jølstra renner ut i Førdefjorden i Sunnfjord og er et regionsenter for handel, skole og sykehus. Hver sommer arrangeres folkemusikkfestivalen Førdefestivalen.',
  nn: 'Førde ligg der Jølstra renn ut i Førdefjorden i Sunnfjord og er eit regionsenter for handel, skule og sjukehus. Kvar sommar vert folkemusikkfestivalen Førdefestivalen skipa til.',
};

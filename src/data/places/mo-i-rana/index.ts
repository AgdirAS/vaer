// Mo i Rana. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Mo i Rana',
  loc: 'i Mo i Rana',
  lat: 66.3128,
  lon: 14.1428,
  kind: 'by',
  region: 'nord-norge',
  zone: 'nord',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Mo i Rana ligger innerst i Ranfjorden like sør for polarsirkelen og vokste etter krigen rundt jernverket. I nærheten ligger Svartisen, en av Norges største isbreer.',
  nn: 'Mo i Rana ligg innst i Ranfjorden like sør for polarsirkelen og voks etter krigen kring jernverket. I nærleiken ligg Svartisen, ein av dei største isbreane i Noreg.',
};

export const poster =
  'the industrial town of Mo i Rana in northern Norway, seen across the head of the Ranfjord: houses and the round modern library by the water, the Havmannen sculpture of a man standing in the fjord, old industrial halls, and steep forested mountains with snowy peaks of the Svartisen glacier area behind';

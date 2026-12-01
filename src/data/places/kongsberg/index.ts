// Kongsberg. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Kongsberg',
  loc: 'på Kongsberg',
  lat: 59.6689,
  lon: 9.6502,
  kind: 'by',
  region: 'ostlandet',
  zone: 'oslofjord',
  map: 'small',
  side: 'l',
};

export const about: PlaceTexts = {
  nb: 'Kongsberg ble grunnlagt i 1624 etter at det ble funnet sølv i fjellet, og sølvverket var i flere hundre år en av Norges største arbeidsplasser. Norske mynter har i flere hundre år blitt preget i byen.',
  nn: 'Kongsberg vart grunnlagd i 1624 etter at det vart funne sølv i fjellet, og sølvverket var i fleire hundre år ein av dei største arbeidsplassane i Noreg. Norske myntar har i fleire hundre år vorte prega i byen.',
};

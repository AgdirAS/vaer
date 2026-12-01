// Fredrikstad. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Fredrikstad',
  loc: 'i Fredrikstad',
  lat: 59.2181,
  lon: 10.9298,
  kind: 'by',
  region: 'ostlandet',
  zone: 'oslofjord',
  coast: true,
  map: 'big',
};

export const about: PlaceTexts = {
  nb: 'Fredrikstad ble grunnlagt i 1567 ved utløpet av Glomma, Norges lengste elv. Gamlebyen er en av de best bevarte festningsbyene i Nord-Europa, med voller, vollgraver og gamle trehus.',
  nn: 'Fredrikstad vart grunnlagd i 1567 ved utløpet av Glomma, den lengste elva i Noreg. Gamlebyen er ein av dei best bevarte festningsbyane i Nord-Europa, med vollar, vollgraver og gamle trehus.',
};

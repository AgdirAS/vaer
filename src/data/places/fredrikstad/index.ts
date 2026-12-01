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

export const poster =
  'the star-shaped fortress town Gamlebyen in Fredrikstad, south-eastern Norway, seen across the wide Glomma river: earthen ramparts and moats, low yellow and red historic buildings inside the walls, the steel arch of the Fredrikstad Bridge spanning the river, and the twin-spired brick Fredrikstad Cathedral in the modern town';

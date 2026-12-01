// Bodø. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Bodø',
  loc: 'i Bodø',
  lat: 67.2804,
  lon: 14.4049,
  kind: 'by',
  region: 'nord-norge',
  zone: 'nord',
  coast: true,
  map: 'big',
};

export const about: PlaceTexts = {
  nb: 'Bodø ligger like nord for polarsirkelen. Store deler av byen ble ødelagt under bombingen i 1940 og bygd opp igjen etter krigen. Like utenfor byen ligger Saltstraumen, en av verdens sterkeste tidevannsstrømmer.',
  nn: 'Bodø ligg like nord for polarsirkelen. Store delar av byen vart øydelagde under bombinga i 1940 og bygde opp att etter krigen. Like utanfor byen ligg Saltstraumen, ein av dei sterkaste tidvasstraumane i verda.',
};

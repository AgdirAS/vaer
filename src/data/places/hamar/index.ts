// Hamar. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Hamar',
  loc: 'på Hamar',
  lat: 60.7945,
  lon: 11.068,
  kind: 'by',
  region: 'ostlandet',
  zone: 'innland',
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Hamar ligger ved Mjøsa, Norges største innsjø. På Domkirkeodden står ruinene av middelalderens domkirke under et vernebygg av glass, og Vikingskipet ble bygd for skøyteløpene under OL i 1994.',
  nn: 'Hamar ligg ved Mjøsa, den største innsjøen i Noreg. På Domkirkeodden står ruinane av domkyrkja frå mellomalderen under eit vernebygg av glas, og Vikingskipet vart bygt for skeiseløpa under OL i 1994.',
};

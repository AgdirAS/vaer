// Sandefjord. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Sandefjord',
  loc: 'i Sandefjord',
  lat: 59.1312,
  lon: 10.2166,
  kind: 'by',
  region: 'ostlandet',
  zone: 'oslofjord',
  coast: true,
  map: 'small',
  side: 'b',
};

export const about: PlaceTexts = {
  nb: 'Sandefjord var i første halvdel av 1900-tallet sentrum for norsk hvalfangst, som Hvalfangstmuseet forteller om. Gokstadskipet, et av de best bevarte vikingskipene, ble funnet like ved byen.',
  nn: 'Sandefjord var i første halvdel av 1900-talet sentrum for norsk kvalfangst, som Hvalfangstmuseet fortel om. Gokstadskipet, eitt av dei best bevarte vikingskipa, vart funne like ved byen.',
};

export const poster =
  'the former whaling town of Sandefjord in southern Norway, seen across the harbour: the bronze Whaling Monument with whale and rowing boat by the water, white wooden houses and villas, the old whaling ships at the quay, and low wooded hills and skerries along the fjord';

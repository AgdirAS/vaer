// Tønsberg. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Tønsberg',
  loc: 'i Tønsberg',
  lat: 59.2675,
  lon: 10.4076,
  kind: 'by',
  region: 'ostlandet',
  zone: 'oslofjord',
  coast: true,
  map: 'small',
  side: 'b',
};

export const about: PlaceTexts = {
  nb: 'Tønsberg regnes ofte som Norges eldste by. På Slottsfjellet ligger ruinene etter Tunsberghus, et av de største borganleggene i middelalderens Norge, og like ved byen ble Osebergskipet funnet.',
  nn: 'Tønsberg vert ofte rekna som den eldste byen i Noreg. På Slottsfjellet ligg ruinane etter Tunsberghus, eitt av dei største borganlegga i Noreg i mellomalderen, og like ved byen vart Osebergskipet funne.',
};

export const poster =
  'the old town of Tonsberg on the Oslofjord, seen across the canal: the stone tower on the hill Slottsfjellet with the medieval fortress ruins, the wooden warehouses and boats along the quay of Brygga, the Tonsberg Cathedral spire, and low green islands and the fjord beyond';

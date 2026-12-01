// Stavanger. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Stavanger',
  loc: 'i Stavanger',
  lat: 58.97,
  lon: 5.7331,
  kind: 'by',
  region: 'vestlandet',
  zone: 'vestland',
  coast: true,
  map: 'big',
};

export const about: PlaceTexts = {
  nb: 'Stavanger vokste fram rundt domkirken fra middelalderen, en av de best bevarte middelalderkirkene i Norge. Byen levde lenge av sild og hermetikk, og siden 1970-tallet har den vært sentrum for oljeindustrien.',
  nn: 'Stavanger voks fram kring domkyrkja frå mellomalderen, ei av dei best bevarte mellomalderkyrkjene i Noreg. Byen levde lenge av sild og hermetikk, og sidan 1970-talet har han vore sentrum for oljeindustrien.',
};

export const poster =
  'the city of Stavanger on the southwest coast of Norway, seen across the harbour Vagen: the rows of white wooden houses of Old Stavanger on the slope, colourful warehouses along the quay, the medieval stone Stavanger Cathedral with its gothic towers, and the long cable-stayed City Bridge to the islands, with low rolling coastal hills behind';

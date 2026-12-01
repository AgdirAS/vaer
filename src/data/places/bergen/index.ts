// Bergen. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Bergen',
  loc: 'i Bergen',
  lat: 60.3913,
  lon: 5.3221,
  kind: 'by',
  region: 'vestlandet',
  zone: 'vestland',
  coast: true,
  map: 'big',
};

export const about: PlaceTexts = {
  nb: 'Bergen var i middelalderen Norges største by og en viktig handelsby for Hansaen. Bryggen, de gamle handelsgårdene ved Vågen, står på UNESCOs verdensarvliste. Byen ligger mellom sju fjell og er kjent for mye regn.',
  nn: 'Bergen var i mellomalderen den største byen i Noreg og ein viktig handelsby for Hansaen. Bryggen, dei gamle handelsgardane ved Vågen, står på verdsarvlista til UNESCO. Byen ligg mellom sju fjell og er kjend for mykje regn.',
};

export const poster =
  'Bergen on the west coast of Norway, seen across the harbour Vagen: the row of colourful pointed wooden Hanseatic merchant houses of Bryggen along the quay, the stone Rosenkrantz Tower and Haakon Hall of Bergenhus fortress, the fish market by the water, white wooden houses climbing the steep hillsides, and the mountains Floyen and Ulriken rising behind the city';

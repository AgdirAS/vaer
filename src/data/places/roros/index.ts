// Røros. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Røros',
  loc: 'på Røros',
  lat: 62.5747,
  lon: 11.384,
  kind: 'by',
  region: 'trondelag',
  zone: 'fjell',
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Røros er en gammel gruveby, bygd rundt kobberverket fra 1600-tallet. Bergstaden med trehus og slagghauger står på UNESCOs verdensarvliste. Røros er kjent for strenge vintre.',
  nn: 'Røros er ein gammal gruveby, bygd kring koparverket frå 1600-talet. Bergstaden med trehus og slagghaugar står på verdsarvlista til UNESCO. Røros er kjend for strenge vintrar.',
};

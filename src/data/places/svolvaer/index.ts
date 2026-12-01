// Svolvær. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Svolvær',
  loc: 'i Svolvær',
  lat: 68.2343,
  lon: 14.5683,
  kind: 'by',
  region: 'nord-norge',
  zone: 'nord',
  coast: true,
  map: 'small',
  side: 'l',
};

export const about: PlaceTexts = {
  nb: 'Svolvær er den største byen i Lofoten og et sentrum for Lofotfisket etter skrei om vinteren. Over byen reiser Svolværgeita seg, en kjent klatretopp.',
  nn: 'Svolvær er den største byen i Lofoten og eit sentrum for Lofotfisket etter skrei om vinteren. Over byen reiser Svolværgeita seg, ein kjend klatretopp.',
};

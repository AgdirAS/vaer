// Ålesund. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Ålesund',
  loc: 'i Ålesund',
  lat: 62.4722,
  lon: 6.1549,
  kind: 'by',
  region: 'vestlandet',
  zone: 'vestland',
  coast: true,
  map: 'big',
};

export const about: PlaceTexts = {
  nb: 'Ålesund brant nesten helt ned i 1904 og ble bygd opp igjen i jugendstil, som preger sentrum den dag i dag. Byen ligger på øyer ytterst mot havet og har lange tradisjoner med fiske og fiskeeksport.',
  nn: 'Ålesund brann nesten heilt ned i 1904 og vart bygd opp att i jugendstil, som pregar sentrum den dag i dag. Byen ligg på øyar ytst mot havet og har lange tradisjonar med fiske og fiskeeksport.',
};

export const poster =
  'the Art Nouveau town of Alesund on the west coast of Norway, seen from the Aksla viewpoint above the town: tightly packed stone buildings with turrets, spires and ornate facades along the narrow harbour channel Brosundet, the town spread over several islands joined by bridges, the open sea and outer islands beyond, and the jagged snow-capped Sunnmore Alps on the horizon';

// Lillehammer. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Lillehammer',
  loc: 'på Lillehammer',
  lat: 61.1153,
  lon: 10.4662,
  kind: 'by',
  region: 'ostlandet',
  zone: 'innland',
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Lillehammer ligger nord for Mjøsa ved inngangen til Gudbrandsdalen og var vertsby for vinter-OL i 1994. Friluftsmuseet Maihaugen viser gamle hus fra dalene rundt.',
  nn: 'Lillehammer ligg nord for Mjøsa ved inngangen til Gudbrandsdalen og var vertsby for vinter-OL i 1994. Friluftsmuseet Maihaugen viser gamle hus frå dalane ikring.',
};

export const poster =
  'the town of Lillehammer at the northern end of lake Mjosa, seen across the valley: the Lysgardsbakken Olympic ski jumps cut into the forested hillside above the town, colourful wooden houses of the old town along the main street, the river Lagen flowing into the lake, and snowy mountains of Gudbrandsdalen behind';

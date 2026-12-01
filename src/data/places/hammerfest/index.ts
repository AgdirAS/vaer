// Hammerfest. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Hammerfest',
  loc: 'i Hammerfest',
  lat: 70.6634,
  lon: 23.6821,
  kind: 'by',
  region: 'nord-norge',
  zone: 'finnmark',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Hammerfest er en av verdens nordligste byer. Som resten av Finnmark ble byen brent under tilbaketrekningen høsten 1944 og bygd opp igjen etter krigen. Meridianstøtta er et punkt på Struves meridianbue, som står på UNESCOs verdensarvliste.',
  nn: 'Hammerfest er ein av dei nordlegaste byane i verda. Som resten av Finnmark vart byen brend under tilbaketrekkinga hausten 1944 og bygd opp att etter krigen. Meridianstøtta er eit punkt på Struves meridianboge, som står på verdsarvlista til UNESCO.',
};

// Trondheim. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Trondheim',
  loc: 'i Trondheim',
  lat: 63.4305,
  lon: 10.3951,
  kind: 'by',
  region: 'trondelag',
  zone: 'trondelag',
  coast: true,
  map: 'big',
};

export const about: PlaceTexts = {
  nb: 'Trondheim, i middelalderen Nidaros, ble ifølge sagaene grunnlagt av Olav Tryggvason på slutten av 900-tallet. Nidarosdomen er bygd over graven til Olav den hellige og var Nordens viktigste pilegrimsmål. I dag er Trondheim en stor universitetsby.',
  nn: 'Trondheim, i mellomalderen Nidaros, vart etter sagaene grunnlagd av Olav Tryggvason på slutten av 900-talet. Nidarosdomen er bygd over grava til Olav den heilage og var det viktigaste pilegrimsmålet i Norden. I dag er Trondheim ein stor universitetsby.',
};

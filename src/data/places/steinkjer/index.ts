// Steinkjer. Feltene er forklart i src/data/places.ts; nytt sted: CONTRIBUTING.md.
import type { PlaceData, PlaceTexts } from '../../places';

export const place: PlaceData = {
  name: 'Steinkjer',
  loc: 'i Steinkjer',
  lat: 64.0149,
  lon: 11.4954,
  kind: 'by',
  region: 'trondelag',
  zone: 'trondelag',
  coast: true,
  map: 'small',
};

export const about: PlaceTexts = {
  nb: 'Steinkjer ligger innerst i Trondheimsfjorden, i et område med mange fornminner fra jernalderen og vikingtiden. Store deler av byen ble ødelagt under bombingen i 1940 og bygd opp igjen etter krigen.',
  nn: 'Steinkjer ligg innst i Trondheimsfjorden, i eit område med mange fornminne frå jernalderen og vikingtida. Store delar av byen vart øydelagde under bombinga i 1940 og bygde opp att etter krigen.',
};

export const poster =
  'the town of Steinkjer at the head of the Trondheimsfjord, seen across the river: the modern post-war town with the Steinkjer Church and its tall tower, low buildings along the river mouth, farmland of the Innherred valley, and gentle forested hills around';

// Kartprojeksjon for forsiden: sfærisk transversal Mercator med sentralmeridian 15° E (som UTM 33,
// som nordmenn er vant med), nord opp. Svalbard ligger i et eget innfelt i øvre venstre hjørne (på havet over Lofoten)
// med egen sentralmeridian 20° E og mindre målestokk; `project` og `unproject` tar hensyn til det, så punkter, markør og
// merke fungerer også i innfeltet. Rene funksjoner: kan brukes i skript, i bygget og i nettleseren.
const R = 6371; // km
const D = Math.PI / 180;
const K = 0.7; // kartenheter per km (fastlandsdelen)
// Ramme for fastlandsdelen i km (TM 15° E): fra Lindesnes til Nordkinn, fra Utsira til Grense Jakobselv + marginer.
const X0 = -585, X1 = 640, Y0 = 6455, Y1 = 7985;
// Svalbard-innfelt: TM 20° E, målestokk S relativt til fastlandsdelen; rammens øvre venstre hjørne på kartet (IX, IY).
const S = 0.55, SX0 = -215, SX1 = 270, SY0 = 8255, SY1 = 8995, IX = 14, IY = 14;

export const BOX = { w: Math.round((X1 - X0) * K), h: Math.round((Y1 - Y0) * K) };
/** Rammen til Svalbard-innfeltet i kartenheter (for å tegne kantlinjen). */
export const INSET = { x: IX, y: IY, w: Math.round((SX1 - SX0) * K * S), h: Math.round((SY1 - SY0) * K * S) };
/** Svalbard (og Bjørnøya) ligger i innfeltet. */
export const inInset = (lat: number) => lat >= 73.5;

function tm(lat: number, lon: number, l0: number): [number, number] {
  const p = lat * D, l = (lon - l0) * D;
  return [R * Math.atanh(Math.cos(p) * Math.sin(l)), R * Math.atan2(Math.tan(p), Math.cos(l))];
}
function itm(x: number, y: number, l0: number): [number, number] {
  const xr = x / R, yr = y / R;
  return [Math.asin(Math.sin(yr) / Math.cosh(xr)) / D, l0 + Math.atan2(Math.sinh(xr), Math.cos(yr)) / D];
}

/** Projeksjon kun for fastlandsdelen (for naboland og relieff, der Svalbard ikke trengs). */
export const projectMain = (lat: number, lon: number): [number, number] => {
  const [x, y] = tm(lat, lon, 15);
  return [(x - X0) * K, (Y1 - y) * K];
};
export const project = (lat: number, lon: number): [number, number] => {
  if (inInset(lat)) {
    const [x, y] = tm(lat, lon, 20);
    return [IX + (x - SX0) * K * S, IY + (SY1 - y) * K * S];
  }
  return projectMain(lat, lon);
};
export const unproject = (px: number, py: number): [number, number] => {
  if (px >= INSET.x && px <= INSET.x + INSET.w && py >= INSET.y && py <= INSET.y + INSET.h)
    return itm((px - IX) / (K * S) + SX0, SY1 - (py - IY) / (K * S), 20);
  return itm(px / K + X0, Y1 - py / K, 15);
};
/** Hvor mange km én kartenhet tilsvarer på dette stedet (innfeltet har annen målestokk). */
export const kmPerUnit = (px: number, py: number) =>
  px >= INSET.x && px <= INSET.x + INSET.w && py >= INSET.y && py <= INSET.y + INSET.h ? 1 / (K * S) : 1 / K;

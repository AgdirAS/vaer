// Rammen landskapet tegnes i (viewBox-enheter) og plassering av himmellegemer i den.
export const W = 1536, H = 1024;
/** Horisonten i bildet (piksler fra toppen) og utsikt mot sør: bildet dekker 150° horisontalt. */
/** Bildet ligger lavere enn toppen av rammen (IMG_Y) for å gi himmelen mer plass; bunnen dekkes av gress. */
export const IMG_Y = 170;
export const HORIZON = 440 + IMG_Y;
const CENTER = 180, FOV = 150;

/** Himmellegemets plass i rammen: x lineært etter asimut, y sammentrykt (sin) slik at også sommersolen får plass. */
export function place(az: number, alt: number) {
  const d = ((az - CENTER + 540) % 360) - 180;
  return { x: W / 2 + (d / FOV) * W, y: HORIZON - 400 * Math.sin((alt * Math.PI) / 180), visible: Math.abs(d) < FOV / 2 + 8 };
}
export type Place = typeof place;

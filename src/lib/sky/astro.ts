// Sol- og månestilling og månefase. Formler fra V. Agafonkins SunCalc (BSD-2),
// som bygger på https://aa.quae.nl/en/reken/zonpositie.html; nøyaktighet ~1°, nok for topptekst.
// Azimut er her kompassretning i grader (0 = nord, 90 = øst), høyde i grader over horisonten.

const rad = Math.PI / 180;
const dayMs = 864e5;
const J1970 = 2440588;
const J2000 = 2451545;
const e = rad * 23.4397; // Jordaksens helning

const toDays = (date: Date) => date.valueOf() / dayMs - 0.5 + J1970 - J2000;
const rightAscension = (l: number, b: number) => Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
const declination = (l: number, b: number) => Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
const azimuth = (H: number, phi: number, dec: number) => Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
const altitude = (H: number, phi: number, dec: number) => Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
const siderealTime = (d: number, lw: number) => rad * (280.16 + 360.9856235 * d) - lw;

function astroRefraction(h: number) {
  if (h < 0) h = 0;
  return 0.0002967 / Math.tan(h + 0.00312536 / (h + 0.08901179));
}

function sunCoords(d: number) {
  const M = rad * (357.5291 + 0.98560028 * d);
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + rad * 102.9372 + Math.PI;
  return { dec: declination(L, 0), ra: rightAscension(L, 0) };
}

function moonCoords(d: number) {
  const L = rad * (218.316 + 13.176396 * d);
  const M = rad * (134.963 + 13.064993 * d);
  const F = rad * (93.272 + 13.22935 * d);
  const l = L + rad * 6.289 * Math.sin(M);
  const b = rad * 5.128 * Math.sin(F);
  return { ra: rightAscension(l, b), dec: declination(l, b), dist: 385001 - 20905 * Math.cos(M) };
}

/** Kompassazimut i grader fra SunCalc-azimut (fra sør mot vest, i radianer). */
const compass = (a: number) => ((a / rad + 180) % 360 + 360) % 360;

export type Body = { az: number; alt: number };

export function sunPosition(date: Date, lat: number, lng: number): Body {
  const lw = rad * -lng, phi = rad * lat, d = toDays(date);
  const c = sunCoords(d);
  const H = siderealTime(d, lw) - c.ra;
  return { az: compass(azimuth(H, phi, c.dec)), alt: altitude(H, phi, c.dec) / rad };
}

/** Solhøyde ved lokal sann middag (i grader), samme dag. */
export function sunNoonAltitude(date: Date, lat: number) {
  return 90 - lat + sunCoords(toDays(date)).dec / rad;
}

export type Moon = Body & {
  /** Opplyst del, 0 nymåne, 1 fullmåne. */
  fraction: number;
  /** Fase 0..1: 0 nymåne, 0.25 første kvarter, 0.5 fullmåne, 0.75 siste kvarter. */
  phase: number;
};

export function moonPosition(date: Date, lat: number, lng: number): Moon {
  const lw = rad * -lng, phi = rad * lat, d = toDays(date);
  const m = moonCoords(d);
  const H = siderealTime(d, lw) - m.ra;
  let h = altitude(H, phi, m.dec);
  h += astroRefraction(h);

  const s = sunCoords(d);
  const sdist = 149598000;
  const cosPhi = Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra);
  const ph = Math.acos(Math.max(-1, Math.min(1, cosPhi)));
  const inc = Math.atan2(sdist * Math.sin(ph), m.dist - sdist * Math.cos(ph));
  const angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));

  return {
    az: compass(azimuth(H, phi, m.dec)),
    alt: h / rad,
    fraction: (1 + Math.cos(inc)) / 2,
    phase: 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI,
  };
}

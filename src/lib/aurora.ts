// Nordlys: hvor sannsynlig det er å se det på et sted og et tidspunkt. Ut fra geomagnetisk aktivitet (planetarisk
// Kp-indeks, observert og varslet 3 døgn frem i 3-timersblokker, NOAA SWPC, offentlig eiendom), breddegraden, mørket
// og skydekket. Ren kode: kanten (src/lib/kp-edge.ts) slanker NOAA-svaret, og nettleseren regner ut sjansen.
//
// Grovt, men etter vanlig tommelfingerregel for Norge: i Nord-Norge holder Kp 1–2, i Trøndelag rundt 4, på Østlandet
// og Sørlandet 5–7 (da står nordlyset lavt i nord). Svalbard ligger ofte under eller nord for ovalen: Kp 1 holder.
import { sunPosition } from './sky/astro';

export type Kp = { t: string; kp: number }[];

/** NOAA planetary K-index forecast (JSON, liste med {time_tag, kp}) → [{ t (UTC, ISO), kp }]. */
export function slimKp(rows: unknown): Kp {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((r) => {
    const o = r as { time_tag?: unknown; kp?: unknown };
    return typeof o.time_tag === 'string' && typeof o.kp === 'number' ? [{ t: `${o.time_tag.slice(0, 19)}Z`, kp: o.kp }] : [];
  });
}

/** Kp i 3-timersblokken som inneholder `ms`; null utenfor dataene. */
export function kpAt(kp: Kp, ms: number): number | null {
  for (const b of kp) { const a = Date.parse(b.t); if (ms >= a && ms < a + 3 * 3600e3) return b.kp; }
  return null;
}

// [breddegrad, Kp som trengs]; lineært mellom punktene.
const NEED: [number, number][] = [[58, 7], [60, 6], [62, 5], [63.5, 4], [65, 3], [67, 2], [69, 1]];
export function kpNeeded(lat: number): number {
  if (lat <= NEED[0]![0]) return NEED[0]![1];
  for (let i = 1; i < NEED.length; i++) {
    const [a, ka] = NEED[i - 1]!, [b, kb] = NEED[i]!;
    if (lat <= b) return ka + ((lat - a) / (b - a)) * (kb - ka);
  }
  return 1;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Nordlysaktivitet over stedet (0…1) uansett mørke og skyer: 0 en Kp under det som trengs, ½ akkurat nok, 1 en over. */
export const auroraActivity = (kp: number | null, lat: number) => (kp == null ? 0 : clamp01((kp - kpNeeded(lat) + 1) / 2));

/** Mørke for nordlys (0…1): ingenting over −6° solhøyde (borgerlig skumring), helt mørkt fra −12°. */
export const auroraDark = (sunAlt: number) => clamp01((-6 - sunAlt) / 6);

/** Sjansen for å se nordlys (0…1): aktivitet × mørke × klar himmel. `cloud` i prosent. */
export function auroraChance(kp: Kp, lat: number, lon: number, ms: number, cloud: number): number {
  const sun = sunPosition(new Date(ms), lat, lon).alt;
  return auroraActivity(kpAt(kp, ms), lat) * auroraDark(sun) * (1 - clamp01(cloud / 100)) ** 1.5;
}

/** Beste time de neste `hours` timene (timer med skydekke fra met.no): når og hvor god sjansen er, eller null under `min`. */
export function bestAurora(kp: Kp, lat: number, lon: number, hours: { time: string; cloud: number }[], now = Date.now(), hoursAhead = 18, min = 0.25) {
  let best: { ms: number; chance: number } | null = null;
  for (const h of hours) {
    const ms = Date.parse(h.time);
    if (ms + 3600e3 <= now || ms > now + hoursAhead * 3600e3) continue;
    const chance = auroraChance(kp, lat, lon, Math.max(ms, now), h.cloud);
    if (chance >= min && (!best || chance > best.chance + 0.05)) best = { ms: Math.max(ms, now), chance };
  }
  return best;
}

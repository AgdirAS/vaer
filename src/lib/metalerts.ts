// Offisielle farevarsler fra MET (MetAlerts 2.0, api.met.no, CC BY 4.0). Ren kode uten DOM/Node-API: kanten
// (src/lib/alerts-edge.ts) gjør MET-svaret om til en liten liste (`slimAlerts`), og nettleseren velger varslene for
// stedet (`alertsFor`). Varsler på land gjelder kommuner (kommunenummer); varsler til sjøs har bare et område
// (polygon) og vises for steder ved sjøen som ligger i eller nær det.
// Flom, jordskred og snøskred varsles av NVE (src/lib/nve.ts) og gjøres om til samme form.

export type AlertLevel = 'yellow' | 'orange' | 'red';
/** Varseltype gruppert slik at våre egne beregnede varsler (src/lib/warnings.ts) for samme fenomen kan skjules. */
export type AlertKind = 'wind' | 'ice' | 'snow' | 'rain' | 'thunder' | 'fog' | 'cold' | 'heat' | 'sea' | 'fire' | 'flood' | 'landslide' | 'avalanche' | 'other';

export type Alert = {
  id: string;
  kind: AlertKind;
  level: AlertLevel;
  /** «Is», «Kuling», «Kraftige vindkast» (MET, bokmål). */
  event: string;
  /** «Indre strøk av Nordland og Troms». */
  area: string;
  sea: boolean;
  from: string;
  to: string;
  description: string;
  instruction: string;
  web: string;
  /** Kommunenummer (land); tomt for sjøvarsler. */
  munis: string[];
  /** Ytre ringer av området, [lon, lat] med 3 desimaler (~100 m). */
  rings: [number, number][][];
  /** Hvem som varsler: MET (vær) eller NVE (flom, jordskred, snøskred; src/lib/nve.ts). */
  src: 'met' | 'nve';
};

/** MET GeoJSON slik det kommer (løst typet: vi stoler ikke på formen, se slimAlerts). */
type Feature = {
  properties: Record<string, unknown>;
  geometry?: { type: string; coordinates: unknown } | null;
  when?: { interval?: string[] };
};

const KINDS: Record<string, AlertKind> = {
  wind: 'wind', gale: 'wind', polarLow: 'wind', blowingSnow: 'snow',
  ice: 'ice', drivingConditions: 'ice', snow: 'snow',
  rain: 'rain', rainFlood: 'rain', lightning: 'thunder', fog: 'fog',
  lowTemperature: 'cold', highTemperature: 'heat',
  stormSurge: 'sea', seaIce: 'sea', icing: 'sea', forestFire: 'fire',
};
const LEVELS: Record<string, AlertLevel> = { Yellow: 'yellow', Orange: 'orange', Red: 'red' };

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** MET GeoJSON (current.json?lang=no) → varsler som er i kraft (Actual) med det nettleseren trenger. */
export function slimAlerts(geo: { features?: Feature[] }): Alert[] {
  return (geo.features ?? []).flatMap((f): Alert[] => {
    const p = f.properties;
    const level = LEVELS[str(p.riskMatrixColor)];
    const [from, to] = f.when?.interval ?? [];
    if (!level || str(p.status) !== 'Actual' || !from || !to) return [];
    const g = f.geometry;
    const polys = g?.type === 'Polygon' ? [g.coordinates as number[][][]] : g?.type === 'MultiPolygon' ? (g.coordinates as number[][][][]) : [];
    return [{
      id: str(p.id),
      kind: KINDS[str(p.event)] ?? 'other',
      level,
      event: str(p.eventAwarenessName) || str(p.event),
      area: str(p.area),
      sea: str(p.geographicDomain) === 'marine',
      from,
      to,
      description: str(p.description),
      instruction: str(p.instruction),
      web: str(p.web),
      munis: Array.isArray(p.municipality) ? (p.municipality as string[]) : [],
      rings: polys.map((poly) => poly[0]!.map(([lon, lat]) => [r3(lon!), r3(lat!)] as [number, number])),
      src: 'met',
    }];
  });
}

/** Punktet ligger i ringen (strålekasting). */
function inRing(lon: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!;
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Korteste avstand (km) fra punktet til ringens kant, i en lokal flat projeksjon. */
function kmToRing(lon: number, lat: number, ring: [number, number][]): number {
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180), ky = 110.57;
  let best = Infinity;
  for (let i = 1; i < ring.length; i++) {
    const ax = (ring[i - 1]![0] - lon) * kx, ay = (ring[i - 1]![1] - lat) * ky, bx = (ring[i]![0] - lon) * kx, by = (ring[i]![1] - lat) * ky;
    const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/** Hvor nær et sjøvarsels område et sted ved sjøen må ligge (km): varslene gjelder farvannet utenfor. */
const SEA_KM = 15;

export type AlertPlace = { lat: number; lon: number; muni?: string; coast: boolean };

/**
 * Varslene som gjelder stedet og ikke er utløpt ved `now`, sortert etter nivå (rødt først) og start.
 * Land: kommunenummeret, ellers (uten kommuneliste) punktet i området. Sjø: bare steder ved sjøen, i eller nær området.
 */
export function alertsFor(alerts: Alert[], p: AlertPlace, now = Date.now()): Alert[] {
  const rank = { red: 0, orange: 1, yellow: 2 };
  return alerts
    .filter((a) => Date.parse(a.to) > now)
    .filter((a) => {
      if (a.sea) return p.coast && a.rings.some((r) => inRing(p.lon, p.lat, r) || kmToRing(p.lon, p.lat, r) <= SEA_KM);
      if (a.munis.length) return !!p.muni && a.munis.includes(p.muni);
      return a.rings.some((r) => inRing(p.lon, p.lat, r));
    })
    .sort((a, b) => rank[a.level] - rank[b.level] || Date.parse(a.from) - Date.parse(b.from));
}

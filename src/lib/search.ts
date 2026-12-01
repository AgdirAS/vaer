// I nettleseren: indeks over alle steder (/steder.json) for søk og kart. Lastes én gang, første gang det trengs.
export type Hit = { n: string; slug: string; sub: string; lat: number; lon: number; t: 'by' | 'tettsted' | 'grend' };
type Index = { s: string[]; v: [string, string, number, number, number, Hit['t']][] };

let all: Promise<(Hit & { key: string; key2: string })[]> | null = null;
/** Søkenøkkel: små bokstaver, uten diakritiske tegn, æ → ae, ø → o, å → a, samt skrivemåter uten norske bokstaver
 *  "aa" → a (Aalesund), "oe" → o (Tromsoe). Slik finner "tromso", "tromsoe" og "tromsø" Tromsø, "alesund" — Ålesund. */
export const norm = (s: string) => s.toLowerCase().replace(/æ/g, 'ae').replace(/[øö]/g, 'o').replace(/å/g, 'a')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/aa/g, 'a').replace(/oe/g, 'o');
/** Andre nøkkel: æ → a ("barum" finner Bærum). */
const norm2 = (s: string) => norm(s.toLowerCase().replace(/æ/g, 'a'));

export function loadIndex() {
  all ??= fetch('/steder.json')
    .then((r) => (r.ok ? (r.json() as Promise<Index>) : Promise.reject(r.status)))
    .then((d) => d.v.map(([n, slug, s, lat, lon, t]) => ({ n, slug, sub: d.s[s]!, lat, lon, t, key: norm(n), key2: norm2(n) })))
    .catch((e) => { all = null; throw e; });
  return all;
}

const RANK = { by: 0, tettsted: 1, grend: 2 };
/** Først begynnelsen av navnet, så begynnelsen av et ord, så hvor som helst; byer før bygder, kortere før lengre. */
export async function search(q: string, n = 30): Promise<Hit[]> {
  const v = norm(q.trim());
  if (!v) return [];
  const list = await loadIndex();
  const scored: [number, Hit & { key: string }][] = [];
  for (const h of list) {
    let key = h.key, i = key.indexOf(v);
    if (i < 0) { key = h.key2; i = key.indexOf(v); }
    if (i < 0) continue;
    const s = i === 0 ? 0 : /[\s-]/.test(key[i - 1]!) ? 1 : 2;
    scored.push([s * 10 + RANK[h.t], h]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].n.length - b[1].n.length || a[1].n.localeCompare(b[1].n, 'nb')).slice(0, n).map((x) => x[1]);
}

// Norge strekker seg fra 58° til 81°: lengdegraden komprimeres etter gjennomsnittsbredden til de to punktene.
export const kmBetween = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 111.2 * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180));

/** Nærmeste sted for koordinater (bygder og byer; småbygder bare hvis ingenting annet er i nærheten). */
export async function nearest(lat: number, lon: number): Promise<{ hit: Hit; km: number } | null> {
  const list = await loadIndex();
  let best: Hit | null = null, d = Infinity;
  for (const h of list) {
    const x = kmBetween(h, { lat, lon }) + (h.t === 'grend' ? 1.5 : 0);
    if (x < d) { d = x; best = h; }
  }
  return best ? { hit: best, km: kmBetween(best, { lat, lon }) } : null;
}

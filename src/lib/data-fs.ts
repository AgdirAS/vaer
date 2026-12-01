// Bare for bygg (node:fs): vær-JSON fra .data/ (ikke public/, se scripts/data.sh) (lokalt `bun run weather`, CI laster ned fra
// https://vaer.agdir.no/data). For sider som tegnes på forespørsel (bygder) kommer data fra src/lib/data-edge.ts.
import { existsSync, readFileSync } from 'node:fs';
import type { CityData } from './weather';

export function cityData(slug: string): CityData | null {
  const f = `.data/${slug}.json`;
  if (!existsSync(f)) return null;
  try {
    const d = JSON.parse(readFileSync(f, 'utf8')) as CityData;
    // For gamle data (mer enn 6 t) ville villedet: da heller uten.
    return Date.now() - new Date(d.fetched).valueOf() < 6 * 3600e3 ? d : null;
  } catch {
    return null;
  }
}


// Fiskevurdering per dag (src/lib/fishing.ts) med hurtigbuffer; tømmes når nye timer kommer fra /data.
import type { Lang } from '../../i18n';
import { fishDay, type FishDay } from '../fishing';
import type { Sea } from '../sea';
import type { Hour } from '../weather';

export interface FishCache {
  /** Vurderingen for dagen `k` (ÅÅÅÅ-MM-DD). */
  of: (k: string) => FishDay;
  /** Nye timer: vurderingene beregnes på nytt. */
  setHours: (hours: Hour[]) => void;
  /** Havet (tidevann, bølger) for steder ved sjøen: vurderingene beregnes på nytt. */
  setSea: (sea: Sea | null) => void;
  sea: () => Sea | null;
}

export function fishCache(lat: number, lon: number, L: Lang): FishCache {
  const cache = new Map<string, FishDay>();
  let fishHours: Hour[] | null = null, sea: Sea | null = null;
  return {
    of: (k) => { let f = cache.get(k); if (!f) { f = fishDay(k, lat, lon, fishHours, L, sea); cache.set(k, f); } return f; },
    setHours: (hours) => { fishHours = hours; cache.clear(); },
    setSea: (s) => { sea = s; cache.clear(); },
    sea: () => sea,
  };
}

// Fiskevurdering per dag (src/lib/fishing.ts) med hurtigbuffer; tømmes når nye timer kommer fra /data.
import type { Lang } from '../../i18n';
import { fishDay, type FishDay } from '../fishing';
import type { Hour } from '../weather';

export interface FishCache {
  /** Vurderingen for dagen `k` (ÅÅÅÅ-MM-DD). */
  of: (k: string) => FishDay;
  /** Nye timer: vurderingene beregnes på nytt. */
  setHours: (hours: Hour[]) => void;
}

export function fishCache(lat: number, lon: number, L: Lang): FishCache {
  const cache = new Map<string, FishDay>();
  let fishHours: Hour[] | null = null;
  return {
    of: (k) => { let f = cache.get(k); if (!f) { f = fishDay(k, lat, lon, fishHours, L); cache.set(k, f); } return f; },
    setHours: (hours) => { fishHours = hours; cache.clear(); },
  };
}

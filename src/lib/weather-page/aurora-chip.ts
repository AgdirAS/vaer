// Nordlys på værsiden: aktiviteten (Kp fra /data/kp.json, src/lib/aurora.ts) går til landskapet, som tegner nordlyset
// når det er mørkt og klart, og et grønt merke sier når sjansen er best de neste 18 timene («God sjanse for nordlys
// ca. kl. 22:00»). Bare for nåtid, som nedbørsmerket.
import { auroraActivity, bestAurora, kpAt, type Kp } from '../aurora';
import { bx } from '../../i18n/weather';
import { when } from '../warnings';
import type { Hour } from '../weather';
import type { PageCtx } from './context';

export function auroraChip({ $, L, lat, lon }: PageCtx) {
  let kp: Kp = [];
  const T = bx(L);
  return {
    load: () => fetch('/data/kp.json').then((r) => (r.ok ? r.json() : null)).then((d: { kp: Kp } | null) => { kp = d?.kp ?? []; }).catch(() => {}),
    /** Aktivitet over stedet ved tiden `t` (0…1) for landskapet. */
    activity: (t: Date) => auroraActivity(kpAt(kp, t.valueOf()), lat),
    /** Merket: timer med skydekke fra met.no; skjules når glidebryteren ikke står på nå. */
    show: (hours: Hour[], live: boolean) => {
      const el = $('[data-aurora]'), now = Date.now();
      const best = live && kp.length ? bestAurora(kp, lat, lon, hours, now) : null;
      el.textContent = best ? T.aurora(best.chance >= 0.6, best.ms - now < 3600e3 ? T.now : when(best.ms, now, L)) : '';
      (el.parentElement as HTMLElement).hidden = !best;
    },
  };
}
export type AuroraChip = ReturnType<typeof auroraChip>;

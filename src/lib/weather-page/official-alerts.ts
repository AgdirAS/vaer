// Offisielle farevarsler for dette stedet: MET (vær, /data/alerts.json) og NVE (flom og jordskred, /data/nve.json; snøskred,
// /data/avalanche/<sted>.json). Merker med nivåfarge foran våre egne beregnede varsler; trykk åpner varselteksten
// (beskrivelse, råd, tidsrom, lenke). Varsler på land skjuler vårt
// eget varsel for samme fenomen (warning-chips.ts), så det ikke står to gule merker for samme vind.
import { t as ta } from '../../i18n/alerts';
import { alertsFor, type Alert, type AlertKind } from '../metalerts';
import { nveAlerts, type NveWarning } from '../nve';
import { dayKey, dayName, hhmm } from '../weather';
import type { PageCtx } from './context';
import type { WarningChips } from './warning-chips';

/** «kl. 18:00» i dag, ellers «ons. 09:00». */
function at(iso: string, L: PageCtx['L']): string {
  const d = new Date(iso), today = dayKey(new Date());
  if (dayKey(d) === today) return hhmm(d);
  return `${dayName(dayKey(d), today, L).wd.slice(0, 3)}. ${hhmm(d)}`;
}

export function officialAlerts(ctx: PageCtx, warn: WarningChips) {
  const { $, L, root } = ctx;
  const T = ta(L);
  const list = $('[data-alerts]'), pop = $('[data-alert-pop]');
  const place = { lat: ctx.lat, lon: ctx.lon, muni: root.dataset.muni, coast: root.dataset.coast != null };
  const mountain = root.dataset.mountain != null;
  let open: string | null = null;

  function detail(a: Alert) {
    const now = Date.now(), started = Date.parse(a.from) <= now;
    pop.replaceChildren();
    const h = document.createElement('p'); h.className = 'lk-ap-h';
    // Snøskred har faregraden i navnet («Snøskred, faregrad 3 (betydelig)»); de andre får fargenivået.
    h.textContent = a.kind === 'avalanche' ? a.event : `${a.event}, ${T.level[a.level]}${a.sea ? ` ${T.sea}` : ''}`;
    const when = document.createElement('p'); when.className = 'lk-ap-when';
    when.textContent = `${a.area} · ${started ? '' : `${T.from(at(a.from, L))} `}${T.until(at(a.to, L))}`;
    const body = document.createElement('p'); body.textContent = a.description;
    pop.append(h, when, body);
    if (a.instruction) { const adv = document.createElement('p'); adv.innerHTML = '<b></b> '; adv.querySelector('b')!.textContent = `${T.advice}:`; adv.append(a.instruction); pop.append(adv); }
    const nve = a.src === 'nve';
    if (a.web.startsWith('https://')) { const link = document.createElement('a'); link.href = a.web; link.rel = 'noopener'; link.target = '_blank'; link.textContent = nve ? T.moreNve : T.more; pop.append(link); }
    const src = document.createElement('p'); src.className = 'lk-ap-src'; src.textContent = nve ? T.sourceNve : T.source; pop.append(src);
  }

  /** `all`: MET og NVE flom/jordskred for hele landet (filtreres her); `here`: snøskred for stedets region (gjelder stedet). */
  function show(all: Alert[], here: Alert[]) {
    const rank = { red: 0, orange: 1, yellow: 2 }, now = Date.now();
    const mine = [...alertsFor(all, place), ...here.filter((a) => Date.parse(a.to) > now)]
      .sort((a, b) => rank[a.level] - rank[b.level] || Date.parse(a.from) - Date.parse(b.from)).slice(0, 5);
    list.replaceChildren(...mine.map((a) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button'; b.className = `lk-w lk-wo lk-wo-${a.level}`;
      b.setAttribute('aria-expanded', 'false');
      b.innerHTML = '<b></b> <span class="lk-w-at"></span>';
      b.querySelector('b')!.textContent = a.event;
      b.querySelector('.lk-w-at')!.textContent = `${T.official}${a.sea ? ` ${T.sea}` : ''}`;
      b.title = `${a.event}, ${T.level[a.level]}: ${a.area}`;
      b.addEventListener('click', () => {
        open = open === a.id ? null : a.id;
        list.querySelectorAll('button').forEach((x) => x.setAttribute('aria-expanded', String(x === b && open === a.id)));
        if (open) detail(a);
        pop.hidden = !open;
      });
      li.append(b);
      return li;
    }));
    list.hidden = !mine.length;
    // Varsler på land erstatter vårt eget varsel for samme fenomen.
    warn.hideKinds(new Set<AlertKind>(mine.filter((a) => !a.sea).map((a) => a.kind)));
  }

  return {
    /** `src`: stedets dataslug (kuratert sted eller rutenettcelle) for snøskredvarselet. */
    load: (src: string) => {
      // Hver kilde for seg: er én nede, vises de andre (og våre egne varsler); det er ingen feil for brukeren.
      const get = <D, R>(url: string, pick: (d: D) => R, empty: R): Promise<R> => fetch(url, { cache: 'no-cache' })
        .then((r) => (r.ok ? (r.json() as Promise<D>) : Promise.reject(r.status))).then(pick)
        .catch((e) => { console.warn('vaer:', url, e); return empty; });
      return Promise.all([
        get('/data/alerts.json', (d: { alerts: Alert[] }) => d.alerts, [] as Alert[]),
        get('/data/nve.json', (d: { warnings: NveWarning[] }) => nveAlerts(d.warnings, L, mountain), [] as Alert[]),
        get(`/data/avalanche/${src}.json`, (d: { warnings: NveWarning[] }) => nveAlerts(d.warnings, L, mountain), [] as Alert[]),
      ]).then(([met, nve, avalanche]) => show([...met, ...nve], avalanche));
    },
  };
}

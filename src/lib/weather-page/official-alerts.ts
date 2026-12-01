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
  const list = $('[data-alerts]'), dlg = $('dialog[data-ad]') as HTMLDialogElement;
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  const place = { lat: ctx.lat, lon: ctx.lon, muni: root.dataset.muni, coast: root.dataset.coast != null };
  const mountain = root.dataset.mountain != null;
  /** Varselet i eget vindu (WeatherAlertDialog.astro). */
  function detail(a: Alert) {
    const now = Date.now(), started = Date.parse(a.from) <= now, nve = a.src === 'nve';
    dlg.className = `lk-ad ${a.level}`;
    // Snøskred har faregraden i navnet («Snøskred, faregrad 3 (betydelig)»); de andre får fargenivået.
    $('[data-ad-h]').textContent = a.kind === 'avalanche' ? a.event : `${a.event}, ${T.level[a.level]}${a.sea ? ` ${T.sea}` : ''}`;
    $('[data-ad-when]').textContent = `${a.area} · ${started ? '' : `${T.from(at(a.from, L))} `}${T.until(at(a.to, L))}`;
    const body = $('[data-ad-body]');
    const p = (text: string, label?: string) => {
      const el = document.createElement('p');
      if (label) { const b = document.createElement('b'); b.textContent = `${label}: `; el.append(b); }
      el.append(text);
      return el;
    };
    body.replaceChildren(p(a.description));
    if (a.instruction) body.append(p(a.instruction, T.advice));
    if (a.web.startsWith('https://')) {
      const link = document.createElement('a'); link.href = a.web; link.rel = 'noopener'; link.target = '_blank';
      link.textContent = nve ? T.moreNve : T.more;
      body.append(link);
    }
    const src = p(nve ? T.sourceNve : T.source); src.className = 'lk-ad-src'; body.append(src);
    dlg.showModal();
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
      b.setAttribute('aria-haspopup', 'dialog');
      b.innerHTML = '<b></b> <span class="lk-w-at"></span>';
      b.querySelector('b')!.textContent = a.event;
      b.querySelector('.lk-w-at')!.textContent = `${T.official}${a.sea ? ` ${T.sea}` : ''}`;
      b.title = `${a.event}, ${T.level[a.level]}: ${a.area}`;
      b.addEventListener('click', () => detail(a));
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

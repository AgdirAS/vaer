// Offisielle farevarsler fra MET (/data/alerts.json, src/lib/alerts-edge.ts) for dette stedet: merker med nivåfarge foran
// våre egne beregnede varsler; trykk åpner MET-teksten (beskrivelse, råd, tidsrom, lenke). Varsler på land skjuler vårt
// eget varsel for samme fenomen (warning-chips.ts), så det ikke står to gule merker for samme vind.
import { t as ta } from '../../i18n/alerts';
import { alertsFor, type Alert, type AlertKind } from '../metalerts';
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
  let open: string | null = null;

  function detail(a: Alert) {
    const now = Date.now(), started = Date.parse(a.from) <= now;
    pop.replaceChildren();
    const h = document.createElement('p'); h.className = 'lk-ap-h';
    h.textContent = `${a.event}, ${T.level[a.level]}${a.sea ? ` ${T.sea}` : ''}`;
    const when = document.createElement('p'); when.className = 'lk-ap-when';
    when.textContent = `${a.area} · ${started ? '' : `${T.from(at(a.from, L))} `}${T.until(at(a.to, L))}`;
    const body = document.createElement('p'); body.textContent = a.description;
    pop.append(h, when, body);
    if (a.instruction) { const adv = document.createElement('p'); adv.innerHTML = '<b></b> '; adv.querySelector('b')!.textContent = `${T.advice}:`; adv.append(a.instruction); pop.append(adv); }
    if (a.web.startsWith('https://')) { const link = document.createElement('a'); link.href = a.web; link.rel = 'noopener'; link.target = '_blank'; link.textContent = T.more; pop.append(link); }
    const src = document.createElement('p'); src.className = 'lk-ap-src'; src.textContent = T.source; pop.append(src);
  }

  function show(alerts: Alert[]) {
    const mine = alertsFor(alerts, place).slice(0, 4);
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
    load: () => fetch('/data/alerts.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { alerts: Alert[] }) => show(d.alerts))
      // Uten varsler (MET nede) vises bare våre egne; det er ingen feil for brukeren.
      .catch((e) => console.warn('vaer: /data/alerts', e)),
  };
}

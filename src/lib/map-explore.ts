// I nettleseren: kartet (NorwayMap explore) viser nærmeste bosted ved musepeker eller finger. Med mus: hover —
// viser, klikk — åpner. Med finger: trykk viser, trykk på merket åpner.
import { BOX, kmPerUnit, project, unproject } from '../data/map-projection';
import { loadIndex, type Hit } from './search';
import { href, langOf } from '../i18n';
import { t } from '../i18n/home';

// Avstand i km (likevinklet tilnærming med cosinus av breddegraden på stedet: i Norge varierer bredden fra 58° til 78°).
const km = (a: { lat: number; lon: number }, lat: number, lon: number) =>
  Math.hypot((a.lat - lat) * 111.2, (a.lon - lon) * 111.2 * Math.cos((lat * Math.PI) / 180));

export function exploreMap(root: HTMLElement) {
  const probe = root.querySelector<HTMLAnchorElement>('[data-probe]');
  if (!probe) return;
  const L = langOf(location), T = t(L);
  let list: Hit[] | null = null, cur: Hit | null = null, raf = 0;
  const ready = () => { if (!list) loadIndex().then((l) => { list = l; }).catch(() => {}); };
  root.addEventListener('pointerover', ready, { once: true });

  // Nærmeste sted, men ikke lenger unna enn ~14 skjermpiksler fra pekeren (i havet og utenfor grensen er det ingenting). Kartet er stort
  // (1 px ≈ 1,5–3 km), så terskelen i km avhenger av målestokken; grender (m) bare hvis ingenting annet er i nærheten.
  const near = (lat: number, lon: number, maxKm: number) => {
    let best: Hit | null = null, d = maxKm;
    for (const h of list!) {
      if (Math.abs(h.lat - lat) > maxKm / 100) continue;
      const x = km(h, lat, lon) + (h.t === 'grend' ? maxKm * 0.15 : 0);
      if (x < d) { d = x; best = h; }
    }
    return best;
  };
  const at = (e: PointerEvent): [number, number, number] => {
    const r = root.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * BOX.w, y = ((e.clientY - r.top) / r.height) * BOX.h;
    const maxKm = Math.max(4, 14 * (BOX.w / r.width) * kmPerUnit(x, y));
    return [...unproject(x, y), maxKm];
  };
  const show = (h: Hit | null, touch: boolean) => {
    cur = h;
    if (!h) { probe.hidden = true; return; }
    const [x, y] = project(h.lat, h.lon);
    probe.style.left = `${(x / BOX.w) * 100}%`;
    probe.style.top = `${(y / BOX.h) * 100}%`;
    probe.classList.toggle('probe-l', x / BOX.w > 0.62);
    probe.href = href(L, `/${h.slug}`);
    probe.toggleAttribute('data-touch', touch);
    probe.querySelector('[data-probe-n]')!.textContent = h.n;
    probe.querySelector('[data-probe-s]')!.textContent = `${h.t === 'tettsted' ? '' : T.types[h.t] + ', '}${h.sub}`;
    probe.setAttribute('aria-label', T.probeAria(h.n, h.sub));
    probe.hidden = false;
  };
  const onPin = (e: Event) => !!(e.target as Element).closest('.pin, [data-probe]');

  root.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!list) return ready();
    if (onPin(e)) { if (!(e.target as Element).closest('[data-probe]')) show(null, false); return; }
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => show(near(...at(e)), false));
  });
  root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(null, false); });
  root.addEventListener('click', (e) => {
    if (onPin(e)) return;
    const pe = e as PointerEvent;
    if (pe.pointerType === 'mouse' || !pe.pointerType) { if (cur) location.href = href(L, `/${cur.slug}`); return; }
    const ll = at(pe);
    loadIndex().then((l) => { list = l; show(near(...ll), true); }).catch(() => {});
  });
}

// I nettleser: fyller inn NorwayMap.astro-steder (temperatur, ikon) og tegner ved behov varmelaget (IDW mellom steder;
// NorwayMap har ikke <image data-heat>, derfor virker det ikke på forsiden).
import { places } from '../data/places';
import { BOX, project } from '../data/map-projection';
import { icon, label, temp, tempColor } from './weather';
import { langOf } from '../i18n';

export type Pin = { slug: string; t: number | null; s: string | null; title?: string };

const pts = places.map((p) => ({ slug: p.slug, xy: project(p.lat, p.lon) }));

/** above: merke rett over stedet, sentrert på punktet (på forsiden, slik at nabosteder holdes ledige for treff). */
export function paintMap(root: HTMLElement, pins: Pin[], opts: { heat?: boolean; above?: boolean } = {}) {
  if (opts.above) root.dataset.above = '';
  const by = new Map(pins.map((p) => [p.slug, p]));
  const L = langOf(location);
  for (const li of root.querySelectorAll<HTMLElement>('.pin')) {
    const p = by.get(li.dataset.slug!);
    li.querySelector('[data-t]')!.textContent = temp(p?.t);
    li.querySelector('[data-ico]')!.innerHTML = p?.s ? icon(p.s, 16) : '';
    const name = li.querySelector('.pin-name')?.textContent ?? '';
    const a = li.querySelector('a')!;
    a.title = p ? `${name}: ${temp(p.t)}${p.s ? ', ' + label(p.s, L) : ''}${p.title ? ' · ' + p.title : ''}` : name;
    // Skjermleseren: «Været i Bergen: lett regn, +11°» (ellers leses det skjulte navnet, temperaturen og navnet i ett).
    if (p) a.setAttribute('aria-label', `${li.querySelector('.vh')?.textContent ?? name + ': '}${p.s ? label(p.s, L) + ', ' : ''}${temp(p.t)}`);
  }
  layoutPins(root);
  if (!observed.has(root)) {
    observed.add(root);
    let raf = 0;
    new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => layoutPins(root)); }).observe(root);
  }
  if (opts.heat !== false) heat(root, pins);
}

const observed = new WeakSet<HTMLElement>();
type Side = 'r' | 'l' | 't' | 'b' | 'c';
type Box = [number, number, number, number]; // x0, y0, x1, y1
const area = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/**
 * Plassering av merker uten overlapp (særlig rundt Oslofjorden). De viktigste stedene (det åpne, de store etter listens
 * rekkefølge, så resten) velger én og én side: først den som er oppgitt i dataene, så de andre. En side duger hvis merket
 * ikke havner oppå et allerede plassert merke eller et annet punkt, og ikke er utenfor kartet. Hvis ingen duger, blir det åpne
 * stedet på den minst dårlige siden, men for andre skjules merket (punktet blir; merket vises ved hover eller fokus).
 * Først måles alt, så skrives klassene, slik at nettleseren ikke regner om layouten for hvert sted.
 */
function layoutPins(root: HTMLElement) {
  const W = root.clientWidth, H = root.clientHeight;
  if (!W || !H) return;
  const items = [...root.querySelectorAll<HTMLElement>('.pin')].map((li, order) => {
    const chip = li.querySelector<HTMLElement>('.pin-chip')!;
    return {
      li, order,
      x: (parseFloat(li.style.left) / 100) * W, y: (parseFloat(li.style.top) / 100) * H,
      w: chip.offsetWidth, h: chip.offsetHeight,
      side: (li.dataset.side ?? 'r') as Side,
      rank: li.classList.contains('pin-on') ? 0 : li.classList.contains('pin-big') ? 1 : 2,
    };
  });
  const dots: Box[] = items.map((p) => [p.x - 7, p.y - 7, p.x + 7, p.y + 7]);
  const boxOf = (p: (typeof items)[number], s: Side): Box => {
    const g = 11; // punktets halvside (5) + mellomrom (6)
    if (s === 'r') return [p.x + g, p.y - p.h / 2, p.x + g + p.w, p.y + p.h / 2];
    if (s === 'l') return [p.x - g - p.w, p.y - p.h / 2, p.x - g, p.y + p.h / 2];
    if (s === 'c') return [p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2];
    if (s === 'b') return [p.x - p.w / 2, p.y + 10, p.x + p.w / 2, p.y + 10 + p.h];
    return [p.x - p.w / 2, p.y - 10 - p.h, p.x + p.w / 2, p.y - 10];
  };
  const placed: Box[] = [];
  const out = new Map<HTMLElement, { side: Side; hide: boolean; up: boolean }>();
  for (const p of [...items].sort((a, b) => a.rank - b.rank || a.order - b.order)) {
    if (!p.w) { out.set(p.li, { side: p.side, hide: false, up: false }); continue; } // merket er ikke synlig (CSS)
    let best: { side: Side; chips: number; score: number } | null = null;
    const own = items.indexOf(p);
    const sides: Side[] = 'above' in root.dataset ? ['c'] : [p.side, ...(['r', 'l', 't', 'b'] as Side[]).filter((x) => x !== p.side)];
    for (const s of sides) {
      const bx = boxOf(p, s);
      const chips = placed.reduce((n, o) => n + area(bx, o), 0);
      const onDots = dots.reduce((n, d, i) => n + (i === own ? 0 : area(bx, d)), 0);
      const outside = p.w * p.h - area(bx, [0, -8, W, H + 8]);
      const score = chips * 4 + onDots * 2 + outside;
      if (!best || score < best.score) best = { side: s, chips, score };
      if (score === 0) break;
    }
    const hide = p.rank > 0 && best!.chips > 0; // også de store (på telefon havner Oslo/Drammen/Fredrikstad ellers oppå hverandre)
    out.set(p.li, { side: best!.side, hide, up: !hide });
    if (!hide) placed.push(boxOf(p, best!.side));
  }
  for (const [li, { side, hide, up }] of out) {
    for (const s of ['r', 'l', 't', 'b', 'c']) li.classList.toggle(`side-${s}`, s === side);
    li.classList.toggle('pin-hide', hide);
    li.classList.toggle('pin-up', up);
  }
}

function heat(root: HTMLElement, pins: Pin[]) {
  const img = root.querySelector<SVGImageElement>('[data-heat]');
  if (!img) return;
  const known = pins.flatMap((p) => {
    const pt = pts.find((x) => x.slug === p.slug);
    return pt && p.t != null ? [{ x: pt.xy[0], y: pt.xy[1], t: p.t }] : [];
  });
  if (known.length < 3) { img.setAttribute('href', 'data:,'); return; }
  const S = 6; // ett piksel = 6 kartenheter; nettleseren visker det ut ved skalering
  const w = Math.ceil(BOX.w / S), h = Math.ceil(BOX.h / S);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const data = ctx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = i * S, y = j * S;
      let num = 0, den = 0, exact: number | null = null;
      for (const k of known) {
        const d2 = (k.x - x) ** 2 + (k.y - y) ** 2;
        if (d2 < 1) { exact = k.t; break; }
        const wgt = 1 / (d2 * d2 ** 0.5); // potens 3: stedets innflytelse faller raskt
        num += wgt * k.t; den += wgt;
      }
      const t = exact ?? num / den;
      const m = /rgba\((\d+),(\d+),(\d+)/.exec(tempColor(t))!;
      const o = (j * w + i) * 4;
      data.data[o] = +m[1]!; data.data[o + 1] = +m[2]!; data.data[o + 2] = +m[3]!; data.data[o + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  img.setAttribute('href', c.toDataURL());
}

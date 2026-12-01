// Glidebryteren: håndtakets plass, glidning og avspilling, draging og tastatur, valgt tid i adressen (?t=).
// Hver tegning (paint) oppdaterer nå-panelet, landskapet, dato- og tidsteksten og dagens spor (via `view`).
import { dayKey, dayName, hhmm, label, temp, type Hour } from '../weather';
import type { PageCtx } from './context';
import type { Timeline } from './timeline';

export interface SliderView {
  /** Nå-panelet for timen `h` (kalles bare når timen eller nå/ikke nå endres, eller ved `force`). */
  show: (h: Hour, t: Date, live: boolean) => void;
  /** Landskapet i øyeblikket `t`. */
  draw: (t: Date, h: Hour) => void;
  /** Solens tilstand i ord (demring/skumring) for tidsteksten. */
  twilight: (t: Date) => string;
  /** Dagen `wk` vises på glidebryteren (spor, dagsvalg). */
  day: (wk: string) => void;
}

export type Slider = ReturnType<typeof createSlider>;

export function createSlider({ $, L, UI }: PageCtx, tl: Timeline, view: SliderView, reduce: boolean) {
  const { hs, last, tq, span, posOf, timeOf, uOf, posAt, dayOf, wins, winOf, fOf, iAtF } = tl;
  const range = $('[data-range]') as HTMLInputElement;
  range.max = '1';
  // u — håndtakets plass nå, ut — hvor det glir (begge i hele prognosen).
  let u = 0, ut = 0, shownI = -1, shownLive = false, playing = false, dragging = false, raf = 0, prevTs = 0, shownAt = 0;
  /** Mens håndtaket glir eller spiller, tegnes panelene (view.show, det tyngste) høyst så ofte; den siste timen alltid. */
  const SHOW_MS = 120;
  /** Dagen glidebryteren viser: hvor håndtaket glir (ved avspilling — hvor det er). */
  let selK = '';
  const winKey = () => {
    const i = Math.round(posAt(ut)), w = selK ? wins.get(selK) : null;
    return w && i >= w.i0 && i <= w.i1 ? selK : (selK = dayOf(i));
  };
  const paint = (force = false) => {
    const live = u === 0;
    const pos = posAt(u);
    const t = new Date(timeOf(pos));
    const hi = Math.min(last, Math.round(pos));
    const h = hs[hi]!;
    const moving = u !== ut || playing;
    if (force || ((hi !== shownI || live !== shownLive) && !(moving && performance.now() - shownAt < SHOW_MS))) {
      shownI = hi; shownLive = live; shownAt = performance.now();
      view.show(h, t, live);
      const nb = $('[data-nowbtn]'); nb.toggleAttribute('data-off', live); nb.inert = live;
    }
    view.draw(t, h);
    const dn = dayName(dayKey(t), undefined, L);
    // Dato og tid under overskriften følger glidebryteren.
    $('[data-date]').textContent = `${dn.rel ? dn.rel + ', ' : ''}${dn.wd}, ${dn.date} · ${hhmm(t)}`;
    // På smal skjerm er det lite plass ved siden av to knapper: ukedagen forkortet ("tir. 17:00").
    const tw = view.twilight(t);
    $('[data-scrub-label]').textContent = (live ? `${UI.now}, ${hhmm(t)}` : `${dn.rel ?? (innerWidth <= 480 ? dn.wd.slice(0, 3) + '.' : dn.wd)} ${hhmm(t)}`) + (tw ? ` · ${tw}` : '');
    const wk = winKey();
    view.day(wk);
    const f = fOf(winOf(wk), t.valueOf());
    range.value = String(f);
    // Skjermleseren får dag, tid og været den timen (navnet er fast: «Tidspunkt i varselet»).
    const when = live ? `${UI.now}, ${hhmm(t)}` : `${dn.rel ?? dn.wd} ${dn.date} ${hhmm(t)}`;
    range.setAttribute('aria-valuetext', `${when}${tw ? `, ${tw}` : ''}: ${label(h.symbol, L)}, ${temp(h.temp)}, ${Math.round(h.wind)} m/s`);
    range.style.setProperty('--p', String(f));
    range.style.setProperty('--p0', String(wk === dayOf(0) ? fOf(winOf(wk), tq(0)) : 0));
  };
  // Ved avspilling går tiden jevnt: én time på 150 ms (10 dager ~36 s).
  const PLAY_MS_PER_H = 150;
  const tick = (ts: number) => {
    const dt = prevTs ? Math.min(64, ts - prevTs) : 16;
    prevTs = ts;
    if (playing) {
      u = Math.min(1, u + (dt / PLAY_MS_PER_H) * 3600e3 / span()); ut = u;
      if (u >= 1) stop();
    } else {
      u += (ut - u) * (1 - Math.exp(-dt / 110));
      if (Math.abs(ut - u) < 0.0005) u = ut;
    }
    paint();
    raf = u !== ut || playing ? requestAnimationFrame(tick) : 0;
    if (!raf) prevTs = 0;
  };
  // Valgt tid i adressen: ?t=ÅÅÅÅ-MM-DDTTT:MM (lokal tid, viste time), slik at man kan dele
  // "fredag 12:00". "Nå" fjerner den; i lenker til andre steder finnes den ikke. Hvis tiden ikke lenger er i prognosen — tilbake til nå.
  const p2 = (n: number) => String(n).padStart(2, '0');
  const stamp = (ms: number) => { const x = new Date(ms); return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}T${p2(x.getHours())}:${p2(x.getMinutes())}`; };
  const setUrl = (i: number) => {
    const q = new URLSearchParams(location.search);
    if (i > 0) { if (fromUrl() !== i) q.set('t', stamp(Math.floor(tq(i) / 3600e3) * 3600e3)); } else q.delete('t');
    const s = q.toString().replace(/%3A/g, ':').replace(/=(&|$)/g, '$1');
    const href = location.pathname + (s ? `?${s}` : '') + location.hash;
    if (href !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', href);
  };
  const fromUrl = () => {
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d)(?::(\d\d))?$/.exec(new URLSearchParams(location.search).get('t') ?? '');
    if (!m) return 0;
    const ms = new Date(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +(m[5] ?? 0)).valueOf();
    // Steget som dette øyeblikket faller i; gått eller etter prognosens slutt — ingen.
    const i = hs.findIndex((h) => { const a = new Date(h.time).valueOf(); return ms >= a && ms < a + h.span * 3600e3; });
    return i > 0 ? i : 0;
  };
  /** Glir til dataindeks i (heltall: time eller 6 t-steg). */
  const go = (i: number) => {
    i = Math.max(0, Math.min(last, i));
    setUrl(i);
    ut = uOf(i);
    if (reduce) { u = ut; paint(); return; }
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const playIco = $('[data-playico]');
  const stop = () => { if (playing) { playing = false; playIco.setAttribute('d', 'M8 5v14l11-7z'); go(Math.round(posAt(u))); } };
  range.step = 'any';
  // Vi styrer dragingen selv, slik at et klikk på sporet ikke får håndtaket til å hoppe; låser seg til nærmeste datasteg i denne dagen.
  // Under draging endres ikke dagen (dragKey), ellers ville glidebryteren byttet under fingeren ved midnatt.
  let dragKey = '';
  const fromX = (x: number) => {
    const r = range.getBoundingClientRect(), th = 18;
    return iAtF(dragKey || winKey(), Math.max(0, Math.min(1, (x - r.left - th / 2) / (r.width - th))));
  };
  range.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); range.focus();
    range.setPointerCapture(e.pointerId); dragging = true;
    stop(); dragKey = winKey(); go(fromX(e.clientX));
  });
  range.addEventListener('pointermove', (e) => { if (dragging) go(fromX(e.clientX)); });
  const up = () => { dragging = false; dragKey = ''; };
  range.addEventListener('pointerup', up);
  range.addEventListener('pointercancel', up);
  // Tastatur: piler — ett datasteg, PageUp/PageDown — dag, Home/End — dagens start/slutt.
  range.addEventListener('keydown', (e) => {
    const cur = Math.round(posAt(ut));
    const step = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[e.key];
    const day = ({ PageUp: 1, PageDown: -1 } as Record<string, number>)[e.key];
    const v = e.key === 'Home' ? winOf(winKey()).i0 : e.key === 'End' ? winOf(winKey()).i1 : step ? cur + step : day ? Math.round(posOf(timeOf(cur) + day * 864e5)) : null;
    if (v == null) return;
    e.preventDefault(); stop(); go(v);
  });
  // Hjelpemidler kan endre verdien direkte.
  range.addEventListener('input', () => { if (!dragging) { stop(); go(iAtF(winKey(), +range.value)); } });
  $('[data-play]').addEventListener('click', () => {
    if (playing) return stop();
    if (u >= 1) { u = 0; ut = 0; }
    playing = true;
    playIco.setAttribute('d', 'M7 5h4v14H7zM13 5h4v14h-4z');
    if (reduce) {
      const iv = window.setInterval(() => {
        if (!playing || u >= 1) { clearInterval(iv); return stop(); }
        u = ut = uOf(Math.floor(posAt(u)) + 1); paint();
      }, 420);
    } else if (!raf) raf = requestAnimationFrame(tick);
  });
  $('[data-nowbtn]').addEventListener('click', () => { stop(); go(0); });

  return {
    go,
    stop,
    winKey,
    /** Dataindeksen håndtaket glir mot. */
    target: () => Math.round(posAt(ut)),
    /** På en annen dag glir ikke håndtaket gjennom mellomdagene: landskapet bytter med en gang. */
    jump: (k: string, i: number) => { selK = k; u = ut = uOf(i); setUrl(i); paint(); },
    /** Første tegning: tiden fra adressen (?t=) eller nå; deretter hvert minutt mens håndtaket står på nå. */
    start: () => {
      { const i0 = fromUrl(); setUrl(i0); u = ut = uOf(i0); }
      paint(true);
      setInterval(() => { if (u === 0 && ut === 0 && !playing) paint(true); }, 60e3);
    },
  };
}

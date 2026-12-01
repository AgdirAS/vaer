// Sporet under glidebryteren for den viste dagen: timemarkører, himmelfarge, sol-/månetider og solunære perioder.
import { sunPosition } from '../sky/astro';
import { dayKey, hhmm, moonTimes, sunTimes } from '../weather';
import { kindOf } from '../fishing';
import type { PageCtx } from './context';
import type { FishCache } from './fish';
import type { Timeline } from './timeline';

// Himmelen i sporet: farge etter solhøyde hvert 10. minutt (dag, gylden time, soloppgang, borgerlig/nautisk/
// astronomisk skumring, natt), over den hvite linjer for soloppgang/-nedgang og svakere for måneopp/-ned.
const SKY: [number, [number, number, number]][] = [[-90, [16, 22, 48]], [-18, [20, 27, 58]], [-12, [44, 50, 104]], [-6, [96, 82, 140]], [-2, [196, 112, 120]], [0, [238, 156, 92]], [5, [242, 196, 110]], [12, [150, 200, 232]], [90, [128, 190, 236]]];
const skyRgb = (alt: number) => {
  let i = 1; while (i < SKY.length - 1 && alt > SKY[i]![0]) i++;
  const [a0, c0] = SKY[i - 1]!, [a1, c1] = SKY[i]!, k = Math.max(0, Math.min(1, (alt - a0) / (a1 - a0)));
  return `rgb(${c0.map((v, j) => Math.round(v + (c1[j]! - v) * k)).join(',')})`;
};
const dayKeysOf = (w: { ws: number; we: number }) => [...new Set([dayKey(new Date(w.ws)), dayKey(new Date(w.we))])];

export type Track = ReturnType<typeof createTrack>;

export function createTrack({ $, L, UI, lat, lon }: PageCtx, tl: Timeline, fish: FishCache) {
  const { winOf, fOf } = tl;
  const KIND_L = kindOf(L);
  // Markører på glidebryteren: timer (hver 3., på smal skjerm hver 6.) med tekst under sporet.
  const ticksEl = $('[data-ticks]');
  let tickKey = '';
  const buildTicks = (k: string) => {
    tickKey = k;
    ticksEl.replaceChildren();
    const w = winOf(k), px = ticksEl.clientWidth - 18;
    const every = px / ((w.we - w.ws) / 3600e3 || 1) * 3 >= 36 ? 3 : 6;
    let lastX = -1e9;
    const s0 = new Date(w.ws); s0.setMinutes(0, 0, 0);
    // I begynnelsen og slutten av sporet "midnatt" (døgnvinduet er 00:30–23:30), ellers står 00:00 også med ord.
    const add = (ms: number, hr: number, edge: '' | 'l' | 'r') => {
      const f = fOf(w, ms), x = f * px;
      const tk = document.createElement('span');
      tk.className = (hr === 12 ? 'lk-tick lk-tick-noon' : 'lk-tick') + (edge ? ` lk-tick-${edge}` : '');
      tk.style.setProperty('--f', String(f));
      // Tekst bare hvis den ikke kolliderer med forrige og ikke går utenfor sporet.
      if (hr === 0 && (edge || (x - lastX >= 40 && x >= 12 && x <= px + 6))) { tk.dataset.l = UI.midnight; lastX = x; }
      else if (hr !== 0 && x - lastX >= 34 && x >= 12 && x <= px + 6) { tk.dataset.l = `${String(hr).padStart(2, '0')}:00`; lastX = x; }
      ticksEl.append(tk);
    };
    if (new Date(w.ws).getHours() === 0) add(w.ws, 0, 'l');
    for (let ms = s0.valueOf() + 3600e3; ms <= w.we; ms += 3600e3) {
      const hr = new Date(ms).getHours();
      if (hr % every || (hr === 0 && Math.abs(ms - w.we) < 3600e3)) continue;
      add(ms, hr, '');
    }
    if (new Date(w.we).getHours() === 23) add(w.we, 0, 'r');
  };
  // Solunære perioder på sporet: hovedperioder mørkere, mindre lysere (synlige bare i fiskemodus).
  const bandEl = $('[data-fishband]');
  const buildBand = (k: string) => {
    const w = winOf(k);
    // Vinduet kan dekke to dager (om kvelden "i natt" 18:00 … i morgen 12:00): perioder fra begge.
    const k2 = dayKey(new Date(Date.parse(`${k}T12:00:00Z`) + 864e5));
    bandEl.innerHTML = [...fish.of(k).periods, ...fish.of(k2).periods].map((p) => {
      const a = fOf(w, p.start.valueOf()), b = fOf(w, p.end.valueOf());
      return b > a ? `<span class="lk-band-${p.kind}" style="--a:${a};--b:${b}" title="${hhmm(p.start)}–${hhmm(p.end)}: ${KIND_L[p.kind]}, ${p.what}">${p.kind === 'major' && b - a > 0.03 ? `<i>${hhmm(p.start)}</i>` : ''}</span>` : '';
    }).join('');
  };
  const skyEl = $('[data-sky]'), sunsEl = $('[data-suns]');
  const buildSky = (k: string) => {
    const w = winOf(k), stops: string[] = [];
    for (let ms = w.ws - 1800e3; ms <= w.we + 1800e3; ms += 600e3) stops.push(`${skyRgb(sunPosition(new Date(ms), lat, lon).alt)} calc(9px + (100% - 18px) * ${((ms - w.ws) / (w.we - w.ws)).toFixed(4)})`);
    skyEl.style.background = `linear-gradient(90deg, ${stops.join(', ')})`;
    const marks: { t: Date; kind: 'sun' | 'moon'; what: string }[] = [];
    for (const dk of dayKeysOf(w)) {
      const st = sunTimes(dk, lat, lon), mt = moonTimes(dk, lat, lon);
      if (st.rise) marks.push({ t: st.rise, kind: 'sun', what: UI.sunrise });
      if (st.set) marks.push({ t: st.set, kind: 'sun', what: UI.sunset });
      if (mt.rise) marks.push({ t: mt.rise, kind: 'moon', what: UI.moonrise });
      if (mt.set) marks.push({ t: mt.set, kind: 'moon', what: UI.moonset });
    }
    const px = sunsEl.clientWidth - 18, placed: number[] = [], placedBelow: number[] = [];
    // For sola kommer teksten først over sporet; kolliderer måneteksten, legges den under sporet (den nære klokkeslettet skjules da); hvis det ikke er plass der heller, blir bare linjen.
    sunsEl.innerHTML = marks.filter((m) => m.t.valueOf() > w.ws && m.t.valueOf() < w.we).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'sun' ? -1 : 1)).map((m) => {
      const f = fOf(w, m.t.valueOf()), x = f * px, inside = x >= 16 && x <= px - 16;
      let pos = '';
      if (inside && placed.every((o) => Math.abs(o - x) >= 46)) { placed.push(x); pos = 'a'; }
      else if (inside && m.kind === 'moon' && placedBelow.every((o) => Math.abs(o - x) >= 46)) { placedBelow.push(x); pos = 'b'; }
      return `<span class="lk-mk lk-mk-${m.kind}" style="--f:${f}" title="${m.what} ${hhmm(m.t)}">${pos ? `<i${pos === 'b' ? ' class="lk-below"' : ''}>${m.kind === 'sun' ? '☀︎' : '☾'} ${hhmm(m.t)}</i>` : ''}</span>`;
    }).join('');
    // Under sporet erstatter månetiden det nærliggende klokkeslettet (ellers overlapper begge tekstene).
    for (const tk of ticksEl.querySelectorAll<HTMLElement>('.lk-tick')) {
      const l = tk.dataset.l ?? tk.dataset.lh;
      if (!l) continue;
      const hide = placedBelow.some((o) => Math.abs(o - +tk.style.getPropertyValue('--f') * px) < 40);
      if (hide) { tk.dataset.lh = l; delete tk.dataset.l; } else if (tk.dataset.lh) { tk.dataset.l = l; delete tk.dataset.lh; }
    }
  };
  /** Solens tilstand i ord for glidebryterens tekst: demring (om morgenen) eller skumring (om kvelden), ellers ingenting. */
  const twilight = (t: Date) => {
    const alt = sunPosition(t, lat, lon).alt;
    if (alt >= -0.833 || alt < -18) return '';
    return sunPosition(new Date(t.valueOf() + 600e3), lat, lon).alt > alt ? UI.dawn : UI.dusk;
  };
  let rz = 0;
  new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (tickKey) { buildTicks(tickKey); buildSky(tickKey); } }); }).observe(ticksEl);

  return { buildTicks, buildBand, buildSky, twilight, key: () => tickKey };
}

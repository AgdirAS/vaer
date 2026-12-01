// Indikatorkortene nederst (WeatherStats.astro): verdiene for den valgte timen, og menyene deres.
import { moonPhase, num, sunTimes, dayKey, hhmm, temp, uvWord, windDirShort, windWord, type CityData, type Day, type Hour } from '../weather';
import { roll } from '../roll';
import type { PageCtx } from './context';

/** `today`: dagen for den valgte tiden, `fl`: følt temperatur. */
export function showStats({ root, $, L, UI, lat, lon }: PageCtx, d: CityData, h: Hour, t: Date, today: Day | undefined, fl: number) {
  // De store tallene (.lk-st-v) endres med sifferhjul, forklaringene vanlig.
  const set = (k: string, v: string) => { const e = root.querySelector<HTMLElement>(`[data-s="${k}"]`); if (!e) return; if (e.classList.contains('lk-st-v') && /\d/.test(v)) roll(e, v); else { e.textContent = v; delete e.dataset.roll; e.classList.remove('roll'); } };
  set('stemp', temp(h.temp));
  set('stemp2', Math.round(fl) !== Math.round(h.temp) ? UI.feels(temp(fl)) : windWord(h.wind, L));
  set('wind', `${num(h.wind)} m/s`);
  set('wind2', `${windDirShort(h.dir, L)}${h.gust ? UI.gust(Math.round(h.gust)) : ''}`);
  set('precip', h.precip != null ? `${num(h.precip)} mm` : '–');
  set('precip2', h.pop != null ? UI.pop[h.pop < 10 ? 0 : h.pop < 30 ? 1 : h.pop < 50 ? 2 : h.pop < 70 ? 3 : h.pop < 90 ? 4 : 5]! : '');
  set('hum', `${Math.round(h.hum)}%`);
  set('dew', h.dew != null ? UI.dew(temp(h.dew)) : '');
  set('pres', `${Math.round(h.pres)} hPa`);
  const later = d.hours.find((x) => new Date(x.time).valueOf() >= new Date(h.time).valueOf() + 3 * 3600e3);
  const dp = later ? later.pres - h.pres : 0;
  // Nivå mot gjennomsnittet ~1013 hPa: under 1000 lavt, over 1020 høyt; så trenden de neste 3 t.
  const lvl = UI.pres[h.pres < 1000 ? 0 : h.pres > 1020 ? 1 : 2]!;
  const trend = !later ? '' : UI.trend[dp > 1 ? 0 : dp < -1 ? 1 : 2]!;
  set('pres2', trend ? `${lvl}, ${trend}` : lvl);
  set('cloud', `${Math.round(h.cloud)}%`);
  set('fog', h.fog ? UI.fog(Math.round(h.fog)) : h.cloud > 87 ? UI.overcast : h.cloud < 13 ? UI.clear : UI.partly);
  const uvMax = today?.uv ?? h.uv;
  set('uv', h.uv != null ? String(Math.round(h.uv)) : '–');
  // "maks N" bare hvis dagens maksimum er større enn UV nå.
  set('uv2', uvMax == null ? '' : h.uv != null && Math.round(uvMax) <= Math.round(h.uv) ? uvWord(uvMax, L) : UI.uvMax(Math.round(uvMax), uvWord(uvMax, L)));
  const st = sunTimes(dayKey(t), lat, lon);
  set('sun', `${Math.floor(st.day / 60)} ${UI.hours} ${Math.round(st.day % 60)} min`);
  // I nord: polardag (midnattssol) eller natt (mørketid) — verken soloppgang eller -nedgang.
  set('sun2', st.rise && st.set ? `${hhmm(st.rise)}–${hhmm(st.set)}` : st.rise ? `↑ ${hhmm(st.rise)}` : st.set ? `↓ ${hhmm(st.set)}` : st.day ? UI.midnightSun : UI.polarNight);
  const mp = moonPhase(t, lat, lon, L);
  set('moon', mp.name);
  set('moon2', UI.lit(Math.round(mp.fraction * 100)));
  $('[data-stats]').removeAttribute('data-wait');
}

// Menyer for indikatorer og sol/måne: bare én åpen om gangen; klikk utenfor eller Esc lukker.
// `onEach`: avkrysningen "hver" (time for time) er endret; alle menyene følger den.
export function initStatMenus({ root }: PageCtx, onEach: (on: boolean) => void) {
  const sts = [...root.querySelectorAll<HTMLDetailsElement>('.lk-st, .lk-stats .gv-dd, .lk-fi')];
  root.addEventListener('change', (e) => {
    const c = e.target as HTMLInputElement;
    if (!c.matches?.('[data-hp-each]')) return;
    for (const o of root.querySelectorAll<HTMLInputElement>('[data-hp-each]')) o.checked = c.checked;
    onEach(c.checked);
  });
  // På telefon er popoveren festet til skjermen (full bredde): bunnen tilpasses toppen av det åpne kortet.
  const mob = matchMedia('(max-width: 560px)');
  const anchor = (x: HTMLDetailsElement) => {
    const pop = x.querySelector<HTMLElement>('.lk-stpop, .gv-pop'), sm = x.querySelector('summary');
    if (pop && sm) pop.style.setProperty('--pb', `${Math.round(innerHeight - sm.getBoundingClientRect().top + 12)}px`);
  };
  const reanchor = () => { if (mob.matches) for (const x of sts) if (x.open) anchor(x); };
  addEventListener('scroll', reanchor, { passive: true }); addEventListener('resize', reanchor);
  for (const x of sts) x.addEventListener('toggle', () => { if (x.open) { for (const o of sts) if (o !== x) o.open = false; if (mob.matches) anchor(x); } });
  document.addEventListener('click', (e) => { for (const x of sts) if (x.open && !x.contains(e.target as Node)) x.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') for (const x of sts) x.open = false; });
}

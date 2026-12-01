// Dagsvalget over glidebryteren: dagskortene (med fisk i fiskemodus), piler når de ikke får plass,
// og effektene når en ny dag velges.
import { fishIcons } from '../fishing';
import { dayChip, dayKey, dayName, hourOf, icon, label, num, temp, type CityData } from '../weather';
import type { PageCtx } from './context';
import type { FishCache } from './fish';
import type { Slider } from './slider';
import type { Timeline } from './timeline';

export type DayStrip = ReturnType<typeof initDayStrip>;

export function initDayStrip({ root, $, L, UI }: PageCtx, tl: Timeline, d: CityData, fish: FishCache, slider: Slider, reduce: boolean) {
  const { hs, wins, winOf, dayOf, eve, nightOf } = tl;
  // Dager: ved trykk viser glidebryteren denne dagen (i dag — nå, andre — midt på dagen).
  const daysEl = $('[data-days]');
  daysEl.replaceChildren(); // erstatter det forhåndsbygde med ferske data
  const today = dayOf(0);
  for (const day of d.days.filter((x) => wins.has(x.date))) {
    const dn = dayName(day.date, undefined, L);
    let i = -1;
    if (day.date === today) i = 0;
    else hs.forEach((h, j) => { if (dayKey(h.time) === day.date && (i < 0 || Math.abs(hourOf(h.time) - 13) < Math.abs(hourOf(hs[i]!.time) - 13))) i = j; });
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lk-day glass press'; b.dataset.day = day.date;
    const fishSpan = (k: string) => { const fd = fish.of(k); return `<span class="lk-day-f" title="${fd.word}">${fishIcons(fd.score, 7)}</span>`; };
    if (eve && day.date === today) {
      // I natt: strekningens temperaturer og nattsymbol (timen nærmest 02:00).
      const w = winOf(today), nt = nightOf();
      let j = w.i0;
      for (let k = w.i0; k <= w.i1; k++) if (Math.abs(((hourOf(hs[k]!.time) + 22) % 24) - 0) < Math.abs(((hourOf(hs[j]!.time) + 22) % 24) - 0)) j = k;
      b.innerHTML = `<span class="lk-day-n">${UI.tonight}</span>${icon(hs[j]!.symbol, 28)}<span class="lk-day-t"><b>${temp(nt.max)}</b> ${temp(nt.min)}</span>${fishSpan(today)}`;
      b.title = `${UI.nightH}: ${temp(nt.min)} … ${temp(nt.max)}`;
    } else {
      b.innerHTML = `<span class="lk-day-n">${dayChip(day.date, today, L)}</span>${icon(day.symbol, 28)}<span class="lk-day-t"><b>${temp(day.max)}</b> ${temp(day.min)}</span>${fishSpan(day.date)}`;
      b.title = `${dn.wd}, ${dn.date}: ${label(day.symbol, L)}, ${temp(day.min)} … ${temp(day.max)}${day.precip ? `, ${num(day.precip)} mm` : ''}`;
    }
    b.addEventListener('click', () => {
      slider.stop();
      // På en annen dag glir ikke håndtaket gjennom mellomdagene: landskapet bytter med en gang.
      if (slider.winKey() !== day.date) slider.jump(day.date, i);
      else slider.go(i);
    });
    daysEl.append(b);
  }
  // Hvis dagene ikke får plass: piler mot venstre/høyre (synlige bare hvis det er flere på den siden), kantene toner ut; med fingeren rulles det med festing.
  const dayw = $('[data-dayw]');
  const arrows = () => {
    const max = daysEl.scrollWidth - daysEl.clientWidth;
    const l = daysEl.scrollLeft > 2, r = daysEl.scrollLeft < max - 2;
    dayw.classList.toggle('l', l); dayw.classList.toggle('r', r);
    for (const a of dayw.querySelectorAll<HTMLButtonElement>('[data-dayarr]')) a.hidden = a.dataset.dayarr === '1' ? !r : !l;
  };
  for (const a of dayw.querySelectorAll<HTMLButtonElement>('[data-dayarr]')) a.addEventListener('click', () => daysEl.scrollBy({ left: +a.dataset.dayarr! * daysEl.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' }));
  daysEl.addEventListener('scroll', arrows, { passive: true });
  new ResizeObserver(arrows).observe(daysEl);
  arrows();
  // Den valgte dagen er også synlig i den smale, rullbare raden.
  function showDay(k: string) {
    const b = daysEl.querySelector<HTMLElement>(`[data-day="${k}"]`);
    if (!b || daysEl.scrollWidth <= daysEl.clientWidth) return;
    const l = b.offsetLeft - daysEl.offsetLeft, r = l + b.offsetWidth;
    if (l < daysEl.scrollLeft || r > daysEl.scrollLeft + daysEl.clientWidth - 40) daysEl.scrollTo({ left: Math.max(0, l - 24), behavior: reduce ? 'auto' : 'smooth' });
  }

  // Effekter ved dagsvalg: gullkapselen glir (med strekk) til den nye dagen, mellomdagene bølger i midten,
  // den nye dagens ikon spretter opp, gnister og en ring skyter ut rundt. Uten bevegelse (reduce) hopper kapselen bare.
  const pill = document.createElement('span');
  pill.className = 'lk-dayhi';
  pill.setAttribute('aria-hidden', 'true');
  daysEl.prepend(pill);
  let selKey = '';
  const geo = (b: HTMLElement) => ({ l: b.offsetLeft, w: b.offsetWidth, t: b.offsetTop, h: b.offsetHeight });
  const place = (b: HTMLElement | null) => {
    if (!b) { pill.style.opacity = '0'; return; }
    const g = geo(b);
    pill.style.cssText = `opacity:1;left:${g.l}px;top:${g.t}px;width:${g.w}px;height:${g.h}px`;
  };
  new ResizeObserver(() => place(daysEl.querySelector<HTMLElement>(`[data-day="${selKey}"]`))).observe(daysEl);
  function dayFx(prev: string, next: string) {
    const cards = [...daysEl.querySelectorAll<HTMLElement>('[data-day]')];
    const a = cards.findIndex((c) => c.dataset.day === prev), n = cards.findIndex((c) => c.dataset.day === next);
    const nb = cards[n];
    if (!nb) { place(null); return; }
    if (reduce || a < 0 || a === n) { place(nb); return; }
    const ga = geo(cards[a]!), gn = geo(nb);
    const left = Math.min(ga.l, gn.l), right = Math.max(ga.l + ga.w, gn.l + gn.w);
    place(nb);
    pill.animate([
      { left: ga.l + 'px', width: ga.w + 'px', transform: 'scaleY(1)' },
      { left: left + 'px', width: right - left + 'px', transform: 'scaleY(1.1)', offset: 0.5 },
      { left: gn.l + 'px', width: gn.w + 'px', transform: 'scaleY(1)' },
    ], { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    // Mellomdagene bølger etter tur mens kapselen glir forbi.
    const [lo, hi] = a < n ? [a + 1, n - 1] : [n + 1, a - 1];
    for (let i = lo; i <= hi; i++) {
      const k = a < n ? i - lo : hi - i;
      cards[i]!.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-7px) scale(1.06)', offset: 0.4 }, { transform: 'translateY(0) scale(1)' }], { duration: 460, delay: 60 + k * 55, easing: 'ease-out' });
    }
    // Ankomst: kortet pulserer, ikonet spretter opp med en vri.
    nb.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 480, delay: 260, easing: 'ease-out' });
    nb.querySelector('.wi')?.animate([{ transform: 'scale(0.4) rotate(-40deg)', opacity: 0.2 }, { transform: 'scale(1.4) rotate(10deg)', opacity: 1, offset: 0.55 }, { transform: 'scale(1) rotate(0deg)' }], { duration: 700, delay: 240, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'backwards' });
    // Ring og gnister øverst i dagsbåndet (utenfor den rullbare raden, slik at de ikke klippes).
    const wr = dayw.getBoundingClientRect(), br = nb.getBoundingClientRect();
    const cx = br.left - wr.left + br.width / 2, cy = br.top - wr.top + br.height / 2;
    const burst = (el: HTMLElement, kf: Keyframe[], o: KeyframeAnimationOptions) => {
      el.style.left = cx + 'px'; el.style.top = cy + 'px';
      dayw.append(el);
      el.animate(kf, { ...o, fill: 'backwards' }).onfinish = () => el.remove();
    };
    const ring = document.createElement('span');
    ring.className = 'lk-ring';
    ring.style.width = br.width + 'px'; ring.style.height = br.height + 'px';
    burst(ring, [{ transform: 'translate(-50%, -50%) scale(0.7)', opacity: 0.9 }, { transform: 'translate(-50%, -50%) scale(1.8)', opacity: 0 }], { duration: 700, delay: 220, easing: 'ease-out' });
    for (let i = 0; i < 14; i++) {
      const sp = document.createElement('span');
      sp.className = 'lk-spark';
      const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.5, dist = 34 + Math.random() * 46, sz = 3 + Math.random() * 4;
      sp.style.width = sp.style.height = sz + 'px';
      burst(sp, [{ transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist * 1.3}px), calc(-50% + ${Math.sin(ang) * dist * 0.8}px)) scale(0)`, opacity: 0 }], { duration: 650 + Math.random() * 350, delay: 230 + Math.random() * 60, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' });
    }
  }

  return {
    showDay,
    /** Dagen `wk` er valgt: kortet markeres, og ved bytte glir gullkapselen dit. */
    select: (wk: string) => {
      for (const b of root.querySelectorAll<HTMLElement>('[data-day]')) b.setAttribute('aria-pressed', String(b.dataset.day === wk));
      if (wk !== selKey) { const pk = selKey; selKey = wk; dayFx(pk, wk); }
    },
  };
}

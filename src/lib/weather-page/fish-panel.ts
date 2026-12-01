// Fiske: vurdering for den valgte dagen, perioder (de som har gått i dag svake) og årsaker.
import { fishIcons, kindOf, type Period } from '../fishing';
import { dayKey, dayName, hhmm } from '../weather';
import type { PageCtx, PageText } from './context';
import type { FishCache } from './fish';

const dur = (ms: number, UI: PageText) => { const m = Math.max(1, Math.round(ms / 60e3)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} ${UI.hours}${m % 60 ? ` ${m % 60} min` : ''}`; };

export function showFish({ $, L, UI }: PageCtx, fish: FishCache, t: Date, live: boolean) {
  const KIND_L = kindOf(L);
  const fd = fish.of(dayKey(t));
  $('[data-fish-ico]').innerHTML = fishIcons(fd.score, 12);
  const fdn = dayName(fd.key, undefined, L);
  $('[data-fish-word]').textContent = `${live ? UI.today : fdn.rel ?? fdn.wd}: ${fd.word}`;
  $('[data-fish-sum]').innerHTML = `${fishIcons(fd.score, 9)} ${fd.word}`;
  // I dag: neste (eller pågående) periode større med nedtelling, de som har gått skjult; hvis det ikke finnes flere i dag
  // er neste i morgen. For andre dager alle perioder, hovedperiodene utheva.
  const nowMs = Date.now();
  const per = (p: Period, cls = '') => `<span class="${p.kind}${cls}">${hhmm(p.start)}–${hhmm(p.end)} <small>${KIND_L[p.kind]} · ${p.what}</small></span>`;
  if (live) {
    const left = fd.periods.filter((p) => p.end.valueOf() > nowMs);
    const tmr = left.length ? null : fish.of(dayKey(new Date(nowMs + 864e5))).periods[0];
    const nx = left[0] ?? tmr;
    const head = nx ? `<span class="next ${nx.kind}"><em>${nx.start.valueOf() <= nowMs ? UI.fishNow(hhmm(nx.end)) : UI.fishNext(!!tmr, dur(nx.start.valueOf() - nowMs, UI))}</em>${hhmm(nx.start)}–${hhmm(nx.end)} <small>${KIND_L[nx.kind]} · ${nx.what}</small></span>` : '';
    $('[data-fish-per]').innerHTML = head + left.slice(1).map((p) => per(p)).join('');
  } else $('[data-fish-per]').innerHTML = fd.periods.map((p) => per(p)).join('') || UI.none;
  $('[data-fish-why]').textContent = fd.reasons.map((r) => `${r.good ? '+' : '−'} ${r.text}`).join(' · ') + (fd.weather ? '' : UI.fishUnknown);
}

// Solsidene (/sol, /<sted>/sol) er statiske, og GitHub-cron bygger dem reelt om bare ~2× i døgnet, så HTML-ens
// "i dag" kan være i går. I nettleseren, hvis byggedagen ikke er i dag, regnes de merkede verdiene om:
// [data-sun-built] = byggedag; [data-sun="rise|set|day|range|wd|date"] med data-d (0 i dag, 1 i morgen) og nærmeste [data-lat][data-lon].
import { dayKey, hhmm } from './weather';
import { dateIn, dayText, riseText, setText, sunDay, weekday } from './sun';
import { langOf } from '../i18n';

export function refreshSunValues() {
  const root = document.querySelector<HTMLElement>('[data-sun-built]');
  const today = dayKey(new Date());
  if (!root || root.dataset.sunBuilt === today) return;
  const L = langOf(location);
  const plus = (k: string, n: number) => new Date(Date.parse(`${k}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  for (const el of document.querySelectorAll<HTMLElement>('[data-sun]')) {
    const k = plus(today, Number(el.dataset.d ?? 0));
    const what = el.dataset.sun;
    if (what === 'wd') { el.textContent = weekday(k, L); continue; }
    if (what === 'date') { el.textContent = dateIn(k, L); continue; }
    const at = el.closest<HTMLElement>('[data-lat]');
    if (!at) continue;
    const s = sunDay(k, Number(at.dataset.lat), Number(at.dataset.lon));
    el.textContent = what === 'rise' ? riseText(s, L) : what === 'set' ? setText(s, L) : what === 'day' ? dayText(s, L) : s.rise && s.set ? `${hhmm(s.rise)}–${hhmm(s.set)}` : riseText(s, L);
  }
  // I måneds­tabellen markeres i dag.
  for (const tr of document.querySelectorAll<HTMLElement>('tr[data-key]')) tr.classList.toggle('today', tr.dataset.key === today);
}

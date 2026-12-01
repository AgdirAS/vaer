// "Hva ta på" og "Fiske" er knapper med et oppsprettsvindu ved siden av overskriften; vinduet åpnes nedover.
// "Fiske" åpen = fiskemodus (fisk i dagene, perioder på glidebryteren); vinduet har lenke til fiskesiden.
import type { PageCtx } from './context';

export function initHeaderButtons({ root, $ }: PageCtx) {
  const w = $('[data-wear]') as HTMLDetailsElement, fp = $('[data-fishp]') as HTMLDetailsElement;
  const setFish = (on: boolean) => { root.classList.toggle('lk-fish', on); };
  w.open = false;
  fp.open = false;
  $('[data-hacts]').append(w, fp);
  document.addEventListener('click', (e) => {
    if (w.open && !w.contains(e.target as Node)) w.open = false;
    if (fp.open && !fp.contains(e.target as Node)) fp.open = false;
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { w.open = false; fp.open = false; } });
  w.addEventListener('toggle', () => { if (w.open) fp.open = false; });
  fp.addEventListener('toggle', () => { setFish(fp.open); if (fp.open) w.open = false; });
  // ?fiske åpner vinduet med en gang.
  const q = new URLSearchParams(location.search);
  if (q.has('fiske')) fp.open = true;
}

// Varsler for de nærmeste 24 t (vår beregning fra met.no, ikke offisielle MET farevarsler; terskler i src/lib/warnings.ts).
import type { AlertKind } from '../metalerts';
import { warnings } from '../warnings';
import { hhmm, type Hour } from '../weather';
import type { PageCtx } from './context';

export type WarningChips = ReturnType<typeof warningChips>;

export function warningChips({ $, L, UI }: PageCtx) {
  // Uavrundede timer fra met.no (isgrense rundt 0°): for nedbørssetningen og varslene.
  let raw: Hour[] = [];
  // `warnAt`: valgt tid (ms) hvis glidebryteren ikke står på "nå": da gjelder varslene de nærmeste 24 t fra dette øyeblikket, ikke fra nåtiden ("nå" ville villedet for valgt i morgen).
  let warnAt: number | undefined;
  // Fenomener med offisielt farevarsel på land (official-alerts.ts): da vises ikke vårt eget varsel for det samme.
  let hidden = new Set<AlertKind>();
  function warn() {
    const el = $('[data-warn]'), ws = warnings(raw, warnAt ?? Date.now(), L).filter((w) => !hidden.has(w.kind)).slice(0, 3);
    el.replaceChildren(...ws.map((w) => {
      const li = document.createElement('li');
      // Kort: overskrift og tid; trykk (eller musepeker) avslører flere detaljer.
      const b = document.createElement('button');
      b.type = 'button'; b.className = `lk-w lk-w${w.level}`; b.title = `${w.title}: ${w.text}, ${w.when}`;
      b.innerHTML = '<b></b> <span class="lk-w-at"></span><span class="lk-w-txt"></span>';
      b.querySelector('b')!.textContent = w.title;
      const when = warnAt != null && w.when === UI.now ? UI.at(hhmm(new Date(warnAt))) : w.when;
      b.title = `${w.title}: ${w.text}, ${when}`;
      b.querySelector('.lk-w-at')!.textContent = when;
      b.querySelector('.lk-w-txt')!.textContent = ` · ${w.text}`;
      b.addEventListener('click', () => b.classList.toggle('open'));
      li.append(b);
      return li;
    }));
    el.hidden = !ws.length;
  }
  return {
    /** Uavrundede timer fra met.no; varslene tegnes med en gang og deretter hvert 10. minutt. */
    start: (hours: Hour[]) => { raw = hours; warn(); setInterval(warn, 10 * 60e3); },
    raw: () => raw,
    /** Skjul egne varsler for disse fenomenene (det finnes et offisielt farevarsel). */
    hideKinds: (k: Set<AlertKind>) => { hidden = k; if (raw.length) warn(); },
    /** Valgt tid (ms), eller `undefined` for nå. */
    at: (wa: number | undefined) => { if (wa !== warnAt) { warnAt = wa; if (raw.length) warn(); } },
  };
}

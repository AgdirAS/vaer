// Været nå (eller i den valgte timen): ikon, temperatur, beskrivelse, følt temperatur, dagens spenn og nedbørsmerket.
import { nowcastNote, type Nowcast } from '../nowcast';
import { precipKind, precipNote } from '../warnings';
import { dayName, icon, label, temp, windWord, type Day, type Hour } from '../weather';
import { roll } from '../roll';
import type { PageCtx, PageText } from './context';
import type { Timeline } from './timeline';

/** Om kvelden (fra 20:00) er første dag "i natt": fra 18:00 til middag neste dag; teksten under temperaturen. */
export function eveLineOf(tl: Timeline, UI: PageText) {
  const { eve, hs, noon, tmr } = tl;
  return eve ? [UI.tonightLine(temp(Math.min(...hs.filter((h) => new Date(h.time).valueOf() < noon - 4 * 3600e3).map((h) => h.temp)))), tmr ? UI.tomorrowUpTo(temp(tmr.max)) : ''].filter(Boolean).join(', ') : '';
}

/**
 * Nedbørsmerket under været nå: radar (Nowcast, minutter) når det finnes og noe endrer seg den nærmeste halvannen timen,
 * ellers timesvarselet («Regn fra ca. kl. 21:00»). Bare for nåtid; Nowcast kommer etter værdataene og tegner merket på nytt.
 */
export function precipChip({ $, L }: PageCtx) {
  let raw: Hour[] = [], live = false, nc: Nowcast | null = null;
  function draw() {
    const cast = !live ? '' : (nc && raw.length ? nowcastNote(nc, precipKind(raw[0]), L) : null) ?? precipNote(raw, undefined, L);
    $('[data-cast]').textContent = cast;
    ($('[data-cast]').parentElement as HTMLElement).hidden = !cast;
  }
  return {
    /** Uavrundede timer fra met.no og om glidebryteren står på nå. */
    set: (hours: Hour[], isLive: boolean) => { raw = hours; live = isLive; draw(); },
    nowcast: (n: Nowcast | null) => { nc = n; draw(); },
  };
}
export type PrecipChip = ReturnType<typeof precipChip>;

/** `today`: dagen for den valgte tiden, `fl`: følt temperatur, `raw`: uavrundede timer fra met.no. */
export function showNow({ $, L, UI }: PageCtx, h: Hour, today: Day | undefined, fl: number, live: boolean, eveLine: string, raw: Hour[], chip: PrecipChip) {
  $('[data-ico]').innerHTML = icon(h.symbol, 64);
  roll($('[data-temp]'), temp(h.temp));
  // Temperaturglød: minusgrader mørkeblå, 0 svart, plussgrader mørkerøde (full farge ved −20° og +30°).
  { const t0 = h.temp, k = t0 < 0 ? Math.min(1, -t0 / 20) : Math.min(1, t0 / 30), c = t0 < 0 ? [16, 40, 150] : [150, 14, 24];
    $('[data-temp]').style.setProperty('--tg', `rgb(${c.map((v) => Math.round(v * k)).join(',')})`); }
  $('[data-what]').textContent = label(h.symbol, L);
  $('[data-feel]').textContent = Math.round(fl) !== Math.round(h.temp) ? UI.feels(temp(fl)) : windWord(h.wind, L);
  const dn = today ? dayName(today.date, undefined, L) : null;
  $('[data-today]').textContent = live && eveLine ? eveLine : today ? `${live ? UI.today : dn!.rel ?? dn!.wd} ${temp(today.min)} … ${temp(today.max)}` : '';
  // "Regnet gir seg ca. kl. 03:00": bare for nåtid (på en annen tid i glidebryteren gir det ikke mening).
  chip.set(raw, live);
  $('[data-now]').hidden = false;
  $('[data-msg]').hidden = true;
}

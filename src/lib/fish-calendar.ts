// Fiskekalenderens månedsrutenett som HTML-streng: for store byer bygger serveren det (SEO), for bygder nettleseren ut fra koordinater
// (ett år ~0,3 s regnetid; for tusenvis av bygder ville bygget tatt for lang tid). Stiler: FishingCalendar.astro (globale).
import { dayKey, hhmm, type Hour } from './weather';
import { yearKeys } from './sun';
import { moonPhases, type PhaseKind } from './sky/phases';
import { moonIcon } from './facts';
import { fishDay, fishIcons } from './fishing';
import { href, type Lang } from '../i18n';
import { cap, t as tf } from '../i18n/fishing';

const PH: Record<PhaseKind, [number, number]> = { new: [0, 0], first: [0.25, 0.5], full: [0.5, 1], last: [0.75, 0.5] };

export type CalendarOpts = {
  year: number; lat: number; lon: number; slug: string;
  /** I dag (norsk dato). */
  today: string;
  /** Værvarselets timer for de neste 10 dagene (de er også lenker til fiskesiden); uten dem bare astronomi. */
  hours: Hour[] | null;
  L?: Lang;
};

/** Første måned som vises på skjermen med en gang (tidligere skjules). */
export const firstMonth = (year: number, today: string) => (year === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) : 1);

export function fishCalendarHtml({ year, lat, lon, slug, today, hours, L = 'nb' }: CalendarOpts): string {
  const T = tf(L);
  const wxEnd = new Date(Date.parse(`${today}T12:00:00Z`) + 9 * 864e5).toISOString().slice(0, 10);
  const m0 = firstMonth(year, today);
  const phases = new Map(moonPhases(new Date(Date.UTC(year, 0, 1) - 3 * 3600e3), new Date(Date.UTC(year + 1, 0, 1))).map((p) => [dayKey(p.date), p.kind]));
  const keys = yearKeys(year);
  let out = '';
  for (let m = 1; m <= 12; m++) {
    const lead = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
    const days = keys.filter((k) => Number(k.slice(5, 7)) === m);
    let cells = T.wdShort.map((w, i) => `<div class="zk-wh${i >= 5 ? ' we' : ''}">${w}</div>`).join('') + '<div class="zk-c zk-empty"></div>'.repeat(lead);
    days.forEach((k, i) => {
      const near = k >= today && k <= wxEnd;
      const f = fishDay(k, lat, lon, near ? hours : null, L);
      const ph = phases.get(k);
      const d = Number(k.slice(8));
      const cls = `zk-c h${f.score}${(lead + i) % 7 >= 5 ? ' we' : ''}${k === today ? ' today' : ''}${near ? ' wx' : ''}`;
      const tip = `${d}. ${T.months[m - 1]}: ${f.word}${near ? T.kal.withWx : ''}`;
      const inner = `<div class="zk-c1"><b>${d}</b>${ph ? `<span class="zk-ph" title="${T.phase[ph]}">${moonIcon(PH[ph][0], PH[ph][1], 11)}</span>` : ''}</div>`
        + `<div class="zk-f">${fishIcons(f.score, 5)}</div>`
        + `<div class="zk-t">${f.periods.filter((p) => p.kind === 'major').map((p) => `<span>${hhmm(p.at)}</span>`).join('')}</div>`;
      cells += near ? `<a class="${cls}" href="${href(L, `/${slug}/fiske`)}#d-${k}" title="${tip}">${inner}</a>` : `<div class="${cls}" title="${tip}">${inner}</div>`;
    });
    out += `<section class="zk-month${m < m0 ? ' zk-past' : ''}"><h2>${cap(T.months[m - 1]!)}</h2><div class="zk-grid">${cells}</div></section>`;
  }
  return out;
}

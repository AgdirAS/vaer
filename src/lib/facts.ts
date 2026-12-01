// Dagens fakta til topptekst og forside (Oslo-tid; koordinater etter sted, ellers Oslo): sol, måne, måneformørkelser
// i år og neste år. Rene funksjoner: egnet både for bygg og nettleser. Navnedager finnes ikke i Norge (utelatt).
import { eclipses, kindName, eclipseVisibilityText } from '../data/eclipses';
import { dayKey, hhmm, moonPhase, moonTimes, sunTimes, twilightTimes } from './weather';
import { cap, dateIn, dur, longer, polar, prevKey, weekday } from './sun';
import type { Lang } from '../i18n';
import { t as himmel } from '../i18n/sky';

const LAT = 59.91, LON = 10.75;

/** "opp 08.16 · ned 16.02" i tidsrekkefølge (månen kan gå ned før den går opp). */
function riseSet(rise: Date | null, set: Date | null, L: Lang) {
  const d = himmel(L), parts: [number, string][] = [];
  if (rise) parts.push([rise.valueOf(), `${d.rises} ${hhmm(rise)}`]);
  if (set) parts.push([set.valueOf(), `${d.sets} ${hhmm(set)}`]);
  return parts.sort((a, b) => a[0] - b[0]).map((p) => p[1]).join(' · ') || '–';
}

/** Fasenavn etter moonPosition().phase 0..1 (samme grenser som moonPhase i weather.ts). */
export function phaseText(p: number, L: Lang = 'nb'): string {
  const i = p < 0.03 || p > 0.97 ? 0 : p < 0.22 ? 1 : p < 0.28 ? 2 : p < 0.47 ? 3 : p < 0.53 ? 4 : p < 0.72 ? 5 : p < 0.78 ? 6 : 7;
  return himmel(L).phaseNames[i]!;
}

/** Lite månebilde med riktig fase (som /maane): mørk skive og opplyst del med terminator-ellipse. */
export function moonIcon(phase: number, fraction: number, size = 16): string {
  const r = 10, c = 12, waxing = phase < 0.5, k = Math.abs(1 - 2 * fraction) * r, gibbous = fraction > 0.5;
  const lit = fraction >= 0.995 ? `<circle cx="${c}" cy="${c}" r="${r}" fill="#F1E9CF"/>`
    : fraction <= 0.005 ? ''
    : `<path d="M${c} ${c - r}A${r} ${r} 0 0 ${waxing ? 1 : 0} ${c} ${c + r}A${k.toFixed(2)} ${r} 0 0 ${waxing === gibbous ? 1 : 0} ${c} ${c - r}Z" fill="#F1E9CF"/>`;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" fill="#33444C" stroke="rgba(241,233,207,0.35)" stroke-width="1"/>${lit}</svg>`;
}

export function dayFacts(now = new Date(), lat = LAT, lon = LON, L: Lang = 'nb') {
  const d = himmel(L);
  const key = dayKey(now);
  const s = sunTimes(key, lat, lon), y = sunTimes(prevKey(key), lat, lon);
  const m = moonTimes(key, lat, lon), ph = moonPhase(now, lat, lon, L);
  const pol = polar({ key, ...s });
  // Måneformørkelser i år og neste år, hver på sin rad; tidligere i grått.
  const year = Number(key.slice(0, 4));
  const eclipsesHtml = eclipses.filter((a) => [year, year + 1].includes(Number(dayKey(a.max).slice(0, 4)))).map((a) => {
    const past = new Date(a.max).valueOf() < now.valueOf();
    const k = dayKey(a.max);
    const vis = eclipseVisibilityText(a, hhmm(a.max), L);
    return `<span${past ? ' class="past"' : ''}><b>${dateIn(k, L)} ${k.slice(0, 4)}</b> · ${kindName(a.kind, L)} ${d.eclipse} · ${vis}</span>`;
  }).join('');
  const TW = [d.twilight.civil, d.twilight.nautical, d.twilight.astro];
  const twilightHtml = twilightTimes(key, lat, lon, L).map((x, i) => `<span><b>${TW[i] ?? x.name}</b> ${d.dawnFrom} ${x.up ? hhmm(x.up) : '–'} · ${d.duskTo} ${x.down ? hhmm(x.down) : '–'}</span>`).join('');
  const polarWord = pol === 'night' ? d.polarNight : pol === 'sun' ? d.midnightSun : null;
  return {
    date: cap(`${weekday(key, L)}, ${dateIn(key, L)}`),
    sun: polarWord ? `${polarWord}: ${pol === 'night' ? d.noRise : d.noSet}` : riseSet(s.rise, s.set, L),
    sunShort: s.rise && s.set ? `${hhmm(s.rise)}–${hhmm(s.set)}` : polarWord ?? '–',
    moonShort: `${Math.round(ph.fraction * 100)} %`,
    // I polarnatt / midnattssol står ordet ("mørketid") på kortet, ikke "↑ – ↓ –".
    sunUp: s.rise ? `↑ ${hhmm(s.rise)}` : !s.set && polarWord ? polarWord : '↑ –',
    sunDown: s.set ? `↓ ${hhmm(s.set)}` : !s.rise && polarWord ? '' : '↓ –',
    moonUp: m.rise ? `↑ ${hhmm(m.rise)}` : '↑ –',
    moonDown: m.set ? `↓ ${hhmm(m.set)}` : '↓ –',
    moonIcon: moonIcon(ph.phase, ph.fraction),
    day: polarWord ?? d.day(dur(s.day), longer(s.day - y.day, L)),
    moon: riseSet(m.rise, m.set, L),
    phase: d.lit(phaseText(ph.phase, L), Math.round(ph.fraction * 100)),
    eclipses: eclipsesHtml,
    twilight: twilightHtml,
  };
}

// Fiskekalender: solunare perioder (J. A. Knights teori, 1926) etter stedets koordinater og dagens
// vurdering 1–4. Astronomi: hovedperioder rundt månens øvre og nedre kulminasjon (±1 t), de små rundt
// månens opp- og nedgang (±30 min); pluss for dagen hvis nær nymåne eller fullmåne og hvis perioden faller sammen med
// soloppgang eller solnedgang. Vær (hvis det finnes varsel): trykkutvikling, vindstyrke og
// vindretning, skyer, nedbør, varme, avkjøling (etter fiskeres observasjoner; torden bare advarer). Ved sjøen også
// tidevann (skifte i en hovedperiode) og bølger (src/lib/sea.ts). Teorien har ikke solid vitenskapelig grunnlag; værdelen er vår egen formel,
// derfor vises årsakene alltid på sidene også. Rene funksjoner: bygg og nettleser.
import { dayKey, moonTimes, num, sunTimes, type Hour } from './weather';
import { tidesIn, type Sea } from './sea';
import { moonPosition } from './sky/astro';
import type { Lang } from '../i18n';
import { t as tf } from '../i18n/fishing';

export type Period = { kind: 'major' | 'minor'; start: Date; end: Date; at: Date; what: string };
export type FishDay = {
  key: string;
  /** 1–4 fisker. */
  score: number;
  /** Uavrundet vurdering (for sammenligning mellom steder). */
  raw: number;
  word: string;
  periods: Period[];
  /** Årsaker kort, som "fullmåne", "trykk stabilt". `good` — for (+) eller mot (−). */
  reasons: { text: string; good: boolean }[];
  /** Om vurderingen inkluderer vær (varsel), eller bare astronomi. */
  weather: boolean;
};

const MIN = 60e3, H = 3600e3;
export const kindOf = (L: Lang) => tf(L).kind;

/** Dagens start (00:00 Oslo-tid) som ms. */
function dayStart(key: string) {
  const start = new Date(`${key}T00:00:00Z`).valueOf() - 3 * H;
  let d0 = start;
  while (dayKey(new Date(d0)) !== key && d0 < start + 4 * H) d0 += H;
  return d0;
}

/** Månens kulminasjoner (høydemaksimum og -minimum) i løpet av dagen. */
export function moonTransits(key: string, lat: number, lon: number): { upper: Date | null; lower: Date | null } {
  const d0 = dayStart(key), step = 15 * MIN;
  const alt = (t: number) => moonPosition(new Date(t), lat, lon).alt;
  let upper: Date | null = null, lower: Date | null = null;
  let a = alt(d0 - step), b = alt(d0);
  for (let t = d0; t < d0 + 24 * H; t += step) {
    const c = alt(t + step);
    // Lokalt ekstremum rundt t: presiseres med gyllent snitt i intervallet [t − step, t + step].
    if (b >= a && b > c && !upper) upper = new Date(extremum(alt, t - step, t + step, true));
    if (b <= a && b < c && !lower) lower = new Date(extremum(alt, t - step, t + step, false));
    a = b; b = c;
  }
  // Ekstremum kan falle rett før midnattsgrensen: bare denne dagens.
  const inDay = (d: Date | null) => (d && dayKey(d) === key ? d : null);
  return { upper: inDay(upper), lower: inDay(lower) };
}
function extremum(f: (t: number) => number, a: number, b: number, max: boolean) {
  const g = (t: number) => (max ? -f(t) : f(t));
  const r = (Math.sqrt(5) - 1) / 2;
  let c = b - r * (b - a), d = a + r * (b - a);
  for (let i = 0; i < 24; i++) { if (g(c) < g(d)) b = d; else a = c; c = b - r * (b - a); d = a + r * (b - a); }
  return (a + b) / 2;
}

/** Solunare perioder i løpet av dagen (i tidsrekkefølge). */
export function periods(key: string, lat: number, lon: number, L: Lang): Period[] {
  const w = tf(L).what;
  const tr = moonTransits(key, lat, lon), rs = moonTimes(key, lat, lon);
  const out: Period[] = [];
  const add = (kind: Period['kind'], at: Date | null, what: string) => {
    if (!at) return;
    const w = kind === 'major' ? H : 30 * MIN;
    out.push({ kind, at, what, start: new Date(at.valueOf() - w), end: new Date(at.valueOf() + w) });
  };
  add('major', tr.upper, w.upper);
  add('major', tr.lower, w.lower);
  add('minor', rs.rise, w.rise);
  add('minor', rs.set, w.set);
  return out.sort((a, b) => a.at.valueOf() - b.at.valueOf());
}

/** Dagens vurdering. `hours` — timene i dette stedets varsel (kan være alle, funksjonen velger selv dagen). */
/** `sea` (valgfritt, steder ved sjøen): tidevann og bølger fra src/lib/sea.ts. */
export function fishDay(key: string, lat: number, lon: number, hours: Hour[] | null | undefined, L: Lang, sea?: Sea | null): FishDay {
  const ps = periods(key, lat, lon, L);
  const y = tf(L).why;
  const reasons: FishDay['reasons'] = [];
  let s = 1.75;

  // Månefase midt på dagen: hvor mange dager til nærmeste nymåne eller fullmåne.
  const p = moonPosition(new Date(dayStart(key) + 12 * H), lat, lon).phase;
  const dist = Math.min(p, Math.abs(p - 0.5), 1 - p) * 29.53;
  const isNew = p < 0.25 || p > 0.75;
  if (dist <= 1.5) { s += 1; reasons.push({ text: isNew ? y.newMoon : y.fullMoon, good: true }); }
  else if (dist <= 3.5) { s += 0.5; reasons.push({ text: isNew ? y.nearNew : y.nearFull, good: true }); }
  else if (Math.abs(dist - 7.4) <= 2) { reasons.push({ text: y.quarter, good: false }); s -= 0.5; }

  // Hovedperioden dekker soloppgang eller solnedgang (±30 min): morgengry og skumring er i seg selv beste tid.
  const st = sunTimes(key, lat, lon);
  const sunAt = [st.rise, st.set].filter((x): x is Date => !!x);
  if (ps.some((x) => x.kind === 'major' && sunAt.some((t) => x.start.valueOf() - 30 * MIN < t.valueOf() && t.valueOf() < x.end.valueOf() + 30 * MIN))) {
    s += 0.5; reasons.push({ text: y.sun, good: true });
  }

  // Vær: bare i dagens lyse del (±2 t rundt sola), hvis varselet har minst noen timer av dagen.
  const d0 = dayStart(key);
  const from = st.rise ? st.rise.valueOf() - 2 * H : d0 + 6 * H, to = st.set ? st.set.valueOf() + 2 * H : d0 + 20 * H;
  const all = (hours ?? []).filter((h) => { const t = new Date(h.time).valueOf(); return t >= d0 - 6 * H && t < d0 + 24 * H; });
  // Lyse del; hvis den allerede er forbi (i kveld finnes de ikke lenger i varselet) — alle gjenstående timer av dagen.
  let day = all.filter((h) => { const t = new Date(h.time).valueOf(); return t >= from && t <= to; });
  if (day.length < 2) day = (hours ?? []).filter((h) => { const t = new Date(h.time).valueOf(); return t >= d0 && t < d0 + 30 * H; }).slice(0, 8);
  const weather = day.length >= 2;
  if (weather) {
    // Trykk: største endring på 6 timer og samlet utvikling over dagen.
    let jump = 0;
    for (const a of all) for (const b of all) {
      const dt = new Date(b.time).valueOf() - new Date(a.time).valueOf();
      if (dt > 0 && dt <= 6 * H) jump = Math.max(jump, Math.abs(b.pres - a.pres));
    }
    const drift = day.at(-1)!.pres - day[0]!.pres;
    if (jump > 4) { s -= 1; reasons.push({ text: y.presJump(Math.round(jump)), good: false }); }
    else if (drift <= -1) { s += 0.5; reasons.push({ text: y.presFall, good: true }); }
    else if (drift >= 2) { s -= 0.25; reasons.push({ text: y.presRise, good: false }); }

    const wind = day.reduce((a, h) => a + h.wind, 0) / day.length;
    const gust = Math.max(0, ...day.map((h) => h.gust ?? 0));
    const cloud = day.reduce((a, h) => a + h.cloud, 0) / day.length;
    if (wind > 9) { s -= 1; reasons.push({ text: y.windStrong(Math.round(wind)), good: false }); }
    else if (wind > 6) { s -= 0.5; reasons.push({ text: y.windy(Math.round(wind)), good: false }); }
    else if (cloud >= 80 && wind <= 3) { s += 0.25; reasons.push({ text: y.calmCloudy, good: true }); }
    else if (wind <= 2) { s += 0.25; reasons.push({ text: y.calm(Math.round(wind)), good: true }); }
    if (gust > 15 && wind <= 10) { s -= 0.5; reasons.push({ text: y.gust(Math.round(gust)), good: false }); }
    // Vindretning (gjennomsnittsvektor): i fiskeres observasjoner er nord- og østvind dårlig, sørvind bra.
    if (wind > 3) {
      const vx = day.reduce((a, h) => a + h.wind * Math.sin((h.dir * Math.PI) / 180), 0), vy = day.reduce((a, h) => a + h.wind * Math.cos((h.dir * Math.PI) / 180), 0);
      const dir = ((Math.atan2(vx, vy) * 180) / Math.PI + 360) % 360;
      if (dir >= 315 || dir <= 120) { s -= 0.25; reasons.push({ text: dir > 45 && dir <= 120 ? y.east : y.north, good: false }); }
      else if (dir >= 135 && dir <= 250) { s += 0.25; reasons.push({ text: y.south, good: true }); }
    }

    // Nedbør per time: kraftig regn eller snøstorm dårlig; lett regn etter tørre dager bra.
    const rate = (h: Hour) => (h.precip ?? 0) / h.span;
    const snowy = (h: Hour) => /snow|sleet/.test(h.symbol ?? '');
    const prevDry = (hours ?? []).filter((h) => { const t = new Date(h.time).valueOf(); return t >= d0 - 48 * H && t < d0; });
    if (day.some((h) => snowy(h) && rate(h) >= 1 && h.wind >= 8)) { s -= 0.5; reasons.push({ text: y.blizzard, good: false }); }
    else if (day.some((h) => !snowy(h) && rate(h) >= 3)) { s -= 0.5; reasons.push({ text: y.heavyRain, good: false }); }
    else if (prevDry.length >= 12 && prevDry.every((h) => rate(h) < 0.1) && day.some((h) => !snowy(h) && rate(h) >= 0.1 && rate(h) < 1.5)) { s += 0.25; reasons.push({ text: y.rainAfterDry, good: true }); }

    // Varme: fisken er treg på dagtid, bedre tidlig morgen og kveld.
    const tmax = Math.max(...day.map((h) => h.temp));
    if (tmax >= 26) { s -= 0.5; reasons.push({ text: y.hot(Math.round(tmax)), good: false }); }
    // Torden: før og etter den pleier fisken å bite, men lyn ved vannet er farlig — vurderingen endres ikke, bare advarer.
    if (day.some((h) => (h.thunder ?? 0) >= 30 || /thunder/.test(h.symbol ?? ''))) reasons.push({ text: y.thunder, good: false });

    // Temperatursprang: dagens gjennomsnitt mot forrige dags gjennomsnitt (hvis data finnes).
    const prev = (hours ?? []).filter((h) => { const t = new Date(h.time).valueOf(); return t >= d0 - 24 * H && t < d0; });
    if (prev.length >= 2) {
      const avg = (xs: Hour[]) => xs.reduce((a, h) => a + h.temp, 0) / xs.length;
      const dT = avg(all.filter((h) => new Date(h.time).valueOf() >= d0)) - avg(prev);
      if (dT <= -6) { s -= 0.5; reasons.push({ text: y.cold(Math.round(dT)), good: false }); }
    }
  }

  // Havet: tidevannsskifte (flo eller fjære) innenfor en hovedperiode (±45 min) er en av de beste fisketidene langs kysten;
  // høye bølger i dagens lyse del gjør fiske fra båt vanskelig.
  if (sea?.tides.length && ps.some((p) => p.kind === 'major' && tidesIn(sea, p.start.valueOf() - 45 * MIN, p.end.valueOf() + 45 * MIN).length)) {
    s += 0.5; reasons.push({ text: y.tide, good: true });
  }
  const waves = (sea?.ocean ?? []).filter((o) => { const t = Date.parse(o.t); return t >= from && t <= to && o.wave != null; }).map((o) => o.wave!);
  if (waves.length && Math.max(...waves) >= 2.5) { s -= 0.5; reasons.push({ text: y.waves(num(Math.max(...waves))), good: false }); }

  // Terskler valgt slik at 4 fisker er sjeldent (etter månen alene bare de beste dagene, med vær — rundt 10 %).
  const score = s < 1.75 ? 1 : s < 2.5 ? 2 : s < 3 ? 3 : 4;
  return { key, score, raw: s, word: tf(L).words[score]!, periods: ps, reasons, weather };
}

/** Små fiskeikoner (SVG-streng): `n` fylte av 4. */
export function fishIcons(n: number, size = 14): string {
  const one = (on: boolean) => `<svg viewBox="0 0 24 14" width="${Math.round(size * 1.7)}" height="${size}" aria-hidden="true" class="fz${on ? ' on' : ''}"><path d="M2 7c3.5-4.5 9-6 14-3l5-3v12l-5-3c-5 3-10.5 1.5-14-3z" fill="currentColor"/><circle cx="6.5" cy="6.3" r="1" fill="#0b1820"/></svg>`;
  return Array.from({ length: 4 }, (_, i) => one(i < n)).join('');
}

type Row = { name: string; loc: string; today: FishDay; tomorrow: FishDay };
const hm = (d: Date) => d.toLocaleTimeString('nb-NO', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit' });
/** "best i Bodø, i Tromsø og i Alta (svært godt fiske)" — opptil 3 steder med høyest uavrundet vurdering. */
function bestOf(rows: Row[], pick: (r: Row) => FishDay, L: Lang): string {
  const s = tf(L).sum;
  const sorted = [...rows].sort((a, b) => pick(b).raw - pick(a).raw);
  const top = pick(sorted[0]!).raw;
  if (pick(sorted.at(-1)!).raw === top) return s.everywhere(pick(sorted[0]!).word);
  const names = sorted.filter((r) => pick(r).raw >= top - 0.01).slice(0, 3);
  const best = names.length ? names : sorted.slice(0, 1);
  const list = best.map((r) => r.loc);
  return s.best(list.length > 1 ? `${list.slice(0, -1).join(', ')} ${s.and} ${list.at(-1)}` : list[0]!, pick(best[0]!).word);
}
/** Setning for forsiden: hvor det blir best fiske i dag og i morgen, hovedperioder (referanse: byen Oslo; dagens, hvis de ikke er forbi ennå). */
export function fishSummary(rows: Row[], ref: Row, now = new Date(), L: Lang): string {
  const s = tf(L).sum;
  const left = ref.today.periods.filter((p) => p.kind === 'major' && p.end > now);
  const per = left.length ? { when: s.today, ps: left } : { when: s.tomorrow, ps: ref.tomorrow.periods.filter((p) => p.kind === 'major') };
  const ps = per.ps.map((p) => `${hm(p.start)}–${hm(p.end)}`).join(` ${s.and} `);
  return s.line(bestOf(rows, (r) => r.today, L), bestOf(rows, (r) => r.tomorrow, L)) + (ps ? s.per(per.when, ps) : '');
}

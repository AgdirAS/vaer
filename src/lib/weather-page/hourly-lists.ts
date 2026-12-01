// "Time for time"-menyer for indikatorene: bare disse verdiene for resten av den valgte dagen.
import { dayKey, hhmm, num, temp, type CityData, type Hour } from '../weather';
import { osloDay } from '../sky/time';
import type { PageCtx } from './context';

export type HourlyLists = ReturnType<typeof hourlyLists>;

const HP: Record<string, (x: Hour) => string> = {
  temp: (x) => temp(x.temp), wind: (x) => `${num(x.wind)} m/s`, precip: (x) => (x.precip != null ? `${num(x.precip)} mm` : '–'), hum: (x) => `${Math.round(x.hum)}%`,
  pres: (x) => `${Math.round(x.pres)} hPa`, cloud: (x) => `${Math.round(x.cloud)}%`, uv: (x) => (x.uv != null ? String(Math.round(x.uv)) : '–'),
};

export function hourlyLists({ root, UI }: PageCtx) {
  let hpKey = '', hpEach = false;
  // Radene for resten av den valgte dagen, med tidene ferdig formatert (Intl er tregt på telefon: én gang per time,
  // ikke én gang per time per liste), og verdiene per indikator.
  type Row = { t: number; end: number; at: string; endAt: string };
  let rows: Row[] = [];
  let values: Record<string, string[]> = {};
  const renderHp = () => {
    for (const [k, vs] of Object.entries(values)) {
      const el = root.querySelector(`[data-hp="${k}"] [data-hp-list]`);
      if (!el) continue;
      // "Time for time"-listen: som standard slås like verdier etter hverandre sammen til en periode, med "hver" – hver time.
      const out: { from: Row; to: Row; v: string }[] = [];
      vs.forEach((v, i) => { const p = out.at(-1); if (!hpEach && p && p.v === v) p.to = rows[i]!; else out.push({ from: rows[i]!, to: rows[i]!, v }); });
      el.innerHTML = out.map((x, i) => `<span style="--i:${Math.min(i, 14)}"><small>${!hpEach && out.length === 1 ? UI.wholeDay : x.from.at + (hpEach ? '' : '–' + x.to.endAt)}</small><b>${x.v}</b></span>`).join('');
    }
  };
  return {
    /** Bygges på nytt bare når timen endres. */
    update: (d: CityData, h: Hour) => {
      if (h.time === hpKey) return;
      hpKey = h.time;
      const hi = Math.max(0, d.hours.findIndex((x) => x.time === h.time));
      // Bare resten av den valgte dagen (fra valgt time til døgnets slutt i Oslo-tid).
      const [, dayEnd] = osloDay(dayKey(h.time));
      const hs: Hour[] = [];
      for (let i = hi; i < d.hours.length && Date.parse(d.hours[i]!.time) < dayEnd; i++) hs.push(d.hours[i]!);
      rows = hs.map((x) => { const t = Date.parse(x.time), end = t + x.span * 3600e3; return { t, end, at: hhmm(t), endAt: hhmm(end) }; });
      values = Object.fromEntries(Object.entries(HP).map(([k, f]) => [k, hs.map(f)]));
      renderHp();
    },
    /** "Hver" (hver time) av eller på. */
    setEach: (on: boolean) => { hpEach = on; renderHp(); },
  };
}

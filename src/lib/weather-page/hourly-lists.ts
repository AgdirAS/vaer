// "Time for time"-menyer for indikatorene: bare disse verdiene for resten av den valgte dagen.
import { dayKey, dayName, hhmm, num, temp, type CityData, type Hour } from '../weather';
import type { PageCtx } from './context';

export type HourlyLists = ReturnType<typeof hourlyLists>;

const HP: Record<string, (x: Hour) => string> = {
  temp: (x) => temp(x.temp), wind: (x) => `${num(x.wind)} m/s`, precip: (x) => (x.precip != null ? `${num(x.precip)} mm` : '–'), hum: (x) => `${Math.round(x.hum)}%`,
  pres: (x) => `${Math.round(x.pres)} hPa`, cloud: (x) => `${Math.round(x.cloud)}%`, uv: (x) => (x.uv != null ? String(Math.round(x.uv)) : '–'),
};

export function hourlyLists({ root, L, UI }: PageCtx) {
  let hpKey = '', hpEach = false, hpDay0 = '';
  let hpData: Record<string, { t: number; end: number; v: string }[]> = {};
  // "Time for time"-listen: som standard slås like verdier etter hverandre sammen til en periode, med "hver" – hver time.
  const hpTime = (ms: number) => { const dk = dayKey(new Date(ms)), dn = dk === hpDay0 ? null : dayName(dk, undefined, L); return `${dn ? `${dn.rel ?? dn.wd.slice(0, 3) + '.'} ` : ''}${hhmm(new Date(ms))}`; };
  const renderHp = () => {
    for (const [k, items] of Object.entries(hpData)) {
      const el = root.querySelector(`[data-hp="${k}"] [data-hp-list]`);
      if (!el) continue;
      let out = items;
      if (!hpEach) { out = []; for (const it of items) { const p = out.at(-1); if (p && p.v === it.v) p.end = it.end; else out.push({ ...it }); } }
      el.innerHTML = out.map((x, i) => `<span style="--i:${Math.min(i, 14)}"><small>${!hpEach && out.length === 1 ? UI.wholeDay : hpTime(x.t) + (hpEach ? '' : '–' + hhmm(new Date(x.end)))}</small><b>${x.v}</b></span>`).join('');
    }
  };
  return {
    /** Bygges på nytt bare når timen endres. */
    update: (d: CityData, h: Hour) => {
      if (h.time === hpKey) return;
      hpKey = h.time;
      const hi = d.hours.findIndex((x) => x.time === h.time);
      hpDay0 = dayKey(h.time);
      // Bare resten av den valgte dagen (fra valgt time til døgnets slutt).
      const rows = d.hours.slice(Math.max(0, hi)).filter((x) => dayKey(x.time) === hpDay0);
      hpData = {};
      for (const [k, f] of Object.entries(HP)) hpData[k] = rows.map((x) => { const t0 = new Date(x.time).valueOf(); return { t: t0, end: t0 + x.span * 3600e3, v: f(x) }; });
      renderHp();
    },
    /** "Hver" (hver time) av eller på. */
    setEach: (on: boolean) => { hpEach = on; renderHp(); },
  };
}

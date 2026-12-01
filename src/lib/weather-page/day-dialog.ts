// "Hele dagen": vindu med den valgte dagens timer; klikk på en rad lukker vinduet og flytter glidebryteren til den timen.
import { dayName, hhmm, hourOf, icon, label, num, sunTimes, temp, type CityData } from '../weather';
import type { PageCtx, PageText } from './context';
import type { Slider } from './slider';
import type { Timeline } from './timeline';

// Dagsgraf: temperatur (venstre akse) og vind (høyre akse) som linjer, nedbør som blå søyler (mm/t, slik at
// 6 t-steg kan sammenlignes med timer). Et trykk velger nærmeste time på samme måte som en listerad.
// L, R, T og B er grafens marger her (ikke språk og tekster).
function drawChart(ddChart: HTMLElement, UI: PageText, tl: Timeline, i0: number, i1: number, cur: number, pick: (i: number) => void) {
  const { hs } = tl;
  const W = Math.max(260, ddChart.clientWidth), H = 168, L = 34, R = 34, T = 12, B = 22, pw = W - L - R, ph = H - T - B;
  const st = (i: number) => (i === 0 ? Date.now() : new Date(hs[i]!.time).valueOf());
  const en = (i: number) => new Date(hs[i]!.time).valueOf() + hs[i]!.span * 3600e3;
  const mid = (i: number) => (st(i) + en(i)) / 2;
  const t0 = st(i0), t1 = Math.max(en(i1), t0 + 3600e3);
  const X = (ms: number) => L + ((ms - t0) / (t1 - t0)) * pw;
  const ix: number[] = []; for (let i = i0; i <= i1; i++) ix.push(i);
  const nice = (v: number) => { const e = 10 ** Math.floor(Math.log10(v)), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; };
  const ts = ix.map((i) => hs[i]!.temp);
  const tmin = Math.min(...ts), tmax = Math.max(...ts);
  // Temperatursteg 1/2/5/10°, slik at aksen får 3–5 intervaller; vindaksen med like mange intervaller, felles rutenett.
  const tstep = [1, 2, 5, 10, 20].find((k) => Math.ceil(tmax / k - 1e-9) - Math.floor(tmin / k) <= 5) ?? 20;
  const tn = Math.ceil(tmax / tstep - 1e-9) - Math.floor(tmin / tstep), TN = Math.max(3, tn);
  const tlo = (Math.floor(tmin / tstep) - Math.floor((TN - tn) / 2)) * tstep;
  const wstep = nice(Math.max(4, ...ix.map((i) => hs[i]!.wind)) / TN);
  const YT = (v: number) => T + ph - ((v - tlo) / (TN * tstep)) * ph;
  const YW = (v: number) => T + ph - (v / (TN * wstep)) * ph;
  const rate = (i: number) => (hs[i]!.precip ?? 0) / hs[i]!.span;
  const pmax = Math.max(2, ...ix.map(rate));
  const fx = (v: number) => v.toFixed(1);
  let g = '';
  for (let k = 0; k <= TN; k++) {
    const y = fx(T + ph - (k / TN) * ph), tv = tlo + k * tstep, wv = k * wstep;
    g += `<line x1="${L}" x2="${L + pw}" y1="${y}" y2="${y}" class="gr"/>`;
    g += `<text x="${L - 6}" y="${y}" class="ax at" text-anchor="end" dy="0.35em">${String(Math.round(tv * 10) / 10).replace('-', '−')}°</text>`;
    g += `<text x="${L + pw + 6}" y="${y}" class="ax aw" dy="0.35em">${Math.round(wv * 10) / 10}</text>`;
  }
  // Timetekster nederst (hver 3. t, på smal skjerm hver 6. t).
  const every = pw / ((t1 - t0) / 3600e3) * 3 >= 30 ? 3 : 6;
  const d0 = new Date(t0); d0.setMinutes(0, 0, 0);
  for (let ms = d0.valueOf() + 3600e3; ms < t1; ms += 3600e3) {
    const hr = hourOf(new Date(ms));
    if (hr % every) continue;
    const x = X(ms); if (x < L + 8 || x > L + pw - 8) continue;
    g += `<line x1="${fx(x)}" x2="${fx(x)}" y1="${T + ph}" y2="${T + ph + 4}" class="gr"/><text x="${fx(x)}" y="${H - 5}" class="ax" text-anchor="middle">${hr}</text>`;
  }
  for (const i of ix) {
    const r = rate(i); if (!r) continue;
    const x0 = X(st(i)), x1 = X(en(i)), h = Math.max(1.5, (r / pmax) * ph * 0.6);
    g += `<rect x="${fx(x0 + 1)}" y="${fx(T + ph - h)}" width="${fx(Math.max(1.5, x1 - x0 - 2))}" height="${fx(h)}" rx="1.5" class="pr"><title>${hhmm(new Date(st(i)))}: ${num(hs[i]!.precip!)} mm</title></rect>`;
  }
  if (cur >= i0 && cur <= i1) { const x = fx(X(mid(cur))); g += `<line x1="${x}" x2="${x}" y1="${T}" y2="${T + ph}" class="cur"/>`; }
  // Glatt kurve (monoton kubisk spline-interpolasjon): uten skarpe hjørner og uten overskyting over/under dataverdiene.
  const path = (y: (i: number) => number) => {
    const px = ix.map((i) => X(mid(i))), py = ix.map((i) => y(i)), n = px.length;
    if (n < 3) return px.map((x, k) => `${k ? 'L' : 'M'}${fx(x)} ${fx(py[k]!)}`).join('');
    const dx = px.slice(1).map((x, k) => x - px[k]!), sl = dx.map((d, k) => (py[k + 1]! - py[k]!) / d);
    const m = [sl[0]!];
    for (let k = 1; k < n - 1; k++) m.push(sl[k - 1]! * sl[k]! <= 0 ? 0 : (3 * (dx[k - 1]! + dx[k]!)) / ((2 * dx[k]! + dx[k - 1]!) / sl[k - 1]! + (dx[k]! + 2 * dx[k - 1]!) / sl[k]!));
    m.push(sl[n - 2]!);
    let d = `M${fx(px[0]!)} ${fx(py[0]!)}`;
    for (let k = 0; k < n - 1; k++) { const h = dx[k]! / 3; d += `C${fx(px[k]! + h)} ${fx(py[k]! + m[k]! * h)} ${fx(px[k + 1]! - h)} ${fx(py[k + 1]! - m[k + 1]! * h)} ${fx(px[k + 1]!)} ${fx(py[k + 1]!)}`; }
    return d;
  };
  g += `<path d="${path((i) => YW(hs[i]!.wind))}" class="lw"/><path d="${path((i) => YT(hs[i]!.temp))}" class="lt"/>`;
  const pk = ix.reduce((a, i) => (rate(i) > rate(a) ? i : a), ix[0]!);
  ddChart.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${UI.chart}">${g}</svg>`
    + `<p class="lk-dd-leg"><span class="g-t">${UI.legT}</span><span class="g-w">${UI.legW}</span><span class="g-p">${UI.legP}${rate(pk) ? UI.legPUp(num(hs[pk]!.precip!)) : UI.legPNone}</span></p>`;
  ddChart.querySelector('svg')!.addEventListener('click', (e) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect(), ms = t0 + ((e.clientX - r.left - L) / pw) * (t1 - t0);
    const i = ix.reduce((a, j) => (Math.abs(mid(j) - ms) < Math.abs(mid(a) - ms) ? j : a), ix[0]!);
    pick(i);
  });
}

export function initDayDialog({ $, L, UI, lat, lon }: PageCtx, tl: Timeline, d: CityData, slider: Slider) {
  const { hs, wins, winOf, eve, todayK, nightOf } = tl;
  const dd = $('dialog[data-dd]') as HTMLDialogElement;
  const ddList = $('[data-dd-list]');
  const ddChart = $('[data-dd-chart]');
  // "‹" og "›" bytter dag i vinduet uten å røre glidebryteren; det gjør bare trykk på rad eller graf.
  const ddKeys = [...wins.keys()];
  let ddK = '', ddCur = 0;
  const ddPrev = $('[data-dd-prev]') as HTMLButtonElement, ddNext = $('[data-dd-next]') as HTMLButtonElement;
  const ddShow = (k: string) => {
    ddK = k;
    const w = winOf(k), cur = ddCur, ki = ddKeys.indexOf(k);
    ddPrev.disabled = ki <= 0; ddNext.disabled = ki >= ddKeys.length - 1;
    const night = eve && k === todayK;
    const dn = dayName(k, undefined, L), day = d.days.find((x) => x.date === k), st = sunTimes(k, lat, lon), nt = night ? nightOf() : null;
    $('[data-dd-h]').textContent = night ? UI.nightH : `${dn.rel ? dn.rel[0]!.toUpperCase() + dn.rel.slice(1) + ', ' : ''}${dn.wd}, ${dn.date}`;
    $('[data-dd-sub]').textContent = [
      nt ? `${temp(nt.min)} … ${temp(nt.max)}` : day ? `${label(day.symbol, L)}, ${temp(day.min)} … ${temp(day.max)}` : '',
      night ? '' : day?.precip ? `${num(day.precip)} mm` : '',
      st.rise && st.set ? UI.sunSpan(hhmm(st.rise), hhmm(st.set)) : !st.rise && !st.set ? (st.day ? UI.midnightSun : UI.polarNight) : '',
    ].filter(Boolean).join(' · ');
    ddList.replaceChildren();
    for (let i = w.i0; i <= w.i1; i++) {
      const h = hs[i]!, t0 = new Date(h.time);
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lk-dd-row';
      if (i === cur) b.setAttribute('aria-current', 'true');
      const when = i === 0 ? UI.now : h.span === 6 ? `${hhmm(t0)}–${hhmm(new Date(t0.valueOf() + 6 * 3600e3))}` : hhmm(t0);
      b.innerHTML = `<span class="lk-dd-t">${when}</span>${icon(h.symbol, 26)}<span class="lk-dd-w">${label(h.symbol, L)}</span><b>${temp(h.temp)}</b><span class="lk-dd-p">${h.precip ? `${num(h.precip)} mm` : ''}</span><span class="lk-dd-v">${Math.round(h.wind)} m/s</span>`;
      b.addEventListener('click', () => { dd.close(); slider.go(i); });
      li.append(b); ddList.append(li);
    }
    if (!dd.open) dd.showModal();
    drawChart(ddChart, UI, tl, w.i0, w.i1, cur, (i) => { dd.close(); slider.go(i); });
    const at = ddList.querySelector<HTMLElement>('[aria-current]');
    if (at) at.scrollIntoView({ block: 'center' }); else ddList.scrollTop = 0;
  };
  $('[data-allday]').addEventListener('click', () => {
    slider.stop();
    ddCur = slider.target();
    ddShow(slider.winKey());
  });
  const ddStep = (n: number) => { const k = ddKeys[ddKeys.indexOf(ddK) + n]; if (k) ddShow(k); };
  ddPrev.addEventListener('click', () => ddStep(-1));
  ddNext.addEventListener('click', () => ddStep(1));
  dd.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') ddStep(-1); else if (e.key === 'ArrowRight') ddStep(1); });
  dd.addEventListener('click', (e) => { if (e.target === dd) dd.close(); });
}

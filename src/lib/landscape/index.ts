// Levende landskap på bysiden for vær (src/components/Landscape.astro). Alt som endrer seg med tid og
// vær tegnes her: himmel etter solhøyde, sol med dagsbue og UV, måne med fase,
// skyer etter skydekke, regn/snø etter nedbør, tåke, vindpølse, gress med dugg eller rim.
//
// Hele landskapet (himmel, stjerner, sol, måne, skyer, bue med tekst, byens bilde, nedbør, tåke,
// gress med dugg og vindpølse) ligger i én <canvas> med én tegnesløyfe (requestAnimationFrame).
// draw(scene) setter bare måltilstanden; sløyfen tegner den og nærmer seg jevnt (skyfart, synlighet,
// dag/natt). Med prefers-reduced-motion finnes ingen sløyfe: hver draw() tegner ett bilde rett i sluttilstand.
//
// Delene: frame.ts (ramme og plassering), sky.ts (himmel, sol, måne, bue), clouds.ts, precipitation.ts,
// lightning.ts, fog.ts, grass.ts, sock.ts (vindpølse) og util.ts. Her: tilstand, sløyfe, bakke og draw().
import { moonPosition, sunPosition } from '../sky/astro';
import { css, glowStrength, overcast, skyColors, starVisibility, sunColor, type RGB } from '../sky/colors';
import type { Hour } from '../weather';
import { num } from '../weather';
import { crossings, dayKey, hhmm, osloDay } from '../sky/time';
import { langOf } from '../../i18n';
import { ui } from '../../i18n/weather';
import { H, HORIZON, IMG_Y, W, place } from './frame';
import { clamp01, mixC } from './util';
import { drawSky, drawSunArc, makeStars, moonState, sunArc, sunPath } from './sky';
import { drawAurora, makeAurora } from './aurora';
import { auroraDark } from '../aurora';
import { cloudColors, drawClouds, makeClouds, shown, stepClouds } from './clouds';
import { drawPrecip, precipFor, stepPrecip, type Kind, type Particle } from './precipitation';
import { drawLightning, makeLightning, stepLightning } from './lightning';
import { drawFog, fogAmount } from './fog';
import { drawGrass, makeGrass, setGrassColors, type GrassColors } from './grass';
import { drawSock, makeSock } from './sock';

export { H, HORIZON, IMG_Y, W, place };

export type Scene = {
  t: Date;
  hour: Hour | null;
  lat: number;
  lon: number;
  /** Dagens høyeste UV (ved solen). */
  uvDay: number | null;
  /** Nordlysaktivitet over stedet (0…1, src/lib/aurora.ts); synligheten regnes her etter mørke og skyer. */
  aurora?: number;
};

export type LandscapeOpts = {
  /** Himmelstripe i skjermpiksler (clientY) der sol, måne og bue tegnes når landskapets horisont er
   *  skjult (kartvisning). Høyden skaleres etter dagens høyeste solstand slik at buen fyller stripen. */
  band?: () => { top: number; bottom: number } | null;
  /** Bakke: byens bilde (root.dataset.day/night) eller åser og mørk stripe under. Finnes ikke i kartvisning. */
  land?: boolean;
  /** Gress med dugg. Finnes ikke på forsiden (kartvisning): kartet dekker det, men svaiing krever tegning hvert bilde. */
  grass?: boolean;
  /** Solbue, soloppgang/-nedgang og månetider. Finnes ikke i kartvisning. */
  labels?: boolean;
};

// Åser når bilde mangler.
const HILLS = `M0 ${HORIZON + 30}C200 ${HORIZON - 20} 380 ${HORIZON + 10} 560 ${HORIZON - 5}S900 ${HORIZON + 30} 1100 ${HORIZON}S1400 ${HORIZON - 10} ${W} ${HORIZON + 20}V${H}H0Z`;

export function initLandscape(root: HTMLElement, opts: LandscapeOpts = {}) {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-a="scene"]')!;
  const ctx = canvas.getContext('2d')!;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = mq.matches;
  const showLand = opts.land !== false, showLabels = opts.labels !== false, showGrass = opts.grass !== false;

  const stars = makeStars();
  const auroraBands = makeAurora();
  const clouds = makeClouds();
  // cloudVel: enheter/s for den høyeste skyen; + mot høyre. Målene settes av draw() etter vind; overgangen er jevn (~1,5 s).
  let cloudVel = -8, cloudTarget = -8;

  // Måltilstand (satt av draw) og jevne verdier (cur) som sløyfen nærmer seg målet.
  const st = {
    ready: false,
    aurora: 0,
    zenith: [19, 37, 79] as RGB, horizon: [61, 71, 118] as RGB,
    glowX: W / 2, glowA: 0, starsA: 0,
    sun: { x: 0, y: 0, a: 0, color: '#fff6dc' },
    uv: '', uvA: 0,
    moon: { x: 0, y: 0, a: 0, lit: null as Path2D | null, times: '' },
    arc: [] as [number, number][],
    rise: null as null | { x: number; y: number; time: string },
    set: null as null | { x: number; y: number; time: string },
    /** Polarnatt eller midnattssol (verken soloppgang eller -nedgang): teksten "Mørketid" / "Midnattssol" over horisonten. */
    polar: null as null | { x: number; y: number; time: string },
    cloud: 0, cloudLit: [238, 240, 244] as RGB, cloudShade: [154, 163, 174] as RGB, veilA: 0, veil: '#fff',
    light: 1, night: 0,
    precip: { kind: 'none' as Kind, n: 0, slant: 0 },
    fog: 0, dew: 0,
    grass: {} as Partial<GrassColors>,
    // Vind: styrke 0…1, gresssvaiing (grader, fortegn = retning), kjeglens hengende, retning og lengde.
    wind: 0.2, sway: 3, sag: 0, dir: 1, droop: 70, len: 1,
    // Regn-/tordenmørke (0…1) og tordenstyrke (0…1: hvor ofte det lyner).
    storm: 0, thunder: 0,
  };
  // Jevne verdier: CSS-overganger (~1,2 s for vind, 0,6 s for bildet) erstattes av eksponentiell tilnærming.
  const cur = { light: 1, night: 0, wind: 0.2, sway: 3, sag: 0, dir: 1, droop: 70, len: 1, storm: 0, aurora: 0 };
  const SMOOTH = { light: 0.2, night: 0.2, wind: 0.35, sway: 0.35, sag: 0.35, dir: 0.3, droop: 0.3, len: 0.3, storm: 0.6, aurora: 0.8 } as const;
  const lightning = makeLightning();
  const params = new URLSearchParams(location.search);
  /** For testing: ?vaer=regn | torden | sno erstatter været i landskapet (bare i landskapet). */
  const forced = params.get('vaer')?.replace('ø', 'o');
  const T = ui(langOf(location));
  // Animasjonstid (s) for hver bevegelse; farten avhenger av vinden som tidligere med updatePlaybackRate.
  const anim = { sway: 0, flap: 0, ripple: 0, aurora: 0 };
  const grass = makeGrass(), sockSegs = makeSock();

  // Rammekart (CSS-piksler): viewBox-enheter → skjerm, som SVG med preserveAspectRatio="xMidYMax slice".
  const view = { k: 1, tx: 0, ty: 0, w: 0, h: 0, dpr: 1 };
  // På smal skjerm (telefon) er rammen mye smalere enn bildet: velger et vindu rundt venstre side av landskapet,
  // der byen ligger, i stedet for bare midten.
  // Synlig del av rammen (viewBox-enheter): vindpølsen og soloppgang/-nedgang-tekstene plasseres etter den, slik at
  // de ikke havner utenfor kanten på telefon.
  let viewX0 = 0, viewX1 = W, viewY1 = H, sockX = 250;
  // Tekstene (soloppgang/nedgang, månetider, UV) er ekte tekst i et SVG-lag over canvas med samme ramme.
  const texts = root.querySelector<SVGSVGElement>('[data-a="texts"]');
  const tEl = (a: string) => texts?.querySelector<SVGGElement>(`[data-a="${a}"]`) ?? null;
  const setT = (a: string, x: number, y: number, op = 1) => { const e = tEl(a); if (e) { e.setAttribute('transform', `translate(${x.toFixed(0)} ${y.toFixed(0)})`); e.setAttribute('opacity', op.toFixed(2)); } };
  const setTxt = (sel: string, t: string) => { const e = texts?.querySelector(sel); if (e && e.textContent !== t) e.textContent = t; };
  function fit() {
    // På bred skjerm fyller rammen høyden; på smal (telefon) vises minst ca. 760 enheters bredde, og
    // himmelen fortsetter oppover (viewBox med negativ y), slik at landskapet blir nederst i stedet for å zoomes inn.
    const r = root.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    view.w = r.width; view.h = r.height; view.dpr = dpr;
    const k = Math.min(r.height / H, r.width / 680);
    let vx = 0, vy = 0, vw = r.width / k, vh = r.height / k;
    if (vw >= W) { vw = W; vh = H; } // Veldig bred: slice beskjærer toppen, hele bredden synlig.
    else {
      // På telefon er bildet sentrert (midten av rammen = midten av bildet), ikke presset mot venstre side.
      vx = Math.max(0, Math.min(W - vw, (W - vw) / 2));
      // På telefon ligger horisonten på ~52 % høyde; under bildets bunn er mørk bakke som dekkes av knappene.
      // Bildet på telefon er senket ytterligere ~50 px (i piksler, derfor delt på skala k), slik at det blir mer himmel øverst.
      vy = Math.max(H - vh, HORIZON - 0.52 * vh) - 50 / k;
    }
    viewX0 = vx; viewX1 = vx + vw; viewY1 = vy + vh;
    // På bred ramme blir stangen på x=250; på smal minst ~30 % fra kanten, slik at kjeglen som blåser mot venstre får plass.
    sockX = Math.max(250, vx + vw * 0.3);
    texts?.setAttribute('viewBox', `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
    const sk = Math.max(r.width / vw, r.height / vh);
    view.k = sk; view.tx = (r.width - vw * sk) / 2 - vx * sk; view.ty = r.height - vh * sk - vy * sk;
  }

  // Byens bilde: dag med lysstyrke etter lys, natt oppå. Setter sammen offscreen-canvas bare når
  // lyset eller natten endres (overgang ~600 ms); hvert bilde kopieres den bare over.
  const hasImages = (JSON.parse(root.dataset.images || '[]') as unknown[]).length > 0;
  const ready = new WeakSet<HTMLImageElement>();
  // `srcs`: adresser med mellomrom (AVIF, så WebP). Kan ikke nettleseren pakke ut den første, prøves neste.
  const load = (srcs?: string) => {
    const list = srcs?.split(' ').filter(Boolean) ?? [];
    if (!list.length || !showLand) return null;
    const im = new Image();
    // decode() pakker ut bildet utenfor hovedtråden; ellers gjør første drawImage det synkront (~40 ms per bilde på telefon).
    // Til det er ferdig regnes bildet som ikke lastet (ready), og landLayer venter.
    const done = () => { ready.add(im); landKey = ''; kick(); };
    const next = (i: number) => {
      im.src = list[i]!;
      im.decode().then(done, () => {
        if (i + 1 < list.length) next(i + 1);
        else if (im.complete && im.naturalWidth) done();
        else im.onload = done;
      });
    };
    next(0);
    return im;
  };
  const dayImg = load(root.dataset.day), nightImg = load(root.dataset.night);
  const imgHz = Number(root.dataset.hz) || HORIZON - IMG_Y;
  const landCv = document.createElement('canvas');
  const lc = landCv.getContext('2d')!;
  const hasFilter = typeof (lc as { filter?: unknown }).filter === 'string';
  let landKey = '';
  function landLayer() {
    if (!dayImg || !ready.has(dayImg)) return null;
    const L = Math.round(cur.light * 50) / 50, N = Math.round(cur.night * 50) / 50;
    const nightOk = !!nightImg && ready.has(nightImg);
    const key = `${L}|${N}|${nightOk}`;
    if (key === landKey) return landCv;
    landKey = key;
    const w = dayImg.naturalWidth, h = dayImg.naturalHeight;
    if (landCv.width !== w || landCv.height !== h) { landCv.width = w; landCv.height = h; }
    lc.clearRect(0, 0, w, h);
    const b = 0.45 + 0.55 * L;
    lc.globalAlpha = 1 - N;
    if (hasFilter) lc.filter = `brightness(${b}) saturate(${0.6 + 0.4 * L})`;
    lc.drawImage(dayImg, 0, 0, w, h);
    if (hasFilter) lc.filter = 'none';
    else if (b < 1) {
      // Uten canvas-filtre (eldre Safari): bare mørkner selve bildet.
      lc.globalCompositeOperation = 'source-atop';
      lc.globalAlpha = 1 - b;
      lc.fillStyle = '#000';
      lc.fillRect(0, 0, w, h);
      lc.globalCompositeOperation = 'source-over';
    }
    if (nightOk && N > 0) { lc.globalAlpha = N; lc.drawImage(nightImg!, 0, 0, w, h); }
    lc.globalAlpha = 1;
    return landCv;
  }
  const hills = new Path2D(HILLS);

  const particles: Particle[] = [];

  function render() {
    const { k, tx, ty, dpr, w, h } = view;
    if (!w) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    const X0 = -W, XW = 3 * W; // bredere enn rammen, slik at det aldri blir kant

    drawSky(ctx, st, stars, cur.storm, X0, XW);
    drawAurora(ctx, auroraBands, cur.aurora, anim.aurora, X0, XW);

    // Skyer.
    drawClouds(ctx, clouds, view.k * view.dpr, st.cloudLit, st.cloudShade, cur.storm);
    // Regnslør tynnere, slik at de sammentrukne skyene fortsatt ser ut som skyer og ikke ensartet grått.
    const veilA = st.veilA * (1 - 0.45 * cur.storm);
    if (veilA > 0.003) {
      ctx.globalAlpha = veilA;
      ctx.fillStyle = st.veil;
      ctx.fillRect(X0, -1600, XW, HORIZON + 1640);
      ctx.globalAlpha = 1;
    }

    drawLightning(ctx, lightning, X0, XW);

    if (showLabels && st.arc.length > 1) drawSunArc(ctx, st.arc);

    // Bakke.
    if (showLand) {
      const L = cur.light;
      if (hasImages) {
        const land = landLayer();
        // Bildet plasseres slik at horisontlinjen (data-hz, fra /dev/horizons) faller sammen med felles HORIZON.
        if (land) ctx.drawImage(land, 0, HORIZON - imgHz, W, H);
      } else {
        ctx.fillStyle = '#10232a';
        ctx.fill(hills);
      }
      ctx.fillStyle = css(mixC([7, 15, 12], [42, 52, 24], L));
      ctx.fillRect(X0, H - 2, XW, 1400);
    }

    // Nedbør: i skjermpiksler.
    if (st.precip.n) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPrecip(ctx, particles, st.precip, w, h);
    }
    // Forgrunn i rammeenheter: tåke, gress, dugg, vindpølse.
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    if (st.fog > 0.003) drawFog(ctx, st.fog);
    if (showGrass) drawGrass(ctx, grass, st.grass, { light: cur.light, sway: cur.sway, phase: reduce ? null : anim.sway, bottom: viewY1, dew: st.dew, blur: 3 * view.k * view.dpr });
    if (showLand) drawSock(ctx, sockSegs, sockX, cur, anim, reduce);
    // Glimtet lyser også opp bakken og forgrunnen, svakere.
    if (lightning.flash > 0.003) {
      ctx.globalAlpha = lightning.flash * 0.18;
      ctx.fillStyle = '#e6ecff';
      ctx.fillRect(-W, -1600, 3 * W, H + 3000);
      ctx.globalAlpha = 1;
    }
  }

  // Bevegelse: dt i sekunder. Farter som tidligere ved 60 bilder/s (regn 14 px/bilde osv.).
  function step(dt: number) {
    const f = dt * 60;
    cloudVel += (cloudTarget - cloudVel) * (1 - Math.exp(-dt / 1.5));
    if (Math.abs(cloudTarget - cloudVel) < 0.05) cloudVel = cloudTarget;
    stepClouds(clouds, cloudVel, st.cloud, dt);
    for (const key of Object.keys(SMOOTH) as (keyof typeof SMOOTH)[]) {
      cur[key] += (st[key] - cur[key]) * (1 - Math.exp(-dt / SMOOTH[key]));
      if (Math.abs(st[key] - cur[key]) < 0.002) cur[key] = st[key];
    }
    // Bevegelsesfarter etter vind (tidligere updatePlaybackRate for CSS-animasjoner).
    const wn = cur.wind;
    anim.sway += dt * 4 / (5 - 3 * wn);
    anim.flap += dt * 1.3 / (1.8 - wn);
    anim.ripple += dt * 0.7 / (0.9 - 0.45 * wn);
    anim.aurora += dt;
    stepLightning(lightning, dt, st.thunder, reduce, viewX0, viewX1);
    if (!st.precip.n) return;
    stepPrecip(particles, st.precip, f, view.w, view.h);
  }
  const busy = () => showGrass || showLand || cur.aurora > 0.01 || st.precip.n > 0 || st.thunder > 0 || lightning.bolts.length > 0 || lightning.flash > 0.003
    || clouds.some((c) => c.op > 0.003 || shown(c, st.cloud)) || cloudVel !== cloudTarget
    || (Object.keys(SMOOTH) as (keyof typeof SMOOTH)[]).some((k) => cur[k] !== st[k]);
  function settle() {
    cloudVel = cloudTarget;
    for (const c of clouds) c.op = shown(c, st.cloud) ? 1 : 0;
    for (const key of Object.keys(SMOOTH) as (keyof typeof SMOOTH)[]) cur[key] = st[key];
  }

  // Én sløyfe, men ikke i full bildefrekvens når bare bakgrunnen lever: gress, vindpølse og skyer i 20 bilder/s,
  // nedbør i 30 (regnstriper hakker ved 20), overganger (glidebryteren, dagsvalg) og lyn i full fart. Sparer batteri
  // på telefon; farten følger dt, så bevegelsen er like rask. ?fps=60 (eller annet tall) gir fast tak for å sammenligne.
  let raf = 0, last = 0;
  const forcedFps = Number(new URLSearchParams(location.search).get('fps')) || 0;
  const transitioning = () => cloudVel !== cloudTarget || lightning.bolts.length > 0 || lightning.flash > 0.003
    || (Object.keys(SMOOTH) as (keyof typeof SMOOTH)[]).some((k) => cur[k] !== st[k]);
  const fps = () => forcedFps || (transitioning() ? 0 : st.precip.n ? 30 : 20);
  function loop(now: number) {
    raf = 0;
    const cap = fps();
    // 3 ms slingringsmonn, slik at 20 bilder/s blir hvert 3. skjermbilde på 60 Hz og ikke hvert 4.
    if (last && cap && now - last < 1000 / cap - 3) { raf = requestAnimationFrame(loop); return; }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    step(dt);
    render();
    // Med gress eller vindpølse beveger noe seg alltid; uten dem stopper sløyfen når det ikke er skyer, nedbør,
    // lyn og overganger (draw() starter den igjen).
    if (!reduce && busy()) raf = requestAnimationFrame(loop);
    else last = 0;
  }
  function kick() {
    if (!st.ready) return;
    if (reduce) { settle(); render(); return; }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  mq.addEventListener('change', () => { reduce = mq.matches; kick(); });
  new ResizeObserver(() => { fit(); landKey = ''; for (const c of clouds) c.key = ''; if (reduce || !raf) { if (reduce) settle(); render(); } kick(); }).observe(root);
  fit();

  let grassKey = '';
  // Dagens astronomi (soloppgang og -nedgang, solbanen, høyeste solstand, månetider) endres bare med dagen og stedet:
  // regnes én gang, ikke i hvert bilde mens glidebryteren beveger seg.
  let day: { key: string; mid: number; end: number; sun: { az: number; alt: number }[]; rise: number | null; set: number | null; maxAlt: number; moon: { rise: number | null; set: number | null } } | null = null;
  const dayAstro = (t: Date, lat: number, lon: number) => {
    const key = `${dayKey(t)}|${lat}|${lon}`;
    if (day?.key === key) return day;
    const [mid, end] = osloDay(dayKey(t));
    const sun = sunPath(lat, lon, mid, end);
    const c = crossings((x) => sunPosition(new Date(x), lat, lon).alt + 0.833, mid, end);
    return (day = { key, mid, end, sun, rise: c.rise, set: c.set, maxAlt: Math.max(...sun.map((p) => p.alt)), moon: crossings((x) => moonPosition(new Date(x), lat, lon).alt, mid, end) });
  };
  return function draw(s: Scene) {
    const sun = sunPosition(s.t, s.lat, s.lon);
    const moon = moonPosition(s.t, s.lat, s.lon);
    let h = s.hour;
    if (h && forced) {
      h = forced === 'torden' ? { ...h, cloud: 100, symbol: 'heavyrainandthunder', precip: 4, thunder: 80 }
        : forced === 'regn' ? { ...h, cloud: 95, symbol: 'rain', precip: 2, thunder: 0 }
        : forced === 'sno' ? { ...h, cloud: 90, symbol: 'snow', precip: 1.5, thunder: 0 }
        : h;
    }
    const cloud = h ? h.cloud / 100 : 0;
    st.light = clamp01((sun.alt + 6) / 16);
    // Nordlys: aktiviteten fra Kp, bare i mørket og under klar himmel (skyene tegnes uansett over).
    // For testing: ?nordlys=1 viser fullt nordlys i mørket, uansett aktivitet og skyer.
    st.aurora = params.has('nordlys') ? auroraDark(sun.alt) : (s.aurora ?? 0) * auroraDark(sun.alt) * (1 - cloud) ** 1.5;

    // Himmel.
    const { zenith, horizon } = skyColors(sun.alt);
    st.zenith = overcast(zenith, cloud);
    st.horizon = overcast(horizon, cloud);
    // Plassering: vanligvis place(); med stripe: høyde i stripen etter dagens høyeste solstand.
    let pl = place, bandY: number | null = null;
    const band = opts.band?.();
    if (band && view.k) {
      const top = root.getBoundingClientRect().top;
      const toY = (cy: number) => (cy - top - view.ty) / view.k;
      const yT = toY(band.top), yB = toY(band.bottom);
      const maxAlt = Math.max(5, dayAstro(s.t, s.lat, s.lon).maxAlt);
      const sMax = Math.sin((maxAlt * Math.PI) / 180);
      pl = (az: number, alt: number) => {
        const p = place(az, alt);
        const k = Math.max(-0.2, Math.min(1, Math.sin((alt * Math.PI) / 180) / sMax));
        return { ...p, y: yB - (yB - yT) * k };
      };
      bandY = yB;
    }
    const sp = pl(sun.az, Math.max(sun.alt, -3));
    st.glowX = sp.x;
    st.glowA = sp.visible ? glowStrength(sun.alt) * (1 - cloud * 0.7) : 0;
    st.starsA = starVisibility(sun.alt) * (1 - cloud);

    // Solbue for i dag og tider for soloppgang/-nedgang.
    const da = dayAstro(s.t, s.lat, s.lon);
    const sTimes = { rise: da.rise, set: da.set };
    st.rise = st.set = st.polar = null;
    st.arc = sunArc(da.sun, pl);
    if (sTimes.rise) st.rise = label(pl(sunPosition(new Date(sTimes.rise), s.lat, s.lon).az, 0).x, hhmm(new Date(sTimes.rise)), bandY);
    if (sTimes.set) st.set = label(pl(sunPosition(new Date(sTimes.set), s.lat, s.lon).az, 0).x, hhmm(new Date(sTimes.set)), bandY);
    if (!sTimes.rise && !sTimes.set) st.polar = label(W / 2, st.arc.length ? T.midnightSunH : T.polarNightH, bandY);

    // Sol.
    const sunUp = sun.alt > -1 && sp.visible;
    st.sun = { x: sp.x, y: sp.y, a: sunUp ? Math.max(0.15, 1 - cloud * 0.75) : 0, color: css(sunColor(sun.alt) as RGB) };
    const uv = h?.uv;
    st.uv = uv != null ? `UV ${num(uv)}` : '';
    st.uvA = sunUp && uv != null ? 1 : 0;

    st.moon = moonState(moon, pl(moon.az, moon.alt), cloud, sun.alt, da.moon);

    const cc = cloudColors(sun.alt, cloud, horizon);
    st.cloud = cloud;
    st.cloudLit = cc.lit;
    st.cloudShade = cc.shade;
    st.veilA = cloud > 0.75 ? (cloud - 0.75) * 2.2 : 0;

    // Vind: komponent mot venstre/høyre (vi ser mot sør, øst er til venstre).
    const v = h?.wind ?? 0, to = ((h?.dir ?? 0) + 180) * Math.PI / 180;
    const sx = -Math.sin(to); // +1: vinden blåser mot høyre
    st.wind = Math.min(1, v / 14);
    st.sway = Math.sign(sx || 1) * Math.min(14, 2 + v * 1.1);
    // Skyfart: selv om vinden blåser mot/fra betrakteren glir de sakte i retning av sidekomponenten.
    cloudTarget = Math.sign(sx || -1) * Math.max(0.2, Math.abs(sx)) * (3 + Math.min(v, 15) * 2.2);
    {
      // I vindstille henger den ned; i middels vind bøyer røret seg nedover (hvert bånd ytterligere med `sag`); i sterk vind er den rett.
      // Retningsskifte (scaleX gjennom 0) glir: røret snur seg mot betrakteren og tilbake.
      const wn = Math.min(1, v / 12);
      st.sag = 1 + 14 * wn * (1 - wn);
      st.droop = Math.max(0, 84 * (1 - wn) - st.sag * 2);
      st.len = Math.max(0.35, Math.abs(sx));
      st.dir = sx >= 0 ? 1 : -1;
    }

    // Nedbør.
    const sym = h?.symbol ?? '';
    // Regn/uvær: skyene mørkere, større, lavere; torden etter symbol eller sannsynlighet (met.no %).
    const wetSky = /rain|sleet|snow|thunder/.test(sym) || (h?.precip ?? 0) > 0;
    const thunderSym = sym.includes('thunder');
    st.thunder = thunderSym ? 1 : clamp01(((h?.thunder ?? 0) - 15) / 45);
    st.storm = wetSky ? clamp01(0.45 + (h?.precip ?? 0) / 4 + (thunderSym ? 0.35 : 0)) * (0.5 + 0.5 * cloud) : 0;
    st.cloudLit = mixC(st.cloudLit, [st.cloudLit[0] * 0.55, st.cloudLit[1] * 0.57, st.cloudLit[2] * 0.62], st.storm * 0.75);
    st.cloudShade = mixC(st.cloudShade, [30, 34, 42], st.storm * 0.7);
    st.veil = css(st.cloudLit);
    st.precip = precipFor(h, sym, sx, v);

    // Tåke.
    st.fog = fogAmount(h, sym);

    // Dag-/nattbilde.
    st.night = clamp01((-sun.alt + 1) / 8);

    // Dugg eller rim: høy luftfuktighet og temperatur nær duggpunktet.
    const spread = h && h.dew != null ? h.temp - h.dew : 9;
    const wet = h ? clamp01((h.hum - 70) / 25) * clamp01((4 - spread) / 3) : 0;
    st.dew = wet;
    grassKey = setGrassColors(st.grass, s.t, !!h && h.temp <= 0.5, grassKey);

    // Tekstlag.
    for (const [a, l] of [['rise', st.rise], ['set', st.set]] as const) {
      if (l && showLabels) { setT(a, l.x, l.y); setTxt(`[data-a="${a}"] [data-t]`, l.time); } else tEl(a)?.setAttribute('opacity', '0');
    }
    if (st.polar && showLabels) { setT('polar', Math.max(viewX0 + 110, viewX0 + (viewX1 - viewX0) * 0.2), st.polar.y); setTxt('[data-a="polar"] text', st.polar.time); } else tEl('polar')?.setAttribute('opacity', '0');
    setT('mtimes', st.moon.x, st.moon.y - 52, showLabels && st.moon.times ? st.moon.a : 0);
    setTxt('[data-a="mtimes"] text', st.moon.times);
    setT('uvpill', st.sun.x + 44, st.sun.y - 52, st.uvA);
    setTxt('[data-a="uv"]', st.uv);

    // Første bilde rett i sluttilstand (ingen innsvev av skyer etter sideinnlasting).
    if (!st.ready) { st.ready = true; settle(); }
    kick();
  };

  function label(x: number, time: string, y: number | null) {
    return { x: Math.max(viewX0 + 90, Math.min(viewX1 - 90, x)), y: y != null ? y - 70 : HORIZON - 130, time };
  }
}

// Levende landskap på bysiden for vær (src/components/Landscape.astro). Alt som endrer seg med tid og
// vær tegnes her: himmel etter solhøyde, sol med dagsbue og UV, måne med fase,
// skyer etter skydekke, regn/snø etter nedbør, tåke, vindpølse, gress med dugg eller rim.
//
// Hele landskapet (himmel, stjerner, sol, måne, skyer, bue med tekst, byens bilde, nedbør, tåke,
// gress med dugg og vindpølse) ligger i én <canvas> med én tegnesløyfe (requestAnimationFrame).
// draw(scene) setter bare måltilstanden; sløyfen tegner den og nærmer seg jevnt (skyfart, synlighet,
// dag/natt). Med prefers-reduced-motion finnes ingen sløyfe: hver draw() tegner ett bilde rett i sluttilstand.
import { moonPosition, sunPosition } from './sky/astro';
import { css, glowStrength, overcast, skyColors, starVisibility, sunColor, type RGB } from './sky/colors';
import type { Hour } from './weather';
import { TZ, hhmm, num } from './weather';
import { langOf } from '../i18n';
import { ui } from '../i18n/weather';

export const W = 1536, H = 1024;
/** Horisonten i bildet (piksler fra toppen) og utsikt mot sør: bildet dekker 150° horisontalt. */
/** Bildet ligger lavere enn toppen av rammen (IMG_Y) for å gi himmelen mer plass; bunnen dekkes av gress. */
export const IMG_Y = 170;
export const HORIZON = 440 + IMG_Y;
const CENTER = 180, FOV = 150;

/** Himmellegemets plass i rammen: x lineært etter asimut, y sammentrykt (sin) slik at også sommersolen får plass. */
export function place(az: number, alt: number) {
  const d = ((az - CENTER + 540) % 360) - 180;
  return { x: W / 2 + (d / FOV) * W, y: HORIZON - 400 * Math.sin((alt * Math.PI) / 180), visible: Math.abs(d) < FOV / 2 + 8 };
}

function crossings(alt: (t: number) => number, from: number, hours = 24) {
  const step = 10 * 60e3;
  let rise: number | null = null, set: number | null = null;
  for (let t = from; t < from + hours * 3600e3; t += step) {
    const a = alt(t), b = alt(t + step);
    if (a < 0 && b >= 0 && rise == null) rise = bisect(alt, t, t + step);
    if (a >= 0 && b < 0 && set == null) set = bisect(alt, t, t + step);
  }
  return { rise, set };
}
function bisect(f: (t: number) => number, a: number, b: number) {
  const up = f(a) < f(b);
  for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if ((f(m) < 0) === up) a = m; else b = m; }
  return (a + b) / 2;
}
/** Midnatt i Oslo før tidspunktet t (UTC ms). */
function osloMidnight(t: number) {
  const key = new Date(t).toLocaleDateString('sv-SE', { timeZone: TZ });
  // Oslo er UTC+1 eller +2: finner midnatt ved å søke rundt 22/23 UTC dagen før.
  for (const h of [-2, -1]) {
    const m = new Date(`${key}T00:00:00Z`).valueOf() + h * 3600e3;
    if (new Date(m).toLocaleString('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }) === '00') return m;
  }
  return new Date(`${key}T00:00:00Z`).valueOf() - 1 * 3600e3;
}

type Kind = 'none' | 'rain' | 'snow' | 'sleet';

export type Scene = {
  t: Date;
  hour: Hour | null;
  lat: number;
  lon: number;
  /** Dagens høyeste UV (ved solen). */
  uvDay: number | null;
};

let rngSeed = 3;
const rnd = () => ((rngSeed = (rngSeed * 16807) % 2147483647) / 2147483647);

// [dag i året, [fjern, midtre, fremre, tupper, bunn, frø]]
const hex = (x: string): RGB => [parseInt(x.slice(1, 3), 16), parseInt(x.slice(3, 5), 16), parseInt(x.slice(5, 7), 16)];
const GRASS_VARS = ['back', 'mid', 'front', 'tip', 'base', 'head'] as const;
const GRASS: [number, RGB[]][] = ([
  [15, ['#4a4a3c', '#6e6652', '#8d8166', '#b9ae92', '#26261e', '#a39478']], // vinter: tørt, blekt
  [95, ['#3f4628', '#5c6034', '#7a7842', '#a6a262', '#24281a', '#8c8258']], // tidlig vår: brunt med grønt
  [140, ['#2c5420', '#3b742a', '#579636', '#9cc85a', '#18301a', '#a6b46a']], // mai: friskt grønt
  [195, ['#2b5020', '#3a6a26', '#517c2c', '#8eaa48', '#1a2e16', '#c0ae6c']], // sommer
  [238, ['#3e5024', '#62702e', '#8c8a38', '#c4b458', '#262c16', '#c8a860']], // sensommer: gulner
  [283, ['#4a4422', '#7a6a2c', '#a68a3c', '#d0b066', '#2c2a16', '#b08650']], // høst: gulbrunt
  [330, ['#443c22', '#6e5c2e', '#987c3c', '#c4a262', '#28241a', '#9c7a50']], // sen høst
] as [number, string[]][]).map(([d, cs]) => [d, cs.map(hex)]);

const mixC = (a: RGB, b: RGB, k: number) => a.map((v, i) => v + (b[i]! - v) * k) as RGB;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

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

// Skytegningens grenser (lokalt, før skalering): dottene rekker til ca. ±330 og -135…+50.
const CX0 = -340, CY0 = -150, CW = 680, CH = 220;
const EDGE = 420, LOOP = W + 2 * EDGE;
/** Skysprite-oppløsning mot skjermen: de er myke, så halv oppløsning ser lik ut. */
const SPRITE_RES = 0.5;
type Puff = { cx: number; cy: number; rx: number; ry: number; shade: boolean; op: number };
type Cloud = { puffs: Puff[]; x: number; y: number; s: number; speed: number; rank: number; op: number; cv: HTMLCanvasElement | null; key: string };

// Åser når bilde mangler.
const HILLS = `M0 ${HORIZON + 30}C200 ${HORIZON - 20} 380 ${HORIZON + 10} 560 ${HORIZON - 5}S900 ${HORIZON + 30} 1100 ${HORIZON}S1400 ${HORIZON - 10} ${W} ${HORIZON + 20}V${H}H0Z`;

// Gress: strå i tre dybdelag (fjernt: tett, kort, mørkt; midtre; fremre: langt, bredt, med frøhoder),
// 4 grupper per lag som svaier med egen fase. Deterministiske "tilfeldige" tall slik at gresset alltid er likt.
type Blades = { d: Path2D; stems: Path2D | null; seeds: Path2D | null; top: number; y0: number; layer: 'back' | 'mid' | 'front'; i: number };
function makeGrass() {
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Strå: smalt, spisst, bøyd (spissen heller nedover). Noen av de lengste har aks eller topp med frø.
  function blades(n: number, minH: number, maxH: number, y0: number, wMax: number, heads = 0) {
    let d = '', stems = '', seeds = '', top = y0;
    const tips: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const x = (i / n) * (W + 60) - 30 + rnd() * 16;
      const h = minH + rnd() * (maxH - minH);
      const lean = (rnd() - 0.5) * h * 0.7;
      const w = 1.2 + rnd() * wMax;
      const tx = x + lean, ty = y0 - h + Math.abs(lean) * 0.35;
      const c1x = x + lean * 0.05, c1y = y0 - h * 0.55, c2x = x + lean * 0.55, c2y = y0 - h * 0.95;
      d += `M${x - w} ${y0}C${c1x - w * 0.8} ${c1y} ${c2x - w * 0.3} ${c2y} ${tx} ${ty}C${c2x + w * 0.3} ${c2y} ${c1x + w * 0.8} ${c1y} ${x + w} ${y0}Z`;
      top = Math.min(top, ty, c2y);
      tips.push([x + lean * 0.5, y0 - h * 0.7]);
    }
    for (let i = 0; i < heads; i++) {
      const x = rnd() * W;
      const h = maxH * (0.9 + rnd() * 0.45);
      const lean = (rnd() - 0.5) * h * 0.25;
      const tx = x + lean, ty = y0 - h;
      stems += `M${x} ${y0}Q${x + lean * 0.2} ${y0 - h * 0.6} ${tx} ${ty}`;
      const len = 26 + rnd() * 30, ang = Math.atan2(-h, lean * 0.8);
      const ux = Math.cos(ang), uy = Math.sin(ang);
      if (rnd() < 0.55) {
        // Aks (timotei): tett, avlangt.
        const r = 3 + rnd() * 1.5;
        const ex = tx + ux * len, ey = ty + uy * len;
        seeds += `M${tx} ${ty}Q${tx + ux * len / 2 - uy * r * 1.6} ${ty + uy * len / 2 + ux * r * 1.6} ${ex} ${ey}Q${tx + ux * len / 2 + uy * r * 1.6} ${ty + uy * len / 2 - ux * r * 1.6} ${tx} ${ty}Z`;
        stems += `M${tx} ${ty}L${tx + ux * len * 0.9} ${ty + uy * len * 0.9}`;
      } else {
        // Topp: små greiner med frø, hengende.
        const side = lean >= 0 ? 1 : -1;
        for (let k = 0; k < 7; k++) {
          const f = (k + 1) / 8;
          const bx = tx + ux * len * f * 0.9, by = ty + uy * len * f * 0.9;
          const s = k % 2 ? 1 : -1, bl = 8 + rnd() * 9 * (1 - f * 0.5);
          const gx = bx - uy * bl * s * 0.8 + side * 3, gy = by + ux * bl * s * 0.8 + bl * 0.55;
          stems += `M${bx} ${by}L${gx} ${gy}`;
          seeds += `M${gx - 1.4} ${gy}a1.6 3.2 ${s * 25} 1 0 2.8 0a1.6 3.2 ${s * 25} 1 0 -2.8 0Z`;
        }
        stems += `M${tx} ${ty}L${tx + ux * len * 0.9} ${ty + uy * len * 0.9}`;
      }
    }
    return { d, stems, seeds, tips, top };
  }
  const back = Array.from({ length: 4 }, () => blades(120, 60, 170, H + 4, 2.2));
  const mid = Array.from({ length: 4 }, () => blades(70, 110, 250, H + 5, 3, 3));
  const front = Array.from({ length: 4 }, () => blades(30, 160, 340, H + 6, 4.2, 2));
  const groups: Blades[] = [
    ...back.map((b) => ({ ...b, y0: H + 4, layer: 'back' as const })),
    ...mid.map((b) => ({ ...b, y0: H + 5, layer: 'mid' as const })),
    ...front.map((b) => ({ ...b, y0: H + 6, layer: 'front' as const })),
  ].map((b, i) => ({ d: new Path2D(b.d), stems: b.stems ? new Path2D(b.stems) : null, seeds: b.seeds ? new Path2D(b.seeds) : null, top: b.top, y0: b.y0, layer: b.layer, i: (i % 4) + Math.floor(i / 4) }));
  const dew = new Path2D();
  for (const [x, y0] of front.flatMap((b) => b.tips).filter(() => rnd() < 0.55)) {
    const y = y0 + rnd() * 30, r = 2 + rnd() * 2.6;
    dew.moveTo(x + r, y); dew.arc(x, y, r, 0, Math.PI * 2);
  }
  return { groups, dew };
}

// Vindpølse: stoffrør med 5 bånd som smalner mot enden. Lokalt: festet i (0,0), strekker seg mot +x.
// Hvert bånd er lagt inn i det forrige (eget dreiepunkt), så bølgingen går langs røret mot enden.
const SOCK_L = 200, SOCK_H0 = 40, SOCK_H1 = 16, SOCK_N = 5, SOCK_SEG = SOCK_L / SOCK_N;
function makeSock() {
  const bow = (h: number) => h * 0.16;
  return Array.from({ length: SOCK_N }, (_, i) => {
    const a = i * SOCK_SEG, b = (i + 1) * SOCK_SEG, seg = SOCK_SEG;
    const ha = SOCK_H0 + (SOCK_H1 - SOCK_H0) * (a / SOCK_L), hb = SOCK_H0 + (SOCK_H1 - SOCK_H0) * (b / SOCK_L);
    const sag = i * 0.6; // undersiden litt innbuet
    const d = new Path2D(`M-0.8 ${-ha / 2}Q${seg / 2} ${-(ha + hb) / 4 + 0.6} ${seg} ${-hb / 2}Q${seg + bow(hb)} 0 ${seg} ${hb / 2}Q${seg / 2} ${(ha + hb) / 4 + sag} -0.8 ${ha / 2}Q${bow(ha)} 0 -0.8 ${-ha / 2}Z`);
    const hole = i === SOCK_N - 1 ? new Path2D(`M${seg} ${-hb / 2}Q${seg + bow(hb)} 0 ${seg} ${hb / 2}Q${seg + bow(hb) * 2.2} 0 ${seg} ${-hb / 2}Z`) : null;
    return { d, hole, red: i % 2 === 0, h: ha };
  });
}
/** Tilnærming til CSS ease-in-out. */
const easeIO = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * p);
/** Alternate-animasjon: fase i sekunder → 0…1…0. */
const alt = (t: number, dur: number) => { const x = ((t / dur) % 2 + 2) % 2; return easeIO(x < 1 ? x : 2 - x); };

export function initLandscape(root: HTMLElement, opts: LandscapeOpts = {}) {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-a="scene"]')!;
  const ctx = canvas.getContext('2d')!;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = mq.matches;
  const showLand = opts.land !== false, showLabels = opts.labels !== false, showGrass = opts.grass !== false;

  // Stjerner (deterministiske, de samme hver gang).
  let s2 = 9;
  const r2 = () => ((s2 = (s2 * 16807) % 2147483647) / 2147483647);
  const stars = Array.from({ length: 200 }, () => ({ x: r2() * W, y: -900 + r2() * (HORIZON + 860), r: 0.6 + r2() * 1.4, o: 0.35 + r2() * 0.65 }));

  // Skyer: myke, gjennomsiktige dotter (radiale gradienter, uten kontur) og mørkere underside, disige, ikke tegnet.
  // Perspektiv: de laveste er lenger unna, mindre og tregere; de høyeste nærmere, større og raskere.
  // Hver sky er en sprite (offscreen-canvas) som tegnes på nytt bare når farge eller skala endres.
  // Antall skyer følger skydekket: hver har en rank (0…1), og de med rank < skydekke vises. De første 12 er
  // de tidligste; ytterligere 12 fyller himmelen når skydekket er stort (vekselvis mellom de første, litt lavere).
  const cloud1 = (x: number, y: number, sMul = 1): Cloud => {
    const low = (y - 90) / 300; // 0 = høyt, 1 = ved horisonten
    const s = (0.4 + (1 - low) * 0.55 + rnd() * 0.12) * sMul;
    const wC = 260 + rnd() * 200;
    const puffs: Puff[] = [{ cx: 0, cy: -26, rx: Math.round(wC * 0.62), ry: 62, shade: false, op: 0.55 }];
    for (let k = 0; k < 5; k++) {
      const ry = 20 + rnd() * 14;
      const cx = Math.round((k / 4 - 0.5) * wC * 0.8 + (rnd() - 0.5) * 30), cy = Math.round(6 + rnd() * 6);
      puffs.push({ cx, cy, rx: Math.round(ry * (2 + rnd())), ry: Math.round(ry), shade: true, op: 1 });
    }
    const n = 10 + Math.floor(rnd() * 6);
    for (let k = 0; k < n; k++) {
      const u = rnd() * 2 - 1, e = 1 - u * u;
      const ry = 22 + 42 * e * (0.6 + rnd() * 0.6);
      const cy = Math.round(-ry * 0.5 - e * 26 * rnd());
      puffs.push({ cx: Math.round(u * wC * 0.42), cy, rx: Math.round(ry * (1.25 + rnd() * 0.6)), ry: Math.round(ry), shade: false, op: 1 });
    }
    return { puffs, x, y, s, speed: 1.6 - 1.1 * low, rank: rnd(), op: 0, cv: null, key: '' };
  };
  rngSeed = 11;
  const clouds: Cloud[] = Array.from({ length: 12 }, (_, i) => cloud1((i / 12) * W * 1.15 - 80 + rnd() * 90, 90 + rnd() * 300));
  rngSeed = 23;
  clouds.push(...Array.from({ length: 12 }, (_, i) => cloud1(((i + 0.5) / 12) * W * 1.15 - 80 + rnd() * 90, 140 + rnd() * 270, 1.15)));
  // De fjerneste (tregeste, laveste) tegnes først.
  clouds.sort((a, b) => a.speed - b.speed);
  // cloudVel: enheter/s for den høyeste skyen; + mot høyre. Målene settes av draw() etter vind; overgangen er jevn (~1,5 s).
  let cloudVel = -8, cloudTarget = -8;

  // Måltilstand (satt av draw) og jevne verdier (cur) som sløyfen nærmer seg målet.
  const st = {
    ready: false,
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
    grass: {} as Record<(typeof GRASS_VARS)[number], RGB>,
    // Vind: styrke 0…1, gresssvaiing (grader, fortegn = retning), kjeglens hengende, retning og lengde.
    wind: 0.2, sway: 3, sag: 0, dir: 1, droop: 70, len: 1,
    // Regn-/tordenmørke (0…1) og tordenstyrke (0…1: hvor ofte det lyner).
    storm: 0, thunder: 0,
  };
  // Jevne verdier: CSS-overganger (~1,2 s for vind, 0,6 s for bildet) erstattes av eksponentiell tilnærming.
  const cur = { light: 1, night: 0, wind: 0.2, sway: 3, sag: 0, dir: 1, droop: 70, len: 1, storm: 0 };
  const SMOOTH = { light: 0.2, night: 0.2, wind: 0.35, sway: 0.35, sag: 0.35, dir: 0.3, droop: 0.3, len: 0.3, storm: 0.6 } as const;
  // Lyn: streker (brutt linje med grener) og glimt. Ikke oftere enn ca. 1 gang per 1,6 s (tryggere for lysfølsomme).
  type Bolt = { pts: [number, number][][]; age: number; life: number; flash: number };
  let bolts: Bolt[] = [], nextStrike = 2, flash = 0;
  const params = new URLSearchParams(location.search);
  /** For testing: ?vaer=regn | torden | sno erstatter været i landskapet (bare i landskapet). */
  const forced = params.get('vaer')?.replace('ø', 'o');
  const T = ui(langOf(location));
  // Animasjonstid (s) for hver bevegelse; farten avhenger av vinden som tidligere med updatePlaybackRate.
  const anim = { sway: 0, flap: 0, ripple: 0 };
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
  const load = (src?: string) => {
    if (!src || !showLand) return null;
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { landKey = ''; kick(); };
    im.src = src;
    return im;
  };
  const dayImg = load(root.dataset.day), nightImg = load(root.dataset.night);
  const imgHz = Number(root.dataset.hz) || HORIZON - IMG_Y;
  const landCv = document.createElement('canvas');
  const lc = landCv.getContext('2d')!;
  const hasFilter = typeof (lc as { filter?: unknown }).filter === 'string';
  let landKey = '';
  function landLayer() {
    if (!dayImg?.complete || !dayImg.naturalWidth) return null;
    const L = Math.round(cur.light * 50) / 50, N = Math.round(cur.night * 50) / 50;
    const nightOk = !!nightImg?.complete && !!nightImg.naturalWidth;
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


  function cloudSprite(c: Cloud) {
    const f = view.k * view.dpr * c.s * SPRITE_RES;
    const lit = st.cloudLit, sh = st.cloudShade;
    const key = `${f.toFixed(3)}|${lit.map(Math.round)}|${sh.map(Math.round)}`;
    if (c.cv && key === c.key) return c.cv;
    c.key = key;
    const cv = (c.cv ??= document.createElement('canvas'));
    cv.width = Math.ceil(CW * f); cv.height = Math.ceil(CH * f);
    const g = cv.getContext('2d')!;
    g.setTransform(f, 0, 0, f, -CX0 * f, -CY0 * f);
    for (const p of c.puffs) {
      g.save();
      g.translate(p.cx, p.cy); g.scale(p.rx, p.ry);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      if (p.shade) { gr.addColorStop(0, css(sh, 0.55)); gr.addColorStop(1, css(sh, 0)); }
      else { gr.addColorStop(0, css(lit, 0.62)); gr.addColorStop(0.5, css(lit, 0.34)); gr.addColorStop(1, css(lit, 0)); }
      g.globalAlpha = p.op;
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    return cv;
  }

  let particles: { x: number; y: number; v: number; l: number }[] = [];

  function render() {
    const { k, tx, ty, dpr, w, h } = view;
    if (!w) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    const X0 = -W, XW = 3 * W; // bredere enn rammen, slik at det aldri blir kant

    // Himmel.
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
    // I regn blir himmelen mørkere (jevnt, cur.storm).
    const dk = (c: RGB) => css(mixC(c, [c[0] * 0.45, c[1] * 0.48, c[2] * 0.55], cur.storm * 0.7));
    sky.addColorStop(0, dk(st.zenith)); sky.addColorStop(1, dk(st.horizon));
    ctx.fillStyle = sky;
    ctx.fillRect(X0, -1600, XW, H + 3000);

    // Stjerner.
    if (st.starsA > 0.003) {
      ctx.fillStyle = '#fff';
      for (const s of stars) {
        ctx.globalAlpha = st.starsA * s.o;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Glød ved horisonten rundt solen.
    if (st.glowA > 0.003) {
      const g = ctx.createRadialGradient(st.glowX, HORIZON, 0, st.glowX, HORIZON, 760);
      g.addColorStop(0, 'rgba(255,176,112,0.95)'); g.addColorStop(0.35, 'rgba(255,138,92,0.35)'); g.addColorStop(1, 'rgba(255,138,92,0)');
      ctx.globalAlpha = st.glowA;
      ctx.fillStyle = g;
      ctx.fillRect(X0, -1600, XW, H + 1600);
      ctx.globalAlpha = 1;
    }

    // Måne med fase.
    const m = st.moon;
    if (m.a > 0.003) {
      ctx.save();
      ctx.translate(m.x, m.y);
      const ma = m.a * (1 - 0.8 * cur.storm);
      ctx.globalAlpha = ma;
      halo(44, 0.5);
      ctx.globalAlpha = ma * 0.55;
      ctx.fillStyle = '#2b3450';
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = ma;
      if (m.lit) { ctx.fillStyle = '#f3efe0'; ctx.fill(m.lit); }
      ctx.restore();
    }

    // Sol.
    if (st.sun.a > 0.003) {
      ctx.save();
      ctx.translate(st.sun.x, st.sun.y);
      ctx.globalAlpha = st.sun.a * (1 - 0.8 * cur.storm);
      halo(120, 1);
      ctx.fillStyle = st.sun.color;
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Skyer.
    for (const c of clouds) {
      if (c.op < 0.003) continue;
      const cv = cloudSprite(c);
      ctx.globalAlpha = c.op;
      // I regn trekker skyene seg sammen: større og lavere (samme sprite, myk, så forstørrelsen synes ikke).
      const g = 1 + 0.45 * cur.storm, cy = c.y + cur.storm * 60;
      ctx.drawImage(cv, c.x + CX0 * c.s * g, cy + CY0 * c.s * g, CW * c.s * g, CH * c.s * g);
    }
    ctx.globalAlpha = 1;
    // Regnslør tynnere, slik at de sammentrukne skyene fortsatt ser ut som skyer og ikke ensartet grått.
    const veilA = st.veilA * (1 - 0.45 * cur.storm);
    if (veilA > 0.003) {
      ctx.globalAlpha = veilA;
      ctx.fillStyle = st.veil;
      ctx.fillRect(X0, -1600, XW, HORIZON + 1640);
      ctx.globalAlpha = 1;
    }

    // Lyn: streker bak byen (fra skyene til horisonten), himmelen glimter til.
    if (flash > 0.003) {
      ctx.globalAlpha = flash * 0.55;
      ctx.fillStyle = '#dfe6ff';
      ctx.fillRect(X0, -1600, XW, H + 1600);
      ctx.globalAlpha = 1;
    }
    for (const b of bolts) {
      const a = boltAlpha(b);
      if (a < 0.01) continue;
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      b.pts.forEach((line, j) => {
        const main = j === 0;
        ctx.beginPath();
        line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.globalAlpha = a * (main ? 0.35 : 0.2);
        ctx.strokeStyle = '#9fb6ff'; ctx.lineWidth = main ? 20 : 9;
        ctx.stroke();
        ctx.globalAlpha = a * (main ? 1 : 0.7);
        ctx.strokeStyle = '#f4f7ff'; ctx.lineWidth = main ? 4.5 : 2;
        ctx.stroke();
      });
      ctx.restore();
    }

    // Solbue (tekstene ved den er ekte tekst i SVG-laget over canvas).
    if (showLabels && st.arc.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,226,160,0.7)';
      ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.setLineDash([2, 12]);
      ctx.beginPath();
      // Overgang gjennom nord (x hopper over rammen) eller brudd (sola under horisonten): nytt segment.
      st.arc.forEach(([x, y], i) => (i && Math.abs(x - st.arc[i - 1]![0]) < W / 3 ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.restore();
    }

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

    // Nedbør: i skjermpiksler. Regn: skrå streker; snø: langsomme flak; sludd: halvparten av hver.
    const p = st.precip;
    if (p.n) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      while (particles.length < p.n) particles.push({ x: Math.random() * w, y: Math.random() * h, v: 0.7 + Math.random() * 0.6, l: 0.6 + Math.random() * 0.8 });
      if (particles.length > p.n) particles.length = p.n;
      const flake = (i: number) => p.kind === 'snow' || (p.kind === 'sleet' && i % 2 === 1);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      particles.forEach((q, i) => {
        if (!flake(i)) return;
        const r = 1.2 + q.l * 1.6;
        ctx.moveTo(q.x + r, q.y); ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
      });
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,220,240,0.55)'; ctx.lineWidth = 1.2; ctx.lineCap = 'butt';
      ctx.beginPath();
      particles.forEach((q, i) => {
        if (flake(i)) return;
        const len = 16 * q.l;
        ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + p.slant * len, q.y + len);
      });
      ctx.stroke();
    }
    // Forgrunn i rammeenheter: tåke, gress, dugg, vindpølse.
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    if (st.fog > 0.003) {
      const g = ctx.createLinearGradient(0, HORIZON - 160, 0, H);
      g.addColorStop(0, 'rgba(223,230,234,0)'); g.addColorStop(0.35, 'rgba(223,230,234,0.9)'); g.addColorStop(1, 'rgba(223,230,234,0.5)');
      ctx.globalAlpha = st.fog;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    if (showGrass) drawGrass();
    if (showLand) drawSock();
    // Glimtet lyser også opp bakken og forgrunnen, svakere.
    if (flash > 0.003) {
      ctx.globalAlpha = flash * 0.18;
      ctx.fillStyle = '#e6ecff';
      ctx.fillRect(-W, -1600, 3 * W, H + 3000);
      ctx.globalAlpha = 1;
    }
  }

  // Gressfarger: årstidsfargen blandet med den mørke etter lys (som CSS color-mix med --light).
  const DARK = { tip: [18, 26, 22], back: [10, 20, 17], mid: [12, 23, 19], front: [14, 26, 20], base: [5, 10, 8], head: [20, 20, 15] } as Record<(typeof GRASS_VARS)[number], RGB>;
  function drawGrass() {
    const L = cur.light, gc = (n: (typeof GRASS_VARS)[number]) => css(mixC(DARK[n], st.grass[n] ?? DARK[n], L));
    const tip = gc('tip'), base = gc('base'), head = gc('head');
    const lay = { back: gc('back'), mid: gc('mid'), front: gc('front') };
    const sw = cur.sway * Math.PI / 180;
    for (const b of grass.groups) {
      // skewX rundt bunnen av rammen (transform-origin 50% 100% i visningen): x += tan(a) · (y − bunn).
      const a = reduce ? 0 : sw * (0.3 + 0.7 * alt(anim.sway + b.i * 0.7, 4));
      const t = Math.tan(a);
      ctx.save();
      ctx.transform(1, 0, t, 1, -t * viewY1, 0);
      const g = ctx.createLinearGradient(0, b.top, 0, b.y0);
      g.addColorStop(0, tip); g.addColorStop(0.55, lay[b.layer]); g.addColorStop(1, base);
      ctx.globalAlpha = b.layer === 'back' ? 0.92 : 1;
      ctx.fillStyle = g;
      ctx.fill(b.d);
      ctx.globalAlpha = 1;
      if (b.stems) { ctx.strokeStyle = tip; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.stroke(b.stems); }
      if (b.seeds) { ctx.fillStyle = head; ctx.fill(b.seeds); }
      ctx.restore();
    }
    if (st.dew > 0.01) {
      ctx.save();
      ctx.globalAlpha = st.dew * 0.85;
      ctx.fillStyle = '#EAF6FF';
      ctx.shadowColor = 'rgba(255,255,255,0.8)';
      ctx.shadowBlur = 3 * view.k * view.dpr;
      ctx.fill(grass.dew);
      ctx.restore();
    }
  }

  function drawSock() {
    const L = cur.light, dim = 0.25 + 0.75 * L, mix = (a: string, b: string) => css(mixC(hex(b), hex(a), dim));
    ctx.save();
    ctx.translate(sockX, H - 470); ctx.scale(1.35, 1.35);
    // Stang.
    const pole = ctx.createLinearGradient(-4, 0, 4, 0);
    pole.addColorStop(0, '#6d747c'); pole.addColorStop(0.35, '#e9edf1'); pole.addColorStop(1, '#5a6068');
    ctx.globalAlpha = 0.45 + 0.55 * L;
    ctx.fillStyle = pole;
    ctx.beginPath(); ctx.roundRect(-4, -2, 8, 336, 3); ctx.fill();
    const top = ctx.createLinearGradient(-6, 0, 6, 0);
    top.addColorStop(0, '#6d747c'); top.addColorStop(0.35, '#e9edf1'); top.addColorStop(1, '#5a6068');
    ctx.fillStyle = top;
    ctx.beginPath(); ctx.roundRect(-6, -9, 12, 9, 2); ctx.fill();
    ctx.globalAlpha = 1;
    // Rør: retning, hengende, lengde; så svaier hele røret (flap) og hvert bånd bølger (ripple).
    ctx.save();
    ctx.scale(cur.dir, 1); ctx.rotate(cur.droop * Math.PI / 180); ctx.scale(cur.len, 1);
    const w = cur.wind, deg = Math.PI / 180;
    if (!reduce) ctx.rotate((-2.5 * w + 5 * w * alt(anim.flap, 1.3)) * deg);
    const r = SOCK_H0 / 2 + 1;
    ctx.beginPath(); ctx.ellipse(0, 0, 6.5, r, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#160a0b'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = mix('#b8bec5', '#2a2f35'); ctx.stroke();
    const red = mix('#D8352A', '#2a0d0d'), white = mix('#F3F0E8', '#3a3d44');
    ctx.save();
    sockSegs.forEach((sg, i) => {
      if (i) ctx.translate(SOCK_SEG, 0);
      if (reduce) ctx.rotate(cur.sag * deg);
      else {
        const p = alt(anim.ripple + i * 0.16, 0.7), amp = 1 + 3 * w;
        ctx.rotate((cur.sag - amp + 2 * amp * p) * deg);
        ctx.scale(1, 0.96 + 0.06 * p);
      }
      ctx.fillStyle = sg.red ? red : white;
      ctx.fill(sg.d);
      const sh = ctx.createLinearGradient(0, -sg.h / 2, 0, sg.h / 2);
      sh.addColorStop(0, 'rgba(255,255,255,0.05)'); sh.addColorStop(0.2, 'rgba(255,255,255,0.4)'); sh.addColorStop(0.42, 'rgba(255,255,255,0)');
      sh.addColorStop(0.75, 'rgba(0,0,0,0.22)'); sh.addColorStop(1, 'rgba(0,0,0,0.5)');
      ctx.fillStyle = sh;
      ctx.fill(sg.d);
      if (sg.hole) { ctx.globalAlpha = 0.75; ctx.fillStyle = '#1a0b0c'; ctx.fill(sg.hole); ctx.globalAlpha = 1; }
    });
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, 6.5, r, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = mix('#e3e7eb', '#3a3f46'); ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = mix('#9aa1a8', '#20252b'); ctx.fill();
    ctx.restore();
  }

  function halo(r: number, a: number) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(255,246,216,0.75)'); g.addColorStop(1, 'rgba(255,246,216,0)');
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * a;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = ga;
  }

  // Bevegelse: dt i sekunder. Farter som tidligere ved 60 bilder/s (regn 14 px/bilde osv.).
  function step(dt: number) {
    const f = dt * 60;
    cloudVel += (cloudTarget - cloudVel) * (1 - Math.exp(-dt / 1.5));
    if (Math.abs(cloudTarget - cloudVel) < 0.05) cloudVel = cloudTarget;
    for (const c of clouds) {
      c.x += cloudVel * c.speed * dt;
      if (c.x > W + EDGE) c.x -= LOOP; else if (c.x < -EDGE) c.x += LOOP;
      const target = c.rank < st.cloud * 1.05 ? 1 : 0;
      c.op = target > c.op ? Math.min(target, c.op + dt / 0.9) : Math.max(target, c.op - dt / 0.9);
    }
    for (const key of Object.keys(SMOOTH) as (keyof typeof SMOOTH)[]) {
      cur[key] += (st[key] - cur[key]) * (1 - Math.exp(-dt / SMOOTH[key]));
      if (Math.abs(st[key] - cur[key]) < 0.002) cur[key] = st[key];
    }
    // Bevegelsesfarter etter vind (tidligere updatePlaybackRate for CSS-animasjoner).
    const wn = cur.wind;
    anim.sway += dt * 4 / (5 - 3 * wn);
    anim.flap += dt * 1.3 / (1.8 - wn);
    anim.ripple += dt * 0.7 / (0.9 - 0.45 * wn);
    stepLightning(dt);
    const p = st.precip;
    if (!p.n) return;
    const { w, h } = view;
    particles.forEach((q, i) => {
      if (p.kind === 'snow' || (p.kind === 'sleet' && i % 2 === 1)) {
        q.y += (p.kind === 'sleet' ? 3 : 1.3) * q.v * f;
        q.x += (p.slant * 1.5 + Math.sin((q.y + q.l * 100) / 40) * 0.4) * f;
        if (q.y > h) { q.y = -6; q.x = Math.random() * w; }
      } else {
        q.y += 14 * q.v * f; q.x += p.slant * 14 * q.v * f;
        if (q.y > h) { q.y = -20; q.x = Math.random() * (w + 200) - 100; }
      }
    });
  }
  // Lynets lysstyrke over tid: 2–3 raske glimt, så dør det ut.
  function boltAlpha(b: Bolt) {
    const t = b.age;
    if (t < 0) return 0;
    const pulses = [[0, 0.07, 1], [0.12, 0.06, 0.6], [0.22, 0.12, 0.85]] as const;
    let a = 0;
    for (const [t0, d, k] of pulses.slice(0, b.flash > 0.7 ? 3 : 2)) if (t >= t0 && t < t0 + d) a = Math.max(a, k);
    return Math.max(a, t < b.life ? (1 - t / b.life) * 0.35 : 0);
  }
  function makeBolt(): Bolt {
    // Start i skyene i den synlige delen av rammen, slutt ved horisonten (bak byen).
    const x0 = viewX0 + (0.1 + Math.random() * 0.8) * (viewX1 - viewX0);
    const y0 = 120 + Math.random() * 160, y1 = HORIZON + 10 + Math.random() * 60;
    const line = (xa: number, ya: number, yb: number, jag: number, drift: number) => {
      const pts: [number, number][] = [[xa, ya]];
      let x = xa, y = ya;
      while (y < yb) {
        y += 14 + Math.random() * 26;
        x += (Math.random() - 0.5) * jag + drift;
        pts.push([x, Math.min(y, yb)]);
      }
      return pts;
    };
    const drift = (Math.random() - 0.5) * 10;
    const main = line(x0, y0, y1, 44, drift);
    const lines = [main];
    // Grener: fra den øvre delen av hovedstreken, kortere, mot sidene.
    const nb = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < nb; i++) {
      const [bx, by] = main[1 + Math.floor(Math.random() * Math.max(1, main.length * 0.6))]!;
      lines.push(line(bx, by, by + 60 + Math.random() * 140, 36, (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 10)));
    }
    return { pts: lines, age: 0, life: 0.5 + Math.random() * 0.3, flash: Math.random() };
  }
  function stepLightning(dt: number) {
    for (const b of bolts) b.age += dt;
    bolts = bolts.filter((b) => b.age < b.life);
    // Glimtet følger den lyseste streken og dør selv raskt.
    const target = bolts.reduce((m, b) => Math.max(m, boltAlpha(b) * (0.5 + 0.5 * b.flash)), 0);
    flash = Math.max(target, flash * Math.exp(-dt / 0.08));
    if (st.thunder <= 0 || reduce) { nextStrike = 1 + Math.random() * 2; return; }
    nextStrike -= dt;
    if (nextStrike <= 0) {
      bolts.push(makeBolt());
      // I kraftig uvær hvert ~2–5 s, i svakt sjeldnere (opptil ~20 s); aldri oftere enn 1,6 s.
      nextStrike = Math.max(1.6, (2 + Math.random() * 3) / (0.25 + 0.75 * st.thunder));
    }
  }
  const busy = () => showGrass || showLand || st.precip.n > 0 || st.thunder > 0 || bolts.length > 0 || flash > 0.003
    || clouds.some((c) => c.op > 0.003 || (c.rank < st.cloud * 1.05)) || cloudVel !== cloudTarget
    || (Object.keys(SMOOTH) as (keyof typeof SMOOTH)[]).some((k) => cur[k] !== st[k]);
  function settle() {
    cloudVel = cloudTarget;
    for (const c of clouds) c.op = c.rank < st.cloud * 1.05 ? 1 : 0;
    for (const key of Object.keys(SMOOTH) as (keyof typeof SMOOTH)[]) cur[key] = st[key];
  }

  // Én sløyfe i skjermens bildefrekvens. For eksperiment begrenser ?fps=30 den.
  let raf = 0, last = 0;
  const cap = Number(new URLSearchParams(location.search).get('fps')) || 0;
  const MIN_DT = cap ? 1000 / cap - 3 : 0;
  function loop(now: number) {
    raf = 0;
    if (last && MIN_DT && now - last < MIN_DT) { raf = requestAnimationFrame(loop); return; }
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
  return function draw(s: Scene) {
    const t = s.t.valueOf();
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
      const m0 = osloMidnight(t);
      let maxAlt = 5;
      for (let x = m0; x < m0 + 24 * 3600e3; x += 20 * 60e3) maxAlt = Math.max(maxAlt, sunPosition(new Date(x), s.lat, s.lon).alt);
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
    const mid = osloMidnight(t);
    const sAlt = (x: number) => sunPosition(new Date(x), s.lat, s.lon).alt + 0.833;
    const sTimes = crossings(sAlt, mid);
    st.arc = []; st.rise = st.set = st.polar = null;
    // Bue: alle timer av døgnet da sola er over horisonten (også i nord: midnattssol, overgangsdager med bare
    // oppgang eller nedgang). I polarnatt (mørketid) finnes ingen bue. Når sola går gjennom nord hopper x (draw deler den).
    const end = mid + 24 * 3600e3;
    for (let x = mid; x <= end; x += 10 * 60e3) {
      const p = sunPosition(new Date(x), s.lat, s.lon);
      if (p.alt + 0.833 < 0) continue;
      const q = pl(p.az, Math.max(0, p.alt));
      st.arc.push([q.x, q.y]);
    }
    if (sTimes.rise) st.rise = label(pl(sunPosition(new Date(sTimes.rise), s.lat, s.lon).az, 0).x, hhmm(new Date(sTimes.rise)), bandY);
    if (sTimes.set) st.set = label(pl(sunPosition(new Date(sTimes.set), s.lat, s.lon).az, 0).x, hhmm(new Date(sTimes.set)), bandY);
    if (!sTimes.rise && !sTimes.set) st.polar = label(W / 2, st.arc.length ? T.midnightSunH : T.polarNightH, bandY);

    // Sol.
    const sunUp = sun.alt > -1 && sp.visible;
    st.sun = { x: sp.x, y: sp.y, a: sunUp ? Math.max(0.15, 1 - cloud * 0.75) : 0, color: css(sunColor(sun.alt) as RGB) };
    const uv = h?.uv;
    st.uv = uv != null ? `UV ${num(uv)}` : '';
    st.uvA = sunUp && uv != null ? 1 : 0;

    // Måne med fase (den opplyste siden mot høyre når den vokser).
    const mp = pl(moon.az, moon.alt);
    const r = 26, k = Math.cos(moon.phase * 2 * Math.PI), waxing = moon.phase < 0.5;
    // Opplyst side: halvbue + terminator (ellipse med rx = r*|k|).
    const side = waxing ? 1 : 0;
    const mAlt = (x: number) => moonPosition(new Date(x), s.lat, s.lon).alt;
    const mt = crossings(mAlt, mid, 24);
    st.moon = {
      x: mp.x, y: mp.y,
      a: moon.alt > -1 && mp.visible ? (1 - cloud * 0.7) * (sun.alt > 5 ? 0.55 : 1) : 0,
      lit: new Path2D(`M0 ${-r}A${r} ${r} 0 0 ${side} 0 ${r}A${(r * Math.abs(k)).toFixed(1)} ${r} 0 0 ${k > 0 ? 1 - side : side} 0 ${-r}Z`),
      times: `${mt.rise ? '↑ ' + hhmm(new Date(mt.rise)) : ''}${mt.rise && mt.set ? '  ' : ''}${mt.set ? '↓ ' + hhmm(new Date(mt.set)) : ''}`,
    };

    // Skyer: så mange som skydekket tilsier; farge fra himmelen.
    // Om dagen nesten hvite, i skumringen farget fra horisonten, om natten bare litt lysere enn himmelen.
    const light = clamp01((sun.alt + 4) / 14);
    const dayC: RGB = [238 - cloud * 50, 240 - cloud * 48, 244 - cloud * 44];
    const nightC: RGB = overcast(horizon, 0.3).map((v) => Math.min(255, v * 1.35 + 14)) as RGB;
    const dusk = Math.max(0, 1 - Math.abs(sun.alt - 1) / 7) * (1 - cloud * 0.5);
    const litC = mixC(mixC(nightC, dayC, light), [250, 170, 130], dusk * 0.45);
    st.cloud = cloud;
    st.cloudLit = litC;
    st.cloudShade = mixC(litC, [70, 80, 96], 0.35 + cloud * 0.25);
    st.veilA = cloud > 0.75 ? (cloud - 0.75) * 2.2 : 0;
    st.veil = css(litC);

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
    const mm = h?.precip ?? 0;
    const kind: Kind = !mm && !/rain|snow|sleet/.test(sym) ? 'none' : /snow/.test(sym) ? 'snow' : /sleet/.test(sym) ? 'sleet' : 'rain';
    const n = kind === 'none' ? 0 : Math.round(Math.min(700, (kind === 'rain' ? 60 : 90) + mm * (kind === 'rain' ? 140 : 160)));
    st.precip = { kind, n, slant: Math.max(-0.8, Math.min(0.8, sx * v * 0.06)) };

    // Tåke.
    st.fog = (Math.min(0.85, (h?.fog ?? 0) / 100 * 1.4 + (sym.startsWith('fog') ? 0.4 : 0)));

    // Dag-/nattbilde.
    st.night = clamp01((-sun.alt + 1) / 8);

    // Dugg eller rim: høy luftfuktighet og temperatur nær duggpunktet.
    const spread = h && h.dew != null ? h.temp - h.dew : 9;
    const wet = h ? clamp01((h.hum - 70) / 25) * clamp01((4 - spread) / 3) : 0;
    st.dew = wet;
    setGrass(s.t, !!h && h.temp <= 0.5);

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

  // Gressfarge etter dag i året: jevnt mellom referansepunktene (vinter → vår → sommer → høst).
  function setGrass(t: Date, frost: boolean) {
    const doy = (t.valueOf() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5;
    let k = GRASS.length - 1; // før første punkt: fortsetter fra fjorårets siste segment
    for (let j = 0; j < GRASS.length; j++) if (GRASS[j]![0] <= doy) k = j;
    const [d0, c0] = GRASS[k]!, [d1, c1] = GRASS[(k + 1) % GRASS.length]!;
    const f = (((doy - d0) % 365 + 365) % 365) / (((d1 - d0) % 365 + 365) % 365 || 365);
    const key = `${k}|${Math.round(f * 50)}|${frost}`;
    if (key === grassKey) return;
    grassKey = key;
    GRASS_VARS.forEach((name, i) => {
      let c = c0[i]!.map((v, j) => v + (c1[i]![j]! - v) * f) as RGB;
      if (frost && name !== 'base') c = c.map((v, j) => v + ([200, 208, 210][j]! - v) * (name === 'tip' ? 0.7 : 0.5)) as RGB;
      st.grass[name] = c;
    });
  }

  function label(x: number, time: string, y: number | null) {
    return { x: Math.max(viewX0 + 90, Math.min(viewX1 - 90, x)), y: y != null ? y - 70 : HORIZON - 130, time };
  }
}

// Skyer: myke dotter som sprites, antall etter skydekket, farge fra himmelen, fart etter vinden.
import { css, overcast, type RGB } from '../sky/colors';
import { W } from './frame';
import { clamp01, mixC, seeded } from './util';

// Skytegningens grenser (lokalt, før skalering): dottene rekker til ca. ±330 og -135…+50.
const CX0 = -340, CY0 = -150, CW = 680, CH = 220;
const EDGE = 420, LOOP = W + 2 * EDGE;
/** Skysprite-oppløsning mot skjermen: de er myke, så halv oppløsning ser lik ut. */
const SPRITE_RES = 0.5;
type Puff = { cx: number; cy: number; rx: number; ry: number; shade: boolean; op: number };
export type Cloud = { puffs: Puff[]; x: number; y: number; s: number; speed: number; rank: number; op: number; cv: HTMLCanvasElement | null; key: string };

// Skyer: myke, gjennomsiktige dotter (radiale gradienter, uten kontur) og mørkere underside, disige, ikke tegnet.
// Perspektiv: de laveste er lenger unna, mindre og tregere; de høyeste nærmere, større og raskere.
// Hver sky er en sprite (offscreen-canvas) som tegnes på nytt bare når farge eller skala endres.
// Antall skyer følger skydekket: hver har en rank (0…1), og de med rank < skydekke vises. De første 12 er
// de tidligste; ytterligere 12 fyller himmelen når skydekket er stort (vekselvis mellom de første, litt lavere).
export function makeClouds(): Cloud[] {
  let rnd = seeded(11);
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
  const clouds: Cloud[] = Array.from({ length: 12 }, (_, i) => cloud1((i / 12) * W * 1.15 - 80 + rnd() * 90, 90 + rnd() * 300));
  rnd = seeded(23);
  clouds.push(...Array.from({ length: 12 }, (_, i) => cloud1(((i + 0.5) / 12) * W * 1.15 - 80 + rnd() * 90, 140 + rnd() * 270, 1.15)));
  // De fjerneste (tregeste, laveste) tegnes først.
  clouds.sort((a, b) => a.speed - b.speed);
  return clouds;
}

/** Synlig ved skydekket `cover` (0…1). */
export const shown = (c: Cloud, cover: number) => c.rank < cover * 1.05;

/** `vel`: enheter/s for den høyeste skyen; skyene vises og forsvinner gradvis (0,9 s). */
export function stepClouds(clouds: Cloud[], vel: number, cover: number, dt: number) {
  for (const c of clouds) {
    c.x += vel * c.speed * dt;
    if (c.x > W + EDGE) c.x -= LOOP; else if (c.x < -EDGE) c.x += LOOP;
    const target = shown(c, cover) ? 1 : 0;
    c.op = target > c.op ? Math.min(target, c.op + dt / 0.9) : Math.max(target, c.op - dt / 0.9);
  }
}

/** `scale`: skjermpiksler per viewBox-enhet (k · dpr). */
function cloudSprite(c: Cloud, scale: number, lit: RGB, sh: RGB) {
  const f = scale * c.s * SPRITE_RES;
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

export function drawClouds(ctx: CanvasRenderingContext2D, clouds: Cloud[], scale: number, lit: RGB, shade: RGB, storm: number) {
  for (const c of clouds) {
    if (c.op < 0.003) continue;
    const cv = cloudSprite(c, scale, lit, shade);
    ctx.globalAlpha = c.op;
    // I regn trekker skyene seg sammen: større og lavere (samme sprite, myk, så forstørrelsen synes ikke).
    const g = 1 + 0.45 * storm, cy = c.y + storm * 60;
    ctx.drawImage(cv, c.x + CX0 * c.s * g, cy + CY0 * c.s * g, CW * c.s * g, CH * c.s * g);
  }
  ctx.globalAlpha = 1;
}

// Skyer: så mange som skydekket tilsier; farge fra himmelen.
// Om dagen nesten hvite, i skumringen farget fra horisonten, om natten bare litt lysere enn himmelen.
export function cloudColors(sunAlt: number, cloud: number, horizon: RGB) {
  const light = clamp01((sunAlt + 4) / 14);
  const dayC: RGB = [238 - cloud * 50, 240 - cloud * 48, 244 - cloud * 44];
  const nightC: RGB = overcast(horizon, 0.3).map((v) => Math.min(255, v * 1.35 + 14)) as RGB;
  const dusk = Math.max(0, 1 - Math.abs(sunAlt - 1) / 7) * (1 - cloud * 0.5);
  const lit = mixC(mixC(nightC, dayC, light), [250, 170, 130], dusk * 0.45);
  return { lit, shade: mixC(lit, [70, 80, 96], 0.35 + cloud * 0.25) };
}

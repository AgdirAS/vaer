// Gress i forgrunnen: strå i tre dybdelag, årstidsfarger, dugg eller rim.
import { css, type RGB } from '../sky/colors';
import { H, W } from './frame';
import { alt, hex, mixC, seeded } from './util';

// [dag i året, [fjern, midtre, fremre, tupper, bunn, frø]]
export const GRASS_VARS = ['back', 'mid', 'front', 'tip', 'base', 'head'] as const;
type GrassVar = (typeof GRASS_VARS)[number];
export type GrassColors = Record<GrassVar, RGB>;
const GRASS: [number, RGB[]][] = ([
  [15, ['#4a4a3c', '#6e6652', '#8d8166', '#b9ae92', '#26261e', '#a39478']], // vinter: tørt, blekt
  [95, ['#3f4628', '#5c6034', '#7a7842', '#a6a262', '#24281a', '#8c8258']], // tidlig vår: brunt med grønt
  [140, ['#2c5420', '#3b742a', '#579636', '#9cc85a', '#18301a', '#a6b46a']], // mai: friskt grønt
  [195, ['#2b5020', '#3a6a26', '#517c2c', '#8eaa48', '#1a2e16', '#c0ae6c']], // sommer
  [238, ['#3e5024', '#62702e', '#8c8a38', '#c4b458', '#262c16', '#c8a860']], // sensommer: gulner
  [283, ['#4a4422', '#7a6a2c', '#a68a3c', '#d0b066', '#2c2a16', '#b08650']], // høst: gulbrunt
  [330, ['#443c22', '#6e5c2e', '#987c3c', '#c4a262', '#28241a', '#9c7a50']], // sen høst
] as [number, string[]][]).map(([d, cs]) => [d, cs.map(hex)]);

// Gress: strå i tre dybdelag (fjernt: tett, kort, mørkt; midtre; fremre: langt, bredt, med frøhoder),
// 4 grupper per lag som svaier med egen fase. Deterministiske "tilfeldige" tall slik at gresset alltid er likt.
type Blades = { d: Path2D; stems: Path2D | null; seeds: Path2D | null; top: number; y0: number; layer: 'back' | 'mid' | 'front'; i: number };
export type Grass = { groups: Blades[]; dew: Path2D };
export function makeGrass(): Grass {
  const rnd = seeded(5);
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

// Gressfarge etter dag i året: jevnt mellom referansepunktene (vinter → vår → sommer → høst).
// Skriver fargene i `out` og gir nøkkelen tilbake; er nøkkelen lik `lastKey`, endres ingenting.
export function setGrassColors(out: Partial<GrassColors>, t: Date, frost: boolean, lastKey: string) {
  const doy = (t.valueOf() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5;
  let k = GRASS.length - 1; // før første punkt: fortsetter fra fjorårets siste segment
  for (let j = 0; j < GRASS.length; j++) if (GRASS[j]![0] <= doy) k = j;
  const [d0, c0] = GRASS[k]!, [d1, c1] = GRASS[(k + 1) % GRASS.length]!;
  const f = (((doy - d0) % 365 + 365) % 365) / (((d1 - d0) % 365 + 365) % 365 || 365);
  const key = `${k}|${Math.round(f * 50)}|${frost}`;
  if (key === lastKey) return key;
  GRASS_VARS.forEach((name, i) => {
    let c = c0[i]!.map((v, j) => v + (c1[i]![j]! - v) * f) as RGB;
    if (frost && name !== 'base') c = c.map((v, j) => v + ([200, 208, 210][j]! - v) * (name === 'tip' ? 0.7 : 0.5)) as RGB;
    out[name] = c;
  });
  return key;
}

// Gressfarger: årstidsfargen blandet med den mørke etter lys (som CSS color-mix med --light).
const DARK = { tip: [18, 26, 22], back: [10, 20, 17], mid: [12, 23, 19], front: [14, 26, 20], base: [5, 10, 8], head: [20, 20, 15] } as GrassColors;
/** `phase`: svaiingens animasjonstid (s), null uten bevegelse; `bottom`: rammens synlige bunn (viewBox-enheter). */
export function drawGrass(ctx: CanvasRenderingContext2D, grass: Grass, colors: Partial<GrassColors>, o: { light: number; sway: number; phase: number | null; bottom: number; dew: number; blur: number }) {
  const L = o.light, gc = (n: GrassVar) => css(mixC(DARK[n], colors[n] ?? DARK[n], L));
  const tip = gc('tip'), base = gc('base'), head = gc('head');
  const lay = { back: gc('back'), mid: gc('mid'), front: gc('front') };
  const sw = o.sway * Math.PI / 180;
  for (const b of grass.groups) {
    // skewX rundt bunnen av rammen (transform-origin 50% 100% i visningen): x += tan(a) · (y − bunn).
    const a = o.phase == null ? 0 : sw * (0.3 + 0.7 * alt(o.phase + b.i * 0.7, 4));
    const t = Math.tan(a);
    ctx.save();
    ctx.transform(1, 0, t, 1, -t * o.bottom, 0);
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
  if (o.dew > 0.01) {
    ctx.save();
    ctx.globalAlpha = o.dew * 0.85;
    ctx.fillStyle = '#EAF6FF';
    ctx.shadowColor = 'rgba(255,255,255,0.8)';
    ctx.shadowBlur = o.blur;
    ctx.fill(grass.dew);
    ctx.restore();
  }
}

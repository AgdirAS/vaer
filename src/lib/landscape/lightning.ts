// Lyn: streker (brutt linje med grener) og glimt. Ikke oftere enn ca. 1 gang per 1,6 s (tryggere for lysfølsomme).
import { H, HORIZON } from './frame';

type Bolt = { pts: [number, number][][]; age: number; life: number; flash: number };
export type Lightning = { bolts: Bolt[]; nextStrike: number; flash: number };
export const makeLightning = (): Lightning => ({ bolts: [], nextStrike: 2, flash: 0 });

// Lynets lysstyrke over tid: 2–3 raske glimt, så dør det ut.
function boltAlpha(b: Bolt) {
  const t = b.age;
  if (t < 0) return 0;
  const pulses = [[0, 0.07, 1], [0.12, 0.06, 0.6], [0.22, 0.12, 0.85]] as const;
  let a = 0;
  for (const [t0, d, k] of pulses.slice(0, b.flash > 0.7 ? 3 : 2)) if (t >= t0 && t < t0 + d) a = Math.max(a, k);
  return Math.max(a, t < b.life ? (1 - t / b.life) * 0.35 : 0);
}

/** `viewX0`, `viewX1`: synlig del av rammen (viewBox-enheter). */
function makeBolt(viewX0: number, viewX1: number): Bolt {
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

/** `thunder`: tordenstyrke 0…1 (hvor ofte det lyner); `reduce`: ingen nye lyn. */
export function stepLightning(l: Lightning, dt: number, thunder: number, reduce: boolean, viewX0: number, viewX1: number) {
  for (const b of l.bolts) b.age += dt;
  l.bolts = l.bolts.filter((b) => b.age < b.life);
  // Glimtet følger den lyseste streken og dør selv raskt.
  const target = l.bolts.reduce((m, b) => Math.max(m, boltAlpha(b) * (0.5 + 0.5 * b.flash)), 0);
  l.flash = Math.max(target, l.flash * Math.exp(-dt / 0.08));
  if (thunder <= 0 || reduce) { l.nextStrike = 1 + Math.random() * 2; return; }
  l.nextStrike -= dt;
  if (l.nextStrike <= 0) {
    l.bolts.push(makeBolt(viewX0, viewX1));
    // I kraftig uvær hvert ~2–5 s, i svakt sjeldnere (opptil ~20 s); aldri oftere enn 1,6 s.
    l.nextStrike = Math.max(1.6, (2 + Math.random() * 3) / (0.25 + 0.75 * thunder));
  }
}

// Lyn: streker bak byen (fra skyene til horisonten), himmelen glimter til. `X0`, `XW`: bredere enn rammen.
export function drawLightning(ctx: CanvasRenderingContext2D, l: Lightning, X0: number, XW: number) {
  if (l.flash > 0.003) {
    ctx.globalAlpha = l.flash * 0.55;
    ctx.fillStyle = '#dfe6ff';
    ctx.fillRect(X0, -1600, XW, H + 1600);
    ctx.globalAlpha = 1;
  }
  for (const b of l.bolts) {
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
}

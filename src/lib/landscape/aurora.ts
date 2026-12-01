// Nordlys over himmelen: noen grønne bånd (fiolett mot toppen) av smale loddrette søyler, som bølger og pulserer sakte.
// Hver søyle har egen høyde og styrke fra langsomme sinusbølger, så båndene blir flekkete gardiner med stråler, ikke flate
// flater. Tegnes etter stjernene og før skyene (skyer dekker nordlyset). Styrken (0…1) kommer fra src/lib/aurora.ts
// ganget med mørket og skydekket i draw(); her bare tegningen. Tegnes i et lite lerret (1/6 oppløsning) som skaleres opp:
// det gjør søylene myke uten blur-filter, og det er billig (én gradient per bånd, fillRect per søyle).
import { HORIZON } from './frame';
import { seeded } from './util';

type Band = { y: number; h: number; amp: number; f: number; phase: number; speed: number; rays: number[] };

/** Oppløsningen i det lille lerretet (verdenspiksler per lerretspiksel) og høyden det dekker over/under horisonten. */
const S = 6, ABOVE = 560, BELOW = 40;
let off: HTMLCanvasElement | null = null;

/** Faste bånd (samme hver gang): høyde over horisonten, tykkelse, bølge og strålenes høyde. */
export function makeAurora(): Band[] {
  const rnd = seeded(17);
  return [0, 1, 2].map((i) => ({
    y: HORIZON - 110 - i * 60 - rnd() * 25,
    h: 150 + rnd() * 110,
    amp: 22 + rnd() * 26,
    f: 0.0021 + rnd() * 0.0016,
    phase: rnd() * Math.PI * 2,
    speed: 0.05 + rnd() * 0.07,
    rays: Array.from({ length: 512 }, () => 0.55 + rnd() * 0.45),
  }));
}

/** `a`: synlighet 0…1; `time`: sekunder (bølge og puls); `X0`, `XW`: bredere enn rammen. */
export function drawAurora(ctx: CanvasRenderingContext2D, bands: Band[], a: number, time: number, X0: number, XW: number) {
  if (a < 0.01) return;
  const Y0 = HORIZON - ABOVE, ow = Math.ceil(XW / S), oh = Math.ceil((ABOVE + BELOW) / S);
  off ??= document.createElement('canvas');
  if (off.width !== ow || off.height !== oh) { off.width = ow; off.height = oh; }
  const c = off.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, ow, oh);
  // Samme koordinater som landskapet (verdenspiksler), bare nedskalert.
  c.setTransform(1 / S, 0, 0, 1 / S, -X0 / S, -Y0 / S);
  c.globalCompositeOperation = 'lighter';
  bands.forEach((b, i) => {
    const w = a * (1 - i * 0.25);
    const top = b.y - b.h - b.amp;
    const g = c.createLinearGradient(0, top, 0, b.y + b.amp * 0.6);
    g.addColorStop(0, 'rgba(150, 90, 220, 0)');
    g.addColorStop(0.3, 'rgba(120, 110, 225, 0.35)');
    g.addColorStop(0.75, 'rgba(80, 240, 165, 1)');
    g.addColorStop(1, 'rgba(90, 255, 170, 0)');
    c.fillStyle = g;
    const t = time * b.speed;
    for (let k = 0, x = X0; x < X0 + XW; k++, x += S) {
      const base = b.y + Math.sin(x * b.f + b.phase + t) * b.amp + Math.sin(x * b.f * 2.7 + t * 1.6) * b.amp * 0.3;
      // Flekker: to langsomme bølger ganget sammen, kvadrert, så det blir lyse partier og nesten tomme mellomrom.
      const patch = (0.5 + 0.5 * Math.sin(x * 0.0037 + b.phase + t * 1.3)) * (0.55 + 0.45 * Math.sin(x * 0.011 - t * 2.1 + i));
      const ray = b.rays[k % b.rays.length]!;
      const hh = b.h * ray * (0.55 + 0.45 * patch);
      c.globalAlpha = Math.min(1, 0.75 * w * patch * patch * (0.6 + 0.4 * ray));
      if (c.globalAlpha < 0.004) continue;
      c.fillRect(x, base - hh, S, hh + b.amp * 0.6);
    }
  });
  c.globalAlpha = 1;
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, X0, Y0, ow * S, oh * S);
  ctx.globalCompositeOperation = prev;
}

// Nedbør i skjermpiksler. Regn: skrå streker; snø: langsomme flak; sludd: halvparten av hver.
import type { Hour } from '../weather';

export type Kind = 'none' | 'rain' | 'snow' | 'sleet';
export type Precip = { kind: Kind; n: number; slant: number };
export type Particle = { x: number; y: number; v: number; l: number };

/** Type, antall partikler og helning etter timen; `sx`: vindens sidekomponent (+1 mot høyre), `v`: vindstyrke (m/s). */
export function precipFor(h: Hour | null, sym: string, sx: number, v: number): Precip {
  const mm = h?.precip ?? 0;
  const kind: Kind = !mm && !/rain|snow|sleet/.test(sym) ? 'none' : /snow/.test(sym) ? 'snow' : /sleet/.test(sym) ? 'sleet' : 'rain';
  const n = kind === 'none' ? 0 : Math.round(Math.min(700, (kind === 'rain' ? 60 : 90) + mm * (kind === 'rain' ? 140 : 160)));
  return { kind, n, slant: Math.max(-0.8, Math.min(0.8, sx * v * 0.06)) };
}

const isFlake = (p: Precip, i: number) => p.kind === 'snow' || (p.kind === 'sleet' && i % 2 === 1);

/** Bevegelse: `f` er antall bilder ved 60 bilder/s (regn 14 px/bilde osv.); `w`, `h`: rammen i CSS-piksler. */
export function stepPrecip(particles: Particle[], p: Precip, f: number, w: number, h: number) {
  particles.forEach((q, i) => {
    if (isFlake(p, i)) {
      q.y += (p.kind === 'sleet' ? 3 : 1.3) * q.v * f;
      q.x += (p.slant * 1.5 + Math.sin((q.y + q.l * 100) / 40) * 0.4) * f;
      if (q.y > h) { q.y = -6; q.x = Math.random() * w; }
    } else {
      q.y += 14 * q.v * f; q.x += p.slant * 14 * q.v * f;
      if (q.y > h) { q.y = -20; q.x = Math.random() * (w + 200) - 100; }
    }
  });
}

/** Tegner i skjermpiksler (transformen settes av den som kaller); fyller opp eller kutter partiklene til p.n. */
export function drawPrecip(ctx: CanvasRenderingContext2D, particles: Particle[], p: Precip, w: number, h: number) {
  while (particles.length < p.n) particles.push({ x: Math.random() * w, y: Math.random() * h, v: 0.7 + Math.random() * 0.6, l: 0.6 + Math.random() * 0.8 });
  if (particles.length > p.n) particles.length = p.n;
  const flake = (i: number) => isFlake(p, i);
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

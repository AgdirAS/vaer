// Tåke: et lyst slør fra litt over horisonten og ned over forgrunnen.
import type { Hour } from '../weather';
import { H, HORIZON, W } from './frame';

/** Tåkens styrke (0…0,85) etter met.no-tåke (%) og symbol. */
export const fogAmount = (h: Hour | null, sym: string) => (Math.min(0.85, (h?.fog ?? 0) / 100 * 1.4 + (sym.startsWith('fog') ? 0.4 : 0)));

export function drawFog(ctx: CanvasRenderingContext2D, fog: number) {
  const g = ctx.createLinearGradient(0, HORIZON - 160, 0, H);
  g.addColorStop(0, 'rgba(223,230,234,0)'); g.addColorStop(0.35, 'rgba(223,230,234,0.9)'); g.addColorStop(1, 'rgba(223,230,234,0.5)');
  ctx.globalAlpha = fog;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

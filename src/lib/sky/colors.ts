// Himmelfarger etter solhøyde. Nøkkelpunktene følger omtrent skumringsfasene:
// astronomisk (-18°), nautisk (-12°), sivil (-6°), "blåtimen", soloppgang/-nedgang, "gylne time", dag.

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;

// [solhøyde, senit, horisont]
const stops: [number, RGB, RGB][] = [
  [-18, hex('#04080f'), hex('#0a1322')],
  [-12, hex('#07112a'), hex('#18264a')],
  [-6, hex('#13254f'), hex('#3d4776')],
  [-3, hex('#1d376b'), hex('#8a6b88')],
  [0, hex('#2f5189'), hex('#d99a7c')],
  [4, hex('#3f6ba8'), hex('#eec39b')],
  [10, hex('#4f84c4'), hex('#c9dbe9')],
  [30, hex('#3d7bcb'), hex('#a9cbec')],
];

const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as RGB;
export const css = (c: RGB, a = 1) => `rgba(${c.map((v) => Math.round(v)).join(',')},${a})`;

export function skyColors(alt: number): { zenith: RGB; horizon: RGB } {
  if (alt <= stops[0][0]) return { zenith: stops[0][1], horizon: stops[0][2] };
  for (let i = 1; i < stops.length; i++) {
    const [a1, z1, h1] = stops[i];
    if (alt <= a1) {
      const [a0, z0, h0] = stops[i - 1];
      const t = (alt - a0) / (a1 - a0);
      return { zenith: mix(z0, z1, t), horizon: mix(h0, h1, t) };
    }
  }
  const last = stops[stops.length - 1];
  return { zenith: last[1], horizon: last[2] };
}

/** Skyet: fargene grå og mørkere. */
export function overcast(c: RGB, cloud: number): RGB {
  const grey = (c[0] + c[1] + c[2]) / 3;
  return mix(c, [grey * 0.92, grey * 0.94, grey * 0.98], Math.min(1, cloud) * 0.75);
}

/** Solglansens styrke ved horisonten (0..1): størst rundt soloppgang/-nedgang. */
export function glowStrength(alt: number) {
  if (alt < -12 || alt > 20) return 0;
  return alt < 0 ? Math.pow((alt + 12) / 12, 1.6) : Math.pow(1 - alt / 20, 1.3);
}

/** Stjernesynlighet (0..1). */
export const starVisibility = (alt: number) => Math.max(0, Math.min(1, (-alt - 7) / 8));

/** Solskivens farge: ved horisonten oransje, høyere nesten hvit. */
export function sunColor(alt: number): RGB {
  return mix(hex('#ff8a3c'), hex('#fff6dc'), Math.max(0, Math.min(1, alt / 12)));
}

export type { RGB };

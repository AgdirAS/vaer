// Himmel, stjerner, sol, måne og solbue: tegning og utregning fra sol- og måneposisjon.
import { sunPosition, type Moon } from '../sky/astro';
import { css, type RGB } from '../sky/colors';
import { hhmm } from '../sky/time';
import { H, HORIZON, W, type Place } from './frame';
import { mixC, seeded } from './util';

type Star = { x: number; y: number; r: number; o: number };
// Stjerner (deterministiske, de samme hver gang).
export function makeStars(): Star[] {
  const r2 = seeded(9);
  return Array.from({ length: 200 }, () => ({ x: r2() * W, y: -900 + r2() * (HORIZON + 860), r: 0.6 + r2() * 1.4, o: 0.35 + r2() * 0.65 }));
}

/** Solens stilling gjennom Oslo-døgnet [mid, end] i 10-minuttersteg (regnes én gang per dag, se dayAstro i index.ts). */
export function sunPath(lat: number, lon: number, mid: number, end: number): { az: number; alt: number }[] {
  const out: { az: number; alt: number }[] = [];
  for (let x = mid; x <= end; x += 10 * 60e3) { const p = sunPosition(new Date(x), lat, lon); out.push({ az: p.az, alt: p.alt }); }
  return out;
}

/** Bue for i dag: alle punkter av døgnet da sola er over horisonten (også i nord: midnattssol, overgangsdager med bare
 *  oppgang eller nedgang). I polarnatt (mørketid) finnes ingen bue. Når sola går gjennom nord hopper x (draw deler den). */
export function sunArc(path: { az: number; alt: number }[], pl: Place): [number, number][] {
  return path.filter((p) => p.alt + 0.833 >= 0).map((p) => { const q = pl(p.az, Math.max(0, p.alt)); return [q.x, q.y] as [number, number]; });
}

// Måne med fase (den opplyste siden mot høyre når den vokser).
/** `mt`: månens opp- og nedgang i dag (UTC ms), regnet én gang per dag. */
export function moonState(moon: Moon, mp: ReturnType<Place>, cloud: number, sunAlt: number, mt: { rise: number | null; set: number | null }) {
  const r = 26, k = Math.cos(moon.phase * 2 * Math.PI), waxing = moon.phase < 0.5;
  // Opplyst side: halvbue + terminator (ellipse med rx = r*|k|).
  const side = waxing ? 1 : 0;
  return {
    x: mp.x, y: mp.y,
    a: moon.alt > -1 && mp.visible ? (1 - cloud * 0.7) * (sunAlt > 5 ? 0.55 : 1) : 0,
    lit: new Path2D(`M0 ${-r}A${r} ${r} 0 0 ${side} 0 ${r}A${(r * Math.abs(k)).toFixed(1)} ${r} 0 0 ${k > 0 ? 1 - side : side} 0 ${-r}Z`) as Path2D | null,
    times: `${mt.rise ? '↑ ' + hhmm(new Date(mt.rise)) : ''}${mt.rise && mt.set ? '  ' : ''}${mt.set ? '↓ ' + hhmm(new Date(mt.set)) : ''}`,
  };
}

type Body = { x: number; y: number; a: number };
type SkyState = {
  zenith: RGB; horizon: RGB; starsA: number; glowX: number; glowA: number;
  sun: Body & { color: string }; moon: Body & { lit: Path2D | null };
};

/** Himmel, stjerner, glød, måne og sol. `storm`: regn-/tordenmørke (0…1); `X0`, `XW`: bredere enn rammen. */
export function drawSky(ctx: CanvasRenderingContext2D, st: SkyState, stars: Star[], storm: number, X0: number, XW: number) {
  // Himmel.
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  // I regn blir himmelen mørkere (jevnt, cur.storm).
  const dk = (c: RGB) => css(mixC(c, [c[0] * 0.45, c[1] * 0.48, c[2] * 0.55], storm * 0.7));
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
    const ma = m.a * (1 - 0.8 * storm);
    ctx.globalAlpha = ma;
    halo(ctx, 44, 0.5);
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
    ctx.globalAlpha = st.sun.a * (1 - 0.8 * storm);
    halo(ctx, 120, 1);
    ctx.fillStyle = st.sun.color;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function halo(ctx: CanvasRenderingContext2D, r: number, a: number) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, 'rgba(255,246,216,0.75)'); g.addColorStop(1, 'rgba(255,246,216,0)');
  const ga = ctx.globalAlpha;
  ctx.globalAlpha = ga * a;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = ga;
}

// Solbue (tekstene ved den er ekte tekst i SVG-laget over canvas).
export function drawSunArc(ctx: CanvasRenderingContext2D, arc: [number, number][]) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,226,160,0.7)';
  ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.setLineDash([2, 12]);
  ctx.beginPath();
  // Overgang gjennom nord (x hopper over rammen) eller brudd (sola under horisonten): nytt segment.
  arc.forEach(([x, y], i) => (i && Math.abs(x - arc[i - 1]![0]) < W / 3 ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

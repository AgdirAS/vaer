// Vindpølse på stang: retning, hengende og bølging etter vinden.
import { css } from '../sky/colors';
import { H } from './frame';
import { alt, hex, mixC } from './util';

// Vindpølse: stoffrør med 5 bånd som smalner mot enden. Lokalt: festet i (0,0), strekker seg mot +x.
// Hvert bånd er lagt inn i det forrige (eget dreiepunkt), så bølgingen går langs røret mot enden.
const SOCK_L = 200, SOCK_H0 = 40, SOCK_H1 = 16, SOCK_N = 5, SOCK_SEG = SOCK_L / SOCK_N;
export type Sock = ReturnType<typeof makeSock>;
export function makeSock() {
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

/** Jevne vindverdier fra sløyfen (cur) og animasjonstider; `reduce`: uten bevegelse. */
type SockState = { light: number; dir: number; droop: number; len: number; wind: number; sag: number };
export function drawSock(ctx: CanvasRenderingContext2D, sockSegs: Sock, sockX: number, cur: SockState, anim: { flap: number; ripple: number }, reduce: boolean) {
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

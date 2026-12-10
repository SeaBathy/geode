// Everything in Firefly Hour that is drawn once and then copied: the firefly, the creatures, the meadow and the pictures on the cards.
import { mix, ramps } from "../../art";
import type { Scheme } from "../../art";

type C = CanvasRenderingContext2D;
type P = [x: number, y: number];
export type Ramp = (typeof ramps)[number];
const { PI, cos, sin, min, max } = Math;
export const shade = (r: Ramp, v: number) => (v < 0.45 ? mix(r[0], r[1], v / 0.45) : v < 0.8 ? mix(r[1], r[2], (v - 0.45) / 0.35) : mix(r[2], r[3], (v - 0.8) / 0.2));
export function poly(c: C, fill: string, pts: P[], line = 0.015) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = c.strokeStyle = fill; c.lineWidth = line; c.lineJoin = "round"; c.fill(); c.stroke(); }
export const ring = (n: number, rx: number, ry = rx, turn = 0): P[] => Array.from({ length: n }, (_, i) => [cos(turn + (i / n) * 2 * PI) * rx, sin(turn + (i / n) * 2 * PI) * ry]);
/** A cut stone: a bevel lit from the upper left round a bright table. */
export function stone(c: C, r: Ramp, o: P[], mid: P = [0, 0], table = 0.5, glow = 0) {
  const t = o.map(([x, y]): P => [mid[0] + (x - mid[0]) * table, mid[1] + (y - mid[1]) * table]);
  poly(c, r[0], o, 0.1);
  o.forEach((a, i) => { const j = (i + 1) % o.length, b = o[j], nx = (a[0] + b[0]) / 2 - mid[0], ny = (a[1] + b[1]) / 2 - mid[1], l = Math.hypot(nx, ny) || 1; poly(c, shade(r, min(0.97, max(0.06, 0.5 + ((-nx * 0.5 - ny * 0.85) / l) * 0.4 + (i % 2 ? -0.05 : 0.05) + glow))), [a, b, t[j], t[i]]); });
  poly(c, shade(r, 0.62 + glow), t); poly(c, shade(r, 0.84 + glow * 0.5), t.slice(0, Math.ceil(t.length / 2) + 1));
}
const flip = (p: P[]): P[] => p.map(([x, y]): P => [-x, y]).reverse(), both = (p: P[]) => [p, flip(p)];
const part = (c: C, x: number, y: number, turn: number, f: () => void) => { c.save(); c.translate(x, y); c.rotate(turn); f(); c.restore(); };
export function eye(c: C, x: number, y: number, r: number, look = 0, lid = 0) {
  c.fillStyle = "#10121E"; c.beginPath(); c.arc(x, y, r * 1.2, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.fillStyle = "#10121E"; c.beginPath(); c.arc(x + look * r * 0.3, y + r * 0.2, r * 0.55, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x + look * r * 0.3 - r * 0.2, y, r * 0.2, 0, 7); c.fill();
  // A lid makes it look cross.
  if (lid) { c.save(); c.beginPath(); c.arc(x, y, r * 1.22, 0, 7); c.clip(); c.fillStyle = "#10121E"; c.translate(x, y); c.rotate(lid * 0.5); c.fillRect(-2 * r, -2 * r, 4 * r, 1.35 * r); c.restore(); }
}
const legs = (c: C, ink: string, n: number, w: number, y: number, long: number, width = 0.1) => { c.strokeStyle = ink; c.lineWidth = width; c.lineCap = c.lineJoin = "round"; c.beginPath(); for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const v = y + i * 0.3 - (n - 1) * 0.1; c.moveTo(e * w * 0.6, v); c.lineTo(e * (w + long * 0.6), v - 0.12 + i * 0.08); c.lineTo(e * (w + long), v + 0.32 + i * 0.08); } c.stroke(); };
const shadow = (c: C, w: number, y: number) => { c.fillStyle = "rgba(4,8,18,.3)"; c.beginPath(); c.ellipse(0, y, w, w * 0.26, 0, 0, 7); c.fill(); };

/** mite, skitter, beetle, spitter, cluster, wasp, elite; then the three bosses. */
export const HUE = [3, 2, 1, 5, 0, 4, 4, 1, 0, 3];
const bodies: ((c: C, r: Ramp) => void)[] = [
  (c, r) => { shadow(c, 0.8, 0.9); legs(c, "#2B1650", 3, 0.6, 0.2, 0.42); stone(c, r, ring(9, 0.86, 0.78, -PI / 2), [0, -0.1], 0.6); c.strokeStyle = r[0]; c.lineWidth = 0.07; c.beginPath(); c.moveTo(0, -0.78); c.lineTo(0, -0.15); c.stroke(); eye(c, -0.28, 0.22, 0.2, 1, 0.5); eye(c, 0.28, 0.22, 0.2, -1, -0.5); },
  (c, r) => { shadow(c, 0.7, 0.95); legs(c, "#5A0F22", 3, 0.28, 0, 0.75, 0.09); stone(c, r, [[0, -1.02], [0.36, -0.5], [0.46, 0.2], [0.22, 0.72], [-0.22, 0.72], [-0.46, 0.2], [-0.36, -0.5]], [0, -0.1], 0.5); eye(c, -0.17, 0.3, 0.16, 1); eye(c, 0.17, 0.3, 0.16, -1); },
  (c, r) => { shadow(c, 0.95, 0.92); legs(c, "#063B2B", 3, 0.75, 0.25, 0.35, 0.13); for (const p of both([[0.03, -0.9], [0.62, -0.72], [0.95, -0.1], [0.8, 0.45], [0.05, 0.6]])) stone(c, r, p, [p[0][0] > 0 ? 0.45 : -0.45, -0.1], 0.55); stone(c, ["#0B3A35", "#1E6B5E", "#4FA593", "#B9F0E2"] as Ramp, [[0, 1.02], [-0.5, 0.75], [-0.62, 0.35], [0.62, 0.35], [0.5, 0.75]], [0, 0.6], 0.6); poly(c, ramps[7][1], [[-0.13, 0.45], [0, -0.1], [0.13, 0.45]], 0.05); eye(c, -0.33, 0.6, 0.15, 1, 0.5); eye(c, 0.33, 0.6, 0.15, -1, -0.5); },
  (c, r) => { shadow(c, 0.75, 0.95); poly(c, "#F3E3DA", [[-0.4, 0], [0.4, 0], [0.5, 0.9], [-0.5, 0.9]], 0.06); poly(c, "#D9C2BC", [[0.08, 0], [0.4, 0], [0.5, 0.9], [0.15, 0.9]]); stone(c, r, [[-1.02, 0.08], [-0.72, -0.6], [0, -0.98], [0.72, -0.6], [1.02, 0.08], [0.4, 0.26], [-0.4, 0.26]], [0, -0.25], 0.6); eye(c, -0.2, 0.5, 0.15); eye(c, 0.2, 0.5, 0.15); c.fillStyle = "#4A1830"; c.beginPath(); c.arc(0, 0.76, 0.1, 0, 7); c.fill(); },
  (c, r) => { shadow(c, 0.85, 0.9); for (const [x, y, t] of [[-0.45, 0.32, 0.2], [0.45, 0.32, 0.7], [0, -0.42, 0]]) part(c, x, y, t, () => stone(c, r, ring(7, 0.56), [0, 0], 0.55)); eye(c, -0.45, 0.35, 0.17, 1); eye(c, 0.45, 0.35, 0.17, -1); eye(c, 0, -0.38, 0.17); },
  (c, r) => { shadow(c, 0.7, 1); for (const p of both([[0.1, -0.35], [0.95, -0.95], [1.15, -0.5], [0.35, 0]])) poly(c, "rgba(215,240,255,.75)", p, 0.05); stone(c, r, [[0, -0.75], [0.42, -0.3], [0.42, 0.2], [0, 1.02], [-0.42, 0.2], [-0.42, -0.3]], [0, 0], 0.5); poly(c, "#2A1A08", [[-0.4, 0.22], [0.4, 0.22], [0.3, 0.42], [-0.3, 0.42]]); poly(c, "#2A1A08", [[-0.2, 0.6], [0.2, 0.6], [0.1, 0.8], [-0.1, 0.8]]); eye(c, -0.2, -0.22, 0.17, 1, 0.6); eye(c, 0.2, -0.22, 0.17, -1, -0.6); },
  (c, r) => { shadow(c, 0.95, 0.95); legs(c, "#5E3204", 3, 0.78, 0.25, 0.32, 0.12); stone(c, r, ring(11, 0.95, 0.85, -PI / 2), [0, -0.08], 0.66); stone(c, ramps[2], [[-0.5, -0.62], [-0.62, -1.15], [-0.25, -0.88], [0, -1.28], [0.25, -0.88], [0.62, -1.15], [0.5, -0.62]], [0, -0.82], 0.55); eye(c, -0.32, 0.18, 0.22, 1, 0.6); eye(c, 0.32, 0.18, 0.22, -1, -0.6); },
  // The stag king.
  (c, r) => { shadow(c, 1, 0.95); legs(c, "#063B2B", 3, 0.8, 0.1, 0.4, 0.12); for (const p of both([[0.03, -0.85], [0.6, -0.7], [0.92, -0.1], [0.75, 0.4], [0.04, 0.55]])) stone(c, r, p, [p[0][0] > 0 ? 0.42 : -0.42, -0.12], 0.6); stone(c, r, [[-0.6, 0.3], [0.6, 0.3], [0.48, 0.82], [0, 0.98], [-0.48, 0.82]], [0, 0.6], 0.62); for (const p of both([[0.22, 0.85], [0.55, 0.72], [0.98, 1], [0.85, 1.4], [0.45, 1.5], [0.68, 1.2], [0.6, 1.02]])) stone(c, ramps[4], p, [p[0][0] > 0 ? 0.72 : -0.72, 1.05], 0.5); eye(c, -0.28, 0.58, 0.16, 1, 0.7); eye(c, 0.28, 0.58, 0.16, -1, -0.7); },
  // The orb weaver.
  (c, r) => { shadow(c, 1.1, 0.95); c.strokeStyle = "#0C2358"; c.lineWidth = 0.12; c.lineJoin = c.lineCap = "round"; c.beginPath(); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) { c.moveTo(e * 0.35, 0.2 - i * 0.12); c.lineTo(e * (1 + i * 0.05), -0.65 + i * 0.32); c.lineTo(e * (1.3 - i * 0.04), 0.2 + i * 0.25); } c.stroke(); stone(c, r, ring(12, 0.82, 0.78, 0.2), [0, -0.1], 0.66); poly(c, ramps[2][2], [[0, -0.6], [0.2, -0.3], [0, 0], [-0.2, -0.3]]); stone(c, ramps[7], ring(8, 0.46, 0.4, 0.2), [0, 0], 0.4); c.save(); c.translate(0, 0.52); stone(c, r, ring(9, 0.46, 0.4), [0, 0], 0.7, 0.05); c.restore(); for (const [x, y, q] of [[-0.18, 0.55, 0.14], [0.18, 0.55, 0.14], [-0.34, 0.38, 0.08], [0.34, 0.38, 0.08]]) eye(c, x, y, q); },
  // The night queen.
  (c, r) => { shadow(c, 1, 1.05); for (const p of both([[0.15, -0.1], [0.65, -0.95], [1.45, -1], [1.6, -0.35], [1.1, 0.2], [0.25, 0.25]])) { stone(c, r, p, [p[0][0] > 0 ? 0.95 : -0.95, -0.4], 0.6); part(c, p[0][0] > 0 ? 1 : -1, -0.45, 0, () => stone(c, ramps[5], ring(8, 0.22), [0, 0], 0.5)); } for (const p of both([[0.2, 0.15], [1, 0.25], [1.05, 0.8], [0.6, 1.1], [0.15, 0.6]])) stone(c, ramps[0], p, [p[0][0] > 0 ? 0.6 : -0.6, 0.55], 0.5); stone(c, ramps[7], [[0, -0.75], [0.32, -0.35], [0.26, 0.5], [0, 0.95], [-0.26, 0.5], [-0.32, -0.35]], [0, 0], 0.5); stone(c, ramps[4], [[-0.3, -0.62], [-0.36, -1.02], [-0.12, -0.8], [0, -1.12], [0.12, -0.8], [0.36, -1.02], [0.3, -0.62]], [0, -0.78], 0.5); eye(c, -0.15, -0.2, 0.15, 1, 0.5); eye(c, 0.15, -0.2, 0.15, -1, -0.5); },
];
export const drawBody = (c: C, k: number) => bodies[k](c, ramps[HUE[k]]);

/** The firefly without its wings, radius about 1. */
export function drawHero(c: C) {
  shadow(c, 0.6, 1.2); stone(c, ramps[4], [[0, 1.05], [-0.42, 0.75], [-0.52, 0.2], [-0.35, -0.15], [0.35, -0.15], [0.52, 0.2], [0.42, 0.75]], [0, 0.4], 0.62, 0.16); c.strokeStyle = ramps[4][0]; c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.46, 0.4); c.lineTo(0.46, 0.4); c.moveTo(-0.36, 0.72); c.lineTo(0.36, 0.72); c.stroke();
  c.strokeStyle = "#1C2440"; c.lineWidth = 0.08; c.lineCap = "round"; c.beginPath(); for (const e of [-1, 1]) { c.moveTo(e * 0.16, -0.75); c.quadraticCurveTo(e * 0.25, -1.2, e * 0.55, -1.25); } c.stroke(); c.fillStyle = ramps[4][2]; for (const e of [-1, 1]) { c.beginPath(); c.arc(e * 0.55, -1.25, 0.1, 0, 7); c.fill(); }
  stone(c, ["#141A33", "#2E3A66", "#5C6CA6", "#C6D2F7"] as Ramp, ring(10, 0.5, 0.46, 0.3).map(([x, y]): P => [x, y - 0.42]), [0, -0.42], 0.66); eye(c, -0.2, -0.38, 0.19); eye(c, 0.2, -0.38, 0.19);
}
export const drawWing = (c: C) => { poly(c, "rgba(206,232,255,.5)", [[0, 0], [0.5, -0.62], [1.15, -0.72], [1.35, -0.35], [0.95, 0.12], [0.3, 0.22]], 0.04); poly(c, "rgba(255,255,255,.55)", [[0, 0], [0.5, -0.62], [1.15, -0.72], [0.7, -0.2]]); };
export function drawSplinter(c: C, hue: number) { const r = ramps[hue]; poly(c, r[1], [[0, -1], [0.45, 0.1], [0, 1], [-0.4, 0]]); poly(c, r[2], [[0, -1], [0.05, 0.2], [0, 1], [-0.4, 0]]); poly(c, r[3], [[0, -1], [0.05, 0.2], [-0.4, 0]]); }
export const drawShard = (c: C, hue: number) => stone(c, ramps[hue], [[0, -1], [0.6, -0.25], [0.45, 0.65], [0, 1], [-0.45, 0.65], [-0.6, -0.25]], [0, 0], 0.45, 0.12);
export const drawPetal = (c: C) => stone(c, ramps[5], [[0, -1], [0.55, -0.35], [0.5, 0.35], [0, 0.95], [-0.5, 0.35], [-0.55, -0.35]], [0, 0], 0.4, 0.1);
export function drawFlame(c: C, big: boolean) { const r = ramps[big ? 2 : 4]; c.globalAlpha = 0.4; c.fillStyle = ramps[2][1]; c.beginPath(); c.ellipse(0, 0.35, 1, 0.6, 0, 0, 7); c.fill(); c.globalAlpha = 0.95; for (const [x, s] of [[-0.45, 0.62], [0.45, 0.7], [0, 1]]) { c.save(); c.translate(x, 0.5); c.scale(s, s); poly(c, ramps[2][1], [[0, -1.45], [0.42, -0.4], [0.3, 0.1], [-0.3, 0.1], [-0.42, -0.4]], 0.06); poly(c, r[2], [[0.02, -0.95], [0.24, -0.3], [0.16, 0.08], [-0.16, 0.08], [-0.24, -0.3]]); poly(c, ramps[4][3], [[0.02, -0.5], [0.1, -0.15], [0, 0.05], [-0.1, -0.15]]); c.restore(); } c.globalAlpha = 1; }
export function drawMoon(c: C, big: boolean) { const r = ramps[big ? 7 : 6], o: P[] = [], i: P[] = []; for (let j = 0; j <= 8; j++) { const a = -PI * 0.62 + (j / 8) * PI * 1.24; o.push([cos(a), sin(a)]); i.push([cos(a) * 0.72 - 0.34, sin(a) * 0.8]); } poly(c, r[0], [...o, ...[...i].reverse()], 0.12); for (let j = 0; j < 8; j++) poly(c, shade(r, 0.95 - j * 0.085), [o[j], o[j + 1], i[j + 1], i[j]]); }
export function drawSeed(c: C, big: boolean) { const r = ramps[big ? 3 : 1]; stone(c, r, [[0, -0.95], [0.6, -0.5], [0.72, 0.25], [0, 0.95], [-0.72, 0.25], [-0.6, -0.5]], [0, 0], 0.5); poly(c, ramps[4][2], [[-0.12, -0.8], [0, -1.35], [0.2, -1.1], [0.1, -0.8]]); }
export function drawWisp(c: C, big: boolean) { const r = ramps[big ? 4 : 6]; c.globalAlpha = 0.9; stone(c, r, [[0, -1], [0.6, -0.35], [0.7, 0.3], [0.35, 0.8], [0, 0.6], [-0.35, 0.8], [-0.7, 0.3], [-0.6, -0.35]], [0, 0], 0.6, 0.15); c.globalAlpha = 1; eye(c, -0.24, 0.02, 0.17); eye(c, 0.24, 0.02, 0.17); }
export function drawSpit(c: C) { poly(c, "#1B0714", ring(10, 1.2), 0.1); poly(c, ramps[2][1], ring(10, 1)); poly(c, ramps[5][2], ring(10, 0.7)); poly(c, "#fff", ring(10, 0.38)); }
export function drawDart(c: C, big: boolean) { const r = ramps[big ? 7 : 4]; c.globalAlpha = 0.45; poly(c, r[1], [[1.5, 0], [0, 0.6], [-2.4, 0], [0, -0.6]]); c.globalAlpha = 1; poly(c, r[2], [[1.35, 0], [0.1, 0.42], [-1.2, 0], [0.1, -0.42]]); poly(c, "#fff", [[1.1, 0], [0.2, 0.2], [-0.4, 0], [0.2, -0.2]]); }
/** Things growing in the meadow, standing on 0, 0 and about 1 high. */
export function drawPlant(c: C, k: number, S: Scheme, night: string) {
  const L = !!S.light, g = (h: number, t: number) => mix(ramps[h][L ? 1 : 0], L ? mix(S.bottom, ramps[h][2], 0.4) : night, t), blade = (x: number, w: number, h: number, lean: number, t: string) => poly(c, t, [[x - w, 0], [x + lean * 0.5 - w * 0.7, -h * 0.6], [x + lean, -h], [x + lean * 0.5 + w * 0.7, -h * 0.5], [x + w, 0]]);
  const a = L ? g(1, 0.6) : mix(night, ramps[1][1], 0.3), b = L ? g(1, 0.38) : mix(night, ramps[1][1], 0.5);
  if (k < 3) for (const [x, h, l] of [[[-0.25, 0.5, -0.2], [0, 0.75, 0.05], [0.22, 0.55, 0.2]], [[-0.15, 0.4, -0.12], [0.12, 0.5, 0.16]], [[-0.4, 0.45, -0.25], [-0.15, 0.8, -0.1], [0.12, 0.95, 0.12], [0.36, 0.5, 0.3]]][k]) { blade(x, 0.08, h, l, a); blade(x + 0.02, 0.03, h * 0.8, l, b); }
  else if (k === 3) { blade(0, 0.04, 0.6, 0.05, a); part(c, 0.05, -0.65, 0, () => { c.scale(0.2, 0.2); for (let i = 0; i < 5; i++) part(c, 0, 0, (i / 5) * 2 * PI, () => poly(c, L ? ramps[0][1] : mix(ramps[0][2], night, 0.25), [[0, 0], [0.5, -0.45], [1.1, 0], [0.5, 0.45]], 0.05)); poly(c, ramps[4][2], ring(6, 0.35)); }); }
  else if (k === 4) { poly(c, L ? "#C9BFAE" : mix("#B8A99A", night, 0.45), [[-0.1, 0], [-0.07, -0.35], [0.07, -0.35], [0.1, 0]]); stone(c, (L ? ramps[5] : [mix(ramps[5][0], night, 0.4), mix(ramps[5][1], night, 0.45), mix(ramps[5][2], night, 0.45), mix(ramps[5][3], night, 0.45)]) as Ramp, [[-0.34, -0.3], [-0.2, -0.56], [0, -0.64], [0.2, -0.56], [0.34, -0.3]], [0, -0.42], 0.5); }
  else if (k === 5 || k === 6) { const r = ramps[k === 5 ? 6 : 3], q = (L ? r : r.map((t) => mix(t, night, 0.42))) as Ramp; for (const [x, w, h, l] of [[-0.22, 0.12, 0.45, -0.18], [0.2, 0.13, 0.55, 0.2], [0, 0.16, 0.85, 0.02]]) { poly(c, q[1], [[x - w, 0], [x - w + l * 0.7, -h * 0.72], [x + l, -h], [x + w + l * 0.7, -h * 0.66], [x + w, 0]]); poly(c, q[2], [[x - w, 0], [x - w + l * 0.7, -h * 0.72], [x + l, -h], [x + l * 0.8, -h * 0.6], [x, 0]]); } }
  else if (k === 7) { const t = L ? "#A9AEA4" : mix("#6C748C", night, 0.5); poly(c, mix(t, "#000000", 0.25), [[-0.42, 0], [-0.36, -0.24], [-0.05, -0.36], [0.3, -0.28], [0.42, 0]]); poly(c, t, [[-0.36, -0.24], [-0.05, -0.36], [0.3, -0.28], [0.05, -0.14]]); }
  else { for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.2; blade(x * 0.4, 0.05, 0.95 - Math.abs(i - 2) * 0.16, x * 1.7, i % 2 ? a : b); } }
}

// ---- pictures for the cards ----------------------------------------------------------------------------

/** Colour of each power, and of its charm. */
export const TINT = [4, 5, 2, 3, 0, 6, 1, 7], CHARM_TINT = [0, 6, 1, 2, 5, 3, 4, 7];
const INK = "#141A30";
function glyph(c: C, k: number, charm: boolean) {
  c.fillStyle = c.strokeStyle = INK; c.lineWidth = 0.16; c.lineCap = c.lineJoin = "round"; const line = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }, shape = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  if (!charm) {
    if (k === 0) shape(0, -0.62, 0.14, -0.14, 0.62, 0, 0.14, 0.14, 0, 0.62, -0.14, 0.14, -0.62, 0, -0.14, -0.14);
    else if (k === 1) { for (let i = 0; i < 5; i++) part(c, 0, 0, (i / 5) * 2 * PI - PI / 2, () => shape(0.16, 0, 0.36, -0.2, 0.62, 0, 0.36, 0.2)); }
    else if (k === 2) shape(0.04, -0.66, 0.2, -0.25, 0.36, -0.36, 0.44, 0.15, 0.22, 0.55, -0.22, 0.55, -0.44, 0.15, -0.3, -0.15, -0.14, -0.08);
    else if (k === 3) shape(0.14, -0.66, -0.36, 0.08, -0.04, 0.08, -0.14, 0.66, 0.36, -0.14, 0.04, -0.14);
    else if (k === 4) for (let i = 0; i < 3; i++) part(c, 0, 0, (i / 3) * PI, () => { c.lineWidth = 0.13; line(-0.6, 0, 0.6, 0); for (const e of [-1, 1]) { line(e * 0.52, -0.16, e * 0.36, 0, e * 0.52, 0.16); } });
    else if (k === 5) { c.beginPath(); c.arc(-0.06, 0, 0.6, -PI * 0.62, PI * 0.62); c.arc(-0.28, 0, 0.48, PI * 0.42, -PI * 0.42, true); c.fill(); }
    else if (k === 6) { shape(0, -0.3, 0.34, -0.08, 0.4, 0.28, 0, 0.6, -0.4, 0.28, -0.34, -0.08); line(0, -0.3, 0.06, -0.52, 0.28, -0.6); }
    else { c.beginPath(); c.arc(0, -0.08, 0.42, PI, 0); c.lineTo(0.42, 0.52); c.lineTo(0.2, 0.36); c.lineTo(0, 0.55); c.lineTo(-0.2, 0.36); c.lineTo(-0.42, 0.52); c.closePath(); c.fill(); c.fillStyle = "#fff"; for (const e of [-1, 1]) { c.beginPath(); c.arc(e * 0.16, -0.06, 0.1, 0, 7); c.fill(); } }
  } else {
    if (k === 0) { line(-0.4, -0.4, -0.02, 0, -0.4, 0.4); line(0.08, -0.4, 0.46, 0, 0.08, 0.4); }
    else if (k === 1) { c.lineWidth = 0.12; for (const q of [0.22, 0.54]) { c.beginPath(); c.arc(0, 0, q, 0, 7); c.stroke(); } line(0.62, 0, 0.62, 0); }
    else if (k === 2) { c.beginPath(); c.moveTo(-0.55, 0.36); c.quadraticCurveTo(-0.3, -0.5, 0.6, -0.5); c.quadraticCurveTo(0.45, -0.1, 0.1, 0); c.quadraticCurveTo(0.2, 0.2, -0.1, 0.22); c.quadraticCurveTo(-0.2, 0.42, -0.55, 0.36); c.fill(); }
    else if (k === 3) { shape(0, -0.62, 0.52, -0.05, 0.2, -0.05, 0.2, 0.55, -0.2, 0.55, -0.2, -0.05, -0.52, -0.05); }
    else if (k === 4) { c.beginPath(); c.moveTo(0, 0.56); c.bezierCurveTo(-0.95, -0.1, -0.5, -0.72, 0, -0.26); c.bezierCurveTo(0.5, -0.72, 0.95, -0.1, 0, 0.56); c.fill(); }
    else if (k === 5) { c.lineWidth = 0.13; for (const [x, q] of [[-0.24, 0.3], [0.1, 0.3]]) { c.beginPath(); c.arc(x, 0, q, 0, 7); c.stroke(); } c.beginPath(); c.arc(0.44, 0, 0.12, 0, 7); c.fill(); }
    else if (k === 6) { c.lineWidth = 0.24; c.lineCap = "butt"; c.beginPath(); c.moveTo(-0.36, -0.52); c.lineTo(-0.36, 0.08); c.arc(0, 0.08, 0.36, PI, 0, true); c.lineTo(0.36, -0.52); c.stroke(); c.strokeStyle = "#fff"; c.beginPath(); c.moveTo(-0.36, -0.54); c.lineTo(-0.36, -0.32); c.moveTo(0.36, -0.54); c.lineTo(0.36, -0.32); c.stroke(); }
    else { c.beginPath(); c.moveTo(0, -0.6); c.lineTo(0.5, -0.4); c.quadraticCurveTo(0.5, 0.3, 0, 0.62); c.quadraticCurveTo(-0.5, 0.3, -0.5, -0.4); c.closePath(); c.fill(); }
  }
}
/** Powers sit in eight-sided stones, charms in round ones, final forms in a gold star. */
export function drawCard(c: C, card: number) {
  const n = card % 10;
  if (card >= 30) { stone(c, ramps[2], ring(10, 0.9), [0, 0.05], 0.6); poly(c, ramps[1][1], [[0, -0.75], [0.35, -1.15], [0.6, -0.85]], 0.05); return; }
  if (card >= 20) { const o: P[] = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 2 * PI - PI / 2, q = i % 2 ? 0.86 : 1.1; return [cos(a) * q, sin(a) * q]; }); stone(c, ramps[4], o, [0, 0], 0.82); c.save(); c.scale(0.78, 0.78); stone(c, ramps[TINT[n]], ring(8, 1, 1, PI / 8), [0, 0], 0.82, 0.1); glyph(c, n, false); c.restore(); return; }
  const charm = card >= 10, r = ramps[charm ? CHARM_TINT[n] : TINT[n]]; stone(c, r, charm ? ring(16, 0.94) : ring(8, 1, 1, PI / 8), [0, 0], 0.8, 0.08); glyph(c, n, charm);
}

// Everything in Prism Wing that is drawn once and then copied: creatures, the ship, shots and the canyon walls.
import { canvas, mix, ramps } from "../../art";
import type { Scheme } from "../../art";

type C = CanvasRenderingContext2D;
type P = [x: number, y: number];
export type Ramp = (typeof ramps)[number];
/** Colours of the six weapon gems, then wings, mending and flare. */
export const GEM = [2, 4, 0, 1, 3, 6, 7, 5, 4], ZONE = [0, 3, 1, 2, 6, 5, 4];
const { PI, cos, sin, min, max } = Math;
export const shade = (r: Ramp, v: number) => (v < 0.45 ? mix(r[0], r[1], v / 0.45) : v < 0.8 ? mix(r[1], r[2], (v - 0.45) / 0.35) : mix(r[2], r[3], (v - 0.8) / 0.2));
export function poly(c: C, fill: string, pts: P[], line = 0.015) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = c.strokeStyle = fill; c.lineWidth = line; c.lineJoin = "round"; c.fill(); c.stroke(); }
const ring = (n: number, r: number, turn = 0, r2 = r): P[] => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * 2 * PI, q = i % 2 ? r2 : r; return [cos(a) * q, sin(a) * q]; });
/** A cut stone: a bevel lit from the upper left round a bright table. */
export function stone(c: C, r: Ramp, o: P[], mid: P = [0, 0], table = 0.5, glow = 0) {
  const t = o.map(([x, y]): P => [mid[0] + (x - mid[0]) * table, mid[1] + (y - mid[1]) * table]);
  poly(c, r[0], o, 0.09);
  o.forEach((a, i) => { const j = (i + 1) % o.length, b = o[j], nx = (a[0] + b[0]) / 2 - mid[0], ny = (a[1] + b[1]) / 2 - mid[1], l = Math.hypot(nx, ny) || 1; poly(c, shade(r, min(0.97, max(0.06, 0.5 + ((-nx * 0.5 - ny * 0.85) / l) * 0.4 + (i % 2 ? -0.05 : 0.05) + glow))), [a, b, t[j], t[i]]); });
  poly(c, shade(r, 0.62 + glow), t); poly(c, shade(r, 0.82 + glow * 0.5), t.slice(0, Math.ceil(t.length / 2) + 1));
}
const flip = (p: P[]): P[] => p.map(([x, y]): P => [-x, y]).reverse();
export function eye(c: C, x: number, y: number, r: number, look = 0, lean = 0) {
  c.save(); c.translate(x, y); c.rotate(lean); c.fillStyle = "#12131F"; c.beginPath(); c.ellipse(0, 0, r * 1.25, r * 1.1, 0, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.ellipse(0, 0, r, r * 0.86, 0, 0, 7); c.fill();
  c.fillStyle = "#12131F"; c.beginPath(); c.arc(look * r * 0.3, r * 0.22, r * 0.5, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(look * r * 0.3 - r * 0.2, 0, r * 0.18, 0, 7); c.fill(); c.restore();
}
/** Hues of mote, prong, dart, splitter, bloom, lancer, spinner, weaver, rock, chip and comet. */
export const HUE = [6, 3, 2, 1, 5, 0, 4, 3, 7, 1, 4];
export const BOSS_HUE = [2, 5, 1, 4, 6];
/** Draws a creature of radius 1 looking down. */
const bodies: ((c: C, r: Ramp) => void)[] = [
  (c, r) => { for (const e of [1, -1]) poly(c, r[1], [[e * 0.55, -0.25], [e * 1.08, -0.85], [e * 0.98, 0.1], [e * 0.6, 0.3]], 0.06); stone(c, r, [[0, -0.95], [0.72, -0.5], [0.8, 0.3], [0, 0.95], [-0.8, 0.3], [-0.72, -0.5]], [0, 0], 0.62); eye(c, -0.27, 0.02, 0.22, 1); eye(c, 0.27, 0.02, 0.22, -1); },
  (c, r) => { const w: P[] = [[0.2, -0.75], [0.75, -0.85], [1.1, -0.1], [0.85, 1.05], [0.55, 0.15], [0.2, 0.35]]; stone(c, r, w, [0.62, -0.15], 0.45); stone(c, r, flip(w), [-0.62, -0.15], 0.45); stone(c, r, ring(6, 0.6, PI / 6), [0, 0], 0.6, 0.1); eye(c, 0, 0.05, 0.32); },
  (c, r) => { const w: P[] = [[0.1, -0.7], [0.95, -0.95], [0.5, 0], [0.12, 0.6]]; stone(c, r, w, [0.4, -0.4], 0.4); stone(c, r, flip(w), [-0.4, -0.4], 0.4); stone(c, r, [[0, -0.9], [0.36, -0.2], [0, 1.12], [-0.36, -0.2]], [0, -0.1], 0.5, 0.1); eye(c, -0.16, -0.22, 0.14, 1, 0.4); eye(c, 0.16, -0.22, 0.14, -1, -0.4); },
  (c, r) => { for (const [x, y, t] of [[-0.48, -0.35, 0.3], [0.48, -0.35, 0.9], [0, 0.45, 0]]) { c.save(); c.translate(x, y); stone(c, r, ring(6, 0.58, t), [0, 0], 0.55); c.restore(); } eye(c, -0.22, -0.02, 0.2, 1); eye(c, 0.22, -0.02, 0.2, -1); },
  (c, r) => { for (let i = 0; i < 7; i++) { c.save(); c.rotate((i / 7) * 2 * PI); stone(c, r, [[0.28, 0], [0.62, -0.3], [1.08, 0], [0.62, 0.3]], [0.66, 0], 0.45); c.restore(); } stone(c, ramps[4], ring(8, 0.5), [0, 0], 0.7); eye(c, -0.17, 0, 0.16, 1); eye(c, 0.17, 0, 0.16, -1); },
  (c, r) => { for (const e of [1, -1]) stone(c, r, e > 0 ? [[0.35, -0.5], [1.05, -0.8], [0.9, 0.2], [0.35, 0.35]] : flip([[0.35, -0.5], [1.05, -0.8], [0.9, 0.2], [0.35, 0.35]]), [e * 0.65, -0.2], 0.4); stone(c, r, [[0, -1.05], [0.42, -0.6], [0.42, 0.55], [0.2, 1.05], [-0.2, 1.05], [-0.42, 0.55], [-0.42, -0.6]], [0, 0], 0.55, 0.06); eye(c, 0, -0.1, 0.27); c.fillStyle = r[3]; c.beginPath(); c.arc(0, 0.85, 0.16, 0, 7); c.fill(); },
  (c, r) => { for (let i = 0; i < 4; i++) { c.save(); c.rotate((i / 4) * 2 * PI); stone(c, r, [[0.1, -0.25], [0.75, -0.6], [1.1, 0.05], [0.4, 0.2]], [0.6, -0.15], 0.4); c.restore(); } stone(c, ramps[2], ring(8, 0.42), [0, 0], 0.65); eye(c, 0, 0, 0.22); },
  (c, r) => { const w: P[] = [[0.15, -0.3], [0.7, -0.75], [1.35, -0.45], [1.1, 0.1], [0.75, 0.05], [0.55, 0.5], [0.15, 0.4]]; stone(c, r, w, [0.65, -0.1], 0.45); stone(c, r, flip(w), [-0.65, -0.1], 0.45); stone(c, ramps[6], [[0, -0.75], [0.3, -0.2], [0.2, 0.6], [0, 0.85], [-0.2, 0.6], [-0.3, -0.2]], [0, 0], 0.5); eye(c, -0.13, -0.2, 0.13, 1); eye(c, 0.13, -0.2, 0.13, -1); },
  (c) => { const o: P[] = [[-0.35, -0.95], [0.4, -0.9], [0.95, -0.25], [0.8, 0.55], [0.2, 0.95], [-0.6, 0.8], [-0.98, 0.1], [-0.75, -0.6]]; stone(c, ["#241F2E", "#5A5368", "#8B8399", "#C6BFD2"] as Ramp, o, [0.05, 0.05], 0.55); for (const [x, y, t, g] of [[-0.25, -0.1, 0.3, 6], [0.3, 0.25, 1.2, 3], [0.15, -0.4, 2.2, 6]]) { c.save(); c.translate(x, y); c.rotate(t); poly(c, ramps[g][1], [[-0.1, 0.12], [0, -0.3], [0.12, 0.12]]); poly(c, ramps[g][2], [[-0.1, 0.12], [0, -0.3], [0.01, 0.12]]); c.restore(); } },
  (c, r) => { stone(c, r, [[0, -0.95], [0.85, 0.6], [-0.85, 0.6]], [0, 0.1], 0.5); eye(c, 0, 0.12, 0.25); },
  (c, r) => { stone(c, r, ring(10, 1.05, -PI / 2, 0.55), [0, 0], 0.5, 0.12); eye(c, -0.18, 0, 0.17, 1); eye(c, 0.18, 0, 0.17, -1); },
];
const bosses: ((c: C, r: Ramp) => void)[] = [
  (c, r) => { for (let i = 0; i < 14; i++) { c.save(); c.rotate((i / 14) * 2 * PI); stone(c, r, [[0.6, -0.17], [1.28 - (i % 2) * 0.16, 0], [0.6, 0.17]], [0.8, 0], 0.4); c.restore(); } stone(c, r, ring(12, 0.82, 0.1), [0, 0], 0.72); },
  (c, r) => { const up: P[] = [[0.2, -0.2], [0.75, -0.95], [1.65, -0.9], [1.8, -0.25], [1.2, 0.2], [0.3, 0.2]], low: P[] = [[0.25, 0.1], [1.05, 0.2], [1.2, 0.75], [0.75, 1.1], [0.25, 0.55]]; for (const w of [low, flip(low)]) stone(c, ramps[3], w, [w === low ? 0.7 : -0.7, 0.5], 0.5); for (const w of [up, flip(up)]) { stone(c, r, w, [w === up ? 0.95 : -0.95, -0.35], 0.55); const x = w === up ? 1.05 : -1.05; c.save(); c.translate(x, -0.4); stone(c, ramps[4], ring(8, 0.24), [0, 0], 0.5); c.restore(); } stone(c, ramps[7], [[0, -0.8], [0.34, -0.35], [0.3, 0.5], [0, 1], [-0.3, 0.5], [-0.34, -0.35]], [0, 0], 0.55); },
  (c, r) => { stone(c, r, [[0, -1], [0.75, -0.65], [0.95, 0.05], [0.5, 0.75], [0, 1.1], [-0.5, 0.75], [-0.95, 0.05], [-0.75, -0.65]], [0, 0], 0.62); for (const e of [1, -1]) { c.save(); c.translate(e * 0.75, -0.7); c.rotate(e * 0.6); stone(c, ramps[4], [[-0.16, 0.3], [0, -0.5], [0.16, 0.3]], [0, 0.05], 0.4); c.restore(); } },
  (c, r) => { const o: P[] = [[-1.1, 0.7], [-1.2, -0.65], [-0.62, -0.1], [-0.32, -0.95], [0, -0.25], [0.32, -0.95], [0.62, -0.1], [1.2, -0.65], [1.1, 0.7]]; stone(c, r, o, [0, 0.3], 0.62); for (const [x, y, g] of [[-1.2, -0.7, 2], [-0.32, -1, 0], [0.32, -1, 0], [1.2, -0.7, 2]]) { c.save(); c.translate(x, y); stone(c, ramps[g], ring(6, 0.17), [0, 0], 0.5); c.restore(); } },
  (c, r) => { stone(c, r, ring(16, 1.15, 0, 0.88), [0, 0], 0.66); },
  // A link of the serpent.
  (c, r) => { for (const e of [1, -1]) stone(c, ramps[4], e > 0 ? [[0.6, -0.25], [1.2, 0], [0.6, 0.3]] : flip([[0.6, -0.25], [1.2, 0], [0.6, 0.3]]), [e * 0.75, 0], 0.4); stone(c, r, ring(8, 0.95, PI / 8), [0, 0], 0.6); },
];
export function drawBody(c: C, k: number, hue = HUE[k]) { bodies[k](c, ramps[hue]); }
export function drawBoss(c: C, a: number, hue = BOSS_HUE[min(4, a === 5 ? 2 : a)]) { bosses[a](c, ramps[hue]); }
/** Where a boss has its eyes, and how big. */
export const FACE: [x: number, y: number, r: number][] = [[0.28, 0.02, 0.23], [0.15, -0.28, 0.14], [0.36, 0.1, 0.22], [0.36, 0.3, 0.2], [0.3, 0, 0.24]];

/** The ship: a crystal bird with its two gems set in the wings. Wings about 0.75 wide to each side. */
export function drawShip(c: C, left: number, right: number) {
  const r = ramps[7], w: P[] = [[0.1, -0.2], [0.42, 0.05], [0.95, 0.52], [0.88, 0.78], [0.5, 0.6], [0.12, 0.55]], tail: P[] = [[0.04, 0.4], [0.3, 0.95], [0.1, 0.78]];
  for (const t of [tail, flip(tail)]) stone(c, ramps[6], t, [t === tail ? 0.14 : -0.14, 0.7], 0.4);
  for (const q of [w, flip(w)]) stone(c, r, q, [q === w ? 0.45 : -0.45, 0.45], 0.45);
  for (const [x, g] of [[-0.46, left], [0.46, right]]) if (g >= 0) { c.save(); c.translate(x, 0.42); c.scale(0.2, 0.2); stone(c, ramps[g], ring(8, 1.05), [0, 0], 0.55, 0.1); c.restore(); }
  stone(c, r, [[0, -0.98], [0.2, -0.42], [0.25, 0.2], [0, 0.72], [-0.25, 0.2], [-0.2, -0.42]], [0, 0], 0.5, 0.08);
}
/** Enemy shots. Every kind has its own shape, a pale heart and a dark rim, so it shows on any background. */
export function drawBullet(c: C, k: number) {
  const r = ramps[[2, 4, 5][k]], o: P[][] = [[[0, -1.5], [0.72, 0.1], [0.5, 0.8], [0, 1.05], [-0.5, 0.8], [-0.72, 0.1]], ring(10, 1), [[0, -1.15], [0.95, 0], [0, 1.15], [-0.95, 0]]], g = (s: number) => o[k].map(([x, y]): P => [x * s, y * s]);
  poly(c, "#150A18", g(1.22), 0.1); poly(c, r[1], g(1.05)); poly(c, r[2], g(0.78)); poly(c, "#FFFFFF", g(0.46));
}
/** One of the ship's own shots, pointing up: slim and see-through, so it never hides what matters. */
export function drawShot(c: C, hue: number) { const r = ramps[hue]; c.globalAlpha = 0.5; poly(c, r[1], [[0, -2.4], [0.8, -0.6], [0.5, 1.8], [0, 2.6], [-0.5, 1.8], [-0.8, -0.6]]); c.globalAlpha = 0.9; poly(c, r[2], [[0, -2], [0.42, -0.5], [0, 1.6], [-0.42, -0.5]]); poly(c, "#fff", [[0, -1.6], [0.18, -0.5], [0, 0.6], [-0.18, -0.5]]); c.globalAlpha = 1; }
/** A prize without a weapon gem: wings, mending, flare. */
export function drawPrize(c: C, k: number) {
  stone(c, ramps[GEM[k]], ring(8, 1, PI / 8), [0, 0], 0.72);
  c.strokeStyle = c.fillStyle = "#1B2036"; c.lineWidth = 0.17; c.lineCap = c.lineJoin = "round"; c.beginPath();
  if (k === 6) { c.moveTo(-0.5, 0.25); c.lineTo(-0.28, -0.35); c.lineTo(-0.06, 0.25); c.moveTo(0.06, 0.25); c.lineTo(0.28, -0.35); c.lineTo(0.5, 0.25); c.stroke(); } else if (k === 7) { c.moveTo(0, -0.42); c.lineTo(0, 0.42); c.moveTo(-0.42, 0); c.lineTo(0.42, 0); c.stroke(); } else for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI; c.moveTo(cos(a) * 0.18, sin(a) * 0.18); c.lineTo(cos(a) * (i % 2 ? 0.36 : 0.5), sin(a) * (i % 2 ? 0.36 : 0.5)); } c.stroke();
}
/** A splinter for bursts. */
export function drawSplinter(c: C, hue: number) { const r = ramps[hue]; poly(c, r[1], [[0, -1], [0.45, 0.1], [0, 1], [-0.4, 0]]); poly(c, r[2], [[0, -1], [0.05, 0.2], [0, 1], [-0.4, 0]]); poly(c, r[3], [[0, -1], [0.05, 0.2], [-0.4, 0]]); }

/** One stretch of canyon wall on the left, wide x tall world units, that repeats from top to bottom. */
export function wall(zone: number, S: Scheme, wide: number, tall: number, scale: number, near: boolean, seed: number) {
  const [e, c] = canvas(wide * scale, tall * scale), r = ramps[zone], rnd = () => { seed = (Math.imul(seed, 48271) >>> 0) % 2147483647; return seed / 2147483647; };
  const ground = S.light ? mix(S.bottom, r[1], near ? 0.34 : 0.17) : mix(mix(S.bottom, "#000000", near ? 0.25 : 0), r[near ? 0 : 1], near ? 0.5 : 0.22), pale = mix(ground, r[2], S.light ? 0.28 : near ? 0.2 : 0.13), dark = mix(ground, S.light ? r[0] : "#000000", S.light ? 0.16 : 0.3);
  c.scale(scale, scale);
  // Spires grow in from the edge, the longest first, each drawn again above and below so the ends meet.
  const spires = Array.from({ length: near ? 11 : 9 }, (_, i) => ({ y: ((i + rnd() * 0.8) / (near ? 11 : 9)) * tall, l: wide * (0.35 + rnd() * 0.63), w: 0.35 + rnd() * 0.55, a: (rnd() - 0.65) * 0.7 })).sort((a, b) => b.l - a.l);
  for (const s of spires) for (const dy of [-tall, 0, tall]) { c.save(); c.translate(-0.15, s.y + dy); c.rotate(s.a); const l = s.l; poly(c, ground, [[0, -s.w], [l * 0.8, -s.w * 0.8], [l, 0.05], [l * 0.78, s.w * 0.7], [0, s.w]]); poly(c, pale, [[0, -s.w], [l * 0.8, -s.w * 0.8], [l, 0.05], [l * 0.76, -s.w * 0.15], [0, -s.w * 0.25]]); poly(c, dark, [[0, s.w * 0.45], [l * 0.77, s.w * 0.3], [l, 0.05], [l * 0.78, s.w * 0.7], [0, s.w]]); c.restore(); }
  return e;
}

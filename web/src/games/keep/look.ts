// Everything in Quartz Gate that is drawn once and then copied: the land, the towers and the creatures.
import { mix, ramps } from "../../art";
import type { Scheme } from "../../art";
import type { Level } from "./rules";

type C = CanvasRenderingContext2D;
type P = [x: number, y: number];
export type Ramp = (typeof ramps)[number];
const { PI, cos, sin, min, max } = Math;
export const shade = (r: Ramp, v: number) => (v < 0.45 ? mix(r[0], r[1], v / 0.45) : v < 0.8 ? mix(r[1], r[2], (v - 0.45) / 0.35) : mix(r[2], r[3], (v - 0.8) / 0.2));
export function poly(c: C, fill: string, pts: P[], line = 0.015) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = c.strokeStyle = fill; c.lineWidth = line; c.lineJoin = "round"; c.fill(); c.stroke(); }
export const ring = (n: number, rx: number, ry = rx, turn = 0): P[] => Array.from({ length: n }, (_, i) => [cos(turn + (i / n) * 2 * PI) * rx, sin(turn + (i / n) * 2 * PI) * ry]);
export function stone(c: C, r: Ramp, o: P[], mid: P = [0, 0], table = 0.5, glow = 0) {
  const t = o.map(([x, y]): P => [mid[0] + (x - mid[0]) * table, mid[1] + (y - mid[1]) * table]); poly(c, r[0], o, 0.09);
  o.forEach((a, i) => { const j = (i + 1) % o.length, b = o[j], nx = (a[0] + b[0]) / 2 - mid[0], ny = (a[1] + b[1]) / 2 - mid[1], l = Math.hypot(nx, ny) || 1; poly(c, shade(r, min(0.97, max(0.06, 0.5 + ((-nx * 0.5 - ny * 0.85) / l) * 0.4 + (i % 2 ? -0.05 : 0.05) + glow))), [a, b, t[j], t[i]]); });
  poly(c, shade(r, 0.62 + glow), t); poly(c, shade(r, 0.84 + glow * 0.5), t.slice(0, Math.ceil(t.length / 2) + 1));
}
const flip = (p: P[]): P[] => p.map(([x, y]): P => [-x, y]).reverse(), both = (p: P[]) => [p, flip(p)], part = (c: C, x: number, y: number, turn: number, f: () => void) => { c.save(); c.translate(x, y); c.rotate(turn); f(); c.restore(); };
export function eye(c: C, x: number, y: number, r: number, look = 0, lid = 0) { c.fillStyle = "#10121E"; c.beginPath(); c.arc(x, y, r * 1.2, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = "#10121E"; c.beginPath(); c.arc(x + look * r * 0.3, y + r * 0.2, r * 0.55, 0, 7); c.fill(); if (lid) { c.save(); c.beginPath(); c.arc(x, y, r * 1.22, 0, 7); c.clip(); c.translate(x, y); c.rotate(lid * 0.5); c.fillRect(-2 * r, -2 * r, 4 * r, 1.35 * r); c.restore(); } }
const shadow = (c: C, w: number, y: number) => { c.fillStyle = "rgba(6,10,20,.32)"; c.beginPath(); c.ellipse(0, y, w, w * 0.3, 0, 0, 7); c.fill(); }, feet = (c: C, t: string, x: number, y: number, r: number) => { c.fillStyle = t; for (const e of [-1, 1]) { c.beginPath(); c.ellipse(e * x, y, r, r * 0.65, 0, 0, 7); c.fill(); } };

const IRON = ["#2C3646", "#66758C", "#A8B6CA", "#EEF4FC"] as Ramp, ROCK = ["#2B2838", "#5F5A70", "#918BA4", "#CFCADC"] as Ramp, GOLD = ramps[4];
/** Hues of pebble, runner, shell, moth, cluster, mender, slick, giant and crumb, for their shards. */
export const HUE = [6, 4, 7, 5, 3, 1, 0, 2, 3];
const bodies: ((c: C, r: Ramp) => void)[] = [
  (c, r) => { shadow(c, 0.85, 0.92); feet(c, r[0], 0.42, 0.86, 0.26); stone(c, r, ring(9, 0.92, 0.84, 0.2), [0, 0], 0.64); eye(c, -0.3, 0.05, 0.22, 1); eye(c, 0.3, 0.05, 0.22, -1); },
  (c, r) => { shadow(c, 0.75, 1); c.strokeStyle = r[0]; c.lineWidth = 0.2; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.25, 0.4); c.lineTo(-0.5, 0.95); c.moveTo(0.25, 0.4); c.lineTo(0.55, 0.88); c.stroke(); stone(c, r, [[0, -1.05], [0.62, -0.45], [0.7, 0.2], [0, 0.65], [-0.7, 0.2], [-0.62, -0.45]], [0, -0.1], 0.55); poly(c, ramps[2][1], [[-0.66, -0.36], [0.66, -0.36], [0.7, -0.12], [-0.7, -0.12]], 0.04); eye(c, -0.24, 0.1, 0.2, 1, 0.4); eye(c, 0.24, 0.1, 0.2, -1, -0.4); },
  (c) => { shadow(c, 0.95, 0.92); feet(c, IRON[0], 0.5, 0.86, 0.28); stone(c, ramps[0], ring(8, 0.7, 0.66, 0.3), [0, 0.1], 0.6); stone(c, IRON, [[-1, 0.15], [-0.82, -0.6], [0, -1.02], [0.82, -0.6], [1, 0.15], [0.5, -0.05], [0, -0.18], [-0.5, -0.05]], [0, -0.45], 0.62); c.fillStyle = IRON[0]; for (const [x, y] of [[-0.62, -0.34], [0.62, -0.34], [0, -0.7]]) { c.beginPath(); c.arc(x, y, 0.09, 0, 7); c.fill(); } eye(c, -0.26, 0.24, 0.18, 1, 0.5); eye(c, 0.26, 0.24, 0.18, -1, -0.5); },
  (c, r) => { for (const p of both([[0.12, -0.25], [0.7, -0.95], [1.4, -0.72], [1.3, -0.05], [0.8, 0.12], [0.95, 0.55], [0.5, 0.65], [0.12, 0.25]])) stone(c, r, p, [p[0][0] > 0 ? 0.8 : -0.8, -0.25], 0.55); stone(c, ramps[7], [[0, -0.6], [0.28, -0.2], [0.22, 0.5], [0, 0.8], [-0.22, 0.5], [-0.28, -0.2]], [0, 0], 0.5); eye(c, -0.14, -0.1, 0.15, 1); eye(c, 0.14, -0.1, 0.15, -1); },
  (c, r) => { shadow(c, 0.9, 0.92); for (const [x, y, t] of [[-0.45, 0.35, 0.2], [0.45, 0.35, 0.7], [0, -0.4, 0]]) part(c, x, y, t, () => stone(c, r, ring(7, 0.58), [0, 0], 0.55)); eye(c, -0.24, 0.12, 0.2, 1); eye(c, 0.24, 0.12, 0.2, -1); },
  (c, r) => { shadow(c, 0.8, 0.95); feet(c, r[0], 0.36, 0.88, 0.24); stone(c, r, [[0, -0.95], [0.6, -0.6], [0.78, 0.2], [0.4, 0.8], [-0.4, 0.8], [-0.78, 0.2], [-0.6, -0.6]], [0, 0], 0.62); c.fillStyle = "#fff"; c.fillRect(-0.1, -0.78, 0.2, 0.58); c.fillRect(-0.29, -0.59, 0.58, 0.2); eye(c, -0.24, 0.22, 0.18); eye(c, 0.24, 0.22, 0.18); },
  (c, r) => { shadow(c, 0.85, 0.85); stone(c, r, [[0.1, -1.05], [0.35, -0.5], [0.85, 0.1], [0.8, 0.6], [0.3, 0.85], [-0.4, 0.85], [-0.85, 0.5], [-0.7, 0], [-0.2, -0.5]], [0, 0.15], 0.66, 0.06); poly(c, "rgba(255,255,255,.7)", [[-0.5, 0], [-0.25, -0.35], [-0.12, -0.2], [-0.35, 0.1]]); eye(c, -0.18, 0.3, 0.2, 1, 0.3); eye(c, 0.32, 0.3, 0.2, -1, -0.3); },
  (c, r) => { shadow(c, 1, 0.98); feet(c, ROCK[0], 0.5, 0.92, 0.32); for (const p of both([[0.72, -0.35], [1.12, -0.2], [1.18, 0.45], [0.95, 0.72], [0.68, 0.4]])) stone(c, ROCK, p, [p[0][0] > 0 ? 0.94 : -0.94, 0.15], 0.5); stone(c, ROCK, [[-0.45, -0.95], [0.45, -0.95], [0.85, -0.4], [0.75, 0.5], [0.35, 0.88], [-0.35, 0.88], [-0.75, 0.5], [-0.85, -0.4]], [0, 0], 0.66); stone(c, r, [[0, 0.1], [0.3, 0.35], [0, 0.72], [-0.3, 0.35]], [0, 0.38], 0.5, 0.1); for (const [x, t] of [[-0.35, -0.3], [0, 0], [0.35, 0.3]]) part(c, x, -0.85, t, () => stone(c, r, [[-0.14, 0.1], [0, -0.42], [0.14, 0.1]], [0, 0], 0.4)); eye(c, -0.3, -0.3, 0.2, 1, 0.7); eye(c, 0.3, -0.3, 0.2, -1, -0.7); },
  (c, r) => { shadow(c, 0.8, 0.9); stone(c, r, ring(6, 0.85, 0.85, 0.4), [0, 0], 0.55); eye(c, -0.25, 0.05, 0.24); eye(c, 0.3, 0.05, 0.24); },
];
export const drawBody = (c: C, k: number) => bodies[k](c, ramps[HUE[k]]);

export const TINT = [2, 4, 0, 3, 1, 5];
/** What a tower stands on: more with every level, and a crown of gold for a final form. i is 0 to 4. */
export function drawBase(c: C, k: number, i: number) {
  const r = ramps[TINT[k]]; shadow(c, 0.98, 0.55); const o = ring(8, 0.92, 0.72, PI / 8).map(([x, y]): P => [x, y + 0.22]); stone(c, i > 2 ? GOLD : IRON, o, [0, 0.12], 0.76);
  const n = i > 2 ? 4 : i + 1; for (let j = 0; j < n; j++) { const a = PI / 2 + ((j - (n - 1) / 2) * 0.62); part(c, cos(a) * 0.74, 0.2 + sin(a) * 0.6, 0, () => stone(c, r, [[0, -0.17], [0.13, 0], [0, 0.17], [-0.13, 0]], [0, 0], 0.4, 0.1)); }
}
/** The part on top, pointing right if it turns. */
export function drawHead(c: C, k: number, i: number) {
  const r = ramps[TINT[k]], s = 0.82 + min(2, i) * 0.1; c.scale(s, s);
  if (k === 0) { for (const e of i === 3 ? [-0.3, 0.3] : [0]) part(c, 0, e, 0, () => { stone(c, IRON, [[-0.5, -0.2], [0.1, -0.26], [0.1, 0.26], [-0.5, 0.2]], [-0.2, 0], 0.5); stone(c, r, [[-0.1, -0.24], [0.62, -0.13], [i === 4 ? 1.4 : 1.05, 0], [0.62, 0.13], [-0.1, 0.24]], [0.3, 0], 0.4, 0.06); }); if (i !== 3) for (const p of [[[-0.15, -0.2], [0.28, -0.72], [0.4, -0.6], [0.2, -0.16]], [[0.2, 0.16], [0.4, 0.6], [0.28, 0.72], [-0.15, 0.2]]] as P[][]) stone(c, r, p, [0.18, p[0][1] * 2], 0.4); }
  else if (k === 1) { stone(c, IRON, ring(10, 0.62), [0, 0], 0.74); stone(c, IRON, [[0.05, -0.34], [0.78, -0.4], [0.86, 0], [0.78, 0.4], [0.05, 0.34]], [0.5, 0], 0.6); if (i === 3) for (const e of [-1, 1]) part(c, 0.35, e * 0.5, e * 0.35, () => stone(c, IRON, [[-0.2, -0.16], [0.5, -0.18], [0.5, 0.18], [-0.2, 0.16]], [0.1, 0], 0.5)); c.save(); c.translate(0.72, 0); stone(c, r, ring(8, i === 4 ? 0.4 : 0.3), [0, 0], 0.55, 0.12); c.restore(); }
  else if (k === 2) { const h = i > 2 ? 1.35 : 1.1; for (const [x, w, t] of i > 0 ? [[-0.38, 0.17, 0.62], [0.38, 0.17, 0.66]] : []) stone(c, r, [[x - w, 0.28], [x - w, 0.28 - t * 0.6], [x, 0.28 - t], [x + w, 0.28 - t * 0.6], [x + w, 0.28]], [x, 0], 0.45); stone(c, r, [[-0.3, 0.38], [-0.32, -h * 0.5], [0, -h], [0.32, -h * 0.5], [0.3, 0.38]], [0, -0.2], 0.5, 0.1); if (i === 4) for (const e of [-1, 1]) part(c, e * 0.5, -0.55, e * 0.7, () => stone(c, ramps[7], [[0, -0.4], [0.12, 0], [0, 0.25], [-0.12, 0]], [0, 0], 0.4)); if (i === 3) stone(c, ramps[7], ring(6, 0.22, 0.22).map(([x, y]): P => [x, y - h * 0.45]), [0, -h * 0.45], 0.4); }
  else if (k === 3) { for (const p of both([[0.16, 0.36], [0.5, 0.3], [0.58, -0.45], [0.3, -0.95], [0.3, -0.4]])) stone(c, IRON, p, [p[0][0] > 0 ? 0.4 : -0.4, -0.1], 0.5); c.save(); c.translate(0, -0.55); stone(c, r, ring(i === 3 ? 12 : 8, 0.34 + (i > 2 ? 0.08 : 0)), [0, 0], 0.55, 0.14); c.restore(); if (i === 4) part(c, 0, -1.08, 0, () => stone(c, GOLD, [[0, -0.28], [0.14, 0], [0, 0.2], [-0.14, 0]], [0, 0], 0.4)); if (i > 0) { c.strokeStyle = r[2]; c.lineWidth = 0.07; c.beginPath(); c.ellipse(0, 0, 0.36, 0.12, 0, 0, 7); c.stroke(); } }
  else if (k === 4) { stone(c, IRON, [[-0.62, -0.28], [0, -0.36], [0, 0.36], [-0.62, 0.28]], [-0.3, 0], 0.5); stone(c, r, i === 3 ? [[-0.1, -0.5], [0.5, -0.62], [0.85, 0], [0.5, 0.62], [-0.1, 0.5]] : [[-0.1, -0.4], [0.45, -0.3], [i === 4 ? 1.15 : 0.92, 0], [0.45, 0.3], [-0.1, 0.4]], [0.3, 0], 0.5, 0.1); c.fillStyle = "#fff"; c.beginPath(); c.arc(0.3, 0, 0.13, 0, 7); c.fill(); if (i === 4) { c.strokeStyle = GOLD[2]; c.lineWidth = 0.1; c.beginPath(); c.arc(0.28, 0, 0.5, 0, 7); c.stroke(); } }
  else { const n = i > 2 ? 8 : 5 + i; for (let j = 0; j < n; j++) part(c, 0, -0.2, (j / n) * 2 * PI - PI / 2, () => stone(c, i === 3 && j % 2 ? GOLD : r, [[0.2, 0], [0.52, -0.25], [0.95, 0], [0.52, 0.25]], [0.56, 0], 0.45, 0.06)); c.save(); c.translate(0, -0.2); stone(c, i === 4 ? ramps[7] : GOLD, ring(8, 0.3), [0, 0], 0.55, 0.12); c.restore(); }
}
export const turns = (k: number) => k === 0 || k === 1 || k === 4;
/** A whole tower for the buttons. */
export function drawTower(c: C, k: number, i: number) { drawBase(c, k, i); c.save(); if (turns(k)) { c.translate(0, -0.14); c.rotate(-PI / 4); } drawHead(c, k, i); c.restore(); }
export function drawPad(c: C, S: Scheme) { const t = S.light ? "#93A0A8" : "#7685A3"; shadow(c, 0.95, 0.34); stone(c, [mix(t, "#000000", 0.45), t, mix(t, "#ffffff", 0.22), mix(t, "#ffffff", 0.45)] as Ramp, ring(8, 0.84, 0.68, PI / 8).map(([x, y]): P => [x, y + 0.08]), [0, 0.02], 0.8); }
export function drawCoin(c: C) { stone(c, GOLD, ring(6, 0.95, 0.95, PI / 6), [0, 0], 0.55, 0.06); }
export function drawHeart(c: C, on: boolean) { stone(c, on ? ramps[6] : (["#222837", "#3A4358", "#4A556E", "#5F6B86"] as Ramp), [[0, -1], [0.66, -0.3], [0.5, 0.6], [0, 1], [-0.5, 0.6], [-0.66, -0.3]], [0, 0], 0.5, on ? 0.08 : 0); }
export function drawSplinter(c: C, hue: number) { const r = ramps[hue]; poly(c, r[1], [[0, -1], [0.45, 0.1], [0, 1], [-0.4, 0]]); poly(c, r[2], [[0, -1], [0.05, 0.2], [0, 1], [-0.4, 0]]); poly(c, r[3], [[0, -1], [0.05, 0.2], [-0.4, 0]]); }

// ---- the land ------------------------------------------------------------------------------------------

/** A new land every ten levels: ground hue, road colour, hues of what grows there. */
const LANDS: [ground: number, road: string, deco: number[]][] = [[1, "#C9B68E", [1, 6, 1]], [3, "#B9A6C9", [3, 5, 0]], [0, "#B7C9DA", [0, 7, 6]], [2, "#D3A98A", [2, 4, 2]], [6, "#B4CFC6", [6, 1, 4]], [5, "#DCC0C4", [5, 3, 7]]];
/** Paints the whole field, w x h units from x0, y0, with the board's own corner at 0, 0. */
export function land(c: C, l: Level, S: Scheme, x0: number, y0: number, w: number, h: number, W: number, H: number) {
  const [g, roadTint, deco] = LANDS[Math.floor((l.n - 1) / 10) % LANDS.length], q = ramps[g], L = !!S.light; let seed = l.n * 97 + 13; const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const low = L ? mix(S.bottom, q[2], 0.42) : mix(mix(S.bottom, "#0C1018", 0.3), q[0], 0.55), high = L ? mix(low, "#ffffff", 0.34) : mix(low, q[1], 0.3); c.fillStyle = low; c.fillRect(x0, y0, w, h);
  // The ground is cut like a stone too: big flat facets, lighter towards the upper left.
  const n = 1.5, at = (i: number, j: number): P => { const a = Math.abs(Math.sin(i * 127.1 + j * 311.7 + l.n) * 43758.5) % 1, b = (a * 7919) % 1; return [(i + a * 0.7 - 0.35) * n, (j + b * 0.7 - 0.35) * n]; };
  for (let j = Math.floor(y0 / n) - 1; j * n < y0 + h + n; j++) for (let i = Math.floor(x0 / n) - 1; i * n < x0 + w + n; i++) { const a = at(i, j), b = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1), v = Math.abs(Math.sin(i * 12.9 + j * 78.2 + l.n * 3)); poly(c, mix(low, high, v * 0.75), [a, b, e]); poly(c, mix(low, high, ((v * 7) % 1) * 0.55), [b, d, e]); }
  // The road.
  const road = L ? mix(roadTint, "#ffffff", 0.35) : mix(roadTint, low, 0.34), line = (t: string, wide: number, dy = 0) => { c.strokeStyle = t; c.lineWidth = wide; c.lineJoin = c.lineCap = "round"; for (const p of l.ways) { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x + 0.5, y + 0.5 + dy) : c.moveTo(x + 0.5, min(y, -1.5) + 0.5 + dy))); c.stroke(); } };
  line(mix(low, "#000000", L ? 0.22 : 0.5), 0.94, 0.07); line(mix(road, "#000000", 0.28), 0.86); line(road, 0.74, -0.02);
  for (const p of l.ways) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], m = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]); for (let d = 0; d < m * 2.4; d++) { const t = (d + rnd()) / (m * 2.4), x = a[0] + (b[0] - a[0]) * t + 0.5 + (rnd() - 0.5) * 0.5, y = a[1] + (b[1] - a[1]) * t + 0.5 + (rnd() - 0.5) * 0.5; if (y < y0) continue; c.fillStyle = mix(road, rnd() < 0.5 ? "#000000" : "#ffffff", 0.13); c.beginPath(); c.ellipse(x, y, 0.05 + rnd() * 0.07, 0.04 + rnd() * 0.04, 0, 0, 7); c.fill(); } }
  // Crystals and stones wherever nothing else is.
  const used = (x: number, y: number) => l.pads.some(([a, b]) => Math.hypot(a + 0.5 - x, b + 0.5 - y) < 1.05) || l.ways.some((p) => p.some((b, i) => { if (!i) return false; const a = p[i - 1], dx = max(min(a[0], b[0]) + 0.5 - x, 0, x - max(a[0], b[0]) - 0.5), dy = max(min(a[1], b[1]) + 0.5 - y, 0, y - max(a[1], b[1]) - 0.5); return Math.hypot(dx, dy) < 0.78; })), spots: P[] = [];
  for (let i = 0; i < 300 && spots.length < 34 + w * h * 0.06; i++) { const x = x0 + rnd() * w, y = y0 + rnd() * h, inside = x > -0.2 && x < W + 0.2 && y > -0.2 && y < H + 0.2; if (used(x, y) || (Math.abs(x - 4.5) < 1.6 && y > 10.2 && y < H + 1) || spots.some(([a, b]) => Math.hypot(a - x, b - y) < (inside ? 0.62 : 0.8))) continue; spots.push([x, y]); }
  for (const [x, y] of spots.sort((a, b) => a[1] - b[1])) { const k = rnd(), s = 0.3 + rnd() * 0.3; c.save(); c.translate(x, y); c.scale(s, s); shadow(c, 0.9, 0.05); if (k < 0.68) { const r = ramps[deco[Math.floor(rnd() * 3)]], t = (L ? r.map((v) => mix(v, low, 0.3)) : r.map((v) => mix(v, low, 0.5))) as Ramp; for (const [a, b, d, e] of k < 0.3 ? [[0, 0.26, 1.5, 0.05]] : [[-0.42, 0.2, 0.8, -0.3], [0.4, 0.22, 0.95, 0.3], [0, 0.28, 1.55, 0]]) { poly(c, t[1], [[a - b, 0.05], [a - b + e * 0.7, -d * 0.7], [a + e, -d], [a + b + e * 0.7, -d * 0.64], [a + b, 0.05]], 0.05); poly(c, t[2], [[a - b, 0.05], [a - b + e * 0.7, -d * 0.7], [a + e, -d], [a + e * 0.8, -d * 0.6], [a, 0.05]]); } } else stone(c, ROCK.map((v) => mix(v, low, L ? 0.35 : 0.45)) as Ramp, [[-0.8, 0.1], [-0.6, -0.5], [0, -0.75], [0.65, -0.45], [0.8, 0.1]], [0, -0.25], 0.55); c.restore(); }
}
/** The gate at the end of the road, with its middle at 0, 0: two pillars of quartz and an arch. */
export function drawGate(c: C) { const r = ramps[7]; shadow(c, 1.25, 0.6); for (const e of [-1, 1]) { stone(c, r, [[e * 1.15, 0.6], [e * 1.2, -0.5], [e * 0.95, -1.05], [e * 0.66, -0.5], [e * 0.62, 0.6]], [e * 0.92, -0.1], 0.5); part(c, e * 1.32, 0.35, e * 0.35, () => stone(c, ramps[6], [[-0.14, 0.2], [-0.12, -0.3], [0, -0.55], [0.12, -0.3], [0.14, 0.2]], [0, 0], 0.4)); } stone(c, r, [[-0.95, -0.72], [-0.5, -1.22], [0, -1.38], [0.5, -1.22], [0.95, -0.72], [0.5, -0.84], [0, -0.94], [-0.5, -0.84]], [0, -1.05], 0.6); part(c, 0, -1.2, 0, () => stone(c, ramps[6], [[0, -0.36], [0.24, 0], [0, 0.32], [-0.24, 0]], [0, 0], 0.45, 0.12)); }

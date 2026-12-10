// The look of Hoop Streak: the camera, the view out of an open geode, and the pictures drawn once.
import { canvas, drawGem, glowCanvas, mix, ramps } from "../../art";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
const { cos, PI, sin } = Math;
export const W = 10, H = 18;
/** The camera stands behind the ball, a little higher than the rim, and looks straight ahead. */
const F = 54, BACK = 7, EYE = 3.1, SKY = 2.9;
export const size = (z: number) => F / (z + BACK);
export const at = (x: number, y: number, z: number): [number, number] => [W / 2 + x * size(z), SKY - (y - EYE) * size(z)];
/** From the ball up to the rim on the screen, and how wide a metre is there. */
export const RISE = at(0, r.START.y, 0)[1] - at(0, r.RIM, r.FAR)[1], METRE = size(r.FAR);
const path = (c: C, ...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
const fill = (c: C, colour: string, ...p: number[]) => { c.fillStyle = colour; path(c, ...p); c.fill(); };

/** Sky from top to bottom, then the colours of the far and near crystals. */
export const ZONES: { sky: [string, string, string]; far: number; near: number; sun: number }[] = [
  { sky: ["#1B2A5E", "#4D5FA8", "#E9A07C"], far: 0, near: 3, sun: 4 }, { sky: ["#0E3A4A", "#2C8A92", "#BDE7C4"], far: 6, near: 1, sun: 7 }, { sky: ["#3A1650", "#8C3B78", "#F3A08A"], far: 5, near: 3, sun: 4 }, { sky: ["#0B1030", "#27306E", "#6E6BC2"], far: 3, near: 0, sun: 7 },
  { sky: ["#4A1A22", "#A8442F", "#F5C06A"], far: 4, near: 2, sun: 4 }, { sky: ["#0A2A22", "#1E6B56", "#8FD6A0"], far: 1, near: 6, sun: 7 }, { sky: ["#1C1038", "#5A2C8C", "#D49AE0"], far: 3, near: 5, sun: 5 },
];
/** The world behind the hoops for one zone. up and side: how much more there is to see above, below and beside. */
export function view(c: C, zone: number, up: number, side: number) {
  const Z = ZONES[zone % ZONES.length], s = { seed: 31 + (zone % ZONES.length) * 77 }, f = (a: number, b: number) => a + (b - a) * r.luck(s), L = -side, E = W + side, T = -up, B = H + up, hz = 12.9;
  const g = c.createLinearGradient(0, T, 0, hz); g.addColorStop(0, Z.sky[0]); g.addColorStop(0.6, Z.sky[1]); g.addColorStop(1, Z.sky[2]); c.fillStyle = g; c.fillRect(L, T, E - L, B - T);
  for (let i = 0; i < 40; i++) { c.globalAlpha = f(0.15, 0.7); c.fillStyle = "#ffffff"; c.beginPath(); c.arc(f(L, E), f(T, 7), f(0.02, 0.055), 0, 7); c.fill(); } c.globalAlpha = 1;
  // A gem for a sun, with rings of light.
  const sx = 5 + (zone % 2 ? 2.6 : -2.7), sy = 9.4; for (let i = 4; i > 0; i--) { c.globalAlpha = 0.07; c.fillStyle = ramps[Z.sun][3]; c.beginPath(); c.arc(sx, sy, 0.8 + i * 0.75, 0, 7); c.fill(); } c.globalAlpha = 0.92; drawGem(c, Z.sun === 7 ? 0 : Z.sun, sx, sy, 0.95); c.globalAlpha = 1;
  // Far away, crystal mountains.
  for (const [n, tall, g, dim] of [[9, 3.4, Z.far, 0.62], [12, 2.1, Z.near, 0.38]] as const) for (let i = 0; i < n; i++) {
    const x = L + ((i + f(0.1, 0.9)) * (E - L)) / n, h = f(0.5, 1) * tall, w = f(0.45, 0.95), lean = f(-0.4, 0.4), q = ramps[g], k = (v: string) => mix(v, Z.sky[2], dim * 0.7), top = hz - h;
    fill(c, k(q[1]), x - w, hz, x - w * 0.9 + lean, top + h * 0.28, x + lean, top, x - w * 0.1 + lean, hz); fill(c, k(q[0]), x - w * 0.1 + lean, hz, x + lean, top, x + w * 0.85 + lean, top + h * 0.34, x + w, hz); fill(c, k(q[2]), x - w * 0.9 + lean, top + h * 0.28, x + lean, top, x - w * 0.15 + lean, top + h * 0.42);
  }
  // The court: cut stone in perspective.
  const [, edge] = at(0, 0, 9.5), base = mix(ramps[Z.near][0], "#0A0A18", 0.35); c.fillStyle = base; c.fillRect(L, edge, E - L, B - edge);
  for (let i = 0; i < 17; i++) for (let j = -9; j < 9; j++) { const a = i * 0.72 - 2.6, b = a + 0.72, x = (j + (i % 2) * 0.5) * 0.72; fill(c, mix(base, ramps[Z.near][1], 0.03 + (((i * 5 + j * 3 + 60) % 7) / 7) * 0.2 + (i / 17) * 0.14), ...at(x, 0, a), ...at(x + 0.72, 0, a), ...at(x + 0.72, 0, b), ...at(x, 0, b)); }
  c.strokeStyle = mix(ramps[Z.near][2], "#ffffff", 0.3); c.lineWidth = 0.06; c.beginPath(); c.moveTo(L, edge); c.lineTo(E, edge); c.stroke();
  c.globalAlpha = 0.5; c.lineWidth = 0.07; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(...at(1.7 * cos((i * PI) / 20), 0, r.FAR + 1.2 * sin((i * PI) / 20))); c.stroke(); c.globalAlpha = 1;
  // The rim of the geode we look out of.
  const shard = (x: number, y: number, a: number, l: number, w: number, g: number) => { const q = ramps[g], k = (v: string) => mix(v, "#0B0A1C", 0.42); c.save(); c.translate(x, y); c.rotate(a); fill(c, k(q[1]), -w, 0.6, -w * 0.15, 0.6, -w * 0.15, -l * 0.84, -w, -l * 0.74); fill(c, k(q[0]), -w * 0.15, 0.6, w, 0.6, w, -l * 0.7, -w * 0.15, -l * 0.84); fill(c, k(q[2]), -w, -l * 0.74, -w * 0.15, -l * 0.84, 0, -l); fill(c, k(q[1]), -w * 0.15, -l * 0.84, w, -l * 0.7, 0, -l); c.restore(); };
  for (let i = 0; i < 11; i++) for (const m of [0, 1]) { const y = T + ((i + f(0, 0.8)) * (B - T)) / 11; shard(m ? E : L, y, (m ? -1 : 1) * f(1.2, 1.9), f(0.5, 1.15), f(0.18, 0.36), i % 3 ? Z.near : Z.far); }
  for (let i = 0; i < 12; i++) shard(L + ((i + f(0.1, 0.9)) * (E - L)) / 12, T, PI + f(-0.3, 0.3), f(0.4, 1.2), f(0.2, 0.4), i % 3 ? Z.near : Z.far);
}

export interface Set { px: number; /** A quarter turn in ten steps. */ ball: HTMLCanvasElement[]; hot: HTMLCanvasElement[]; glows: HTMLCanvasElement[]; life: HTMLCanvasElement }
export function pictures(px: number): Set {
  const make = (w: number, f: (c: C) => void) => { const [e, c] = canvas(w * px, w * px); c.scale(px, px); f(c); return e; };
  const ball = (a: number, b: number, spin: number) => (c: C) => { const n = 16, q = ramps[a], p = ramps[b]; c.translate(1, 1); for (let i = 0; i < n; i++) { const t = (i * 2 * PI) / n, u = t + (2 * PI) / n, v = 0.5 - 0.5 * (cos(t + 0.2) * 0.5 + sin(t + 0.2) * 0.8); c.fillStyle = c.strokeStyle = mix(p[1], q[0], 1 - v); c.lineWidth = 0.02; path(c, cos(t), sin(t), cos(u), sin(u), 0, 0); c.fill(); c.stroke(); const k = 0.66; c.fillStyle = c.strokeStyle = mix(q[1], p[2], v * 0.8); path(c, cos(t + 0.2) * k, sin(t + 0.2) * k, cos(u + 0.2) * k, sin(u + 0.2) * k, -0.1, -0.12); c.fill(); c.stroke(); } c.globalAlpha = 0.55; c.fillStyle = "#ffffff"; c.beginPath(); c.ellipse(-0.36, -0.44, 0.22, 0.13, -0.7, 0, 7); c.fill(); c.globalAlpha = 1; c.strokeStyle = "rgba(70,25,5,.75)"; c.lineWidth = 0.075; c.beginPath(); c.moveTo(0, -0.98); c.lineTo(0, 0.98); c.stroke(); for (const o of [0, PI / 2]) { const v = sin(spin + o), up = cos(spin + o) > 0; c.beginPath(); c.ellipse(0, 0, 0.96, Math.abs(v) * 0.96, 0, up === v > 0 ? 0 : PI, up === v > 0 ? PI : 2 * PI); c.stroke(); } };
  const turns = (a: number, b: number) => Array.from({ length: 10 }, (_, i) => make(2, ball(a, b, ((i + 0.5) * PI) / 20)));
  return { px, ball: turns(4, 4), hot: turns(2, 4), life: make(1, (c) => { drawGem(c, 5, 0.5, 0.5, 0.44); }), glows: ramps.map((q) => { const [e, c] = canvas(96, 96); c.drawImage(glowCanvas(96), 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = q[2]; c.fillRect(0, 0, 96, 96); return e; }) };
}
/** The sign of a choice, about one unit high. */
export function sign(c: C, k: number, x: number, y: number) {
  c.save(); c.translate(x, y); c.strokeStyle = c.fillStyle = "#ffffff"; c.lineWidth = 0.11; c.lineCap = c.lineJoin = "round"; const line = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  if (k === r.WIDER) { c.beginPath(); c.ellipse(0, 0, 0.32, 0.12, 0, 0, 7); c.stroke(); line(-0.42, -0.14, -0.58, 0, -0.42, 0.14); line(0.42, -0.14, 0.58, 0, 0.42, 0.14); }
  if (k === r.LIFE) drawGem(c, 5, 0, 0, 0.48);
  if (k === r.EMBER) { c.fillStyle = ramps[4][2]; c.beginPath(); c.moveTo(0.04, -0.55); c.bezierCurveTo(0.14, -0.22, 0.44, -0.12, 0.38, 0.2); c.bezierCurveTo(0.3, 0.52, -0.3, 0.52, -0.38, 0.2); c.bezierCurveTo(-0.4, -0.04, -0.18, -0.08, -0.2, -0.26); c.bezierCurveTo(-0.04, -0.2, 0.08, -0.34, 0.04, -0.55); c.fill(); }
  if (k === r.CALM) { for (const q of [-0.24, 0, 0.24]) line(-0.45, q, -0.2, q - 0.08, 0.1, q + 0.08, 0.45, q); }
  if (k === r.SOFT) { c.beginPath(); c.ellipse(0, 0.2, 0.46, 0.15, 0, 0, 7); c.stroke(); c.beginPath(); c.arc(0, -0.22, 0.2, 0, 7); c.fill(); }
  if (k === r.GOLD) { c.strokeStyle = ramps[4][2]; c.beginPath(); c.ellipse(0, 0.05, 0.4, 0.2, 0, 0, 7); c.stroke(); line(0, -0.5, 0, -0.3); line(-0.36, -0.38, -0.28, -0.22); line(0.36, -0.38, 0.28, -0.22); }
  c.restore();
}

// Pictures of stones, bombs and the moonlit ridge, drawn once and copied.
import { mix, ramps } from "../../art";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const dice = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return ((seed >>> 8) & 0xffff) / 65536; };
const sheet = (px: number, py = px): [HTMLCanvasElement, C] => { const e = document.createElement("canvas"); e.width = Math.max(2, Math.ceil(px)); e.height = Math.max(2, Math.ceil(py)); return [e, e.getContext("2d")!]; };
const poly = (c: C, t: string, p: number[]) => { c.fillStyle = c.strokeStyle = t; c.lineWidth = 0.012; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); c.stroke(); };

export type Mark = "frost" | "frenzy" | "double" | "life" | "blade" | "true" | "purse" | "flow" | "pad";
/** White signs on special stones, about 1 high. */
export function mark(c: C, m: Mark) {
  c.lineCap = c.lineJoin = "round"; c.lineWidth = 0.13; c.beginPath();
  const line = (...p: number[]) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
  if (m === "frost") { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5236, x = Math.cos(a), y = Math.sin(a); line(0, 0, x * 0.56, y * 0.56); line(Math.cos(a - 0.45) * 0.52, Math.sin(a - 0.45) * 0.52, x * 0.32, y * 0.32, Math.cos(a + 0.45) * 0.52, Math.sin(a + 0.45) * 0.52); } c.lineWidth = 0.09; c.stroke(); }
  else if (m === "frenzy") { line(0.12, -0.58, -0.3, 0.08, 0.02, 0.08, -0.12, 0.58, 0.32, -0.12, 0, -0.12); c.closePath(); c.fill(); }
  else if (m === "double") { c.font = "700 0.8px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("×2", 0, 0.04); }
  else if (m === "life") { c.moveTo(0, 0.5); c.bezierCurveTo(-0.85, -0.1, -0.4, -0.72, 0, -0.26); c.bezierCurveTo(0.4, -0.72, 0.85, -0.1, 0, 0.5); c.fill(); }
  else if (m === "blade") { c.moveTo(-0.5, 0.5); c.quadraticCurveTo(0.35, 0.3, 0.52, -0.52); c.quadraticCurveTo(0.05, 0.05, -0.5, 0.5); c.fill(); line(-0.5, -0.1, -0.2, -0.4); line(0.2, 0.5, 0.45, 0.25); c.lineWidth = 0.1; c.stroke(); }
  else if (m === "true") { c.arc(0, 0, 0.4, 0, TAU); line(-0.6, 0, -0.2, 0); line(0.2, 0, 0.6, 0); line(0, -0.6, 0, -0.2); line(0, 0.2, 0, 0.6); c.lineWidth = 0.1; c.stroke(); }
  else if (m === "purse") { for (const [x, y] of [[-0.3, 0.22], [0.3, 0.22], [0, -0.3]]) { c.moveTo(x, y - 0.28); c.lineTo(x + 0.26, y); c.lineTo(x, y + 0.28); c.lineTo(x - 0.26, y); c.closePath(); } c.fill(); }
  else if (m === "flow") { for (const y of [-0.28, 0.02, 0.32]) { c.moveTo(-0.5, y); c.bezierCurveTo(-0.2, y - 0.28, 0.1, y + 0.28, 0.5, y - 0.04); } c.lineWidth = 0.11; c.stroke(); }
  else { line(0, -0.56, 0.46, -0.36, 0.4, 0.2, 0, 0.56, -0.4, 0.2, -0.46, -0.36); c.closePath(); c.stroke(); }
}
/** A round cut stone with a sign on it, for everything that does something. Radius 1 in a square of 2.2. */
export function signStone(g: number, m: Mark, px: number) {
  const [e, c] = sheet(px), q = ramps[g]; c.translate(px / 2, px / 2); c.scale(px / 2.2, px / 2.2);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU, lit = 0.5 + 0.5 * Math.cos((a + b) / 2 + 2.2); poly(c, mix(q[0], q[3], Math.min(1, lit * 0.95 + (i % 2 ? 0.1 : 0))), [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(b) * 0.78, Math.sin(b) * 0.78, Math.cos(a) * 0.78, Math.sin(a) * 0.78]); }
  c.beginPath(); c.arc(0, 0, 0.79, 0, TAU); c.fillStyle = g === 7 ? "#3B5A78" : mix(q[1], q[0], 0.45); c.fill(); c.lineWidth = 0.05; c.strokeStyle = q[2]; c.stroke(); c.fillStyle = c.strokeStyle = "#fff"; mark(c, m); return e;
}
/** Black glass with spikes and a hot core: nothing else looks like it. Radius 1 in a square of 2.8. */
export function bombSprite(px: number) {
  const [e, c] = sheet(px); c.translate(px / 2, px / 2); c.scale(px / 2.8, px / 2.8); const red = ramps[2];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, g = (d: number, m: number) => [Math.cos(a + d) * m, Math.sin(a + d) * m]; poly(c, red[2], [...g(-0.27, 0.84), ...g(0, 1.4), ...g(0.27, 0.84)]); poly(c, "#7C6D8E", [...g(-0.22, 0.8), ...g(0, 1.26), ...g(0, 0.8)]); poly(c, "#2B2436", [...g(0.22, 0.8), ...g(0, 1.26), ...g(0, 0.8)]); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, b = ((i + 1) / 9) * TAU, lit = 0.5 + 0.5 * Math.cos((a + b) / 2 + 2.2), k = mix("#14101C", "#85769A", lit); poly(c, k, [Math.cos(a) * 0.92, Math.sin(a) * 0.92, Math.cos(b) * 0.92, Math.sin(b) * 0.92, Math.cos(b) * 0.5, Math.sin(b) * 0.5, Math.cos(a) * 0.5, Math.sin(a) * 0.5]); }
  c.strokeStyle = red[1]; c.lineWidth = 0.06; for (let i = 0; i < 9; i += 2) { const a = (i / 9) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 0.5, Math.sin(a) * 0.5); c.lineTo(Math.cos(a + 0.1) * 0.85, Math.sin(a + 0.1) * 0.85); c.stroke(); }
  c.beginPath(); c.arc(0, 0, 0.5, 0, TAU); c.fillStyle = red[0]; c.fill(); c.strokeStyle = red[1]; c.stroke(); c.strokeStyle = red[3]; c.lineWidth = 0.15; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.2, -0.2); c.lineTo(0.2, 0.2); c.moveTo(0.2, -0.2); c.lineTo(-0.2, 0.2); c.stroke(); return e;
}
/** The great geode: rock outside, and with `open` the crystals inside. Radius 1 in a square of 2.2. */
export function geodeSprite(g: number, open: boolean, px: number) {
  const [e, c] = sheet(px), r = dice(9 + g), q = ramps[g]; c.translate(px / 2, px / 2); c.scale(px / 2.2, px / 2.2); const edge = Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * TAU, m = 0.9 + r() * 0.12; return [Math.cos(a) * m, Math.sin(a) * m]; }), inner = edge.map(([x, y]) => [x * (0.5 + r() * 0.18) - 0.06, y * (0.5 + r() * 0.18) - 0.08]);
  for (let i = 0; i < 15; i++) { const j = (i + 1) % 15, a = Math.atan2(edge[i][1], edge[i][0]), lit = 0.5 + 0.5 * Math.cos(a + 2.3); poly(c, mix("#3B302E", "#A08E80", lit * 0.9), [...edge[i], ...edge[j], ...inner[i]]); poly(c, mix("#4A3D39", "#B3A190", lit * 0.8 + 0.08), [...inner[i], ...edge[j], ...inner[j]]); }
  poly(c, "#8C7A6E", inner.flat());
  if (open) { c.beginPath(); c.arc(0, 0, 0.8, 0, TAU); c.fillStyle = q[3]; c.fill(); c.beginPath(); c.arc(0, 0, 0.75, 0, TAU); c.fillStyle = q[0]; c.fill(); for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, l = 0.15 + r() * 0.35, h = 0.17; poly(c, mix(q[1], q[2], r()), [Math.cos(a - h) * 0.74, Math.sin(a - h) * 0.74, Math.cos(a) * 0.74, Math.sin(a) * 0.74, Math.cos(a) * l, Math.sin(a) * l]); poly(c, mix(q[1], q[0], r()), [Math.cos(a + h) * 0.74, Math.sin(a + h) * 0.74, Math.cos(a) * 0.74, Math.sin(a) * 0.74, Math.cos(a) * l, Math.sin(a) * l]); } }
  else for (let i = 0; i < 16; i++) { c.fillStyle = r() < 0.5 ? "#5D4E48" : "#C2B2A2"; const a = r() * TAU, m = r() * 0.75; c.beginPath(); c.arc(Math.cos(a) * m, Math.sin(a) * m, 0.02 + r() * 0.04, 0, TAU); c.fill(); }
  return e;
}
/** A far ridge of crystals right across, with a cut moon above it. W by H world units. */
export function ridgeSprite(hue: number, next: number, top: string, back: string, light: boolean, W: number, H: number, k: number) {
  const [e, c] = sheet(W * k, H * k), r = dice(31 + hue * 7), q = ramps[hue], m = Math.min(W * 0.3, H * 0.2), mx = W * 0.7, my = H * 0.27; c.scale(k, k);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, b = ((i + 1) / 18) * TAU, s = (i % 3) * 0.02; for (const [from, to, d] of [[1, 0.66, 0.1], [0.66, 0, 0.15]]) poly(c, mix(top, light ? q[1] : q[2], d + s), [mx + Math.cos(a) * m * from, my + Math.sin(a) * m * from, mx + Math.cos(b) * m * from, my + Math.sin(b) * m * from, mx + Math.cos(b) * m * to, my + Math.sin(b) * m * to, mx + Math.cos(a) * m * to, my + Math.sin(a) * m * to]); }
  c.fillStyle = ramps[hue][light ? 1 : 2]; for (let i = 0; i < 40; i++) { c.globalAlpha = 0.12 + r() * 0.35; const z = 0.03 + r() * 0.05; c.fillRect(r() * W, r() * H * 0.75, z, z); } c.globalAlpha = 1;
  for (let row = 0; row < 3; row++) { const t = (light ? 0.14 : 0.07) + row * 0.07, p = ramps[row === 1 ? next : hue]; for (let x = -0.5; x < W + 0.5; x += 0.55 + r() * 0.5) {
    const dip = Math.abs(x / W - 0.5) * 2, h = H * (0.07 + dip * 0.16) * (1.25 - row * 0.3) * (0.55 + r() * 0.8), w = 0.3 + r() * 0.4, lean = (x / W - 0.5) * 0.9 + (r() - 0.5) * 0.5, u = x + lean;
    poly(c, mix(back, p[light ? 1 : 2], t * 1.25), [x - w, H, u - w, H - h * 0.8, u, H - h, u, H - h * 0.74, x, H]); poly(c, mix(back, p[1], t), [x, H, u, H - h * 0.74, u, H - h, u + w, H - h * 0.8, x + w, H]); } }
  return e;
}
export function haloSprite(colour: string) { const [e, c] = sheet(128), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, colour + Math.round(255 * (1 - i / 8) ** 2).toString(16).padStart(2, "0")); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return e; }

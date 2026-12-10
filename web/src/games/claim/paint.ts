// The hidden pictures of Land Claim, the rock that covers them, and the signs on relics. All drawn once and copied.
import { drawGem, mix, ramps } from "../../art";

type C = CanvasRenderingContext2D;
type Roll = () => number;
const TAU = Math.PI * 2, { cos, sin, abs, min, max } = Math;
export const dice = (seed: number): Roll => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sheet = (px: number, py = px): [HTMLCanvasElement, C] => { const e = document.createElement("canvas"); e.width = max(2, Math.ceil(px)); e.height = max(2, Math.ceil(py)); return [e, e.getContext("2d")!]; };
const poly = (c: C, t: string, ...p: number[]) => { c.fillStyle = c.strokeStyle = t; c.lineWidth = 0.06; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); c.stroke(); };
const disc = (c: C, t: string, x: number, y: number, r: number) => { c.fillStyle = t; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
/** A cut round stone as a sun or moon. */
const cut = (c: C, x: number, y: number, r: number, a: string, b: string, n = 14) => { for (let i = 0; i < n; i++) { const u = (i / n) * TAU, v = ((i + 1) / n) * TAU, l = 0.5 + 0.5 * cos(u + 2.2); for (const [m, k, d] of [[1, 0.62, 0], [0.62, 0, 0.25]]) poly(c, mix(a, b, min(1, max(0, l * 0.8 + d + (i % 2) * 0.08))), x + cos(u) * r * m, y + sin(u) * r * m, x + cos(v) * r * m, y + sin(v) * r * m, x + cos(v) * r * k, y + sin(v) * r * k, x + cos(u) * r * k, y + sin(u) * r * k); } };
/** Triangles over the whole sheet, coloured by a function of their middle. */
function facets(c: C, w: number, h: number, size: number, r: Roll, tint: (x: number, y: number) => string) {
  const nx = Math.ceil(w / size) + 2, ny = Math.ceil(h / size) + 2, p: [number, number][][] = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => [(i - 1 + (r() - 0.5) * 0.7 + (j % 2) * 0.5) * size, (j - 0.6 + (r() - 0.5) * 0.7) * size]));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const t of [[p[j][i], p[j][i + 1], p[j + 1][i]], [p[j][i + 1], p[j + 1][i + 1], p[j + 1][i]]]) poly(c, tint((t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3), ...t.flat());
}
/** A crystal standing on y. */
const spire = (c: C, q: readonly string[], x: number, y: number, w: number, h: number, lean = 0) => { const u = x + lean; poly(c, q[2], x - w, y, u - w, y - h * 0.8, u, y - h, u, y - h * 0.74, x, y); poly(c, q[1], x, y, u, y - h * 0.74, u, y - h, u + w, y - h * 0.8, x + w, y); };

type Picture = (c: C, w: number, h: number, g: number, r: Roll) => void;
const agate: Picture = (c, w, h, g, r) => {
  const q = ramps[g], o = ramps[(g + 2) % 8], cx = w * (0.35 + r() * 0.3), cy = h * (0.35 + r() * 0.3), p = [r() * 6, r() * 6, r() * 6]; let k = Math.hypot(w, h) * 0.75, i = 0; const tones = [q[0], q[1], q[2], q[3], q[2], o[1], q[1], o[2], q[0], q[3]];
  while (k > 3) { c.fillStyle = tones[i++ % 10]; c.beginPath(); for (let a = 0; a < TAU; a += 0.05) { const m = k * (1 + 0.09 * sin(a * 3 + p[0]) + 0.05 * sin(a * 5 + p[1]) + 0.02 * sin(a * 11 + p[2])); c.lineTo(cx + cos(a) * m * 0.8, cy + sin(a) * m); } c.fill(); k -= (i % 4 === 3 ? 0.7 : 1.3 + r() * 2.2); }
  for (let j = 0; j < 22; j++) { const a = (j / 22) * TAU; poly(c, mix(q[2], q[3], r()), cx + cos(a - 0.14) * 3.4, cy + sin(a - 0.14) * 4.2, cx + cos(a + 0.14) * 3.4, cy + sin(a + 0.14) * 4.2, cx + cos(a) * 1.4, cy + sin(a) * 1.8); }
};
const peaks: Picture = (c, w, h, g, r) => {
  const warm = [4, 5, 2][g % 3], q = ramps[g], a = ramps[warm]; facets(c, w, h, w / 8, r, (_, y) => mix(a[2], mix(q[1], q[0], 0.3), min(1, abs(y - h * 0.5) / (h * 0.6)) + (r() - 0.5) * 0.08)); cut(c, w * (0.3 + r() * 0.4), h * 0.3, w * 0.17, a[2], a[3]);
  for (let k = 0; k < 4; k++) { const y = h * (0.42 + k * 0.1), t = k / 4; for (let x = -4; x < w + 6; x += w * (0.16 + r() * 0.12)) { const m = w * (0.16 + r() * 0.1), up = h * (0.1 + r() * 0.12) * (1 - t * 0.3), far = mix(q[0], a[1], 0.45 - t * 0.4); poly(c, mix(far, q[3], 0.22), x - m, y + h * 0.1, x, y - up, x + m * 0.2, y + h * 0.1); poly(c, far, x + m * 0.2, y + h * 0.1, x, y - up, x + m, y + h * 0.1); if (k < 2) poly(c, q[3], x - m * 0.24, y - up + (h * 0.1 + up) * 0.24, x, y - up, x + m * 0.22, y - up + (h * 0.1 + up) * 0.22, x, y - up * 0.62); } c.fillStyle = mix(q[0], a[1], 0.4 - t * 0.35); c.fillRect(0, y + h * 0.09, w, h); }
  const sea = h * 0.82; facets(c, w, h, w / 9, r, () => "rgba(0,0,0,0)"); for (let i = 0; i < 26; i++) { const y = sea + (i / 26) * (h - sea); c.fillStyle = mix(q[1], i % 3 ? q[0] : a[2], 0.3 + r() * 0.5); c.fillRect(0, y, w, (h - sea) / 25); } for (let i = 0; i < 24; i++) { c.fillStyle = a[3]; c.globalAlpha = 0.3 + r() * 0.5; c.fillRect(r() * w, sea + 1 + r() * (h - sea), 1 + r() * 4, 0.22); } c.globalAlpha = 1;
};
const bloom: Picture = (c, w, h, g, r) => {
  const base = ramps[(g + 4) % 8], cx = w / 2, cy = h / 2, far = Math.hypot(w, h) / 2; facets(c, w, h, w / 9, r, (x, y) => mix(base[1], base[0], min(1, Math.hypot(x - cx, y - cy) / far + r() * 0.2))); const n = 8 + 2 * Math.floor(r() * 3);
  for (let k = 5; k >= 0; k--) { const q = ramps[[g, (g + 1) % 8, (g + 3) % 8][k % 3]], m = far * (0.16 + k * 0.15), z = (TAU / n) * 0.56; for (let i = 0; i < n; i++) { const a = ((i + (k % 2) / 2) / n) * TAU, p = (d: number, f: number) => [cx + cos(a + d) * m * f, cy + sin(a + d) * m * f]; poly(c, q[2], ...p(0, 0.15), ...p(-z, 0.62), ...p(0, 1)); poly(c, q[1], ...p(0, 0.15), ...p(z, 0.62), ...p(0, 1)); poly(c, q[3], ...p(0, 0.42), ...p(-z * 0.3, 0.64), ...p(0, 0.84), ...p(z * 0.3, 0.64)); } }
  drawGem(c, 4, cx, cy, w * 0.09);
};
const pond: Picture = (c, w, h, g, r) => {
  const q = ramps[[0, 6, 1][g % 3]]; facets(c, w, h, w / 8, r, (x, y) => mix(q[0], q[1], 0.35 + 0.35 * sin(x * 0.2 + y * 0.13) + r() * 0.25)); c.lineWidth = 0.25; c.strokeStyle = q[2]; for (let i = 0; i < 9; i++) { c.globalAlpha = 0.5; const x = r() * w, y = r() * h; for (let k = 1; k < 4; k++) { c.beginPath(); c.ellipse(x, y, k * 2.1, k * 1.3, 0, 0, TAU); c.stroke(); } } c.globalAlpha = 1;
  const fish = (x: number, y: number, a: number, s: number, k: readonly string[]) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); poly(c, k[1], -4.6, 0, -8.4, -2.7, -7.2, 0, -8.4, 2.7); poly(c, k[2], 1, -1.9, -0.6, -4.2, -2.2, -1.6); poly(c, k[1], 1, 1.9, -0.6, 4.2, -2.2, 1.6); poly(c, k[2], 5.6, 0, 2.8, -2, -1.2, -2.2, -5, 0); poly(c, k[1], 5.6, 0, 2.8, 2, -1.2, 2.2, -5, 0); poly(c, "#FFF6EA", 3.4, 0, 1.4, -1.6, -0.6, 0, 1.4, 1.5); poly(c, k[3], -1.4, 0, -2.6, -1.2, -3.8, 0, -2.6, 1); disc(c, "#101018", 4, -0.85, 0.34); disc(c, "#101018", 4, 0.85, 0.34); c.restore(); };
  const kinds = [ramps[2], ramps[4], ramps[5], ramps[7]]; for (let i = 0; i < 5; i++) { const a = r() * TAU; fish(w * (0.25 + (i % 2) * 0.5 + (r() - 0.5) * 0.15), h * (0.12 + i * 0.19), a, w / 30, kinds[(i + g) % 4]); }
  for (let i = 0; i < 7; i++) { const x = r() < 0.5 ? r() * w * 0.2 : w - r() * w * 0.2, y = r() * h, z = 2 + r() * 1.8, a = r() * TAU; c.fillStyle = ramps[1][1]; c.beginPath(); c.moveTo(x, y); c.arc(x, y, z, a, a + 5.6); c.fill(); c.strokeStyle = ramps[1][2]; c.lineWidth = 0.18; for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + cos(a + 0.4 + k * 0.78) * z * 0.85, y + sin(a + 0.4 + k * 0.78) * z * 0.85); c.stroke(); } if (i % 3 === 0) for (let k = 0; k < 8; k++) { const b = (k / 8) * TAU; poly(c, ramps[5][k % 2 ? 2 : 3], x, y, x + cos(b - 0.3) * 1, y + sin(b - 0.3), x + cos(b) * 1.9, y + sin(b) * 1.9, x + cos(b + 0.3), y + sin(b + 0.3)); } }
};
const wings: Picture = (c, w, h, g, r) => {
  const b = ramps[(g + 3) % 8]; facets(c, w, h, w / 7, r, (_, y) => mix(b[2], b[0], y / h + (r() - 0.5) * 0.15)); const cx = w / 2, cy = h * 0.48, s = w / 38, q = ramps[g], o = ramps[(g + 2) % 8], dark = "#191526";
  const wing = (p: number[], inner: number[][], k: readonly string[]) => { for (const d of [-1, 1]) { const m = (l: number[], f = 1) => l.map((v, i) => (i % 2 ? cy + v * s * f : cx + v * s * d * f)); poly(c, dark, ...m(p)); for (const [i, l] of inner.entries()) poly(c, k[[2, 1, 3, 2, 1][i % 5]], ...m(l)); } };
  wing([1, 1, 5, 6, 10, 15, 14, 17, 16, 13, 14, 6, 9, 1], [[2, 2.2, 5.4, 5.6, 8, 3.2, 5.4, 1.4], [6, 6.4, 9.6, 13, 11.4, 8, 8.6, 4], [10.4, 14, 13.8, 15.8, 14.8, 12.8, 12, 9], [12, 8, 14.6, 11.6, 13.2, 6.6, 9.6, 3]], o);
  wing([1, 0, 4, -9, 12, -19, 17, -18, 17, -11, 14, -3, 8, 1], [[1.8, -0.8, 4.4, -7.6, 6.4, -6, 6.4, -0.6], [5.2, -9, 10.8, -16.4, 11, -10.6, 7.2, -6.6], [11.8, -17.4, 16, -16.8, 15.8, -12.4, 11.8, -10.8], [7.4, -5.6, 11, -9.6, 14.6, -10, 12.8, -5.2, 8, -0.8], [11.2, -14, 13.6, -14.6, 12.8, -12.2]], q);
  poly(c, "#322A45", cx, cy - 6 * s, cx + 1.1 * s, cy - 3 * s, cx + 0.8 * s, cy + 9 * s, cx, cy + 12 * s, cx - 0.8 * s, cy + 9 * s, cx - 1.1 * s, cy - 3 * s); disc(c, "#322A45", cx, cy - 6 * s, 1.3 * s); c.strokeStyle = dark; c.lineWidth = 0.35 * s; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(cx, cy - 7 * s); c.quadraticCurveTo(cx + d * 2 * s, cy - 12 * s, cx + d * 5 * s, cy - 13 * s); c.stroke(); disc(c, q[2], cx + d * 5 * s, cy - 13 * s, 0.5 * s); }
  for (let i = 0; i < 16; i++) { const x = r() * w, y = r() < 0.5 ? r() * h * 0.16 : h - r() * h * 0.16; spire(c, ramps[(g + i) % 8], x, y > h / 2 ? h + 1 : y + 2, 0.7 + r(), 4 + r() * 7, r() * 2 - 1); }
};
const towers: Picture = (c, w, h, g, r) => {
  const q = ramps[[3, 0, 6][g % 3]], m = ramps[4]; facets(c, w, h, w / 8, r, (_, y) => mix(q[0], "#0A0A1E", max(0, 0.75 - (y / h) * 0.9) + r() * 0.08)); for (let i = 0; i < 70; i++) disc(c, i % 5 ? "#DFE8FF" : m[2], r() * w, r() * h * 0.6, 0.08 + r() * 0.2); cut(c, w * 0.7, h * 0.2, w * 0.14, "#AFC3E0", "#FFFFFF");
  for (let k = 0; k < 4; k++) for (let x = -2; x < w + 3; x += 2.2 + r() * 3) { const p = ramps[(g + Math.floor(r() * 3) + k) % 8], t = 0.62 - k * 0.2, t3 = p.map((v) => mix(v, q[0], t)); const up = h * (0.5 - k * 0.1) * (0.5 + r() * 0.6); spire(c, t3, x, h + 1 - k, 1.1 + r() * 1.5, up, r() - 0.5); if (k > 1) for (let i = 0; i < 3; i++) { c.fillStyle = m[3]; c.fillRect(x - 0.4 + r(), h - r() * up * 0.6, 0.4, 0.7); } }
};
const sails: Picture = (c, w, h, g, r) => {
  const a = ramps[[5, 4, 2][g % 3]], q = ramps[[0, 6][g % 2]], line = h * 0.56; facets(c, w, h, w / 8, r, (_, y) => mix(q[2], a[3], min(1, (y / line) * 0.9 + r() * 0.1))); cut(c, w * 0.32, line - w * 0.04, w * 0.2, a[2], a[3], 18);
  for (let i = 0; i < 16; i++) { const y = line + ((h - line) * i) / 16, k = i / 16; c.fillStyle = mix(q[1], q[0], k * 0.8 + (i % 2) * 0.12); c.beginPath(); c.moveTo(0, h); c.lineTo(0, y); for (let x = 0; x <= w; x += 1) c.lineTo(x, y + sin(x * (0.9 - k * 0.5) + i * 1.9) * (0.15 + k * 0.7)); c.lineTo(w, h); c.fill(); } for (let i = 0; i < 20; i++) { c.globalAlpha = 0.55; c.fillStyle = a[3]; const k = r(); c.fillRect(w * 0.32 + (r() - 0.5) * (4 + k * 16), line + 0.6 + k * (h - line) * 0.7, 1 + r() * 3, 0.26); } c.globalAlpha = 1;
  const boat = (x: number, y: number, s: number, k: readonly string[]) => { poly(c, "#4A2E22", x - 5 * s, y, x + 5.4 * s, y, x + 3.6 * s, y + 2.2 * s, x - 3.6 * s, y + 2.2 * s); poly(c, "#7A4E36", x - 5 * s, y, x + 5.4 * s, y, x + 4.8 * s, y + 0.8 * s, x - 4.5 * s, y + 0.8 * s); c.fillStyle = "#33211A"; c.fillRect(x - 0.15 * s, y - 13 * s, 0.35 * s, 13 * s); poly(c, k[2], x - 0.5 * s, y - 12 * s, x - 0.5 * s, y - 1 * s, x - 5 * s, y - 1 * s); poly(c, k[3], x - 0.5 * s, y - 12 * s, x - 0.5 * s, y - 5 * s, x - 3.2 * s, y - 5 * s); poly(c, k[1], x + 0.5 * s, y - 13 * s, x + 5.4 * s, y - 1 * s, x + 0.5 * s, y - 1 * s); poly(c, k[2], x + 0.5 * s, y - 13 * s, x + 2.8 * s, y - 7 * s, x + 0.5 * s, y - 5 * s); };
  boat(w * 0.78, line + 1, w / 110, ramps[7]); boat(w * 0.62, h * 0.76, w / 34, ramps[g]);
};
const PICTURES: [string, Picture][] = [["Evening peaks", peaks], ["Crystal bloom", bloom], ["The still pond", pond], ["Glass wings", wings], ["Agate", agate], ["City of spires", towers], ["Setting sail", sails]];
export const named = (n: number) => PICTURES[n % PICTURES.length][0];
/** The picture under field n, w by h cells at k pixels a cell. Every time round it has other colours. */
export function picture(n: number, w: number, h: number, k: number) { const [e, c] = sheet(w * k, h * k); c.scale(k, k); c.beginPath(); c.rect(0, 0, w, h); c.clip(); const r = dice(n * 7919 + 13); PICTURES[n % PICTURES.length][1](c, w, h, [3, 5, 0, 2, 6, 1, 4][(n + Math.floor(n / 7) * 2) % 7], r); return e; }
/** The dark rock over it. */
export function cover(w: number, h: number, k: number, back: string, light: boolean) { const [e, c] = sheet(w * k, h * k), r = dice(5), base = mix(back, light ? "#5E6B70" : "#000000", light ? 0.62 : 0.5); c.scale(k, k); facets(c, w, h, 4.6, r, () => mix(base, light ? "#39454B" : "#8FA3B8", r() * (light ? 0.35 : 0.11))); c.setTransform(1, 0, 0, 1, 0, 0); return e; }

export type Mark = "boots" | "fuse" | "heart" | "hush" | "purse" | "long" | "keen" | "frost" | "swift" | "ward";
/** A round cut stone with a white sign. Radius 1 in a square of 2.2. */
export function signStone(g: number, m: Mark, px: number) {
  const [e, c] = sheet(px), q = ramps[g]; c.translate(px / 2, px / 2); c.scale(px / 2.2, px / 2.2); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU, l = 0.5 + 0.5 * cos((a + b) / 2 + 2.2); c.fillStyle = c.strokeStyle = mix(q[0], q[3], min(1, l * 0.95 + (i % 2) * 0.1)); c.lineWidth = 0.01; c.beginPath(); for (const [t, k] of [[a, 1], [b, 1], [b, 0.78], [a, 0.78]]) c.lineTo(cos(t) * k, sin(t) * k); c.closePath(); c.fill(); c.stroke(); }
  disc(c, g === 7 ? "#3B5A78" : mix(q[1], q[0], 0.45), 0, 0, 0.79); c.lineWidth = 0.05; c.strokeStyle = q[2]; c.stroke(); c.fillStyle = c.strokeStyle = "#fff"; c.lineCap = c.lineJoin = "round"; c.lineWidth = 0.13; c.beginPath(); const line = (...p: number[]) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
  if (m === "boots") { line(-0.42, -0.4, -0.04, 0, -0.42, 0.4); line(0.06, -0.4, 0.44, 0, 0.06, 0.4); c.stroke(); }
  else if (m === "swift") { line(0.12, -0.58, -0.3, 0.08, 0.02, 0.08, -0.12, 0.58, 0.32, -0.12, 0, -0.12); c.closePath(); c.fill(); }
  else if (m === "fuse") { c.moveTo(0, -0.56); c.bezierCurveTo(0.1, -0.2, 0.46, -0.06, 0.38, 0.24); c.bezierCurveTo(0.3, 0.6, -0.3, 0.6, -0.38, 0.24); c.bezierCurveTo(-0.42, 0, -0.16, -0.06, -0.14, -0.26); c.bezierCurveTo(-0.06, -0.1, 0.02, -0.3, 0, -0.56); c.fill(); }
  else if (m === "heart") { c.moveTo(0, 0.5); c.bezierCurveTo(-0.85, -0.1, -0.4, -0.72, 0, -0.26); c.bezierCurveTo(0.4, -0.72, 0.85, -0.1, 0, 0.5); c.fill(); }
  else if (m === "hush") { c.lineWidth = 0.12; line(-0.4, -0.3, 0, -0.3, -0.4, 0.2, 0, 0.2); line(0.12, -0.02, 0.42, -0.02, 0.12, 0.38, 0.42, 0.38); c.stroke(); }
  else if (m === "purse") { for (const [x, y] of [[-0.3, 0.22], [0.3, 0.22], [0, -0.3]]) { c.moveTo(x, y - 0.28); c.lineTo(x + 0.26, y); c.lineTo(x, y + 0.28); c.lineTo(x - 0.26, y); c.closePath(); } c.fill(); }
  else if (m === "long") { line(-0.32, -0.48, 0.32, -0.48, -0.32, 0.48, 0.32, 0.48); c.closePath(); c.lineWidth = 0.11; c.stroke(); }
  else if (m === "keen") { c.moveTo(-0.56, 0); c.quadraticCurveTo(0, -0.62, 0.56, 0); c.quadraticCurveTo(0, 0.62, -0.56, 0); c.closePath(); c.lineWidth = 0.11; c.stroke(); disc(c, "#fff", 0, 0, 0.18); }
  else if (m === "ward") { line(0, -0.56, 0.46, -0.36, 0.4, 0.2, 0, 0.56, -0.4, 0.2, -0.46, -0.36); c.closePath(); c.stroke(); }
  else { c.lineWidth = 0.09; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5236; line(0, 0, cos(a) * 0.56, sin(a) * 0.56); line(cos(a - 0.45) * 0.52, sin(a - 0.45) * 0.52, cos(a) * 0.32, sin(a) * 0.32, cos(a + 0.45) * 0.52, sin(a + 0.45) * 0.52); } c.stroke(); }
  return e;
}
/** A spiky creature without its eyes: they are drawn over it, looking at the player. Radius 1 in a square of 2.8. */
export function bodySprite(kind: "beast" | "mite" | "dart" | "crawl", g: number, px: number) {
  const [e, c] = sheet(px), q = kind === "crawl" ? ["#0E0B14", "#2C2438", "#54466A", "#8C7AA8"] : ramps[g], n = { beast: 11, mite: 6, dart: 3, crawl: 8 }[kind], deep = { beast: 0.66, mite: 0.6, dart: 0.5, crawl: 0.72 }[kind], out = { beast: 1.22, mite: 1.28, dart: 1.36, crawl: 1.15 }[kind]; c.translate(px / 2, px / 2); c.scale(px / 2.8, px / 2.8);
  const star = (k: number, t: string) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, m = (i % 2 ? deep : out) * k; c.lineTo(cos(a) * m, sin(a) * m); } c.closePath(); c.fill(); }; star(1.12, kind === "crawl" ? "#FFE6EA" : "#fff"); star(1.02, q[0]);
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, b = ((i + 1) / (n * 2)) * TAU, m = i % 2 ? deep : out * 0.94, k = i % 2 ? out * 0.94 : deep, l = 0.5 + 0.5 * cos((a + b) / 2 + 2.2); c.fillStyle = c.strokeStyle = mix(q[1], i % 2 ? q[2] : q[0], i % 2 ? l : 0.55 - l * 0.5); c.lineWidth = 0.01; c.beginPath(); c.lineTo(cos(a) * m, sin(a) * m); c.lineTo(cos(b) * k, sin(b) * k); c.lineTo(0, 0); c.closePath(); c.fill(); c.stroke(); } disc(c, mix(q[1], q[0], 0.4), 0, 0, deep * 0.8); return e;
}
export function haloSprite(colour: string) { const [e, c] = sheet(128), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, colour + Math.round(255 * (1 - i / 8) ** 2).toString(16).padStart(2, "0")); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return e; }

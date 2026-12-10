// Levels about equal parts. The answer comes first: lines found by halving until the parts agree.
import { area, carve, even, round, shares, size, split, whole } from "./sim.ts";

const box = (w, h, x = 0, y = 0) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
const ngon = (n, r, t = 0, k = 1) => Array.from({ length: n }, (_, i) => [r * Math.cos(t + (i * 2 * Math.PI) / n), k * r * Math.sin(t + (i * 2 * Math.PI) / n)]);
const ring = (n, a, b) => Array.from({ length: n }, (_, i) => { const p = (k, r) => [r * Math.cos((k * 2 * Math.PI) / n), r * Math.sin((k * 2 * Math.PI) / n)]; return [p(i, a), p(i, b), p(i + 1, b), p(i + 1, a)]; });
const star = (n, a, b) => [ngon(n, a, Math.PI / n - Math.PI / 2), ...Array.from({ length: n }, (_, i) => { const p = (k, r) => [r * Math.cos((k * Math.PI) / n - Math.PI / 2), r * Math.sin((k * Math.PI) / n - Math.PI / 2)]; return [p(2 * i - 1, a), p(2 * i, b), p(2 * i + 1, a)]; })];
const strip = (xs, top, bottom) => xs.slice(1).map((x, i) => [[xs[i], top[i]], [x, top[i + 1]], [x, bottom[i + 1]], [xs[i], bottom[i]]]);
export const shapes = {
  bar: () => [box(6, 2.4)], block: () => [box(4.4, 4.4)], disc: () => [ngon(24, 2.9)], triangle: () => [[[-3.2, 2.4], [0.4, -3], [3.2, 2.4]]], wedge: () => [[[-3.6, -0.8], [3.6, -2.2], [3.6, 2.2], [-3.6, 0.8]]],
  ell: () => [box(1.9, 5.6, -1.6, 0), box(3.4, 1.9, 1.05, 1.85)], tee: () => [box(6, 1.8, 0, -1.6), box(1.8, 3.6, 0, 1.1)], cross: () => [box(6, 1.8), box(1.8, 2.1, 0, -1.95), box(1.8, 2.1, 0, 1.95)], house: () => [box(4.6, 3.2, 0, 1), [[-2.9, -0.6], [0, -3.2], [2.9, -0.6]]],
  egg: () => [Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12; return [3.4 * Math.cos(a), (2 + 0.55 * Math.cos(a)) * Math.sin(a)]; })], star: () => star(5, 1.45, 3.5), ring: () => ring(20, 1.5, 3.3), arch: () => ring(20, 1.7, 3.4).slice(10), drop: () => [[[0, -3.6], [1.1, -1.3], [1.9, 0.3], [1.9, 1.6], [1.1, 2.6], [0, 2.9], [-1.1, 2.6], [-1.9, 1.6], [-1.9, 0.3], [-1.1, -1.3]]], boat: () => [[[-3.6, 0], [3.6, 0], [2.3, 1.9], [-2.3, 1.9]], [[-0.3, -3], [2.4, 0], [-0.3, 0]]], boot: () => [box(2, 5, -1.2, -0.5), [[-0.2, 0.2], [2.9, 0.9], [3.1, 2], [-0.2, 2]]], kite: () => [[[0, -3.6], [2.2, -0.9], [0, 2.9], [-2.2, -0.9]]], arrow: () => [box(3.6, 1.5, -1.5, 0), [[0.3, -2.3], [3.5, 0], [0.3, 2.3]]],
  hill: () => strip([-3.8, -2.6, -1.4, -0.2, 1, 2.2, 3.8], [0.8, -0.6, -1.4, -1.1, 0.1, 0.5, 1], [2, 2, 2, 2, 2, 2, 2]), loaf: () => strip([-4, -3.2, 3.2, 4], [0, -1.3, -1.3, 0], [1.3, 1.3, 1.3, 1.3]), taper: () => strip([-4.1, 4.1], [-0.7, -1.9], [0.7, 1.9]), stick: () => [box(8.2, 1.6)], lens: () => strip([-4.1, -3, -1.5, 0, 1.5, 3, 4.1], [-0.2, -1, -1.6, -1.8, -1.6, -1, -0.2], [0.2, 1, 1.6, 1.8, 1.6, 1, 0.2]),
};
const turn = (parts, a, x, y) => parts.map((p) => p.map(([u, v]) => [Math.round((x + u * Math.cos(a) - v * Math.sin(a)) * 1000) / 1000, Math.round((y + u * Math.sin(a) + v * Math.cos(a)) * 1000) / 1000]));
/** The line at slant a with this share of the whole to one side. */
function line(parts, a, part) {
  const u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]], all = size(parts); let lo = -20, hi = 20;
  const at = (d) => [n[0] * d - u[0] * 30, n[1] * d - u[1] * 30, n[0] * d + u[0] * 30, n[1] * d + u[1] * 30];
  const below = (d) => split(parts, at(d), 0).filter((q) => { const p = q.flatMap((z) => z.p), m = p.reduce((s, [x, y]) => s + x * n[0] + y * n[1], 0) / p.length; return m < d; }).reduce((s, q) => s + size(q), 0) / all;
  for (let i = 0; i < 46; i++) { const m = (lo + hi) / 2; if (below(m) < part) lo = m; else hi = m; }
  // Only as long as needed.
  const p = parts.flatMap((q) => q.p), e = p.map(([x, y]) => x * u[0] + y * u[1]), k = [n[0] * lo + u[0] * 0, n[1] * lo], f = Math.min(...e) - 0.15, g = Math.max(...e) + 0.15;
  return trim(parts, [k[0] + u[0] * f, k[1] + u[1] * f, k[0] + u[0] * g, k[1] + u[1] * g]);
}
function trim(parts, c) {
  let lo = 2, hi = -1; const N = 200, l = Math.hypot(c[2] - c[0], c[3] - c[1]);
  for (let i = 0; i <= N; i++) { const f = i / N, x = c[0] + (c[2] - c[0]) * f, y = c[1] + (c[3] - c[1]) * f; if (parts.some((q) => q.p.every(([a, b], k) => { const [u, v] = q.p[(k + 1) % q.p.length]; return ((u - a) * (y - b) - (v - b) * (x - a)) * Math.sign(area(q.p)) >= 0; }))) { lo = Math.min(lo, f); hi = Math.max(hi, f); } }
  const m = 0.45 / l; lo -= m; hi += m; return round([c[0] + (c[2] - c[0]) * lo, c[1] + (c[3] - c[1]) * lo, c[0] + (c[2] - c[0]) * hi, c[1] + (c[3] - c[1]) * hi]);
}
/** how: "row" for side by side slices, "cross" for four quarters, "pie" for three lines through the middle. */
export function shared(name, tilt, n, how, tol, hue) {
  const parts = turn(shapes[name](), tilt, 5, 6), root = whole(parts);
  const ok = (cuts) => { let q = [root]; for (const c of cuts) q = carve(q, c); return even(q, n, Math.min(1.2, tol / 2)) ? shares(q) : null; };
  for (let i = 0; i < 180; i++) {
    const a = tilt + Math.PI / 2 + ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI) / 180; let cuts = null;
    if (how === "row") cuts = Array.from({ length: n - 1 }, (_, k) => line(root, a, (k + 1) / n));
    else if (how === "cross") for (let b = 0; b < 90 && !cuts; b++) { const t = [line(root, a, 0.5), line(root, a + Math.PI / 2 + ((b % 2 ? -1 : 1) * Math.ceil(b / 2) * Math.PI) / 180, 0.5)]; if (ok(t)) cuts = t; }
    else cuts = [0, 1, 2].map((k) => line(root, a + (k * Math.PI) / 3, 0.5));
    if (cuts && cuts.every((c) => c.every((v, k) => v > 0.1 && v < (k % 2 ? 11.9 : 9.9))) && ok(cuts)) return { goal: "share", cuts: cuts.length, slabs: [{ parts, hue }], share: n, tol, solution: cuts };
  }
  return null;
}

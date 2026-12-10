// Makes levels: random scenes of a few kinds, kept only if a real simulation solves them with room for an unsteady hand,
// in both directions, and most cuts do not. Run from this folder with Node 24 or later: node make.mjs <seconds> [seed]
// It adds to found.json; pick.mjs then sorts the best into data.ts.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { H, mirror, round, Scene } from "./sim.ts";

let h = 1;
const rnd = () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
const R = (a, b) => Math.round((a + rnd() * (b - a)) * 20) / 20, I = (a, b) => a + Math.floor(rnd() * (b - a + 1)), any = (x) => x[Math.floor(rnd() * x.length)], maybe = (p) => rnd() < p;

// ---- shapes about 0, 0 ------------------------------------------------------------------------
const box = (w, h, x = 0, y = 0) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
const ngon = (n, r, t = 0) => Array.from({ length: n }, (_, i) => [r * Math.cos(t + (i * 2 * Math.PI) / n), r * Math.sin(t + (i * 2 * Math.PI) / n)]);
const put = (parts, x, y, a = 0) => parts.map((p) => p.map(([u, v]) => [Math.round((x + u * Math.cos(a) - v * Math.sin(a)) * 1000) / 1000, Math.round((y + u * Math.sin(a) + v * Math.cos(a)) * 1000) / 1000]));
const lump = () => any([() => [box(R(1.2, 2.2), R(1.2, 2.2))], () => [ngon(10, R(0.7, 1.2), 0.3)], () => [ngon(6, R(0.8, 1.2))], () => [ngon(8, R(0.8, 1.2), Math.PI / 8)], () => { const w = R(1.6, 2.4), k = R(0.6, 0.8); return [box(w, k, 0, -k / 2), box(k, R(0.8, 1.4) * 1, -w / 2 + k / 2, k / 2 + 0)].map((p, i) => (i ? box(k, 1, -w / 2 + k / 2, 0.5) : p)); }])();
const hue = () => any([0, 1, 2, 3, 4, 5, 6]);

// ---- kinds of scene -----------------------------------------------------------------------------
const kinds = {
  /** Crystals on a beam between two ledges. */
  beam() {
    const y = R(3.5, 6.5), l = R(0.8, 2.6), r = R(7.2, 9.2), t = R(0.5, 0.9), n = I(1, 3), w = [[0, l - 0.6, y + t / 2 + 0.15, 1.2, 0.3, 0], [0, r + 0.6, y + t / 2 + 0.15, 1.2, 0.3, 0]];
    if (maybe(0.4)) w.push([any([0, 0, 1, 2]), R(2.5, 7.5), R(y + 2, 9), R(1, 2.2), 0.3, any([-1, 1]) * R(0.15, 0.6)]);
    const at = Array.from({ length: n }, () => R(l + 0.9, r - 0.9)).sort(); if (at.some((x, i) => i && x - at[i - 1] < 0.8)) return null;
    return { goal: "basket", slabs: [{ parts: put([box(r - l + 1, t)], (l + r) / 2, y), hue: hue() }], gems: at.map((x) => [x, y - t / 2 - 0.36, 0.35]), walls: w, basket: [R(2.6, 7.4), 11.3, R(1.8, 2.8)] };
  },
  /** A tray on two ropes, with rims. */
  tray() {
    const x = R(3, 7), y = R(4, 6.5), w = R(2.6, 4.4), t = 0.5, rim = R(0.2, 0.45), n = I(1, 3), side = any([-1, 1]), parts = [box(w, t)];
    if (rim > 0.25) parts.push(box(0.4, rim, -w / 2 + 0.2, -t / 2 - rim / 2), box(0.4, rim, w / 2 - 0.2, -t / 2 - rim / 2));
    const o = R(0.5, w / 2 - 0.2);
    return { goal: "basket", slabs: [{ parts: put(parts, x, y), hue: hue() }], ropes: [[x - o - R(0, 1), R(0.4, 1.2), 0, x - o, y - t / 2], [x + o + R(0, 1), R(0.4, 1.2), 0, x + o, y - t / 2]], gems: Array.from({ length: n }, (_, i) => [x + (i - (n - 1) / 2) * 0.8, y - t / 2 - 0.36, 0.35]), walls: maybe(0.5) ? [[any([0, 1, 2]), x - side * R(1, 2.5), R(8, 9.5), R(1.4, 2.6), 0.3, side * R(0.2, 0.6)]] : [], basket: [Math.min(8.4, Math.max(1.6, x + side * R(0.6, 3.6))), 11.3, R(1.8, 2.6)] };
  },
  /** A weight on a rope over one end of a see-saw. */
  saw() {
    const x = R(4, 6), y = R(8, 9.6), len = R(4.4, 6), s = any([-1, 1]), sx = x - s * (len / 2 - 0.6), top = R(2.6, 4.6);
    return { goal: "basket", slabs: [{ parts: put(lump(), sx + R(-0.2, 0.2), top, R(0, 1)), hue: hue() }], ropes: [[sx, 0.5, 0, sx, top - 0.4]], saws: [[x, y, len]], gems: [[x + s * (len / 2 - 0.5), y - 0.47 + 0.2, 0.35]],
      walls: [[0, x + s * (len / 2 - 0.4), y + R(0.5, 1), 1.2, 0.3, 0], [0, x, y + 0.5, 0.3, 0.7, 0]], basket: maybe(0.7) ? [Math.min(8.6, Math.max(1.4, x - s * (len / 2 + R(0.5, 1.8)))), Math.min(11.4, y + R(1.3, 2.6)), R(1.9, 2.6)] : [x + s * R(-0.4, 1.6), y - R(1.7, 3), R(1.8, 2.6)] };
  },
  /** A swinging weight and a ledge of stones. */
  swing() {
    const s = any([-1, 1]), px = R(4, 6), py = R(0.5, 1.4), a = R(0.7, 1.35), l = R(3.5, 5.5), x = px - s * Math.sin(a) * l, y = py + Math.cos(a) * l, n = I(1, 4), lw = R(1.6, 3), lx = px + s * R(0.6, 2.6), ly = R(py + l - 0.4, py + l + 1.6);
    if (x < 1 || x > 9) return null;
    const st = any(["row", "pile"]), b = R(0.55, 0.8);
    return { goal: "stones", slabs: [{ parts: put(lump(), x, y, R(0, 1)), hue: hue() }], ropes: [[px, py, 0, x, y - 0.3], [x - s * R(0.2, 0.8), R(0.3, 1), 0, x - s * 0.2, y - 0.2]], stones: Array.from({ length: n }, (_, i) => (st === "pile" ? [lx, ly - 0.16 - b * (i + 0.5), b, b] : [lx + (i - (n - 1) / 2) * (b + 0.02), ly - 0.16 - b / 2, b, b])), walls: [[maybe(0.25) ? 1 : 0, lx, ly, st === "row" ? Math.max(lw, n * b + 0.3) : lw, 0.3, 0]] };
  },
  /** Stones on top of a column that has to be felled or sliced on the slant. */
  column() {
    const x = R(3.5, 6.5), y = R(8, 10), w = R(0.9, 1.9), t = R(2.2, 4.6), n = I(1, 3), b = R(0.6, 0.8), lw = w + R(0.4, 2.2), walls = [[maybe(0.3) ? 1 : 0, x + R(-0.4, 0.4), y, lw, 0.3, 0]];
    if (maybe(0.5)) walls.push([any([0, 1]), x + any([-1, 1]) * R(2, 3.2), R(6, 9), R(1, 1.8), 0.3, R(-0.3, 0.3)]);
    const stones = Array.from({ length: n }, (_, i) => [x, y - 0.16 - t - b * (i + 0.5), b, b]);
    if (maybe(0.5)) stones.push([x + (w / 2 + b / 2 + 0.05) * any([-1, 1]), y - 0.16 - b / 2, b, b]);
    return { goal: "stones", slabs: [{ parts: put([box(w, t)], x, y - 0.16 - t / 2), hue: hue() }], stones, walls };
  },
  /** A table whose legs can be shortened. */
  table() {
    const x = R(3.6, 6.4), y = R(7, 8.6), w = R(3, 4.6), t = 0.55, leg = R(1.4, 2.6), k = R(0.4, 0.7), n = I(1, 3), s = any([-1, 1]), top = y - 0.16 - leg - t / 2, rim = maybe(0.6) ? 0.3 : 0;
    const parts = [box(w, t), box(k, leg, -w / 2 + k / 2 + 0.2, t / 2 + leg / 2), box(k, leg, w / 2 - k / 2 - 0.2, t / 2 + leg / 2)]; if (rim) parts.push(box(0.35, rim, -s * (w / 2 - 0.175), -t / 2 - rim / 2)); if (rim && maybe(0.5)) parts.push(box(0.35, rim, s * (w / 2 - 0.175), -t / 2 - rim / 2));
    return { goal: "basket", slabs: [{ parts: put(parts, x, top), hue: hue() }], gems: Array.from({ length: n }, (_, i) => [x + (i - (n - 1) / 2) * 0.8, top - t / 2 - 0.36, 0.35]), walls: [[0, x, y, w + R(0, 0.8), 0.3, 0]], basket: [Math.min(8.4, Math.max(1.6, x + s * (w / 2 + R(0.6, 2.2)))), 11.3, R(1.8, 2.6)] };
  },
  /** A gate on a slope, with crystals waiting behind it. */
  gate() {
    const s = any([-1, 1]), a = R(0.18, 0.5), x = 5 - s * R(0.4, 1.6), y = R(4.5, 7), len = R(4.5, 6.5), ice = maybe(0.3) ? 1 : 0, on = (d, up) => [x + s * d * Math.cos(a) + s * Math.sin(a) * up, y + d * Math.sin(a) - Math.cos(a) * up], n = I(1, 3), d = len / 2 - R(0.4, 1.6), t = R(1.2, 2.4), w = R(0.5, 1), lip = R(0.1, 0.2);
    const [gx, gy] = on(d, 0.15 + t / 2 + 0.01), [lx, ly] = on(d + w / 2 + 0.12, 0.15 + lip / 2);
    return { goal: "basket", slabs: [{ parts: put([box(w, t)], gx, gy, s * a), hue: hue() }], gems: Array.from({ length: n }, (_, i) => [...on(d - w / 2 - 0.37 - i * 0.74, 0.15 + 0.36), 0.35]), walls: [[ice, x, y, len, 0.3, s * a], [0, lx, ly, 0.2, lip + 0.05, s * a]], basket: [Math.min(8.4, Math.max(1.6, x + s * (len / 2 + R(0.6, 2.6)))), 11.3, R(1.8, 2.6)] };
  },
  /** A bar turning on a pin, held level by a rope, crystals along it. */
  lever() {
    const x = R(4, 6), y = R(4, 6.5), w = R(4, 6), t = R(0.45, 0.7), s = any([-1, 1]), p = R(0.2, 1.3) * -s, n = I(1, 2), rx = x + s * (w / 2 - 0.4);
    return { goal: "basket", slabs: [{ parts: put([box(w, t)], x, y), hue: hue(), pin: [x + p, y] }], ropes: [[rx + R(-0.6, 0.6), R(0.4, 1.4), 0, rx, y - t / 2]], gems: Array.from({ length: n }, (_, i) => [x + s * (0.4 + i * 0.9), y - t / 2 - 0.36, 0.35]), walls: [[any([0, 2, 1]), x + s * R(1.2, 3.4), R(8, 9.6), R(1.2, 2.4), 0.3, any([-1, 1]) * R(0.15, 0.6)]], basket: [R(1.8, 8.2), 11.3, R(1.8, 2.6)] };
  },
  /** Onto a bouncy pad and away. */
  bounce() {
    const s = any([-1, 1]), x = 5 - s * R(1.2, 2.8), y = R(2.6, 4.4), w = R(2.2, 3.4), t = 0.5, px = x + s * R(-0.6, 1.4);
    return { goal: "basket", slabs: [{ parts: put([box(w, t)], x, y), hue: hue() }], ropes: [[x - w / 2 + 0.3, 0.5, 0, x - w / 2 + 0.3, y - t / 2], [x + w / 2 - 0.3, 0.5, 0, x + w / 2 - 0.3, y - t / 2]], gems: [[x, y - t / 2 - 0.36, 0.35]], walls: [[2, px, R(8.6, 10), R(1.8, 2.6), 0.35, s * R(0.15, 0.5)]], basket: [5 + s * R(0.8, 3.2), R(8.5, 11.3), R(2, 2.8)] };
  },
  /** Several small supports over one wide basket: a cut for each, or one clever one. */
  many() {
    const n = I(2, 3), slabs = [], ropes = [], gems = [], walls = [], y0 = R(3, 5);
    for (let i = 0; i < n; i++) { const x = 5 + (i - (n - 1) / 2) * R(2.6, 2.9), y = y0 + R(0, 2.4), w = R(1.5, 2.1); slabs.push({ parts: put([box(w, 0.5)], x, y), hue: hue() }); if (maybe(0.6)) ropes.push([x - w / 2 + 0.25, R(0.4, 1.6), i, x - w / 2 + 0.25, y - 0.25], [x + w / 2 - 0.25, R(0.4, 1.6), i, x + w / 2 - 0.25, y - 0.25]); else walls.push([0, x - w / 2 + 0.1, y + 0.41, 0.6, 0.3, 0], [0, x + w / 2 - 0.1, y + 0.41, 0.6, 0.3, 0]); gems.push([x, y - 0.61, 0.35]); }
    walls.push([1, R(1.2, 1.8), 9, 3, 0.3, R(0.4, 0.65)], [1, R(8.2, 8.8), 9, 3, 0.3, -R(0.4, 0.65)]);
    return { goal: "basket", slabs, ropes, gems, walls, basket: [R(4.4, 5.6), 11.3, R(2.2, 3)] };
  },
  /** Stones in a row on a hanging or resting beam with ledges that catch them. */
  shelf() {
    const x = R(4, 6), y = R(3.4, 5.4), w = R(3.6, 5.4), t = R(0.5, 0.8), n = I(2, 4), b = R(0.6, 0.8), rope = maybe(0.5);
    const s = { goal: "stones", slabs: [{ parts: put([box(w, t)], x, y), hue: hue() }], stones: Array.from({ length: n }, (_, i) => [x + (i - (n - 1) / 2) * (w - 1) / Math.max(1, n - 1) * R(0.8, 1), y - t / 2 - b / 2 - 0.01, b, b]), walls: [[maybe(0.4) ? 1 : 0, x + R(-2, 2), R(7.4, 9.4), R(1.2, 3), 0.3, any([0, 0, 0.15, -0.15])]], ropes: [] };
    if (rope) s.ropes.push([x - w / 2 + 0.3, 0.5, 0, x - w / 2 + 0.3, y - t / 2], [x + w / 2 - 0.3, 0.5, 0, x + w / 2 - 0.3, y - t / 2]); else s.walls.push([0, x - w / 2 + 0.1, y + t / 2 + 0.16, 0.8, 0.3, 0], [0, x + w / 2 - 0.1, y + t / 2 + 0.16, 0.8, 0.3, 0]);
    return s;
  },
};

// ---- solving ------------------------------------------------------------------------------------
let sims = 0;
const why = {};
export const play = (l, cuts) => { sims++; const s = new Scene(l); for (const c of cuts) { if (!s.cut(c).length) break; s.run(); if (s.done || s.spilt) break; } return s; };
/** Cuts worth trying on a scene at rest: every slab at many slants and places, and every rope. */
function tries(s, slants, places) {
  const out = [];
  for (const t of s.things) if (t.kind === "slab" && !t.gone) {
    const pts = t.parts.flatMap((q) => q.p.map(([x, y]) => { const w = t.body.getWorldPoint({ x, y }); return [w.x, w.y]; }));
    if (pts.every(([, y]) => y > H)) continue;
    for (let i = 0; i < slants; i++) {
      const a = ((i + 0.5 * (slants % 2)) * Math.PI) / slants, u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]], d = pts.map(([x, y]) => x * n[0] + y * n[1]), e = pts.map(([x, y]) => x * u[0] + y * u[1]), lo = Math.min(...d), hi = Math.max(...d);
      if (hi - lo < 0.3) continue;
      const k = Math.max(2, Math.min(places, Math.round((hi - lo) / 0.35)));
      for (let j = 0; j < k; j++) { const v = lo + ((hi - lo) * (j + 0.5)) / k; // only as long as the slab is there
        const near = pts.length > 8 ? e : e, p = Math.min(...near) - 0.2, q = Math.max(...near) + 0.2; let c = [n[0] * v + u[0] * p, n[1] * v + u[1] * p, n[0] * v + u[0] * q, n[1] * v + u[1] * q]; c = shrink(t, c); if (c) out.push(round(c)); }
    }
  }
  for (const r of s.ropes) if (r.joint) { const [x, y] = s.end(r), m = [(x + r.hook[0]) / 2, (y + r.hook[1]) / 2], l = Math.hypot(x - r.hook[0], y - r.hook[1]), n = [(-(y - r.hook[1]) / l) * 0.5, ((x - r.hook[0]) / l) * 0.5]; out.push(round([m[0] - n[0], m[1] - n[1], m[0] + n[0], m[1] + n[1]])); }
  return out.filter((c) => c.every((v, i) => (i % 2 ? v > 0.1 && v < H - 0.1 : v > 0.1 && v < 9.9)));
}
/** Trims a long line to the part that is in the slab, plus a little. */
function shrink(t, c) {
  let lo = 2, hi = -1; const N = 60;
  for (let i = 0; i <= N; i++) { const f = i / N, p = t.body.getLocalPoint({ x: c[0] + (c[2] - c[0]) * f, y: c[1] + (c[3] - c[1]) * f }); if (t.parts.some((q) => q.p.every(([x, y], k) => { const [u, v] = q.p[(k + 1) % q.p.length]; return (u - x) * (p.y - y) - (v - y) * (p.x - x) >= -1e-6; }))) { lo = Math.min(lo, f); hi = Math.max(hi, f); } }
  if (hi < lo) return null;
  const l = Math.hypot(c[2] - c[0], c[3] - c[1]), m = 0.35 / l; lo -= m; hi += m;
  return [c[0] + (c[2] - c[0]) * lo, c[1] + (c[3] - c[1]) * lo, c[0] + (c[2] - c[0]) * hi, c[1] + (c[3] - c[1]) * hi];
}
const promise = (l, s) => { if (s.spilt) return -99; let v = 0; for (const t of s.things) { const p = t.body.getPosition(); if (t.kind === "gem") v += t.home ? 10 : -Math.hypot(p.x - l.basket[0], p.y - l.basket[1]) * 0.4 - (p.y > l.basket[1] ? 20 : 0); if (t.kind === "stone") v += t.gone ? 10 : p.y * 0.1; } return v; };
const J = [[0.07, 0, 0.07, 0], [-0.07, 0, -0.07, 0], [0, 0.07, 0, 0.07], [0, -0.07, 0, -0.07], [0.07, 0.07, -0.07, -0.07], [-0.07, 0.07, 0.07, -0.07], [0.04, -0.07, -0.04, 0.07]];
/** How many of fourteen shaky tries at the whole solution still work, half of them mirrored. 0 if the solution itself fails. */
export function steady(l, cuts) {
  const m = mirror({ ...l, solution: cuts }); if (!play(l, cuts).done || !play(m, m.solution).done) return 0;
  let n = 0; J.forEach((j, i) => { const shake = (cs) => cs.map((c, k) => round(c.map((v, q) => v + j[q] * (k % 2 ? -1 : 1)))); if (play(l, shake(cuts)).done) n++; if (play(m, shake(m.solution)).done) n++; if (n + (6 - i) * 2 < 10) return; });
  return n;
}
export const inView = (s) => s.things.every((t) => t.kind !== "slab" || t.parts.every((q) => q.p.every(([x, y]) => { const w = t.body.getWorldPoint({ x, y }); return w.x > 0.1 && w.x < 9.9 && w.y > 0.1; }))) && (s.level.basket ? s.level.basket[0] - s.level.basket[2] / 2 > 0.35 && s.level.basket[0] + s.level.basket[2] / 2 < 9.65 : true);
export function solve(l, time) {
  const first = new Scene(l); if (first.done || first.won || first.spilt || first.age >= 400) { why[first.age >= 400 ? 'restless' : 'done'] = (why[first.age >= 400 ? 'restless' : 'done'] ?? 0) + 1; return null; }
  if (!inView(first)) return null;
  // Everything must stay where it was put until the first cut.
  const items = l.gems ?? l.stones; let k = 0; for (const t of first.things) if (t.kind === "gem" || t.kind === "stone") { const [x, y] = items[k++], p = t.body.getPosition(); if (Math.hypot(p.x - x, p.y - y) > (l.saws ? 0.9 : 0.35)) { why.moved = (why.moved ?? 0) + 1; return null; } }
  const until = performance.now() + time;
  let front = [{ cuts: [], v: 0 }];
  for (let depth = 1; depth <= 3; depth++) {
    const wins = [], next = []; let all = 0;
    for (const f of front) {
      const s = f.cuts.length ? play(l, f.cuts) : first;
      for (const c of tries(s, depth === 1 ? 12 : 8, depth === 1 ? 9 : 5)) { if (performance.now() > until) break; const cuts = [...f.cuts, c], r = play(l, cuts); all++; if (r.done) wins.push(cuts); else { const v = promise(l, r); if (v > -20) next.push({ cuts, v }); } }
    }
    if (wins.length) {
      const share = wins.length / all; let best = null, top = 0;
      // Middling winners first: their neighbours tend to win as well.
      for (let i = 0; i < Math.min(8, wins.length); i++) { const c = wins[Math.floor(((i + 0.5) * wins.length) / Math.min(8, wins.length))], n = steady(l, c); if (n > top) { top = n; best = c; } if (n === 14) break; }
      if (top < 11) why.shaky = (why.shaky ?? 0) + 1;
      return top >= 11 ? { cuts: best, share, steady: top, depth } : null;
    }
    next.sort((a, b) => b.v - a.v); front = []; for (const n of next) if (front.length < 10 && !front.some((f) => Math.abs(f.v - n.v) < 0.05)) front.push(n);
    if (!front.length || performance.now() > until) return null;
  }
  return null;
}

if (import.meta.main) {
  const [, , secs = "60", seed = "1", only] = process.argv, file = new URL("./found.json", import.meta.url), found = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [], names = only ? only.split(",") : Object.keys(kinds), end = performance.now() + secs * 1000, tally = {};
  h = +seed * 7919;
  for (let i = 0; performance.now() < end; i++) {
    const kind = names[i % names.length], l = kinds[kind](); if (!l) continue;
    l.cuts = 1; l.solution = []; tally[kind] ??= [0, 0]; tally[kind][0]++;
    let r = null; try { r = solve(l, 11000); } catch (e) { console.log(kind, String(e.stack).slice(0, 300)); }
    if (!r || r.share > (r.depth > 1 ? 0.3 : 0.4)) continue;
    tally[kind][1]++; l.cuts = r.depth; l.solution = r.cuts; found.push({ kind, share: +r.share.toFixed(4), steady: r.steady, l });
    writeFileSync(file, JSON.stringify(found));
  }
  console.log(tally, "sims", sims, "depths", [1, 2, 3].map((d) => found.filter((f) => f.l.cuts === d).length), "total", found.length, why);
}

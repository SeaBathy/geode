// Untangle: drag the gems until no two lines cross. No imports.
// Puzzles come from straight lines laid across each other: every crossing becomes a gem, and the pieces of each line between
// crossings become the strings. That layout has no crossings, so every puzzle can be solved; then the gems are shuffled round a circle.

export interface Puzzle { pts: [number, number][]; edges: [number, number][]; answer: [number, number][] }
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const linesFor = (n: number) => { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return e < 3 ? 4 : e < 12 ? 5 : e < 35 ? 6 : e < 80 ? 7 : 8; };
/** True when segments ab and cd cross, not counting a shared end. */
export function cross(a: [number, number], b: [number, number], c: [number, number], d: [number, number]) {
  const o = (p: [number, number], q: [number, number], r: [number, number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
/** Which strings cross another. */
export function tangled(pts: [number, number][], edges: [number, number][]): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
    const [a, b] = edges[i], [c, d] = edges[j]; if (a === c || a === d || b === c || b === d) continue;
    if (cross(pts[a], pts[b], pts[c], pts[d])) { out.add(i); out.add(j); }
  }
  return out;
}
export function crossings(pts: [number, number][], edges: [number, number][]) {
  let n = 0;
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) { const [a, b] = edges[i], [c, d] = edges[j]; if (a !== c && a !== d && b !== c && b !== d && cross(pts[a], pts[b], pts[c], pts[d])) n++; }
  return n;
}
/** Pushes crowded gems apart a little at a time, keeping only moves that stay inside the board and cross nothing. */
function spread(p: [number, number][], edges: [number, number][]) {
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < p.length; i++) {
      let fx = 0, fy = 0;
      for (let j = 0; j < p.length; j++) { if (i === j) continue; const dx = p[i][0] - p[j][0], dy = p[i][1] - p[j][1], d = Math.hypot(dx, dy) || 1e-3; if (d < 0.14) { fx += (dx / d) * (0.14 - d); fy += (dy / d) * (0.14 - d); } }
      if (Math.hypot(fx, fy) < 1e-4) continue;
      const was = p[i]; p[i] = [Math.min(0.94, Math.max(0.06, was[0] + fx * 0.5)), Math.min(0.94, Math.max(0.06, was[1] + fy * 0.5))];
      if (edges.some(([a, b], k) => (a === i || b === i) && edges.some(([c, d], m) => m !== k && a !== c && a !== d && b !== c && b !== d && cross(p[a], p[b], p[c], p[d])))) p[i] = was; else moved = true;
    }
    if (!moved) break;
  }
}
export function make(n: number, seed: number): Puzzle {
  const L = linesFor(n), r = rng(seed);
  for (;;) {
    // Lines through the unit square at random angles.
    const turn = r() * Math.PI, lines = Array.from({ length: L }, (_, i) => { const a = turn + ((i + (r() - 0.5) * 0.6) / L) * Math.PI, px = 0.2 + r() * 0.6, py = 0.2 + r() * 0.6; return { px, py, dx: Math.cos(a), dy: Math.sin(a) }; });
    const pts: [number, number][] = [], on: { t: number; i: number }[][] = lines.map(() => []);
    let bad = false;
    for (let i = 0; i < L; i++) for (let j = i + 1; j < L; j++) {
      const A = lines[i], B = lines[j], det = A.dx * B.dy - A.dy * B.dx; if (Math.abs(det) < 0.1) { bad = true; continue; }
      const t = ((B.px - A.px) * B.dy - (B.py - A.py) * B.dx) / det, u = ((B.px - A.px) * A.dy - (B.py - A.py) * A.dx) / det;
      pts.push([A.px + A.dx * t, A.py + A.dy * t]); on[i].push({ t, i: pts.length - 1 }); on[j].push({ t: u, i: pts.length - 1 });
    }
    if (bad) continue;
    // Fit into the board with a margin, and keep gems apart.
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), s = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) || 1;
    const answer = pts.map(([x, y]) => [0.08 + ((x - x0) / s) * 0.84, 0.08 + ((y - y0) / s) * 0.84] as [number, number]);
    const edges0: [number, number][] = [];
    for (const l of on) { const q = l.slice().sort((p, q2) => p.t - q2.t); for (let k = 1; k < q.length; k++) edges0.push([q[k - 1].i, q[k].i]); }
    spread(answer, edges0);
    let close = false; for (let a = 0; a < answer.length; a++) for (let b = a + 1; b < answer.length; b++) if (Math.hypot(answer[a][0] - answer[b][0], answer[a][1] - answer[b][1]) < (L > 6 ? 0.06 : 0.08)) close = true;
    if (close) continue;
    const edges: [number, number][] = [];
    for (const l of on) { l.sort((p, q) => p.t - q.t); for (let k = 1; k < l.length; k++) edges.push([l[k - 1].i, l[k].i]); }
    // Shuffle the gems round a circle.
    const order = answer.map((_, i) => i).sort(() => r() - 0.5), start: [number, number][] = [];
    order.forEach((i, k) => { const a = (k / order.length) * Math.PI * 2 - Math.PI / 2; start[i] = [0.5 + Math.cos(a) * 0.42, 0.5 + Math.sin(a) * 0.42]; });
    if (crossings(start, edges) < L * 2) continue;
    return { pts: start, edges, answer };
  }
}

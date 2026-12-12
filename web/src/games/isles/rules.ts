// Gem Isles: join islands with bridges so each has as many as its number, all in one group. No imports.
// Bridges run straight across or down, never cross, and at most two join any pair.

export interface Puzzle { N: number; isles: { x: number; y: number; n: number }[]; edges: { a: number; b: number; cross: number[] }[]; answer: number[] }
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Grid size and number of islands by level. */
export const plan = (n: number) => { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return e < 4 ? { N: 7, count: 9 } : e < 15 ? { N: 8, count: 13 } : e < 40 ? { N: 9, count: 17 } : e < 80 ? { N: 10, count: 22 } : { N: 10, count: 26 }; };
/** Every pair of islands that could be joined, and which of those pairs cross each other. */
export function edgesOf(N: number, isles: { x: number; y: number }[]) {
  const at = new Map(isles.map((p, i) => [p.y * N + p.x, i])), edges: { a: number; b: number; cross: number[] }[] = [];
  isles.forEach((p, a) => {
    for (const [dx, dy] of [[1, 0], [0, 1]]) for (let k = 1; ; k++) { const x = p.x + dx * k, y = p.y + dy * k; if (x >= N || y >= N) break; const b = at.get(y * N + x); if (b !== undefined) { if (k > 1) edges.push({ a, b, cross: [] }); break; } }
  });
  const flat = (e: { a: number; b: number }) => isles[e.a].y === isles[e.b].y;
  edges.forEach((e, i) => edges.forEach((f, j) => {
    if (i >= j || flat(e) === flat(f)) return;
    const [h, v] = flat(e) ? [e, f] : [f, e], hy = isles[h.a].y, vx = isles[v.a].x;
    if (vx > isles[h.a].x && vx < isles[h.b].x && hy > isles[v.a].y && hy < isles[v.b].y) { e.cross.push(j); f.cross.push(i); }
  }));
  return edges;
}
const together = (P: Puzzle, val: number[]) => {
  const seen = new Set([0]), todo = [0];
  while (todo.length) { const i = todo.pop()!; P.edges.forEach((e, k) => { if (val[k] > 0 && (e.a === i || e.b === i)) { const j = e.a === i ? e.b : e.a; if (!seen.has(j)) { seen.add(j); todo.push(j); } } }); }
  return seen.size === P.isles.length;
};
/** True when every island has its number, nothing crosses, and all are joined. */
export function done(P: Puzzle, val: number[]) {
  const sum = P.isles.map(() => 0); P.edges.forEach((e, k) => { sum[e.a] += val[k]; sum[e.b] += val[k]; });
  return sum.every((s, i) => s === P.isles[i].n) && P.edges.every((e, k) => !val[k] || e.cross.every((j) => !val[j])) && together(P, val);
}
/** Counts answers, up to most. */
export let lastNodes = 0;
export function count(P: Puzzle, most = 2): number {
  const E = P.edges.length, by: number[][] = P.isles.map(() => []);
  P.edges.forEach((e, k) => { by[e.a].push(k); by[e.b].push(k); });
  let found = 0, nodes = 0;
  const go = (lo: number[], hi: number[]): void => {
    if (++nodes > 20000) { found = most; return; }
    // Tighten the bounds until nothing changes.
    for (let changed = true; changed;) {
      changed = false;
      for (let i = 0; i < P.isles.length; i++) {
        let sl = 0, sh = 0; for (const k of by[i]) { sl += lo[k]; sh += hi[k]; }
        const n = P.isles[i].n; if (sl > n || sh < n) return;
        for (const k of by[i]) { const l = Math.max(lo[k], n - (sh - hi[k])), h = Math.min(hi[k], n - (sl - lo[k])); if (l > h) return; if (l !== lo[k] || h !== hi[k]) { lo[k] = l; hi[k] = h; changed = true; } }
      }
      for (let k = 0; k < E; k++) if (lo[k] > 0) for (const j of P.edges[k].cross) { if (lo[j] > 0) return; if (hi[j] > 0) { hi[j] = 0; changed = true; } }
    }
    const open = lo.findIndex((l, k) => l < hi[k]);
    if (open < 0) { if (together(P, lo)) found++; return; }
    for (let v = hi[open]; v >= lo[open] && found < most; v--) { const l = lo.slice(), h = hi.slice(); l[open] = h[open] = v; go(l, h); }
  };
  go(Array(E).fill(0), Array(E).fill(2)); lastNodes = nodes;
  return found;
}
/** Islands grown one at a time from the first, each joined to one already there; then extra bridges, then numbers. Kept when the answer is the only one. */
export function make(n: number, seed: number): Puzzle {
  const { N, count: want } = plan(n), r = rng(seed), e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n;
  // Later puzzles need more than counting: a guess to test, or seeing that a group would be cut off.
  const deep = e >= 40 || (e >= 15 && r() < 0.5);
  for (;;) {
    const isles = [{ x: Math.floor(r() * N), y: Math.floor(r() * N) }], isle = new Set<number>([isles[0].y * N + isles[0].x]), path = new Set<number>(), links: [number, number, number][] = [];
    for (let tries = 0; isles.length < want && tries < 3000; tries++) {
      const a = Math.floor(r() * isles.length), [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(r() * 4)], len = 2 + Math.floor(r() * (N / 2.5));
      const x = isles[a].x + dx * len, y = isles[a].y + dy * len, c = y * N + x; if (x < 0 || y < 0 || x >= N || y >= N || isle.has(c) || path.has(c)) continue;
      const between = Array.from({ length: len - 1 }, (_, k) => (isles[a].y + dy * (k + 1)) * N + isles[a].x + dx * (k + 1));
      if (between.some((q) => isle.has(q) || path.has(q))) continue;
      // Islands never sit side by side.
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ex, ey]) => x + ex >= 0 && x + ex < N && y + ey >= 0 && y + ey < N && isle.has((y + ey) * N + x + ex))) continue;
      between.forEach((q) => path.add(q)); isles.push({ x, y }); isle.add(c); links.push([a, isles.length - 1, r() < 0.4 ? 2 : 1]);
    }
    if (isles.length < want) continue;
    const edges = edgesOf(N, isles), val = edges.map(() => 0);
    for (const [a, b, v] of links) { const k = edges.findIndex((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a)); if (k < 0) { val.fill(-9); break; } val[k] = v; }
    if (val.some((v) => v < 0) || !val.every((v, k) => !v || edges[k].cross.every((j) => !val[j]))) continue;
    // A few extra bridges where they fit make loops, which make the puzzle harder to read.
    edges.forEach((e, k) => { if (!val[k] && e.cross.every((j) => !val[j]) && r() < 0.35) val[k] = r() < 0.3 ? 2 : 1; });
    const sum = isles.map(() => 0); edges.forEach((e, k) => { sum[e.a] += val[k]; sum[e.b] += val[k]; });
    const P: Puzzle = { N, isles: isles.map((p, i) => ({ ...p, n: sum[i] })), edges, answer: val };
    if (count(P) === 1 && (!deep || lastNodes > 1)) return P;
  }
}

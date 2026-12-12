// Flip Grid: tapping a gem flips it and its neighbours. Light every gem. No imports.
// Later levels flip in an X instead of a plus, or both.

export type Shape = "plus" | "cross" | "star";
export interface Puzzle { N: number; shape: Shape; start: number[]; best: number[] }
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function plan(n: number): { N: number; shape: Shape; taps: number } {
  const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n;
  if (e < 4) return { N: 3, shape: "plus", taps: 2 + e };
  if (e < 12) return { N: 4, shape: "plus", taps: 4 + Math.floor(e / 3) };
  if (e < 25) return { N: 5, shape: "plus", taps: 6 + Math.floor(e / 5) };
  if (e < 40) return { N: 5, shape: e % 2 ? "cross" : "plus", taps: 8 + Math.floor(e / 8) };
  if (e < 70) return { N: 6, shape: e % 3 === 0 ? "star" : e % 3 === 1 ? "cross" : "plus", taps: 10 + Math.floor(e / 10) };
  return { N: 6, shape: e % 2 ? "star" : "cross", taps: 14 };
}
/** The squares a tap on i flips, itself included. */
export function reach(N: number, shape: Shape, i: number): number[] {
  const x = i % N, y = Math.floor(i / N), out = [i];
  const dirs = shape === "plus" ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : shape === "cross" ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (const [dx, dy] of dirs) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < N && b < N) out.push(b * N + a); }
  return out;
}
export function press(g: number[], N: number, shape: Shape, i: number) { for (const j of reach(N, shape, i)) g[j] ^= 1; }
/** The fewest taps that light everything from g, by solving the flips as sums mod 2; null if it can't be done. */
export function solve(g: number[], N: number, shape: Shape): number[] | null {
  const n = N * N, rows = Array.from({ length: n }, (_, j) => { const row = Array(n + 1).fill(0); for (let i = 0; i < n; i++) if (reach(N, shape, i).includes(j)) row[i] = 1; row[n] = g[j] ^ 1; return row; });
  const pivot: number[] = []; let r = 0;
  for (let col = 0; col < n && r < n; col++) {
    const p = rows.findIndex((row, k) => k >= r && row[col]); if (p < 0) continue;
    [rows[r], rows[p]] = [rows[p], rows[r]];
    for (let k = 0; k < n; k++) if (k !== r && rows[k][col]) for (let j = col; j <= n; j++) rows[k][j] ^= rows[r][j];
    pivot.push(col); r++;
  }
  if (rows.slice(r).some((row) => row[n])) return null;
  const free = [...Array(n).keys()].filter((c) => !pivot.includes(c));
  if (free.length > 12) return null;
  // Try every choice of the free taps and keep the shortest.
  let best: number[] | null = null;
  for (let m = 0; m < 1 << free.length; m++) {
    const x = Array(n).fill(0); free.forEach((c, k) => (x[c] = (m >> k) & 1));
    for (let k = r - 1; k >= 0; k--) { const c = pivot[k]; let v = rows[k][n]; for (let j = c + 1; j < n; j++) if (rows[k][j]) v ^= x[j]; x[c] = v; }
    const taps = x.flatMap((v, i) => (v ? [i] : [])); if (!best || taps.length < best.length) best = taps;
  }
  return best;
}
export function make(n: number, seed: number): Puzzle {
  const { N, shape, taps } = plan(n), r = rng(seed);
  for (;;) {
    const g = Array(N * N).fill(1), used = new Set<number>();
    while (used.size < Math.min(taps, N * N - 1)) used.add(Math.floor(r() * N * N));
    for (const i of used) press(g, N, shape, i);
    const best = solve(g, N, shape);
    if (best && best.length >= Math.min(taps, N * N - 1) - 1) return { N, shape, start: g, best };
  }
}

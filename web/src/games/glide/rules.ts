// Ice Glide: swipe to slide until you hit a rock or the edge. Pass over every gem to collect it. No imports.

export const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export interface Puzzle { w: number; h: number; rock: boolean[]; start: number; gems: number[]; par: number }
/** Where a slide from cell p in direction d stops, and every cell it passes, the stop included. */
export function slide(P: { w: number; h: number; rock: boolean[] }, p: number, d: number): { end: number; path: number[] } {
  let x = p % P.w, y = Math.floor(p / P.w); const path: number[] = [], [dx, dy] = DIRS[d];
  for (;;) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= P.w || ny >= P.h || P.rock[ny * P.w + nx]) break; x = nx; y = ny; path.push(y * P.w + x); }
  return { end: y * P.w + x, path };
}
/** The fewest slides that collect every gem from here, as a list of directions; null if it can't be done. */
export function solve(P: Puzzle, from: number, got: number): number[] | null {
  const all = (1 << P.gems.length) - 1, key = (p: number, m: number) => p * 64 + m, prev = new Map<number, [number, number]>([[key(from, got), [-1, -1]]]), todo: [number, number][] = [[from, got]];
  for (let i = 0; i < todo.length; i++) {
    const [p, m] = todo[i]; if (m === all) { const out: number[] = []; let k = key(p, m); while (prev.get(k)![0] >= 0) { const [pk, d] = prev.get(k)!; out.unshift(d); k = pk; } return out; }
    for (let d = 0; d < 4; d++) {
      const { end, path } = slide(P, p, d); if (end === p) continue;
      let nm = m; for (const c of path) { const g = P.gems.indexOf(c); if (g >= 0) nm |= 1 << g; }
      const k = key(end, nm); if (!prev.has(k)) { prev.set(k, [key(p, m), d]); todo.push([end, nm]); }
    }
  }
  return null;
}
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function plan(n: number) { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return e < 4 ? { w: 6, h: 8, gems: 2, lo: 3, hi: 5 } : e < 15 ? { w: 7, h: 9, gems: 3, lo: 5, hi: 8 } : e < 40 ? { w: 8, h: 10, gems: 4, lo: 7, hi: 11 } : { w: 8, h: 11, gems: 5, lo: 9, hi: 15 }; }
export function make(n: number, seed: number): Puzzle {
  const { w, h, gems: k, lo, hi } = plan(n), r = rng(seed);
  for (;;) {
    const rock = Array.from({ length: w * h }, () => r() < 0.17), free = rock.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
    const start = free[Math.floor(r() * free.length)];
    // Cells a slide can pass over from anywhere you can reach.
    const seen = new Set([start]), todo = [start], pass = new Set<number>();
    for (let i = 0; i < todo.length; i++) for (let d = 0; d < 4; d++) { const { end, path } = slide({ w, h, rock }, todo[i], d); for (const c of path) pass.add(c); if (!seen.has(end)) { seen.add(end); todo.push(end); } }
    pass.delete(start); const cells = [...pass];
    if (cells.length < k * 3) continue;
    for (let tries = 0; tries < 30; tries++) {
      const gems = cells.slice().sort(() => r() - 0.5).slice(0, k), P: Puzzle = { w, h, rock, start, gems, par: 0 }, line = solve(P, start, 0);
      if (line && line.length >= lo && line.length <= hi) { P.par = line.length; return P; }
    }
  }
}

// Zero One: rules, a solver that counts answers, and a puzzle maker. No imports.
// Cells hold -1 (empty), 0 or 1. Rules: no three alike in a row or column; each row and column half 0 and half 1; no two rows or two columns the same.

export const sizeOf = (n: number) => { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return e <= 5 ? 6 : e <= 25 ? 8 : 10; };
const line = (g: number[], N: number, k: number, across: boolean) => Array.from({ length: N }, (_, i) => (across ? g[k * N + i] : g[i * N + k]));
/** True if nothing breaks the rules so far (empty cells allowed). */
export function fine(g: number[], N: number): boolean {
  for (let k = 0; k < N; k++) for (const across of [true, false]) {
    const l = line(g, N, k, across);
    for (let i = 0; i + 2 < N; i++) if (l[i] >= 0 && l[i] === l[i + 1] && l[i] === l[i + 2]) return false;
    if (l.filter((v) => v === 0).length > N / 2 || l.filter((v) => v === 1).length > N / 2) return false;
  }
  for (const across of [true, false]) { const full = Array.from({ length: N }, (_, k) => line(g, N, k, across)).filter((l) => l.every((v) => v >= 0)).map((l) => l.join("")); if (new Set(full).size !== full.length) return false; }
  return true;
}
/** Cells the rules force, given what is filled. Returns false if a contradiction turns up. */
function settle(g: number[], N: number): boolean {
  for (let changed = true; changed;) {
    changed = false;
    for (let k = 0; k < N; k++) for (const across of [true, false]) {
      const at = (i: number) => (across ? k * N + i : i * N + k), l = line(g, N, k, across);
      const put = (i: number, v: number) => { if (g[at(i)] < 0) { g[at(i)] = v; changed = true; } else if (g[at(i)] !== v) return false; return true; };
      for (let i = 0; i < N; i++) if (l[i] < 0) {
        // Two alike next to it, or either side of it, mean the other value.
        for (const [a, b] of [[i - 1, i - 2], [i + 1, i + 2], [i - 1, i + 1]]) if (a >= 0 && b >= 0 && a < N && b < N && l[a] >= 0 && l[a] === l[b]) { if (!put(i, 1 - l[a])) return false; l[i] = 1 - l[a]; break; }
      }
      for (const v of [0, 1]) if (l.filter((x) => x === v).length === N / 2) for (let i = 0; i < N; i++) if (l[i] < 0) { if (!put(i, 1 - v)) return false; l[i] = 1 - v; }
    }
    if (!fine(g, N)) return false;
  }
  return true;
}
/** Counts answers, up to two. */
export function count(g0: number[], N: number, most = 2): number {
  const g = g0.slice(); if (!settle(g, N)) return 0;
  const i = g.indexOf(-1); if (i < 0) return fine(g, N) ? 1 : 0;
  let n = 0; for (const v of [0, 1]) { const t = g.slice(); t[i] = v; n += count(t, N, most - n); if (n >= most) break; }
  return n;
}
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
function fill(g: number[], N: number, r: () => number): number[] | null {
  if (!settle(g, N)) return null;
  const i = g.indexOf(-1); if (i < 0) return fine(g, N) ? g : null;
  for (const v of r() < 0.5 ? [0, 1] : [1, 0]) { const t = g.slice(); t[i] = v; const out = fill(t, N, r); if (out) return out; }
  return null;
}
/** A full grid, then clues taken away one by one while the answer stays the only one. */
export function make(n: number, seed: number): { N: number; answer: number[]; clues: number[] } {
  const N = sizeOf(n), r = rng(seed); let answer: number[] | null = null;
  while (!answer) answer = fill(Array(N * N).fill(-1), N, r);
  const clues = answer.slice(), order = clues.map((_, i) => i).sort(() => r() - 0.5);
  // Fewer clues later on; easy levels stop early.
  const keep = Math.round(N * N * (n < 4 ? 0.5 : n < 20 ? 0.4 : n < 70 ? 0.32 : 0.26));
  for (const i of order) { if (clues.filter((v) => v >= 0).length <= keep) break; const v = clues[i]; clues[i] = -1; if (count(clues, N) !== 1) clues[i] = v; }
  return { N, answer, clues };
}

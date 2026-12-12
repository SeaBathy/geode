// Skyline: fill the grid with towers 1 to N, each once in every row and column. A number at the edge says how many towers
// you can see from there, since a taller tower hides the shorter ones behind it. No imports.

/** Clues go top (left to right), right (top to bottom), bottom (left to right), left (top to bottom); 0 means no clue. */
export interface Puzzle { N: number; answer: number[]; clues: number[]; given: number[] }
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const sizeOf = (n: number) => { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return e < 5 ? 4 : e < 30 ? 5 : 6; };
export const seen = (line: number[]) => { let top = 0, n = 0; for (const v of line) if (v > top) { top = v; n++; } return n; };
/** The cells a clue looks along, nearest first. */
export function lineOf(N: number, k: number): number[] {
  const side = Math.floor(k / N), i = k % N;
  return Array.from({ length: N }, (_, j) => side === 0 ? j * N + i : side === 1 ? i * N + (N - 1 - j) : side === 2 ? (N - 1 - j) * N + i : i * N + j);
}
export function cluesOf(N: number, g: number[]) { return Array.from({ length: 4 * N }, (_, k) => seen(lineOf(N, k).map((c) => g[c]))); }
/** True when a full or partial grid breaks nothing: no repeats, and every full line matches its clues. */
export function fine(P: Puzzle, g: number[]) {
  const N = P.N;
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) for (let c = b + 1; c < N; c++) { if (g[a * N + b] && g[a * N + b] === g[a * N + c]) return false; if (g[b * N + a] && g[b * N + a] === g[c * N + a]) return false; }
  for (let k = 0; k < 4 * N; k++) { if (!P.clues[k]) continue; const l = lineOf(N, k).map((c) => g[c]); if (l.every((v) => v) && seen(l) !== P.clues[k]) return false; }
  return true;
}
export const solved = (P: Puzzle, g: number[]) => g.every((v) => v > 0) && fine(P, g);
/** Counts answers, up to most. Each cell keeps the heights still possible; the busiest cell is filled first. */
export function count(N: number, clues: number[], given: number[], most = 2, budget = 400000): number {
  const lines = Array.from({ length: 4 * N }, (_, k) => lineOf(N, k)), FULL = (1 << (N + 1)) - 2;
  const byCell: number[][] = Array.from({ length: N * N }, () => []); lines.forEach((l, k) => { if (clues[k]) for (const c of l) byCell[c].push(k); });
  const cand = Array(N * N).fill(FULL);
  // Edge rules: with clue c, the tower j steps in is at most N - c + 1 + j tall; a clue of 1 puts the tallest first; a clue of N means 1, 2, … N.
  lines.forEach((l, k) => { const c = clues[k]; if (!c) return; l.forEach((cell, j) => { const most2 = c === N ? j + 1 : Math.min(N, N - c + 1 + j); let m = 0; for (let v = 1; v <= most2; v++) m |= 1 << v; if (c === N) m = 1 << (j + 1); cand[cell] &= m; }); });
  const g = Array(N * N).fill(0);
  const okLine = (k: number) => {
    const l = lines[k], want = clues[k]; let top = 0, vis = 0, j = 0;
    for (; j < N; j++) { const v = g[l[j]]; if (!v) break; if (v > top) { top = v; vis++; } }
    if (j === N || top === N) return vis === want && (j === N || true);
    return vis + 1 <= want && vis + Math.min(N - top, N - j) >= want;
  };
  const bits = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
  let found = 0, nodes = 0;
  const place = (c: number, v: number, c0: number[]) => {
    g[c] = v; const r = Math.floor(c / N), q = c % N, bit = 1 << v;
    for (let j = 0; j < N; j++) { const a = r * N + j, b = j * N + q; if (!g[a] && cand[a] & bit) { c0.push(a, cand[a]); cand[a] &= ~bit; } if (!g[b] && cand[b] & bit) { c0.push(b, cand[b]); cand[b] &= ~bit; } }
  };
  const go = (): void => {
    if (++nodes > budget) { found = most; return; }
    let c = -1, least = 99;
    for (let i = 0; i < N * N; i++) if (!g[i]) { const n = bits(cand[i]); if (n < least) { least = n; c = i; if (n <= 1) break; } }
    if (c < 0) { found++; return; }
    if (!least) return;
    for (let v = 1; v <= N && found < most; v++) {
      if (!(cand[c] & (1 << v))) continue;
      const undo: number[] = []; place(c, v, undo);
      if (byCell[c].every(okLine)) go();
      g[c] = 0; for (let i = undo.length - 2; i >= 0; i -= 2) cand[undo[i]] = undo[i + 1];
    }
  };
  const start: number[] = []; let ok = true;
  given.forEach((v, c) => { if (v) { if (!(cand[c] & (1 << v))) ok = false; place(c, v, start); } });
  if (!ok || !given.every((v, c) => !v || byCell[c].every(okLine))) return 0;
  go();
  return found;
}
function latin(N: number, r: () => number): number[] {
  const g = Array(N * N).fill(0);
  const go = (c: number): boolean => {
    if (c === N * N) return true;
    const a = Math.floor(c / N), b = c % N, vs = Array.from({ length: N }, (_, i) => i + 1).sort(() => r() - 0.5);
    for (const v of vs) { let ok = true; for (let j = 0; j < N; j++) if (g[a * N + j] === v || g[j * N + b] === v) ok = false; if (!ok) continue; g[c] = v; if (go(c + 1)) return true; g[c] = 0; }
    return false;
  };
  go(0); return g;
}
/** All clues, then as many taken away as keeps one answer. A few towers are given early on. */
export function make(n: number, seed: number): Puzzle {
  const N = sizeOf(n), r = rng(seed), e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n;
  for (;;) {
    const answer = latin(N, r), clues = cluesOf(N, answer), given = Array(N * N).fill(0);
    // Early levels give a few towers too.
    const gift = e < 3 ? N : e < 10 ? Math.floor(N / 2) : 0;
    for (const c of answer.map((_, i) => i).sort(() => r() - 0.5).slice(0, gift)) given[c] = answer[c];
    if (count(N, clues, given, 2, 60000) !== 1) continue;
    const keep = e < 15 ? 0.75 : e < 50 ? 0.55 : 0;
    for (const k of clues.map((_, i) => i).sort(() => r() - 0.5)) {
      if (clues.filter((v) => v).length <= Math.ceil(4 * N * keep)) break;
      const v = clues[k]; clues[k] = 0; if (count(N, clues, given, 2, 30000) !== 1) clues[k] = v;
    }
    return { N, answer, clues, given };
  }
}

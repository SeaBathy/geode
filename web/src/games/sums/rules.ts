// Cross Sums: fill the white squares with 1 to 9 so each run adds up to its clue, with no digit twice in a run. No imports.

export interface Run { cells: number[]; sum: number; across: boolean; head: number }
export interface Puzzle { w: number; h: number; white: boolean[]; answer: number[]; runs: Run[]; given: number[] }
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const plan = (n: number) => { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return e < 4 ? { w: 5, h: 5, longest: 3 } : e < 15 ? { w: 6, h: 6, longest: 4 } : { w: 7, h: 7, longest: 5 }; };
/** Runs of white squares across and down, each headed by the black square before it. */
export function runsOf(w: number, h: number, white: boolean[]): Run[] {
  const out: Run[] = [];
  for (const across of [true, false]) for (let a = 0; a < (across ? h : w); a++) {
    let cur: number[] = [];
    for (let b = 0; b <= (across ? w : h); b++) {
      const i = across ? a * w + b : b * w + a, inside = b < (across ? w : h);
      if (inside && white[i]) cur.push(i);
      else { if (cur.length) out.push({ cells: cur, sum: 0, across, head: across ? cur[0] - 1 : cur[0] - w }); cur = []; }
    }
  }
  return out;
}
/** Bit masks of the digits that can appear in a run of len cells adding to sum. */
const COMBOS = new Map<string, number>();
function digitsFor(len: number, sum: number) {
  const k = `${len},${sum}`; if (COMBOS.has(k)) return COMBOS.get(k)!;
  let mask = 0; for (let m = 0; m < 1024; m += 2) { let n = 0, s = 0; for (let d = 1; d <= 9; d++) if (m & (1 << d)) { n++; s += d; } if (n === len && s === sum) mask |= m; }
  COMBOS.set(k, mask); return mask;
}
const bits = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
/** Counts answers, up to most, keeping the first two found. */
export function count(P: Puzzle, most = 2, budget = 200000, found2: number[][] = []): number {
  const n = P.w * P.h, byCell: number[][] = Array.from({ length: n }, () => []); P.runs.forEach((r, k) => r.cells.forEach((c) => byCell[c].push(k)));
  const g = (P.given ?? []).length ? P.given.slice() : Array(n).fill(0); let found = 0, nodes = 0;
  const cand = (c: number) => { let m = 1022; for (const k of byCell[c]) { const r = P.runs[k]; let used = 0, sum = 0, empty = 0; for (const q of r.cells) if (g[q]) { used |= 1 << g[q]; sum += g[q]; } else empty++; m &= digitsFor(r.cells.length, r.sum) & ~used; if (empty === 1) { const need = r.sum - sum; m &= need >= 1 && need <= 9 ? 1 << need : 0; } } return m; };
  const go = (): void => {
    if (++nodes > budget) { found = most; return; }
    let best = -1, bm = 0, bn = 99;
    for (let c = 0; c < n; c++) if (P.white[c] && !g[c]) { const m = cand(c), k = bits(m); if (k < bn) { bn = k; best = c; bm = m; if (k <= 1) break; } }
    if (best < 0) { if (P.runs.every((r) => r.cells.reduce((a, c) => a + g[c], 0) === r.sum)) { found++; if (found2.length < 2) found2.push(g.slice()); } return; }
    for (let d = 1; d <= 9 && found < most; d++) if (bm & (1 << d)) { g[best] = d; go(); g[best] = 0; }
  };
  go(); return found;
}
/** A shape of white squares with no lone squares and no run longer than longest, all joined up. */
function shape(w: number, h: number, longest: number, r: () => number): boolean[] | null {
  const white = Array.from({ length: w * h }, (_, i) => i % w > 0 && i >= w && r() > 0.22);
  for (let pass = 0; pass < 6; pass++) {
    for (const run of runsOf(w, h, white)) {
      if (run.cells.length === 1) { const c = run.cells[0], other = runsOf(w, h, white).find((q) => q !== run && q.cells.includes(c)); if (!other || other.cells.length === 1) white[c] = false; }
      if (run.cells.length > longest) white[run.cells[Math.floor(r() * run.cells.length)]] = false;
    }
  }
  const runs = runsOf(w, h, white);
  // Every white square must sit in an across run and a down run of two or more.
  for (let i = 0; i < w * h; i++) if (white[i] && runs.filter((q) => q.cells.includes(i) && q.cells.length >= 2).length < 2) return null;
  if (runs.some((q) => q.cells.length > longest)) return null;
  const cells = white.map((x, i) => (x ? i : -1)).filter((i) => i >= 0); if (cells.length < (w - 1) * (h - 1) * 0.5) return null;
  const seen = new Set([cells[0]]), todo = [cells[0]];
  for (let k = 0; k < todo.length; k++) for (const d of [1, -1, w, -w]) { const j = todo[k] + d; if (j >= 0 && j < w * h && white[j] && !seen.has(j) && (Math.abs(d) === w || Math.floor(j / w) === Math.floor(todo[k] / w))) { seen.add(j); todo.push(j); } }
  return seen.size === cells.length ? white : null;
}
export function make(n: number, seed: number): Puzzle {
  const { w, h, longest } = plan(n), r = rng(seed);
  for (;;) {
    const white = shape(w, h, longest, r); if (!white) continue;
    const runs = runsOf(w, h, white), byCell: number[][] = Array.from({ length: w * h }, () => []); runs.forEach((q, k) => q.cells.forEach((c) => byCell[c].push(k)));
    // Fill with digits, no repeats in a run. Low and high digits first: their sums have fewer ways to be made.
    const g = Array(w * h).fill(0), order = white.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
    const fill = (k: number): boolean => {
      if (k === order.length) return true; const c = order[k];
      for (const d of Array.from({ length: 9 }, (_, i) => i + 1).sort((a2, b2) => Math.abs(b2 - 5) - Math.abs(a2 - 5) + (r() - 0.5) * 5)) { if (byCell[c].some((q) => runs[q].cells.some((x) => g[x] === d))) continue; g[c] = d; if (fill(k + 1)) return true; g[c] = 0; }
      return false;
    };
    let done: Puzzle | null = null;
    for (let tries = 0; tries < 3 && !done; tries++) {
      g.fill(0); if (!fill(0)) break;
      for (const q of runs) q.sum = q.cells.reduce((s2, c) => s2 + g[c], 0);
      const P: Puzzle = { w, h, white, answer: g.slice(), runs: runs.map((q) => ({ ...q })), given: Array(w * h).fill(0) };
      // Where two answers differ, give that square's digit, until only one answer is left.
      for (let k = 0; k < 12; k++) {
        const two: number[][] = [], n2 = count(P, 2, 40000, two);
        if (n2 === 1) { done = P; break; }
        const diff = two.length === 2 ? P.answer.findIndex((v, i) => P.white[i] && two[0][i] !== two[1][i]) : order.find((c) => !P.given[c])!;
        if (diff < 0) break; P.given[diff] = P.answer[diff];
      }
    }
    if (done) return done;
  }
}

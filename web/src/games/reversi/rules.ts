// Reversi rules and the computer player. No imports.
// The board is 64 squares, 0 empty, 1 you, 2 the computer.

export const N = 8, ME = 1, IT = 2;
const DIRS = [-9, -8, -7, -1, 1, 7, 8, 9];
export const begin = (): number[] => { const b = Array(64).fill(0); b[27] = b[36] = IT; b[28] = b[35] = ME; return b; };
const step = (i: number, d: number) => { const j = i + d; if (j < 0 || j > 63) return -1; if (Math.abs((j % 8) - (i % 8)) > 1) return -1; return j; };
/** Discs that turn over if `who` plays at i. Empty if the move is not allowed. */
export function flips(b: number[], i: number, who: number): number[] {
  if (b[i]) return [];
  const out: number[] = [], other = 3 - who;
  for (const d of DIRS) {
    const run: number[] = []; let j = step(i, d);
    while (j >= 0 && b[j] === other) { run.push(j); j = step(j, d); }
    if (j >= 0 && b[j] === who && run.length) out.push(...run);
  }
  return out;
}
export const legal = (b: number[], who: number) => b.map((_, i) => i).filter((i) => flips(b, i, who).length);
export function play(b: number[], i: number, who: number): number[] { const t = b.slice(); t[i] = who; for (const j of flips(b, i, who)) t[j] = who; return t; }
export const count = (b: number[], who: number) => b.filter((v) => v === who).length;
export const over = (b: number[]) => !legal(b, ME).length && !legal(b, IT).length;

/** Corners are gold, the squares next to them dangerous while the corner is open. */
const W = [100, -20, 10, 5, 5, 10, -20, 100, -20, -40, -5, -5, -5, -5, -40, -20, 10, -5, 1, 1, 1, 1, -5, 10, 5, -5, 1, 0, 0, 1, -5, 5, 5, -5, 1, 0, 0, 1, -5, 5, 10, -5, 1, 1, 1, 1, -5, 10, -20, -40, -5, -5, -5, -5, -40, -20, 100, -20, 10, 5, 5, 10, -20, 100];
function score(b: number[], who: number) {
  const other = 3 - who, left = b.filter((v) => !v).length;
  if (over(b)) { const d = count(b, who) - count(b, other); return d > 0 ? 10000 + d : d < 0 ? -10000 + d : 0; }
  let v = 0; for (let i = 0; i < 64; i++) if (b[i] === who) v += W[i]; else if (b[i] === other) v -= W[i];
  v += (legal(b, who).length - legal(b, other).length) * (left > 20 ? 6 : 3);
  if (left < 14) v += (count(b, who) - count(b, other)) * 3;
  return v;
}
function search(b: number[], who: number, depth: number, a: number, z: number, me: number): number {
  if (depth === 0 || over(b)) return score(b, me);
  const list = legal(b, who);
  if (!list.length) return search(b, 3 - who, depth - 1, a, z, me);
  const ordered = list.sort((x, y) => W[y] - W[x]);
  if (who === me) { let v = -1e9; for (const i of ordered) { v = Math.max(v, search(play(b, i, who), 3 - who, depth - 1, a, z, me)); a = Math.max(a, v); if (a >= z) break; } return v; }
  let v = 1e9; for (const i of ordered) { v = Math.min(v, search(play(b, i, who), 3 - who, depth - 1, a, z, me)); z = Math.min(z, v); if (a >= z) break; } return v;
}
/** The square `who` should play. Easy players look one move ahead and now and then pick a poor one. */
export function choose(b: number[], who: number, skill: "easy" | "medium" | "hard", random: () => number): number {
  const list = legal(b, who); if (!list.length) return -1;
  const depth = skill === "easy" ? 1 : skill === "medium" ? 3 : b.filter((v) => !v).length < 12 ? 9 : 5;
  const rated = list.map((i) => ({ i, v: search(play(b, i, who), 3 - who, depth - 1, -1e9, 1e9, who) + random() * (skill === "easy" ? 60 : 2) })).sort((x, y) => y.v - x.v);
  return rated[skill === "easy" && random() < 0.3 && rated.length > 1 ? 1 : 0].i;
}

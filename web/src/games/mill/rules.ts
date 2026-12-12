// Mill (nine men's morris): rules and the computer player. No imports.
// 24 points on three squares, numbered round each square from the top left. Pieces: 1 yours, 2 the computer's (or the second player).

export const ADJ: number[][] = [[1, 9], [0, 2, 4], [1, 14], [4, 10], [1, 3, 5, 7], [4, 13], [7, 11], [4, 6, 8], [7, 12], [0, 10, 21], [3, 9, 11, 18], [6, 10, 15], [8, 13, 17], [5, 12, 14, 20], [2, 13, 23], [11, 16], [15, 17, 19], [12, 16], [10, 19], [16, 18, 20, 22], [13, 19], [9, 22], [19, 21, 23], [14, 22]];
export const MILLS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23], [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23]];
/** Where each point is, on a 7 by 7 grid. */
export const XY: [number, number][] = [[0, 0], [3, 0], [6, 0], [1, 1], [3, 1], [5, 1], [2, 2], [3, 2], [4, 2], [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3], [2, 4], [3, 4], [4, 4], [1, 5], [3, 5], [5, 5], [0, 6], [3, 6], [6, 6]];
export interface State { b: number[]; hand: [number, number]; who: number; quiet: number }
/** A move: put a piece down (from -1), or move one; then maybe take one (-1 for none). */
export interface Move { from: number; to: number; take: number }
export const begin = (first = 1): State => ({ b: Array(24).fill(0), hand: [9, 9], who: first, quiet: 0 });
const count = (s: State, p: number) => s.b.filter((v) => v === p).length;
export const inMill = (b: number[], i: number) => MILLS.some((m) => m.includes(i) && m.every((j) => b[j] === b[i] && b[i]));
export const left = (s: State, p: number) => count(s, p) + s.hand[p - 1];
export function moves(s: State): Move[] {
  const p = s.who, foe = 3 - p, out: Move[] = [], steps: [number, number][] = [];
  if (s.hand[p - 1] > 0) for (let i = 0; i < 24; i++) { if (!s.b[i]) steps.push([-1, i]); }
  else { const fly = count(s, p) === 3; for (let i = 0; i < 24; i++) if (s.b[i] === p) for (const j of fly ? s.b.map((_, k) => k) : ADJ[i]) if (!s.b[j]) steps.push([i, j]); }
  for (const [from, to] of steps) {
    const b = s.b.slice(); if (from >= 0) b[from] = 0; b[to] = p;
    if (MILLS.some((m) => m.includes(to) && m.every((j) => b[j] === p))) {
      const theirs = b.map((v, k) => (v === foe ? k : -1)).filter((k) => k >= 0), loose = theirs.filter((k) => !inMill(b, k)), pool = loose.length ? loose : theirs;
      if (pool.length) for (const t of pool) out.push({ from, to, take: t }); else out.push({ from, to, take: -1 });
    } else out.push({ from, to, take: -1 });
  }
  return out;
}
export function play(s: State, m: Move): State {
  const b = s.b.slice(), hand: [number, number] = [s.hand[0], s.hand[1]];
  if (m.from >= 0) b[m.from] = 0; else hand[s.who - 1]--;
  b[m.to] = s.who; if (m.take >= 0) b[m.take] = 0;
  return { b, hand, who: 3 - s.who, quiet: m.take >= 0 ? 0 : s.quiet + 1 };
}
/** 0 while playing, otherwise the winner, or 3 for a draw. */
export function result(s: State): number {
  for (const p of [1, 2]) if (left(s, p) < 3) return 3 - p;
  if (!moves(s).length) return 3 - s.who;
  return s.quiet >= 60 ? 3 : 0;
}
function value(s: State, me: number) {
  const r = result(s); if (r) return r === 3 ? 0 : r === me ? 1e5 : -1e5;
  const foe = 3 - me; let v = (left(s, me) - left(s, foe)) * 100;
  for (const m of MILLS) { const a = m.filter((j) => s.b[j] === me).length, z = m.filter((j) => s.b[j] === foe).length, e = 3 - a - z; if (a === 2 && e === 1) v += 12; if (z === 2 && e === 1) v -= 14; }
  const mob = (p: number) => { const t = { ...s, who: p }; return s.hand[p - 1] ? 0 : moves(t).length; }; v += (mob(me) - mob(foe)) * 2;
  return v;
}
function search(s: State, depth: number, a: number, z: number, me: number): number {
  if (depth === 0 || result(s)) return value(s, me);
  const list = moves(s); if (s.who === me) { let v = -1e9; for (const m of list) { v = Math.max(v, search(play(s, m), depth - 1, a, z, me)); a = Math.max(a, v); if (a >= z) break; } return v; }
  let v = 1e9; for (const m of list) { v = Math.min(v, search(play(s, m), depth - 1, a, z, me)); z = Math.min(z, v); if (a >= z) break; } return v;
}
export function choose(s: State, skill: "easy" | "medium" | "hard", random: () => number): Move {
  const list = moves(s), depth = skill === "easy" ? 1 : skill === "medium" ? 2 : 4;
  const rated = list.map((m) => ({ m, v: search(play(s, m), depth - 1, -1e9, 1e9, s.who) + random() * (skill === "easy" ? 60 : 2) })).sort((p, q) => q.v - p.v);
  return rated[skill === "easy" && random() < 0.3 && rated.length > 1 ? 1 : 0].m;
}

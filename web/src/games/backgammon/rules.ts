// Backgammon: race your fifteen gems round and off the board, hitting lone gems on the way. No imports.
// Points 0-23. Player 0 moves from high to low and bears off below 0; player 1 moves low to high and bears off above 23.
// board[i] > 0 is player 0's count on point i, < 0 is player 1's. A move is [from, to]; from BAR enters, to OFF bears off.

export const BAR = -1, OFF = -2;
export type Move = [number, number];
export interface State { board: number[]; bar: [number, number]; off: [number, number]; turn: number; dice: number[]; seed: number }
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export function begin(seed: number, first: number): State {
  const board = Array(24).fill(0); board[23] = 2; board[12] = 5; board[7] = 3; board[5] = 5; board[0] = -2; board[11] = -5; board[16] = -3; board[18] = -5;
  return { board, bar: [0, 0], off: [0, 0], turn: first % 2, dice: [], seed: seed | 0 };
}
const clone = (s: State): State => ({ ...s, board: s.board.slice(), bar: [s.bar[0], s.bar[1]], off: [s.off[0], s.off[1]], dice: s.dice.slice() });
export const mine = (s: State, p: number, i: number) => (p === 0 ? s.board[i] > 0 : s.board[i] < 0);
export const count = (s: State, i: number) => Math.abs(s.board[i]);
export function roll(s0: State): State { const s = clone(s0), a = 1 + Math.floor(rnd(s) * 6), b = 1 + Math.floor(rnd(s) * 6); s.dice = a === b ? [a, a, a, a] : [a, b]; return s; }
const home = (p: number, i: number) => (p === 0 ? i <= 5 : i >= 18);
const allHome = (s: State, p: number) => s.bar[p] === 0 && s.board.every((v, i) => !(p === 0 ? v > 0 : v < 0) || home(p, i));
/** Single moves with one die. */
function singles(s: State, die: number): Move[] {
  const p = s.turn, dir = p === 0 ? -1 : 1, out: Move[] = [];
  const open = (i: number) => !(p === 0 ? s.board[i] < -1 : s.board[i] > 1);
  if (s.bar[p]) { const to = p === 0 ? 24 - die : die - 1; if (open(to)) out.push([BAR, to]); return out; }
  const bearing = allHome(s, p);
  for (let i = 0; i < 24; i++) {
    if (!mine(s, p, i)) continue;
    const to = i + dir * die;
    if (to >= 0 && to <= 23) { if (open(to)) out.push([i, to]); continue; }
    if (!bearing) continue;
    // Exact, or a bigger die when nothing sits further back.
    const exact = p === 0 ? to === -1 : to === 24;
    const further = p === 0 ? s.board.slice(i + 1, 6).some((v) => v > 0) : s.board.slice(18, i).some((v) => v < 0);
    if (exact || !further) out.push([i, OFF]);
  }
  return out;
}
export function apply(s0: State, m: Move, die?: number): State {
  const s = clone(s0), p = s.turn, sign = p === 0 ? 1 : -1, [from, to] = m;
  if (from === BAR) s.bar[p]--; else s.board[from] -= sign;
  if (to === OFF) s.off[p]++;
  else { if (s.board[to] === -sign) { s.board[to] = 0; s.bar[1 - p]++; } s.board[to] += sign; }
  if (die !== undefined) { const k = s.dice.indexOf(die); if (k >= 0) s.dice.splice(k, 1); }
  return s;
}
/** The die a move uses (for bearing off, the smallest die that does it). */
export function dieFor(s: State, m: Move): number | undefined {
  return [...new Set(s.dice)].sort((a, b) => a - b).find((d) => singles(s, d).some((q) => q[0] === m[0] && q[1] === m[1]));
}
/** Every legal whole turn: as many dice as can be used, and the larger die when only one can. */
export function turns(s: State): Move[][] {
  let best: Move[][] = [], most = 0;
  const seen = new Set<string>();
  const go = (t: State, path: Move[], used: number[]) => {
    let any = false;
    for (const d of [...new Set(t.dice)]) for (const m of singles(t, d)) { any = true; go(apply(t, m, d), [...path, m], [...used, d]); }
    if (!any) {
      if (path.length > most) { most = path.length; best = []; seen.clear(); }
      if (path.length === most) { const k = path.map((m) => m.join(">")).join(" "); if (!seen.has(k)) { seen.add(k); best.push(path); } }
    }
  };
  go(s, [], []);
  // With two different dice and only one usable, the larger must be played if it can.
  if (most === 1 && s.dice.length === 2 && s.dice[0] !== s.dice[1]) {
    const big = Math.max(...s.dice), withBig = best.filter((p) => singles(s, big).some((q) => q[0] === p[0][0] && q[1] === p[0][1]));
    if (withBig.length) best = withBig;
  }
  return most ? best : [[]];
}
export function endTurn(s0: State): State { const s = clone(s0); s.dice = []; s.turn = 1 - s.turn; return s; }
export const winner = (s: State) => (s.off[0] === 15 ? 0 : s.off[1] === 15 ? 1 : -1);
/** 1 for a plain win, 2 if the loser bore nothing off, 3 if they also still have a gem in the winner's home or on the bar. */
export function points(s: State) {
  const w = winner(s); if (w < 0) return 0; const l = 1 - w; if (s.off[l]) return 1;
  const stuck = s.bar[l] > 0 || s.board.some((v, i) => (l === 0 ? v > 0 : v < 0) && home(w, i));
  return stuck ? 3 : 2;
}
export const pips = (s: State, p: number) => s.board.reduce((a, v, i) => a + (p === 0 ? (v > 0 ? v * (i + 1) : 0) : v < 0 ? -v * (24 - i) : 0), 0) + s.bar[p] * 25;
/** How good a position is for player p: fewer pips, safe points, no lone gems in reach, a strong home. */
export function rate(s: State, p: number) {
  const q = 1 - p, sign = p === 0 ? 1 : -1;
  let v = (pips(s, q) - pips(s, p)) * 1 + s.off[p] * 6 + s.bar[q] * 12 - s.bar[p] * 12;
  for (let i = 0; i < 24; i++) {
    const n = s.board[i] * sign;
    if (n >= 2) v += home(p, i) ? 5 : 2.5;
    if (n === 1) {
      // A lone gem the other side could hit.
      let shots = 0; for (let j = 0; j < 24; j++) { const m = s.board[j] * -sign; if (m > 0) { const d = p === 0 ? i - j : j - i; if (d < 0 && Math.abs(d) <= 12) shots++; } }
      if (s.bar[q]) shots++;
      v -= shots ? 4 + (home(q, i) ? 2 : 0) + (home(p, i) ? 2 : 0) : 0.5;
    }
  }
  return v;
}
export type Skill = "easy" | "hard";
export function choose(s: State, skill: Skill, r: () => number): Move[] {
  const all = turns(s); if (skill === "easy") return all[Math.floor(r() * all.length)];
  const p = s.turn; let best = all[0], bv = -1e9;
  for (const t of all) { let x = s; for (const m of t) x = apply(x, m, dieFor(x, m)); const v = rate(x, p) + r() * 0.1; if (v > bv) { bv = v; best = t; } }
  return best;
}
/** A saved game: the seed, who started, and every turn's moves. Dice come from the seed. */
export function replay(seed: number, first: number, all: unknown): State | null {
  if (!Array.isArray(all)) return null; let s = begin(seed, first);
  for (const t of all) {
    if (!Array.isArray(t) || winner(s) >= 0) return null; s = roll(s);
    const legal = turns(s), key = (x: Move[]) => x.map((m) => m.join(">")).join(" ");
    if (!legal.some((l) => key(l) === key(t as Move[]))) return null;
    for (const m of t as Move[]) s = apply(s, m, dieFor(s, m));
    s = endTurn(s);
  }
  return s;
}

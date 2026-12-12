// Snakes and Ladders, with gem squares: land on one to earn a token that lets you roll again. No imports.
// Squares 1-100 snake back and forth up the board; position 0 is waiting to start. You need the exact roll to land on 100 and bounce back off it.

export interface Board { links: Map<number, number>; gems: number[] }
export interface State { players: number; pos: number[]; tokens: number[]; turn: number; roll: number; rerolled: boolean; seed: number; got: number[][] }
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** Eight ladders, eight snakes and six gem squares, placed from the seed, never sharing a square. */
export function board(seed: number): Board {
  const r = rng(seed), used = new Set([1, 100]), links = new Map<number, number>(), pick = (lo: number, hi: number) => { for (;;) { const v = lo + Math.floor(r() * (hi - lo + 1)); if (!used.has(v)) { used.add(v); return v; } } };
  const row = (n: number) => Math.floor((n - 1) / 10);
  for (let k = 0; k < 8; k++) { const a = pick(2, 78), b = pick(Math.min(99, a + 11), Math.min(99, a + 40)); if (row(b) === row(a)) { used.delete(b); k--; used.delete(a); continue; } links.set(a, b); }
  for (let k = 0; k < 8; k++) { const h = pick(22, 99), t = pick(Math.max(2, h - 45), h - 11); if (row(t) === row(h)) { used.delete(t); used.delete(h); k--; continue; } links.set(h, t); }
  const gems: number[] = []; for (let k = 0; k < 6; k++) gems.push(pick(5, 95));
  return { links, gems };
}
export const begin = (players: number, seed: number, first: number): State => ({ players, pos: Array(players).fill(0), tokens: Array(players).fill(0), turn: first % players, roll: 0, rerolled: false, seed: seed | 0, got: Array.from({ length: players }, () => []) });
const clone = (s: State): State => ({ ...s, pos: s.pos.slice(), tokens: s.tokens.slice(), got: s.got.map((g) => g.slice()) });
/** Moves: ROLL the die, KEEP the roll and move, or AGAIN to spend a token and roll once more. */
export const ROLL = 0, KEEP = 1, AGAIN = 2;
export const winner = (s: State) => s.pos.findIndex((p) => p === 100);
export function legal(s: State, m: number) {
  if (winner(s) >= 0) return false;
  if (m === ROLL) return s.roll === 0;
  if (m === KEEP) return s.roll > 0;
  if (m === AGAIN) return s.roll > 0 && !s.rerolled && s.tokens[s.turn] > 0;
  return false;
}
/** Where a roll from square p ends: bounced off 100, then up a ladder or down a snake. */
export function land(B: Board, p: number, roll: number): { square: number; end: number } { let q = p + roll; if (q > 100) q = 200 - q; return { square: q, end: B.links.get(q) ?? q }; }
export function play(B: Board, s0: State, m: number): State {
  const s = clone(s0);
  if (m === ROLL || m === AGAIN) { if (m === AGAIN) { s.tokens[s.turn]--; s.rerolled = true; } s.roll = 1 + Math.floor(rnd(s) * 6); return s; }
  const p = s.turn, { square, end } = land(B, s.pos[p], s.roll), six = s.roll === 6;
  s.pos[p] = end;
  if (B.gems.includes(square) && !s.got[p].includes(square)) { s.got[p].push(square); s.tokens[p] = Math.min(2, s.tokens[p] + 1); }
  s.roll = 0; s.rerolled = false;
  if (!six || end === 100) s.turn = (p + 1) % s.players;
  return s;
}
/** The computer spends a token when the roll would take it down a snake, or leave it short of a ladder it could reach. */
export function choose(B: Board, s: State): number {
  if (!s.roll) return ROLL;
  if (legal(s, AGAIN)) { const { square, end } = land(B, s.pos[s.turn], s.roll); if (end < square) return AGAIN; }
  return KEEP;
}
export function replay(B: Board, players: number, seed: number, first: number, ms: unknown): State | null {
  if (!Array.isArray(ms)) return null; let s = begin(players, seed, first);
  for (const m of ms) { if (!legal(s, m as number)) return null; s = play(B, s, m as number); }
  return s;
}

// Race Home: roll the die and race four gems round the ring and into the middle. No imports.
// The ring has 40 squares; player p starts at square 10p. A gem's progress: -1 waiting, 0-39 on the ring, 40-43 the home lane, 44 home.

export const RING = 40, LANE = 4, HOME = RING + LANE, SAFE = [0, 10, 20, 30];
export interface State { players: number; seats: number[]; gems: number[][]; turn: number; roll: number; seed: number; sixes: number; done: number[] }
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** seats: which quarter of the ring each player starts from (two players sit opposite). */
export function begin(players: number, seed: number, first: number): State {
  const seats = players === 2 ? [0, 2] : players === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  return { players, seats, gems: Array.from({ length: players }, () => [-1, -1, -1, -1]), turn: first % players, roll: 0, seed: seed | 0, sixes: 0, done: [] };
}
const clone = (s: State): State => ({ ...s, seats: s.seats.slice(), gems: s.gems.map((g) => g.slice()), done: s.done.slice() });
/** The ring square a gem stands on, or -1 off the ring. */
export const square = (s: State, p: number, prog: number) => (prog >= 0 && prog < RING ? (s.seats[p] * 10 + prog) % RING : -1);
/** A move is ROLL, a gem number 0-3, or PASS when nothing can move. */
export const ROLL = -1, PASS = -2;
export function movable(s: State): number[] {
  if (!s.roll) return [];
  return s.gems[s.turn].flatMap((g, k) => (g === -1 ? (s.roll === 6 ? [k] : []) : g < HOME && g + s.roll <= HOME ? [k] : []));
}
export const winner = (s: State) => (s.done.length ? s.done[0] : -1);
export const over = (s: State) => s.done.length >= 1;
export function legal(s: State, m: number) {
  if (over(s) || !Number.isInteger(m)) return false;
  if (m === ROLL) return s.roll === 0;
  if (m === PASS) return s.roll > 0 && !movable(s).length;
  return movable(s).includes(m);
}
function pass(s: State) { s.roll = 0; s.sixes = 0; s.turn = (s.turn + 1) % s.players; }
export interface Outcome { took: number[]; home: boolean; entered: boolean }
export function play(s0: State, m: number, out?: Outcome): State {
  const s = clone(s0);
  if (m === ROLL) { s.roll = 1 + Math.floor(rnd(s) * 6); if (s.roll === 6) s.sixes++; if (s.sixes >= 3) { pass(s); } return s; }
  if (m === PASS) { pass(s); return s; }
  const p = s.turn, g = s.gems[p][m], six = s.roll === 6;
  const to = g === -1 ? 0 : g + s.roll; s.gems[p][m] = to;
  if (out) { out.entered = g === -1; out.home = to === HOME; out.took = []; }
  // Landing on someone sends them back, except on the four start squares.
  const sq = square(s, p, to);
  if (sq >= 0 && !SAFE.includes(sq)) for (let q = 0; q < s.players; q++) if (q !== p) s.gems[q].forEach((h, k) => { if (square(s, q, h) === sq) { s.gems[q][k] = -1; out?.took.push(q); } });
  if (s.gems[p].every((x) => x === HOME) && !s.done.includes(p)) s.done.push(p);
  // A six, a capture or a gem home earns another roll.
  if (six || (out?.took.length ?? 0) > 0 || to === HOME) { s.roll = 0; if (!six) s.sixes = 0; } else pass(s);
  return s;
}
export type Skill = "easy" | "hard";
/** Easy moves any gem. Hard takes when it can, gets out on a six, runs from danger, keeps to safe squares, and pushes the leader. */
export function choose(s: State, skill: Skill, r: () => number): number {
  if (!s.roll) return ROLL;
  const ms = movable(s); if (!ms.length) return PASS;
  if (skill === "easy") return ms[Math.floor(r() * ms.length)];
  const p = s.turn;
  const danger = (t: State, prog: number) => { const sq = square(t, p, prog); if (sq < 0 || SAFE.includes(sq)) return 0; let n = 0; for (let q = 0; q < t.players; q++) if (q !== p) for (const h of t.gems[q]) { const hs = square(t, q, h); if (hs >= 0) { const d = (sq - hs + RING) % RING; if (d >= 1 && d <= 6) n++; } } return n; };
  const score = (m: number) => {
    const o: Outcome = { took: [], home: false, entered: false }, t = play(s, m, o), g = s.gems[p][m], to = t.gems[p][m];
    let v = o.took.length * 50 + (o.home ? 30 : 0) + (o.entered ? 25 : 0) + (to >= RING && g < RING ? 15 : 0);
    v -= danger(t, to) * 12; v += danger(s, g) * 10; v += to * 0.2;
    return v;
  };
  return ms.sort((a, b) => score(b) - score(a))[0];
}
export function replay(players: number, seed: number, first: number, ms: unknown): State | null {
  if (!Array.isArray(ms)) return null; let s = begin(players, seed, first);
  for (const m of ms) { if (!legal(s, m as number)) return null; s = play(s, m as number); }
  return s;
}

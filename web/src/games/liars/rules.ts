// Liar's Dice: everyone hides their dice and bids on how many of a face are on the table. Ones are wild. No imports.
// A bid is quantity × 10 + face (faces 2-6). Raise the quantity, or keep it and raise the face. Or call LIAR on the last bid.

export const LIAR = -1;
export interface State { players: number; dice: number[][]; turn: number; bid: number; bidder: number; seed: number; last: { caller: number; bidder: number; bid: number; count: number; loser: number; shown: number[][] } | null }
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function rollAll(s: State) { s.dice = s.dice.map((d) => d.map(() => 1 + Math.floor(rnd(s) * 6)).sort((a, b) => a - b)); }
export function begin(players: number, seed: number, first: number): State { const s: State = { players, dice: Array.from({ length: players }, () => [0, 0, 0, 0, 0]), turn: first % players, bid: 0, bidder: -1, seed: seed | 0, last: null }; rollAll(s); return s; }
const clone = (s: State): State => ({ ...s, dice: s.dice.map((d) => d.slice()), last: s.last });
export const qty = (b: number) => Math.floor(b / 10), face = (b: number) => b % 10;
export const total = (s: State) => s.dice.reduce((a, d) => a + d.length, 0);
export const alive = (s: State) => s.dice.map((d, p) => (d.length ? p : -1)).filter((p) => p >= 0);
export const winner = (s: State) => (alive(s).length === 1 ? alive(s)[0] : -1);
export const higher = (a: number, b: number) => qty(a) > qty(b) || (qty(a) === qty(b) && face(a) > face(b));
export function legal(s: State, m: number) {
  if (winner(s) >= 0 || !Number.isInteger(m)) return false;
  if (m === LIAR) return s.bid > 0;
  const q = qty(m), f = face(m); return f >= 2 && f <= 6 && q >= 1 && q <= total(s) && (!s.bid || higher(m, s.bid));
}
/** How many dice show the face, counting ones. */
export const tally = (s: State, f: number) => s.dice.flat().filter((v) => v === f || v === 1).length;
export function play(s0: State, m: number): State {
  const s = clone(s0), p = s.turn;
  if (m !== LIAR) { s.bid = m; s.bidder = p; const next = alive(s); s.turn = next[(next.indexOf(p) + 1) % next.length]; s.last = null; return s; }
  const count = tally(s, face(s.bid)), loser = count >= qty(s.bid) ? p : s.bidder;
  s.last = { caller: p, bidder: s.bidder, bid: s.bid, count, loser, shown: s.dice.map((d) => d.slice()) };
  s.dice[loser].pop();
  // The loser starts the next round, or the next one still in.
  const still = alive(s); s.turn = s.dice[loser].length ? loser : still[still.findIndex((q) => q > loser)] ?? still[0];
  s.bid = 0; s.bidder = -1; rollAll(s);
  return s;
}
/** Chance that at least k of n unseen dice show the face (or a one). */
export function atLeast(n: number, k: number) { if (k <= 0) return 1; if (k > n) return 0; let sum = 0; for (let i = k; i <= n; i++) { let c = 1; for (let j = 0; j < i; j++) c = (c * (n - j)) / (j + 1); sum += c * Math.pow(1 / 3, i) * Math.pow(2 / 3, n - i); } return sum; }
export type Skill = "easy" | "hard";
/** Calls when the bid looks unlikely from its own dice; otherwise makes the likeliest raise, now and then a bluff. */
export function choose(s: State, skill: Skill, r: () => number): number {
  const p = s.turn, mine = s.dice[p], unseen = total(s) - mine.length;
  const sure = (b: number) => atLeast(unseen, qty(b) - mine.filter((v) => v === face(b) || v === 1).length);
  if (s.bid && sure(s.bid) < (skill === "hard" ? 0.2 : 0.3 + r() * 0.3)) return LIAR;
  let best = 0, bp = -1;
  for (let q = 1; q <= total(s); q++) for (let f = 2; f <= 6; f++) {
    const b = q * 10 + f; if (s.bid && !higher(b, s.bid)) continue;
    // Prefer small steps up: a big jump gives the next player an easy call.
    let v = sure(b) - (s.bid ? (q - qty(s.bid)) * 0.08 : 0) + (skill === "easy" ? r() * 0.4 : r() * 0.05);
    if (skill === "hard" && r() < 0.12) v += 0.15; // a little bluff
    if (v > bp) { bp = v; best = b; }
  }
  if (!best || (s.bid && sure(best) < 0.25)) return s.bid ? LIAR : 12;
  return best;
}
export function replay(players: number, seed: number, first: number, ms: unknown): State | null {
  if (!Array.isArray(ms)) return null; let s = begin(players, seed, first);
  for (const m of ms) { if (!legal(s, m as number)) return null; s = play(s, m as number); }
  return s;
}

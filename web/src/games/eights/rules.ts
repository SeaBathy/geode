// Crazy Eights: rules, deal and computer players. No imports.
// A card is 0-51: suit = floor(card / 13), rank = card % 13 (ace 0 … king 12, so eights are rank 7).
// A move is a card (plus 64 × the suit called, for an eight), DRAW, or PASS (keep a drawn card that fits).

export const DRAW = -1, PASS = -2, EIGHT = 7;
export const suitOf = (c: number) => Math.floor(c / 13), rankOf = (c: number) => c % 13;
export const card = (m: number) => m & 63, called = (m: number) => m >> 6;
export interface State { hands: number[][]; stock: number[]; pile: number[]; suit: number; turn: number; drew: number; seed: number; passes: number; voids: number[][] }

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function shuffle(s: State, a: number[]) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function begin(players: number, seed: number, first = 0): State {
  const s: State = { hands: [], stock: [], pile: [], suit: 0, turn: 0, drew: -1, seed: seed | 0, passes: 0, voids: Array.from({ length: players }, () => []) };
  s.stock = shuffle(s, Array.from({ length: 52 }, (_, i) => i)); const n = players === 2 ? 7 : 5;
  for (let p = 0; p < players; p++) s.hands.push(s.stock.splice(0, n));
  // The first card on the pile is never an eight.
  const k = s.stock.findIndex((c) => rankOf(c) !== EIGHT), top = s.stock.splice(k, 1)[0]; s.pile.push(top); s.suit = suitOf(top); s.turn = first % players;
  return s;
}
const clone = (s: State): State => ({ ...s, hands: s.hands.map((h) => h.slice()), stock: s.stock.slice(), pile: s.pile.slice(), voids: s.voids.map((v) => v.slice()) });
export const top = (s: State) => s.pile[s.pile.length - 1];
export const fits = (s: State, c: number) => rankOf(c) === EIGHT || suitOf(c) === s.suit || rankOf(c) === rankOf(top(s));
export const playable = (s: State) => (s.drew >= 0 ? (fits(s, s.drew) ? [s.drew] : []) : s.hands[s.turn].filter((c) => fits(s, c)));
export const winner = (s: State) => s.hands.findIndex((h) => !h.length);
/** Nobody can move and the stock is gone: fewest cards wins. */
export const blocked = (s: State) => s.passes >= s.hands.length;
export const over = (s: State) => winner(s) >= 0 || blocked(s);
export function leader(s: State) { const w = winner(s); if (w >= 0) return w; const least = Math.min(...s.hands.map((h) => h.length)); return s.hands.findIndex((h) => h.length === least); }
export function legal(s: State, m: number): boolean {
  if (over(s) || !Number.isInteger(m)) return false;
  if (m === DRAW) return s.drew < 0 && !playable(s).length;
  if (m === PASS) return s.drew >= 0;
  const c = card(m), q = called(m);
  if (c > 51 || !s.hands[s.turn].includes(c) || !playable(s).includes(c)) return false;
  return rankOf(c) === EIGHT ? q >= 0 && q < 4 : q === 0;
}
const next = (s: State) => { s.turn = (s.turn + 1) % s.hands.length; s.drew = -1; };
export function play(s0: State, m: number): State {
  const s = clone(s0);
  if (m === DRAW) {
    if (!s.stock.length && s.pile.length > 1) { const t = s.pile.pop()!; s.stock = shuffle(s, s.pile); s.pile = [t]; }
    if (!s.voids[s.turn].includes(s.suit)) s.voids[s.turn].push(s.suit);
    if (!s.stock.length) { s.passes++; next(s); return s; }
    const c = s.stock.pop()!; s.hands[s.turn].push(c); s.passes = 0;
    if (fits(s, c)) s.drew = c; else next(s);
    return s;
  }
  if (m === PASS) { next(s); return s; }
  const c = card(m); s.hands[s.turn] = s.hands[s.turn].filter((x) => x !== c); s.pile.push(c); s.passes = 0;
  s.suit = rankOf(c) === EIGHT ? called(m) : suitOf(c); s.voids[s.turn] = s.voids[s.turn].filter((v) => v !== s.suit);
  if (s.hands[s.turn].length) next(s);
  return s;
}
/** The suit a hand would like to call: the one it holds most of, leaving aside eights. */
export function bestSuit(hand: number[], avoid: number[] = []) {
  const n = [0, 0, 0, 0]; for (const c of hand) if (rankOf(c) !== EIGHT) n[suitOf(c)] += 2;
  for (const v of avoid) n[v] += 1;
  return n.indexOf(Math.max(...n));
}
export type Skill = "easy" | "medium" | "hard";
/** The computer's move. Easy plays anything that fits. Medium keeps its eights and follows the suit it holds most of. Hard also remembers which suits others couldn't follow, and changes the suit on a player about to go out. */
export function choose(s: State, skill: Skill, r: () => number): number {
  const can = playable(s); if (!can.length) return s.drew >= 0 ? PASS : DRAW;
  const hand = s.hands[s.turn], P = s.hands.length, nextUp = (s.turn + 1) % P;
  const weak = skill === "hard" ? s.voids[nextUp] : [];
  const with8 = (c: number) => (rankOf(c) === EIGHT ? c + 64 * bestSuit(hand.filter((x) => x !== c), weak) : c);
  if (skill === "easy") return with8(can[Math.floor(r() * can.length)]);
  const plain = can.filter((c) => rankOf(c) !== EIGHT), danger = skill === "hard" && s.hands[nextUp].length <= 2;
  if (!plain.length) return with8(can[0]);
  const held = [0, 0, 0, 0]; for (const c of hand) held[suitOf(c)]++;
  const score = (c: number) => {
    let v = held[suitOf(c)] * 3 + rankOf(c) * 0.1;
    if (weak.includes(suitOf(c))) v += 4;
    if (danger && suitOf(c) !== s.suit) v += 3;
    return v;
  };
  // Hard throws an eight at a player about to go out, if the suit can't hurt them less.
  if (danger && can.some((c) => rankOf(c) === EIGHT) && !plain.some((c) => weak.includes(suitOf(c)))) return with8(can.find((c) => rankOf(c) === EIGHT)!);
  return with8(plain.sort((a, b) => score(b) - score(a))[0]);
}
const isInt = (v: unknown) => Number.isInteger(v);
/** Replays saved moves; null if any is wrong. */
export function replay(players: number, seed: number, first: number, moves: unknown): State | null {
  if (!Array.isArray(moves)) return null;
  let s = begin(players, seed, first);
  for (const m of moves) { if (!isInt(m) || !legal(s, m as number)) return null; s = play(s, m as number); }
  return s;
}

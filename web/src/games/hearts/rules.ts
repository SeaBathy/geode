// Hearts, one deal of thirteen tricks for four players. Take as few points as you can. No imports.
// Cards 0-51: suit = floor(c / 13) (0 spades, 1 hearts, 2 diamonds, 3 clubs), rank = c % 13 (ace 0 … king 12; aces rank high).
// Each heart is a point and the queen of spades thirteen. Take all 26 and everyone else gets 26 instead.

export const SPADES = 0, HEARTS = 1, CLUBS = 3, QUEEN = 11, TWO_CLUBS = 3 * 13 + 1;
export const suitOf = (c: number) => Math.floor(c / 13), high = (c: number) => (c % 13 === 0 ? 13 : c % 13);
export const points = (c: number) => (suitOf(c) === HEARTS ? 1 : c === QUEEN ? 13 : 0);
export interface State { hands: number[][]; trick: number[]; leader: number; turn: number; taken: number[][]; broken: boolean; tricks: number; passed: boolean; seed: number; gave: number[][]; got: number[][]; seen: number[]; voids: boolean[][] }
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export function begin(seed: number): State {
  const s: State = { hands: [], trick: [], leader: 0, turn: 0, taken: [[], [], [], []], broken: false, tricks: 0, passed: false, seed: seed | 0, gave: [[], [], [], []], got: [[], [], [], []], seen: [], voids: [[false, false, false, false], [false, false, false, false], [false, false, false, false], [false, false, false, false]] };
  const deck = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  for (let p = 0; p < 4; p++) s.hands.push(deck.slice(p * 13, p * 13 + 13));
  return s;
}
const clone = (s: State): State => ({ ...s, hands: s.hands.map((h) => h.slice()), trick: s.trick.slice(), taken: s.taken.map((h) => h.slice()), gave: s.gave.map((h) => h.slice()), got: s.got.map((h) => h.slice()), seen: s.seen.slice(), voids: s.voids.map((v) => v.slice()) });
/** Everyone passes three cards to the left; the two of clubs then leads. */
export function pass(s0: State, picks: number[][]): State {
  const s = clone(s0);
  for (let p = 0; p < 4; p++) { s.hands[p] = s.hands[p].filter((c) => !picks[p].includes(c)); s.gave[p] = picks[p].slice(); }
  for (let p = 0; p < 4; p++) { const to = (p + 1) % 4; s.hands[to].push(...picks[p]); s.got[to] = picks[p].slice(); }
  s.passed = true; s.leader = s.turn = s.hands.findIndex((h) => h.includes(TWO_CLUBS));
  return s;
}
export function legal(s: State): number[] {
  const hand = s.hands[s.turn]; if (!s.passed) return [];
  if (!s.trick.length) {
    if (s.tricks === 0) return [TWO_CLUBS];
    const ok = hand.filter((c) => s.broken || suitOf(c) !== HEARTS); return ok.length ? ok : hand;
  }
  const lead = suitOf(s.trick[0]), follow = hand.filter((c) => suitOf(c) === lead);
  if (follow.length) return follow;
  // No points on the first trick unless there's nothing else.
  if (s.tricks === 0) { const clean = hand.filter((c) => !points(c)); if (clean.length) return clean; }
  return hand;
}
export const done = (s: State) => s.tricks === 13;
export function play(s0: State, c: number): State {
  const s = clone(s0), p = s.turn;
  if (s.trick.length && suitOf(c) !== suitOf(s.trick[0])) s.voids[p][suitOf(s.trick[0])] = true;
  s.hands[p] = s.hands[p].filter((x) => x !== c); s.trick.push(c); s.seen.push(c);
  if (suitOf(c) === HEARTS || c === QUEEN) s.broken = true;
  if (s.trick.length < 4) { s.turn = (p + 1) % 4; return s; }
  const lead = suitOf(s.trick[0]); let win = 0; s.trick.forEach((x, i) => { if (suitOf(x) === lead && high(x) > high(s.trick[win])) win = i; });
  const taker = (s.leader + win) % 4; s.taken[taker].push(...s.trick); s.trick = []; s.leader = s.turn = taker; s.tricks++;
  return s;
}
/** Points each player ends with, after shooting the moon. */
export function score(s: State): number[] {
  const raw = s.taken.map((t) => t.reduce((a, c) => a + points(c), 0)), moon = raw.indexOf(26);
  return moon >= 0 ? raw.map((_, p) => (p === moon ? 0 : 26)) : raw;
}
/** The trick so far: who is winning and with what. */
export function winning(s: State): [number, number] { if (!s.trick.length) return [-1, -1]; const lead = suitOf(s.trick[0]); let w = 0; s.trick.forEach((x, i) => { if (suitOf(x) === lead && high(x) > high(s.trick[w])) w = i; }); return [(s.leader + w) % 4, s.trick[w]]; }
export type Skill = "easy" | "hard";
/** Three cards to pass: the queen and big spades, then high hearts, then the highest of short suits. */
export function choosePass(hand: number[]): number[] {
  const rate = (c: number) => (c === QUEEN ? 100 : suitOf(c) === SPADES && high(c) > 11 ? 90 : suitOf(c) === HEARTS ? 40 + high(c) * 3 : high(c) * 2 + (13 - hand.filter((x) => suitOf(x) === suitOf(c)).length) * 2);
  return hand.slice().sort((a, b) => rate(b) - rate(a)).slice(0, 3);
}
/** Easy plays a random legal card. Hard ducks under the winning card, dumps the queen and hearts when it can't follow, and leads low from short suits. */
export function choose(s: State, skill: Skill, r: () => number): number {
  const ok = legal(s); if (ok.length === 1) return ok[0];
  if (skill === "easy") return ok[Math.floor(r() * ok.length)];
  const p = s.turn, hand = s.hands[p], byHigh = (a: number, b: number) => high(b) - high(a), queenOut = !s.seen.includes(QUEEN) && !hand.includes(QUEEN);
  if (!s.trick.length) {
    // Lead: low, from a short suit; spades low while the queen is out there to flush it.
    const count = (c: number) => hand.filter((x) => suitOf(x) === suitOf(c)).length;
    return ok.slice().sort((a, b) => (high(a) + count(a) * 1.5 - (queenOut && suitOf(a) === SPADES && high(a) < 11 ? 6 : 0)) - (high(b) + count(b) * 1.5 - (queenOut && suitOf(b) === SPADES && high(b) < 11 ? 6 : 0)))[0];
  }
  const lead = suitOf(s.trick[0]), [, top] = winning(s), pts = s.trick.reduce((a, c) => a + points(c), 0), last = s.trick.length === 3;
  if (suitOf(ok[0]) === lead) {
    const under = ok.filter((c) => high(c) < high(top)).sort(byHigh);
    if (under.length) return under[0];
    // Must win it: if last and it's clean, win with the highest; else the lowest that wins, never the queen if avoidable.
    if (last && !pts) return ok.filter((c) => c !== QUEEN).sort(byHigh)[0] ?? ok[0];
    return ok.filter((c) => c !== QUEEN).sort((a, b) => high(a) - high(b))[0] ?? ok[0];
  }
  // Can't follow: get rid of trouble.
  if (ok.includes(QUEEN)) return QUEEN;
  const spadeHigh = ok.filter((c) => suitOf(c) === SPADES && high(c) > 11 && queenOut); if (spadeHigh.length) return spadeHigh[0];
  const hearts = ok.filter((c) => suitOf(c) === HEARTS).sort(byHigh); if (hearts.length) return hearts[0];
  return ok.slice().sort(byHigh)[0];
}
export interface Saved { seed: number; pass: number[]; plays: number[] }
/** The state after your pass and the plays so far; null if anything is wrong. Computer players pass the same way every time. */
export function replay(k: Saved): State | null {
  let s = begin(k.seed);
  if (!Array.isArray(k.pass) || !Array.isArray(k.plays)) return null;
  if (k.pass.length) { if (k.pass.length !== 3 || !k.pass.every((c) => s.hands[0].includes(c)) || new Set(k.pass).size !== 3) return null; s = pass(s, [k.pass, ...[1, 2, 3].map((p) => choosePass(s.hands[p]))]); }
  else if (k.plays.length) return null;
  for (const c of k.plays) { if (!legal(s).includes(c)) return null; s = play(s, c); }
  return s;
}

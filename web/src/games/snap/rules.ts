// Twin Snap: every card shares exactly one symbol with every other. Be first to tap the symbol your card shares with
// the middle card, and the middle card becomes yours. Most cards when the pile runs out wins. No imports.

export const N = 5, SYMBOLS = N * N + N + 1, PER = N + 1, FREEZE = 1.5;
/** The 31 cards of a finite projective plane of order 5: any two share exactly one of the 31 symbols. */
export function deck(): number[][] {
  const cards: number[][] = [];
  for (let i = 0; i <= N; i++) cards.push([0, ...Array.from({ length: N }, (_, j) => N + 1 + N * i + j)].slice(0, PER));
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) cards.push([i + 1, ...Array.from({ length: N }, (_, k) => N + 1 + N * k + ((i * k + j) % N))]);
  // The first group above is built for symbol 0 and the line at infinity; fix it to the standard form.
  cards.splice(0, N + 1, ...Array.from({ length: N + 1 }, (_, i) => (i === 0 ? Array.from({ length: PER }, (_, j) => j) : [0, ...Array.from({ length: N }, (_, j) => N + 1 + N * (i - 1) + j)])));
  return cards;
}
export const shared = (a: number[], b: number[]) => a.find((x) => b.includes(x)) ?? -1;
export interface State { seed: number; t: number; cards: number[][]; pile: number[]; mine: number[]; score: number[]; frozen: number[]; round: number; seen: number[]; last: number; lag: number }
export interface Input { tap: number; round: number; seq: number }
export type Event = { t: "snap"; who: number; symbol: number } | { t: "wrong"; who: number };
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export function begin(players: number, seed: number): State {
  const s: State = { seed: seed | 0, t: 0, cards: deck(), pile: [], mine: [], score: Array(players).fill(0), frozen: Array(players).fill(0), round: 0, seen: Array(players).fill(-1), last: -1, lag: 0 };
  const order = s.cards.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  s.mine = order.splice(0, players); s.pile = order; return s;
}
/** The middle card, or -1 when the pile is done. */
export const middle = (s: State) => (s.pile.length ? s.pile[0] : -1);
export const winner = (s: State) => { if (s.pile.length) return -1; const top = Math.max(...s.score), w = s.score.indexOf(top); return s.score.filter((x) => x === top).length > 1 ? -2 : w; };
export function step(s: State, dt: number, inputs: (Input | null)[], ev: Event[]) {
  if (!s.pile.length) return;
  s.t += dt; s.lag = Math.max(0, s.lag - dt);
  s.frozen = s.frozen.map((f) => Math.max(0, f - dt));
  if (s.lag > 0) return;
  // Taps for this card, in seat order; on one phone they all arrive in turn anyway.
  for (let i = 0; i < inputs.length && s.pile.length; i++) {
    const inp = inputs[i]; if (!inp || inp.round !== s.round || inp.seq === s.seen[i] || s.frozen[i] > 0) continue;
    s.seen[i] = inp.seq;
    const want = shared(s.cards[s.mine[i]], s.cards[middle(s)]);
    if (inp.tap === want) { s.score[i]++; s.mine[i] = s.pile.shift()!; s.round++; s.last = i; s.lag = 0.7; ev.push({ t: "snap", who: i, symbol: want }); break; }
    s.frozen[i] = FREEZE; ev.push({ t: "wrong", who: i });
  }
}
/** A computer player: spots the match after a while, now and then picking wrong. */
export function bot(s: State, i: number, memo: { round: number; at: number; tap: number; seq: number }, skill = 1): Input | null {
  if (!s.pile.length || s.lag > 0) return null;
  // A new card, or the last tap was wrong: look again.
  if (memo.round !== s.round || s.seen[i] === memo.seq) { memo.round = s.round; memo.at = s.t + s.frozen[i] + (2.2 + rnd(s) * 2.5) / skill; const want = shared(s.cards[s.mine[i]], s.cards[middle(s)]); memo.tap = rnd(s) < 0.92 ? want : s.cards[s.mine[i]].find((x) => x !== want)!; memo.seq++; }
  return s.t >= memo.at ? { tap: memo.tap, round: s.round, seq: memo.seq } : null;
}
export function view(s: State) { return { m: middle(s), y: s.mine.slice(), sc: s.score.slice(), f: s.frozen.map((f) => (f > 0 ? 1 : 0)), r: s.round, l: s.last, left: s.pile.length, lag: s.lag > 0 ? 1 : 0 }; }
export type View = ReturnType<typeof view>;

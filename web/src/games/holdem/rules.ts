// No-limit Texas Hold'em rules: blinds, betting rounds, all-ins and side pots, and computer players who judge their
// chances by dealing out the rest of the hand many times. The deck for each hand is shuffled once from the secure
// random source and kept, so a hand always plays out from the same cards.
import { fairShuffle } from "../../arcade/fair";
import { rate } from "../../arcade/poker";

export interface Seat { name: string; stack: number; bet: number; put: number; folded: boolean; allIn: boolean; acted: boolean; last: string; out: boolean }
export interface Hand { order: number[]; seats: Seat[]; turn: number; street: number; high: number; raise: number; button: number; done: boolean; result: { winners: number[][]; won: number[]; shown: boolean } | null }
export const SB = 10, BB = 20;

export function deal(stacks: number[], names: string[], button: number): Hand {
  const order = fairShuffle(Array.from({ length: 52 }, (_, i) => i));
  const seats: Seat[] = stacks.map((s, i) => ({ name: names[i], stack: s, bet: 0, put: 0, folded: s <= 0, allIn: false, acted: false, last: "", out: s <= 0 }));
  const h: Hand = { order, seats, turn: 0, street: 0, high: 0, raise: BB, button, done: false, result: null };
  const live = seats.map((s, i) => (s.out ? -1 : i)).filter((i) => i >= 0), n = live.length;
  const after = (i: number) => live[(live.indexOf(i) + 1) % n];
  // Heads-up the button posts the small blind.
  const sb = n === 2 ? button : after(button), bb = after(sb);
  post(h, sb, SB, "Small blind"); post(h, bb, BB, "Big blind"); h.high = BB;
  h.turn = after(bb);
  return h;
}
function post(h: Hand, i: number, amount: number, what: string) { const s = h.seats[i], a = Math.min(amount, s.stack); s.stack -= a; s.bet += a; s.put += a; if (!s.stack) s.allIn = true; s.last = what; }
const n = (h: Hand) => h.seats.length;
/** The cards: hole cards go round twice from the seat after the button, then a burn before each street. */
export function holeIds(h: Hand, i: number): [number, number] { const k = n(h); return [i, i + k]; }
export function boardIds(h: Hand): number[] { const k = n(h) * 2; return [k + 1, k + 2, k + 3, k + 5, k + 7].slice(0, [0, 3, 4, 5, 5][h.street]); }
export const card = (h: Hand, id: number) => h.order[id];
export const hole = (h: Hand, i: number) => holeIds(h, i).map((id) => card(h, id));
export const board = (h: Hand) => boardIds(h).map((id) => card(h, id));
export const pot = (h: Hand) => h.seats.reduce((a, s) => a + s.put, 0);
export const inHand = (h: Hand) => h.seats.map((s, i) => (!s.folded && !s.out ? i : -1)).filter((i) => i >= 0);
export const toCall = (h: Hand, i: number) => Math.min(h.seats[i].stack, h.high - h.seats[i].bet);
/** Smallest total bet a raise can make this street. */
export const minRaiseTo = (h: Hand) => h.high + h.raise;

export type Act = { k: "fold" } | { k: "call" } | { k: "raise"; to: number };
export function act(h: Hand, a: Act) {
  const i = h.turn, s = h.seats[i];
  if (a.k === "fold") { s.folded = true; s.last = "Fold"; }
  else if (a.k === "call") { const c = toCall(h, i); s.stack -= c; s.bet += c; s.put += c; if (!s.stack) s.allIn = true; s.last = c === 0 ? "Check" : s.allIn ? "All in" : "Call"; }
  else { const to = Math.min(s.bet + s.stack, Math.max(a.to, Math.min(s.bet + s.stack, minRaiseTo(h)))), add = to - s.bet; if (to - h.high >= h.raise) h.raise = to - h.high; const opened = h.high === 0; h.high = Math.max(h.high, to); s.stack -= add; s.bet += add; s.put += add; if (!s.stack) s.allIn = true; s.last = s.allIn ? "All in" : opened ? "Bet" : "Raise"; for (const o of h.seats) if (o !== s) o.acted = false; }
  s.acted = true;
  advance(h);
}
function advance(h: Hand) {
  const live = inHand(h);
  if (live.length === 1) { finish(h); return; }
  const need = live.filter((i) => !h.seats[i].allIn && (!h.seats[i].acted || h.seats[i].bet < h.high));
  if (need.length) { let j = h.turn; do { j = (j + 1) % n(h); } while (!need.includes(j)); h.turn = j; return; }
  // The street is over.
  for (const s of h.seats) { s.bet = 0; s.acted = false; if (!s.folded && !s.out && !s.allIn) s.last = ""; }
  h.high = 0; h.raise = BB;
  const canAct = live.filter((i) => !h.seats[i].allIn);
  if (h.street === 3 || canAct.length <= 1) { h.street = 4; finish(h); return; }
  h.street++;
  let j = h.button; do { j = (j + 1) % n(h); } while (!canAct.includes(j)); h.turn = j;
}
/** Shares out the pot, side pots and all. */
function finish(h: Hand) {
  h.done = true; const live = inHand(h), won = h.seats.map(() => 0), winners: number[][] = [];
  if (live.length === 1) { won[live[0]] = pot(h); winners.push(live); h.result = { winners, won, shown: false }; }
  else {
    while (h.street < 4) h.street++;
    const score = h.seats.map((_, i) => (live.includes(i) ? rate([...hole(h, i), ...board(h)]).score : -1));
    const levels = [...new Set(h.seats.map((s) => s.put).filter((p) => p > 0))].sort((a, b) => a - b);
    let prev = 0, spare = 0, lastWin: number[] = [];
    for (const L of levels) {
      let slice = spare; for (const s of h.seats) slice += Math.min(s.put, L) - Math.min(s.put, prev);
      const can = live.filter((i) => h.seats[i].put >= L);
      if (!can.length) { spare = slice; prev = L; continue; } spare = 0;
      const best = Math.max(...can.map((i) => score[i])), win = can.filter((i) => score[i] === best);
      const each = Math.floor(slice / win.length); win.forEach((i) => (won[i] += each));
      let odd = slice - each * win.length; for (let k = 1; odd > 0; k++) { const j = (h.button + k) % n(h); if (win.includes(j)) { won[j]++; odd--; } }
      winners.push(win); lastWin = win; prev = L;
    }
    if (spare && lastWin.length) won[lastWin[0]] += spare;
    h.result = { winners, won, shown: true };
  }
  h.seats.forEach((s, i) => { s.stack += won[i]; });
}

/** Chance of winning (ties count by share) against the others still in, by dealing out the rest many times. */
export function equity(h: Hand, i: number, runs: number, random: () => number): number {
  const mine = hole(h, i), b = board(h), others = inHand(h).filter((j) => j !== i).length;
  const known = new Set([...mine, ...b]), rest = Array.from({ length: 52 }, (_, c) => c).filter((c) => !known.has(c));
  let total = 0;
  for (let r = 0; r < runs; r++) {
    // A partial shuffle is enough: only the cards still to come are needed.
    const need = 5 - b.length + others * 2;
    for (let k = 0; k < need; k++) { const j = k + Math.floor(random() * (rest.length - k)); [rest[k], rest[j]] = [rest[j], rest[k]]; }
    const full = [...b, ...rest.slice(0, 5 - b.length)], me = rate([...mine, ...full]).score;
    let beat = false, ties = 1;
    for (let o = 0; o < others; o++) { const s = rate([rest[5 - b.length + o * 2], rest[6 - b.length + o * 2], ...full]).score; if (s > me) { beat = true; break; } if (s === me) ties++; }
    if (!beat) total += 1 / ties;
  }
  return total / runs;
}
export type Style = "easy" | "hard";
/** A computer player's move. Mostly sound play with a little bluffing, so it can be read but not exploited. */
export function think(h: Hand, i: number, style: Style, random: () => number): Act {
  const s = h.seats[i], call = toCall(h, i), p = pot(h), live = inHand(h).length;
  const eq = equity(h, i, style === "hard" ? 500 : 220, random), odds = call / Math.max(1, p + call);
  const fair = 1 / live, strong = eq > fair * (style === "hard" ? 1.7 : 1.9), good = eq > fair * 1.15, bluff = random() < (style === "hard" ? 0.07 : 0.04);
  const size = (k: number) => Math.round(Math.max(minRaiseTo(h), h.high + p * k) / 10) * 10;
  if (strong && s.stack > call) { if (eq > 0.8 && random() < 0.35) return { k: "raise", to: s.bet + s.stack }; return { k: "raise", to: size(random() < 0.5 ? 0.6 : 1) }; }
  if (bluff && call <= BB * 2 && s.stack > p) return { k: "raise", to: size(0.7) };
  if (call === 0) return good && random() < 0.35 ? { k: "raise", to: size(0.5) } : { k: "call" };
  if (eq >= odds * (style === "hard" ? 1.05 : 1.2) || (good && call <= BB)) return { k: "call" };
  return { k: "fold" };
}

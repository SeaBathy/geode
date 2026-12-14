// Poker rules for up to nine seats: Texas Hold'em (no limit) and Omaha (pot limit), cash tables and Sit & Go
// tournaments with rising blinds and antes, side pots, and computer players with their own styles who judge their
// chances by dealing out the rest of the hand many times. Every hand's deck is shuffled from the secure random source
// and kept with the game, so a hand always plays out from the same cards.
import { fairShuffle } from "../../arcade/fair";
import { rate } from "../../arcade/poker";

export type Game = "holdem" | "omaha";
export type Style = "rock" | "tag" | "lag" | "station" | "maniac" | "pro";
export const STYLES: Record<Style, { name: string; loose: number; aggr: number; bluff: number; sticky: number }> = {
  rock: { name: "Tight", loose: 0.92, aggr: 0.35, bluff: 0.02, sticky: 0 },
  tag: { name: "Solid", loose: 1.1, aggr: 0.65, bluff: 0.05, sticky: 0 },
  lag: { name: "Aggressive", loose: 1.25, aggr: 0.85, bluff: 0.1, sticky: 0.05 },
  station: { name: "Calls a lot", loose: 1.35, aggr: 0.15, bluff: 0.01, sticky: 0.35 },
  maniac: { name: "Wild", loose: 1.6, aggr: 1, bluff: 0.22, sticky: 0.1 },
  pro: { name: "Pro", loose: 1.12, aggr: 0.75, bluff: 0.07, sticky: 0 },
};
export interface Seat { name: string; stack: number; bet: number; put: number; folded: boolean; allIn: boolean; acted: boolean; last: string; out: boolean; bot: boolean; style: Style; gem: number; vpip: number; hands: number; vp?: boolean }
export interface Hand { order: number[]; street: number; turn: number; high: number; raise: number; done: boolean; dealt: number[]; result: Result | null; ante: number }
export interface Result { won: number[]; shown: boolean; best: { seat: number; cards: number[]; name: string }[]; pots: { amount: number; winners: number[] }[] }
export interface Table { game: Game; seats: Seat[]; button: number; blinds: [number, number]; hand: Hand | null; handNo: number }

export const holes = (g: Game) => (g === "omaha" ? 4 : 2);
/** Hole cards go round from the first seat, then a burn before each street. */
export function holeIds(t: Table, i: number) { const n = t.seats.length, k = holes(t.game); return Array.from({ length: k }, (_, j) => i + j * n); }
export function boardIds(t: Table) { const b = t.seats.length * holes(t.game); return [b + 1, b + 2, b + 3, b + 5, b + 7].slice(0, [0, 3, 4, 5, 5][t.hand!.street]); }
export const hole = (t: Table, i: number) => holeIds(t, i).map((id) => t.hand!.order[id]);
export const board = (t: Table) => boardIds(t).map((id) => t.hand!.order[id]);
export const pot = (t: Table) => t.seats.reduce((a, s) => a + s.put, 0);
export const inHand = (t: Table) => t.seats.map((s, i) => (!s.folded && !s.out ? i : -1)).filter((i) => i >= 0);
export const toCall = (t: Table, i: number) => Math.min(t.seats[i].stack, t.hand!.high - t.seats[i].bet);
export const minRaiseTo = (t: Table) => t.hand!.high + Math.max(t.hand!.raise, t.blinds[1]);
/** The most a seat may bet to: everything in no limit, the size of the pot in pot limit. */
export function maxRaiseTo(t: Table, i: number) {
  const s = t.seats[i], all = s.bet + s.stack;
  if (t.game !== "omaha") return all;
  const call = t.hand!.high - s.bet; return Math.min(all, t.hand!.high + pot(t) + call);
}

/** The best five cards a seat can show: any five in Hold'em, exactly two from the hand and three from the board in Omaha. */
export function best(game: Game, mine: number[], b: number[]): { score: number; name: string; cards: number[] } {
  if (game !== "omaha" || b.length < 3) {
    const all = [...mine, ...b]; if (all.length <= 5) { const r = rate(all); return { score: r.score, name: r.name, cards: all }; }
    // Six or seven cards: try every five, so the cards to light up are the right ones.
    let top = { score: -1, name: "", cards: all }; const n = all.length;
    const pick = (from: number, left: number, chosen: number[]) => { if (!left) { const five = chosen.map((k) => all[k]), r = rate(five); if (r.score > top.score) top = { score: r.score, name: r.name, cards: five }; return; } for (let k = from; k <= n - left; k++) pick(k + 1, left - 1, [...chosen, k]); };
    pick(0, 5, []); return top;
  }
  let top = { score: -1, name: "", cards: [] as number[] };
  for (let a = 0; a < mine.length; a++) for (let c = a + 1; c < mine.length; c++)
    for (let x = 0; x < b.length; x++) for (let y = x + 1; y < b.length; y++) for (let z = y + 1; z < b.length; z++) {
      const five = [mine[a], mine[c], b[x], b[y], b[z]], r = rate(five); if (r.score > top.score) top = { score: r.score, name: r.name, cards: five };
    }
  return top;
}
const quick = (game: Game, mine: number[], b: number[]) => (game === "omaha" ? best(game, mine, b).score : rate([...mine, ...b]).score);

export function deal(t: Table, ante = 0) {
  const live = t.seats.map((s, i) => (s.out ? -1 : i)).filter((i) => i >= 0);
  if (live.length < 2) return;
  t.handNo++;
  do { t.button = (t.button + 1) % t.seats.length; } while (t.seats[t.button].out);
  const h: Hand = { order: fairShuffle(Array.from({ length: 52 }, (_, i) => i)), street: 0, turn: 0, high: 0, raise: t.blinds[1], done: false, dealt: live, result: null, ante };
  t.hand = h;
  for (const s of t.seats) Object.assign(s, { bet: 0, put: 0, folded: s.out, allIn: false, acted: false, last: "", vp: false });
  const after = (i: number) => live[(live.indexOf(i) + 1) % live.length];
  if (ante) for (const i of live) { const s = t.seats[i], a = Math.min(ante, s.stack); s.stack -= a; s.put += a; if (!s.stack) s.allIn = true; }
  // Heads-up the button posts the small blind and acts first before the flop.
  const sb = live.length === 2 ? t.button : after(t.button), bb = after(sb);
  post(t, sb, t.blinds[0], "Small blind"); post(t, bb, t.blinds[1], "Big blind"); h.high = Math.max(t.seats[sb].bet, t.seats[bb].bet);
  for (const i of live) t.seats[i].hands++;
  h.turn = after(bb); skipAllIn(t);
}
function post(t: Table, i: number, amount: number, what: string) { const s = t.seats[i], a = Math.min(amount, s.stack); s.stack -= a; s.bet += a; s.put += a; if (!s.stack) s.allIn = true; s.last = what; }
function skipAllIn(t: Table) { const h = t.hand!; let k = 0; while ((t.seats[h.turn].allIn || t.seats[h.turn].folded || t.seats[h.turn].out) && k++ < t.seats.length) h.turn = (h.turn + 1) % t.seats.length; if (k >= t.seats.length || needs(t).length === 0) advance(t); }
const needs = (t: Table) => inHand(t).filter((i) => !t.seats[i].allIn && (!t.seats[i].acted || t.seats[i].bet < t.hand!.high));

export type Act = { k: "fold" } | { k: "call" } | { k: "raise"; to: number };
export function act(t: Table, a: Act) {
  const h = t.hand!, i = h.turn, s = t.seats[i];
  if (h.street === 0 && !s.vp && a.k !== "fold" && !(a.k === "call" && toCall(t, i) === 0)) { s.vpip++; s.vp = true; }
  if (a.k === "fold") { s.folded = true; s.last = "Fold"; }
  else if (a.k === "call") { const c = toCall(t, i); s.stack -= c; s.bet += c; s.put += c; if (!s.stack) s.allIn = true; s.last = c === 0 ? "Check" : s.allIn ? "All in" : "Call"; }
  else {
    const most = maxRaiseTo(t, i), to = Math.min(most, Math.max(a.to, Math.min(most, minRaiseTo(t)))), add = to - s.bet;
    if (add <= 0) return act(t, { k: "call" });
    const opened = h.high === 0; if (to - h.high >= h.raise) h.raise = to - h.high;
    h.high = Math.max(h.high, to); s.stack -= add; s.bet += add; s.put += add; if (!s.stack) s.allIn = true;
    s.last = s.allIn ? "All in" : opened ? "Bet" : "Raise"; for (const o of t.seats) if (o !== s) o.acted = false;
  }
  s.acted = true; advance(t);
}
/** Moves the turn on, ends the street, or ends the hand. */
function advance(t: Table) {
  const h = t.hand!, live = inHand(t);
  if (live.length === 1) { finish(t); return; }
  const need = needs(t);
  if (need.length) { let j = h.turn; do { j = (j + 1) % t.seats.length; } while (!need.includes(j)); h.turn = j; return; }
  for (const s of t.seats) { s.bet = 0; s.acted = false; if (!s.folded && !s.out && !s.allIn) s.last = ""; }
  h.high = 0; h.raise = t.blinds[1];
  const canAct = live.filter((i) => !t.seats[i].allIn);
  if (h.street === 3 || canAct.length <= 1) { h.street = 4; finish(t); return; }
  h.street++; let j = t.button; do { j = (j + 1) % t.seats.length; } while (!canAct.includes(j)); h.turn = j;
}
/** Shares the pot, side pots and all. */
function finish(t: Table) {
  const h = t.hand!; h.done = true; const live = inHand(t), won = t.seats.map(() => 0), pots: Result["pots"] = [], shown: Result["best"] = [];
  if (live.length === 1) { won[live[0]] = pot(t); pots.push({ amount: pot(t), winners: live }); h.result = { won, shown: false, best: [], pots }; }
  else {
    h.street = 4; const b = board(t);
    const sc = t.seats.map((_, i) => { if (!live.includes(i)) return -1; const r = best(t.game, hole(t, i), b); shown.push({ seat: i, cards: r.cards, name: r.name }); return r.score; });
    const levels = [...new Set(t.seats.map((s) => s.put).filter((p) => p > 0))].sort((a, c) => a - c);
    let prev = 0, spare = 0;
    for (const L of levels) {
      let slice = spare; for (const s of t.seats) slice += Math.min(s.put, L) - Math.min(s.put, prev);
      const can = live.filter((i) => t.seats[i].put >= L); prev = L;
      if (!can.length) { spare = slice; continue; } spare = 0;
      const top = Math.max(...can.map((i) => sc[i])), win = can.filter((i) => sc[i] === top), each = Math.floor(slice / win.length);
      win.forEach((i) => (won[i] += each)); let odd = slice - each * win.length; for (let k = 1; odd > 0; k++) { const j = (t.button + k) % t.seats.length; if (win.includes(j)) { won[j]++; odd--; } }
      // A slice only one player could reach is just their own chips coming back; it isn't a pot to show.
      if (can.length > 1 || pots.length === 0) { const same = pots.find((p) => p.winners.join() === win.join()); if (same) same.amount += slice; else pots.push({ amount: slice, winners: win }); }
    }
    h.result = { won, shown: true, best: shown, pots };
  }
  t.seats.forEach((s, i) => { s.stack += won[i]; });
}

/** How often a seat wins from here (a tie counts by its share), by dealing the rest out `runs` times. */
export function equity(game: Game, mine: number[], b: number[], others: number, runs: number, random: () => number): number {
  const known = new Set([...mine, ...b]), rest = Array.from({ length: 52 }, (_, c) => c).filter((c) => !known.has(c)), k = holes(game);
  let total = 0;
  for (let r = 0; r < runs; r++) {
    const need = 5 - b.length + others * k;
    for (let q = 0; q < need; q++) { const j = q + Math.floor(random() * (rest.length - q)); [rest[q], rest[j]] = [rest[j], rest[q]]; }
    const full = [...b, ...rest.slice(0, 5 - b.length)], me = quick(game, mine, full);
    let beat = false, ties = 1;
    for (let o = 0; o < others; o++) { const at = 5 - b.length + o * k, s = quick(game, rest.slice(at, at + k), full); if (s > me) { beat = true; break; } if (s === me) ties++; }
    if (!beat) total += 1 / ties;
  }
  return total / runs;
}
/** A computer player's move, in its own style. */
export function think(t: Table, i: number, random: () => number): Act {
  const h = t.hand!, s = t.seats[i], st = STYLES[s.style], call = toCall(t, i), p = pot(t), live = inHand(t).length;
  const eq = equity(t.game, hole(t, i), board(t), live - 1, t.game === "omaha" ? 70 : s.style === "pro" ? 260 : 160, random);
  const fair = 1 / live, power = eq / fair, odds = call / Math.max(1, p + call), bb = t.blinds[1];
  const size = (k: number) => { const to = Math.round((h.high + Math.max(bb, (p + call) * k)) / bb) * bb; return Math.min(maxRaiseTo(t, i), Math.max(minRaiseTo(t), to)); };
  // Short stacks shove good hands.
  if (s.stack + s.bet <= bb * 10 && power > 1.3 / st.loose && call < s.stack) return { k: "raise", to: s.bet + s.stack };
  if (power > (h.street === 0 ? 2.1 : 1.9) / st.loose && random() < 0.4 + st.aggr * 0.6 && s.stack > call) { if (eq > 0.8 && random() < st.aggr * 0.4) return { k: "raise", to: maxRaiseTo(t, i) }; return { k: "raise", to: size(h.street === 0 ? 0.9 : random() < 0.5 ? 0.6 : 0.85) }; }
  if (random() < st.bluff && (h.street > 0 || power > 1) && call <= bb * 2 && s.stack > p) return { k: "raise", to: size(0.66) };
  if (call === 0) return power > 1.2 && random() < st.aggr * 0.5 ? { k: "raise", to: size(0.5) } : { k: "call" };
  if (h.street === 0) { if (power > 1.32 / st.loose || (call <= bb / 2 && power > 1.1 / st.loose)) return { k: "call" }; return { k: "fold" }; }
  if (eq + st.sticky * 0.25 >= odds * (s.style === "pro" ? 1.02 : 1.15)) return { k: "call" };
  return { k: "fold" };
}

/** Sit & Go blinds: they rise every ten hands, with antes from the fifth level. */
export const LEVELS: [number, number][] = [[10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [400, 800], [600, 1200], [1000, 2000], [1500, 3000], [2500, 5000]];
export const levelOf = (handNo: number) => Math.min(LEVELS.length - 1, Math.floor(Math.max(0, handNo - 1) / 10));
export const anteOf = (lv: number) => (lv >= 4 ? LEVELS[lv][1] / 10 : 0);

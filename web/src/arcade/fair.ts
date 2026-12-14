// Fair cards for the casino tables. Every shuffle draws from the browser's cryptographic random source (the same one
// used for keys and passwords), with rejection sampling so no card is ever even slightly more likely than another,
// and a true Fisher-Yates shuffle. A shoe is shuffled once, then dealt in order until its cut card, exactly as at a
// real table: the order is saved with the game, so closing and reopening the app never reshuffles or changes a card.

/** A whole number from 0 to n-1, every value exactly as likely. */
export function fairInt(n: number): number {
  if (!(n >= 1) || n > 2 ** 32) throw new RangeError("fairInt");
  const box = new Uint32Array(1), limit = Math.floor(2 ** 32 / n) * n;
  // Values past the last full multiple of n would favour the low numbers, so they are drawn again.
  for (;;) { crypto.getRandomValues(box); if (box[0] < limit) return box[0] % n; }
}
/** Shuffles in place: every order equally likely. */
export function fairShuffle<T>(a: T[]): T[] { for (let i = a.length - 1; i > 0; i--) { const j = fairInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** A random number from 0 up to 1, for things that are not cards (a roulette ball's bounce). */
export const fairUnit = () => fairInt(2 ** 30) / 2 ** 30;

/** Cards are 0-51: suit = card / 13 (spades, hearts, diamonds, clubs), rank = card % 13 (ace, 2 ... king). */
export const suit = (c: number) => Math.floor(c / 13), rank = (c: number) => c % 13;

export interface ShoeState { decks: number; order: number[]; at: number; cut: number; shuffles: number }
/** A shoe of one or more decks. Saved and restored as plain data. */
export class Shoe {
  s: ShoeState;
  constructor(decks: number, saved?: ShoeState | null) { this.s = saved && Shoe.ok(saved, decks) ? saved : Shoe.fresh(decks, 0); }
  static ok(s: ShoeState, decks: number) { return !!s && s.decks === decks && Array.isArray(s.order) && s.order.length === decks * 52 && Number.isInteger(s.at) && s.at >= 0 && s.at <= s.order.length && Number.isInteger(s.cut) && s.order.every((c) => Number.isInteger(c) && c >= 0 && c < 52); }
  /** A new shuffle. The cut card goes in between 70% and 80% of the way down for a shoe, at about 65% for one deck. */
  static fresh(decks: number, shuffles: number): ShoeState {
    const order: number[] = []; for (let d = 0; d < decks; d++) for (let c = 0; c < 52; c++) order.push(c);
    fairShuffle(order); const n = order.length, lo = decks === 1 ? 0.6 : 0.7, hi = decks === 1 ? 0.7 : 0.8;
    return { decks, order, at: 0, cut: Math.round(n * lo) + fairInt(Math.max(1, Math.round(n * (hi - lo)))), shuffles: shuffles + 1 };
  }
  get left() { return this.s.order.length - this.s.at; }
  /** The cut card has come out: shuffle before the next round. */
  get due() { return this.s.at >= this.s.cut; }
  /** Decks still to be dealt, for the true count. */
  get decksLeft() { return this.left / 52; }
  /** Index of the next card in the order, and its face. */
  next(): { id: number; card: number } { if (this.s.at >= this.s.order.length) this.reshuffle(); const id = this.s.at++; return { id, card: this.s.order[id] }; }
  reshuffle() { this.s = Shoe.fresh(this.s.decks, this.s.shuffles); }
}

/** Hi-Lo, the count most players learn: 2-6 add one, 7-9 nothing, tens, faces and aces take one away. */
export const hiLo = (card: number) => { const r = rank(card); return r >= 1 && r <= 5 ? 1 : r >= 9 || r === 0 ? -1 : 0; };

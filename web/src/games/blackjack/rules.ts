// Blackjack rules as at most casinos: dealer stands on soft 17, blackjack pays 3 to 2, double on any two cards and
// after a split, split up to four hands, split aces take one card each, insurance pays 2 to 1, late surrender.
// Cards here are faces 0-51 (rank = card % 13, 0 is the ace).

export const value = (card: number) => { const r = card % 13; return r === 0 ? 11 : r >= 9 ? 10 : r + 1; };
/** Best total and whether an ace still counts as 11. */
export function total(cards: number[]): { n: number; soft: boolean } {
  let n = 0, aces = 0; for (const c of cards) { n += value(c); if (c % 13 === 0) aces++; }
  while (n > 21 && aces) { n -= 10; aces--; }
  return { n, soft: aces > 0 };
}
export const isBlackjack = (cards: number[]) => cards.length === 2 && total(cards).n === 21;
export const bust = (cards: number[]) => total(cards).n > 21;
/** The dealer draws to 17 and stands on every 17, soft ones too. */
export const dealerHits = (cards: number[]) => total(cards).n < 17;
export const canSplit = (cards: number[], hands: number) => cards.length === 2 && value(cards[0]) === value(cards[1]) && hands < 4;

/** What a hand gets back for each chip bet: 2.5 for blackjack, 2 for a win, 1 for a push, 0 for a loss. */
export function payout(player: number[], dealer: number[], fromSplit: boolean): number {
  const p = total(player).n, d = total(dealer).n, pbj = isBlackjack(player) && !fromSplit, dbj = isBlackjack(dealer);
  if (p > 21) return 0;
  if (pbj && dbj) return 1; if (pbj) return 2.5; if (dbj) return 0;
  if (d > 21 || p > d) return 2; if (p === d) return 1; return 0;
}

export type Move = "hit" | "stand" | "double" | "split" | "surrender";
/** Basic strategy for many decks, dealer stands on soft 17, double after split allowed, late surrender. */
export function basic(cards: number[], up: number, can: { double: boolean; split: boolean; surrender: boolean }): Move {
  const d = value(up), { n, soft } = total(cards), pair = cards.length === 2 && value(cards[0]) === value(cards[1]) ? value(cards[0]) : 0;
  if (can.surrender && cards.length === 2 && !soft && !pair) { if (n === 16 && d >= 9) return "surrender"; if (n === 15 && d === 10) return "surrender"; }
  if (can.split && pair) {
    if (pair === 11 || pair === 8) return "split";
    if ((pair === 2 || pair === 3) && d <= 7) return "split";
    if (pair === 4 && (d === 5 || d === 6)) return "split";
    if (pair === 6 && d <= 6) return "split";
    if (pair === 7 && d <= 7) return "split";
    if (pair === 9 && d <= 9 && d !== 7) return "split";
  }
  const dbl = (m: Move): Move => (can.double ? "double" : m);
  if (soft && n <= 21) {
    if (n >= 20) return "stand";
    if (n === 19) return d === 6 ? dbl("stand") : "stand";
    if (n === 18) return d <= 6 ? dbl("stand") : d <= 8 ? "stand" : "hit";
    if (n === 17) return d >= 3 && d <= 6 ? dbl("hit") : "hit";
    if (n >= 15) return d >= 4 && d <= 6 ? dbl("hit") : "hit";
    return d >= 5 && d <= 6 ? dbl("hit") : "hit";
  }
  if (n >= 17) return "stand";
  if (n >= 13) return d <= 6 ? "stand" : "hit";
  if (n === 12) return d >= 4 && d <= 6 ? "stand" : "hit";
  if (n === 11) return dbl("hit");
  if (n === 10) return d <= 9 ? dbl("hit") : "hit";
  if (n === 9) return d >= 3 && d <= 6 ? dbl("hit") : "hit";
  return "hit";
}

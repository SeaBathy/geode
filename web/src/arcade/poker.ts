// Poker hands: the best five of any five to seven cards, as one number that sorts hands the way the rules do.
// Cards are 0-51 (suit = card / 13, rank = card % 13 with 0 the ace). Inside, ranks run 2 (low) to 14 (ace).

export const HANDS = ["High card", "Pair", "Two pair", "Three of a kind", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush", "Royal flush"];
const hi = (c: number) => (c % 13 === 0 ? 14 : (c % 13) + 1);
const pack = (cat: number, ks: number[]) => ks.slice(0, 5).reduce((a, k) => a * 15 + k, cat) * 15 ** (5 - Math.min(5, ks.length));

/** Highest card of a straight in a set of ranks, or 0. The wheel (A-2-3-4-5) counts as five high. */
function straightTop(ranks: Set<number>) { for (let top = 14; top >= 5; top--) { let ok = true; for (let k = 0; k < 5; k++) { const r = top - k === 1 ? 14 : top - k; if (!ranks.has(r)) { ok = false; break; } } if (ok) return top; } return 0; }

export interface Rated { score: number; cat: number; name: string }
/** Rates the best five-card hand in 5 to 7 cards. */
export function rate(cards: number[]): Rated {
  const bySuit: number[][] = [[], [], [], []]; for (const c of cards) bySuit[Math.floor(c / 13)].push(hi(c));
  const flush = bySuit.find((s) => s.length >= 5);
  if (flush) { const top = straightTop(new Set(flush)); if (top) return out(top === 14 ? 9 : 8, [top]); }
  const count = new Map<number, number>(); for (const c of cards) count.set(hi(c), (count.get(hi(c)) ?? 0) + 1);
  const groups = [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0]), ranks = [...count.keys()].sort((a, b) => b - a);
  if (groups[0][1] === 4) return out(7, [groups[0][0], ranks.find((r) => r !== groups[0][0])!]);
  const trips = groups.filter((g) => g[1] === 3).map((g) => g[0]), pairs = groups.filter((g) => g[1] === 2).map((g) => g[0]);
  if (trips.length && (trips.length > 1 || pairs.length)) return out(6, [trips[0], trips.length > 1 ? trips[1] : pairs[0]]);
  if (flush) return out(5, flush.sort((a, b) => b - a).slice(0, 5));
  const st = straightTop(new Set(ranks)); if (st) return out(4, [st]);
  if (trips.length) return out(3, [trips[0], ...ranks.filter((r) => r !== trips[0]).slice(0, 2)]);
  if (pairs.length >= 2) return out(2, [pairs[0], pairs[1], ranks.find((r) => r !== pairs[0] && r !== pairs[1])!]);
  if (pairs.length) return out(1, [pairs[0], ...ranks.filter((r) => r !== pairs[0]).slice(0, 3)]);
  return out(0, ranks.slice(0, 5));
}
function out(cat: number, ks: number[]): Rated { return { score: pack(cat, ks), cat, name: HANDS[cat] }; }

/** Three-card poker, where a straight beats a flush. */
export function rate3(cards: number[]): Rated {
  const r = cards.map(hi).sort((a, b) => b - a), flush = cards.every((c) => Math.floor(c / 13) === Math.floor(cards[0] / 13));
  const wheel = r[0] === 14 && r[1] === 3 && r[2] === 2, straight = (r[0] - r[1] === 1 && r[1] - r[2] === 1) || wheel, top = wheel ? 3 : r[0];
  const names = ["High card", "Pair", "Flush", "Straight", "Three of a kind", "Straight flush"];
  const o = (cat: number, ks: number[]) => ({ score: pack(cat, ks), cat, name: names[cat] });
  if (straight && flush) return o(5, [top]); if (r[0] === r[2]) return o(4, [r[0]]); if (straight) return o(3, [top]); if (flush) return o(2, r);
  if (r[0] === r[1] || r[1] === r[2]) { const p = r[1], k = r[0] === r[1] ? r[2] : r[0]; return o(1, [p, k]); }
  return o(0, r);
}
export const rankName = (c: number) => ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"][c % 13];

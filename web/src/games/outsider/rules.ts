// Who's Out?: everyone but one sees the secret word. Talk, vote, and catch the outsider. No imports.
export interface Round { players: number; category: string; word: number; outsider: number; starter: number; options: number[] }
const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** A round: the category, the secret word, the outsider, who speaks first, and twelve words for the outsider to pick from. */
export function deal(players: number, seed: number, cats: Record<string, string[]>): Round {
  const r = rng(seed), names = Object.keys(cats), category = names[Math.floor(r() * names.length)], n = cats[category].length, word = Math.floor(r() * n);
  const others = [...Array(n).keys()].filter((i) => i !== word).sort(() => r() - 0.5).slice(0, 11);
  const options = [...others, word].sort(() => r() - 0.5);
  const outsider = Math.floor(r() * players); let starter = Math.floor(r() * players); if (starter === outsider && players > 2) starter = (starter + 1) % players;
  return { players, category, word, outsider, starter, options };
}
/** Who wins: the outsider if they weren't caught, or were caught but name the word; otherwise everyone else. */
export function result(R: Round, accused: number, guess: number): "outsider" | "group" { return accused !== R.outsider || guess === R.word ? "outsider" : "group"; }

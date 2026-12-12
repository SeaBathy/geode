// Five Dice: the scorecard and a careful player. No imports.

export const BOXES = ["Ones", "Twos", "Threes", "Fours", "Fives", "Sixes", "Three alike", "Four alike", "Full house", "Small run", "Long run", "Five alike", "Any"];
export const UPPER = 6, BONUS_AT = 63, BONUS = 35, FIVE = 11, EXTRA = 100;
const counts = (d: number[]) => { const n = [0, 0, 0, 0, 0, 0, 0]; for (const v of d) n[v]++; return n; };
const run = (d: number[], len: number) => { const has = new Set(d); for (let a = 1; a + len - 1 <= 6; a++) { let ok = true; for (let k = 0; k < len; k++) if (!has.has(a + k)) ok = false; if (ok) return true; } return false; };
/** What the dice would score in a box. */
export function worth(d: number[], box: number): number {
  const n = counts(d), sum = d.reduce((a, b) => a + b, 0), most = Math.max(...n);
  if (box < UPPER) return n[box + 1] * (box + 1);
  switch (box) {
    case 6: return most >= 3 ? sum : 0;
    case 7: return most >= 4 ? sum : 0;
    case 8: return n.includes(3) && n.includes(2) ? 25 : 0;
    case 9: return run(d, 4) ? 30 : 0;
    case 10: return run(d, 5) ? 40 : 0;
    case 11: return most === 5 ? 50 : 0;
    default: return sum;
  }
}
export interface Card { box: (number | null)[]; extra: number }
export const upper = (c: Card) => c.box.slice(0, UPPER).reduce<number>((a, b) => a + (b ?? 0), 0);
export const total = (c: Card) => c.box.reduce<number>((a, b) => a + (b ?? 0), 0) + (upper(c) >= BONUS_AT ? BONUS : 0) + c.extra;
export const done = (c: Card) => c.box.every((b) => b !== null);

/** A sensible choice of box: the most points now, less what using the box up early costs. */
export function pick(c: Card, d: number[]): number {
  let best = -1, top = -1e9;
  c.box.forEach((b, i) => {
    if (b !== null) return;
    const v = worth(d, i), par = i < UPPER ? (i + 1) * 3 : [0, 0, 0, 0, 0, 0, 17, 10, 22, 26, 30, 25, 22][i], waste = v === 0 ? [1, 2, 3, 6, 8, 10, 12, 8, 6, 9, 7, 4, 30][i] : 0;
    const s = v - par * 0.55 - waste + (i < UPPER && v >= (i + 1) * 3 ? 4 : 0);
    if (s > top) { top = s; best = i; }
  });
  return best;
}
/** Which dice a careful player keeps before rolling again. */
export function keep(c: Card, d: number[]): boolean[] {
  const n = counts(d), open = (i: number) => c.box[i] === null;
  const most = Math.max(...n.slice(1)), face = n.lastIndexOf(most);
  if (open(FIVE) || open(7) || open(6) || most >= 3) { if (most >= 2) return d.map((v) => v === face); }
  if ((open(9) || open(10)) && (run(d, 3) || run(d, 4))) { const seen = new Set<number>(); const lane = [1, 2, 3, 4, 5, 6].filter((a) => [0, 1, 2].every((k) => d.includes(a + k)))[0] ?? 2; return d.map((v) => { const ok = v >= lane && v <= lane + 3 && !seen.has(v); if (ok) seen.add(v); return ok; }); }
  if (open(8) && n.includes(2) && n.filter((x) => x === 2).length === 2) return d.map((v) => n[v] === 2);
  return d.map((v) => v === face && most >= 2) ;
}

// Mancala rules (the common six-pit game) and the computer player. No imports.
// Pits 0-5 are yours, left to right, and 6 your store; 7-12 are the other side's, right to left, and 13 its store.

export const STORE = [6, 13];
export const begin = (seeds = 4): number[] => Array.from({ length: 14 }, (_, i) => (i === 6 || i === 13 ? 0 : seeds));
export const side = (pit: number) => (pit < 7 ? 0 : 1);
export const pits = (who: number) => (who === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]);
export const legal = (b: number[], who: number) => pits(who).filter((p) => b[p] > 0);
export interface Sown { b: number[]; again: boolean; took: number; path: number[]; over: boolean }
/** Sows the seeds of a pit, one into each pit after it, skipping the other side's store. */
export function sow(b0: number[], pit: number): Sown {
  const b = b0.slice(), who = side(pit), path: number[] = []; let n = b[pit], at = pit, took = 0; b[pit] = 0;
  while (n > 0) { at = (at + 1) % 14; if (at === STORE[1 - who]) continue; b[at]++; n--; path.push(at); }
  // Ending in your own empty pit takes it and everything opposite, if there is anything there.
  if (side(at) === who && at !== STORE[who] && b[at] === 1 && b[12 - at] > 0) { took = b[12 - at] + 1; b[STORE[who]] += took; b[at] = 0; b[12 - at] = 0; }
  let over = false;
  if (pits(0).every((p) => !b[p]) || pits(1).every((p) => !b[p])) { over = true; for (const k of [0, 1]) for (const p of pits(k)) { b[STORE[k]] += b[p]; b[p] = 0; } }
  return { b, again: at === STORE[who] && !over, took, path, over };
}
function search(b: number[], who: number, depth: number, a: number, z: number, me: number): number {
  const moves = legal(b, who);
  if (depth === 0 || !moves.length) return b[STORE[me]] - b[STORE[1 - me]];
  let best = who === me ? -1e9 : 1e9;
  for (const p of moves) {
    const r = sow(b, p), next = r.over ? -1 : r.again ? who : 1 - who;
    const v = r.over ? (r.b[STORE[me]] - r.b[STORE[1 - me]]) * 10 : search(r.b, next, depth - 1, a, z, me);
    if (who === me) { best = Math.max(best, v); a = Math.max(a, v); } else { best = Math.min(best, v); z = Math.min(z, v); }
    if (a >= z) break;
  }
  return best;
}
export function choose(b: number[], who: number, skill: "easy" | "medium" | "hard", random: () => number): number {
  const moves = legal(b, who), depth = skill === "easy" ? 1 : skill === "medium" ? 4 : 8;
  const rated = moves.map((p) => { const r = sow(b, p); const v = r.over ? (r.b[STORE[who]] - r.b[STORE[1 - who]]) * 10 : search(r.b, r.again ? who : 1 - who, depth - 1, -1e9, 1e9, who); return { p, v: v + random() * (skill === "easy" ? 4 : 0.1) }; }).sort((x, y) => y.v - x.v);
  return rated[skill === "easy" && random() < 0.3 && rated.length > 1 ? 1 : 0].p;
}

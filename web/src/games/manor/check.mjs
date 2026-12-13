// Plays levels with the simple player (best move each time, no limit on moves) and prints how many moves it took.
// node check.mjs        prints a summary; node check.mjs table   prints the moves table for data.ts
import { best, deal, level, play, won } from "./rules.ts";
function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function needs(n, k) { const r = rng(n * 1009 + k), L = level(n, r, []), s0 = deal(L, r); let s = { ...s0, moves: 999 }, used = 0; while (!won(s) && used < 150) { const m = best(L, s); if (!m) break; [s] = play(L, s, m[0], m[1]); used++; } return won(s) ? used : 150; }
const table = process.argv[2] === "table", out = [];
for (let n = 1; n <= (table ? 100 : 30); n += table ? 1 : 3) {
  const t = performance.now(), r = Array.from({ length: table ? 7 : 5 }, (_, k) => needs(n, k)).sort((a, b) => a - b), med = r[Math.floor(r.length / 2)];
  // A person plays a little worse than this player early on and better later: give room at first.
  const moves = Math.round(med * (n <= 5 ? 2 : n <= 20 ? 1.8 : 1.6) + 3);
  out.push(moves); if (!table) console.log(`level ${n}: simple player ${r.join(" ")} -> ${moves} moves (${((performance.now() - t) / r.length).toFixed(0)} ms a game)`);
}
if (table) console.log(`export const MOVES = [${out.join(", ")}];`);

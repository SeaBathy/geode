// Plays many games and checks boards and game lengths. Run from this folder: node check.mjs
import { board, begin, play, choose, legal, winner } from "./rules.ts";
let longest = 0, total = 0, smart = 0; const N = 3000;
for (let g = 0; g < N; g++) {
  const B = board(g * 7 + 1); if (B.links.size !== 16) throw new Error("links"); for (const [a, b] of B.links) if (a === 100 || b < 1 || b > 99 || B.links.has(b)) throw new Error("bad link " + a + ">" + b);
  let s = begin(2, g, 0), n = 0;
  while (winner(s) < 0) { const m = s.turn === 0 ? choose(B, s) : s.roll ? 1 : 0; if (!legal(s, m)) throw new Error("illegal"); s = play(B, s, m); if (++n > 5000) throw new Error("never ends"); }
  if (winner(s) === 0) smart++; longest = Math.max(longest, n); total += n;
}
console.log("average moves", Math.round(total / N), "longest", longest, "| player using tokens wisely wins", Math.round(100 * smart / N) + "%");

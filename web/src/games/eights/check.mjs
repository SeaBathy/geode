// Plays many games between computer players and reports who wins. Run from this folder: node check.mjs
import { begin, choose, legal, over, play, leader, winner } from "./rules.ts";
let r = 1; const rand = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
for (const [players, me, them] of [[2, "medium", "easy"], [2, "hard", "medium"], [3, "medium", "easy"], [4, "hard", "medium"], [4, "medium", "medium"]]) {
  let wins = 0, blocks = 0, longest = 0; const N = 2000;
  for (let g = 0; g < N; g++) {
    let s = begin(players, g * 7919 + 1), t = 0;
    while (!over(s)) { const m = choose(s, s.turn === 0 ? me : them, rand); if (!legal(s, m)) throw new Error("illegal " + m); s = play(s, m); if (++t > 3000) throw new Error("never ends"); }
    longest = Math.max(longest, t); if (winner(s) < 0) blocks++; if (leader(s) === 0) wins++;
  }
  console.log(`${players} players, seat 0 ${me} vs ${them}: seat 0 wins ${(100 * wins / N).toFixed(0)}% (fair share ${(100 / players).toFixed(0)}%), blocked ${blocks}, longest ${longest} moves`);
}

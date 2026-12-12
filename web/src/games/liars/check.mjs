// Plays many games between computer players. Run from this folder: node check.mjs
import { begin, choose, legal, play, winner, atLeast } from "./rules.ts";
if (Math.abs(atLeast(3, 0) - 1) > 1e-9 || Math.abs(atLeast(1, 1) - 1 / 3) > 1e-9) throw new Error("odds");
let q = 1; const rand = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
for (const [n, me, them] of [[2, "hard", "easy"], [4, "hard", "easy"], [4, "hard", "hard"]]) {
  let wins = 0, longest = 0; const N = 2000;
  for (let g = 0; g < N; g++) { let s = begin(n, g * 13 + 1, g % n), k = 0; while (winner(s) < 0) { const m = choose(s, s.turn === 0 ? me : them, rand); if (!legal(s, m)) throw new Error("illegal " + m); s = play(s, m); if (++k > 3000) throw new Error("never ends"); } longest = Math.max(longest, k); if (winner(s) === 0) wins++; }
  console.log(`${n} players, seat 0 ${me} vs ${them}: wins ${(100 * wins / N).toFixed(0)}% (fair ${(100 / n).toFixed(0)}%), longest ${longest} moves`);
}

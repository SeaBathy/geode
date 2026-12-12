// Plays many games between computer players. Run from this folder: node check.mjs
import { begin, choose, legal, over, play, winner } from "./rules.ts";
let q = 1; const rand = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
for (const [n, me, them] of [[2, "hard", "easy"], [4, "hard", "easy"], [2, "hard", "hard"], [4, "easy", "easy"]]) {
  let wins = 0, longest = 0; const N = 1500;
  for (let g = 0; g < N; g++) { let s = begin(n, g * 13 + 5, g % n), t = 0; while (!over(s)) { const m = choose(s, s.turn === 0 ? me : them, rand); if (!legal(s, m)) throw new Error("illegal"); s = play(s, m); if (++t > 20000) throw new Error("never ends"); } longest = Math.max(longest, t); if (winner(s) === 0) wins++; }
  console.log(`${n} players, seat 0 ${me} vs ${them}: wins ${(100 * wins / N).toFixed(0)}% (fair ${(100 / n).toFixed(0)}%), longest ${longest} moves`);
}

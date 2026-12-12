// Plays many games between computer players and reports how often each wins. Run from this folder: node check.mjs
import { begin, choose, legal, over, play, leader } from "./rules.ts";
let q = 1; const rand = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
for (const [me, them] of [["medium", "easy"], ["hard", "easy"], ["hard", "medium"], ["medium", "medium"]]) {
  let wins = 0, ties = 0; const N = 3000;
  for (let g = 0; g < N; g++) { let s = begin(g * 7 + 3, g % 2), t = 0; while (!over(s)) { const m = choose(s, s.turn === 0 ? me : them, rand); if (!legal(s, m)) throw new Error("illegal"); s = play(s, m); if (++t > 500) throw new Error("never ends"); } const w = leader(s); if (w === 0) wins++; if (w < 0) ties++; }
  console.log(`${me} vs ${them}: wins ${(100 * wins / N).toFixed(0)}%, ties ${ties}`);
}

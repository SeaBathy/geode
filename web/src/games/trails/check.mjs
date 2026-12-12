// Runs many matches between computer riders. Run from this folder: node check.mjs
import { begin, step, WIN } from "./rules.ts";
let q = 1; const rand = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
for (const [me, them] of [["hard", "easy"], ["easy", "hard"], ["hard", "hard"]]) {
  let wins = 0, longest = 0; const N = 150;
  for (let g = 0; g < N; g++) { const s = begin(g), ev = []; let t = 0; const bots = [0, 1, 2, 3].map((p) => ({ p, skill: p === 0 ? me : them })); while (!s.wins.some((x) => x >= WIN)) { ev.length = 0; step(s, 1 / 60, bots, rand, ev); t += 1 / 60; if (t > 1200) throw new Error("never ends"); } longest = Math.max(longest, t); if (s.wins[0] >= WIN) wins++; }
  console.log(`seat 0 ${me} vs three ${them}: wins ${Math.round(100 * wins / N)}% (fair 25%), longest match ${Math.round(longest)} s`);
}

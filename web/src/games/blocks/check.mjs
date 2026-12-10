// Plays every adventure level with the hint player and reports how many pieces it took.
// Run from this folder with Node 24 or later: node check.mjs
import { place, plan, quest, stuck } from "./rules.ts";
import { seeded } from "../gems/tune.mjs";

let lost = 0; const took = [];
for (let n = 1; n <= 150; n++) {
  let s = quest(n, seeded(`blocks quest ${n}`)), k = 0;
  while (s.x.length && !stuck(s) && k < 400) { const p = plan(s.g, s.hand, s.x).steps[0]; s = place(s, p.slot, p.spot).s; k++; }
  if (s.x.length) { lost++; console.log("level", n, "not finished:", s.x.length, "left after", k, "pieces"); }
  took.push(k); if (n % 15 === 1) console.log("level", n, "pieces", k);
}
console.log({ lost, median: took.sort((a, b) => a - b)[75], most: took.at(-1) });

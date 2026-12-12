// Plays the computer against itself and times its moves. Run from this folder: node check.mjs
import { begin, choose, count, IT, legal, ME, over, play } from "./rules.ts";
const games = { easy: 0, medium: 0, hard: 0 }; let slow = 0;
for (const [a, z] of [["easy", "medium"], ["medium", "hard"], ["easy", "hard"]]) for (let g = 0; g < 4; g++) {
  let b = begin(), who = g % 2 ? ME : IT;
  while (!over(b)) { if (!legal(b, who).length) { who = 3 - who; continue; } const t = performance.now(), i = choose(b, who, who === ME ? a : z, Math.random); slow = Math.max(slow, performance.now() - t); b = play(b, i, who); who = 3 - who; }
  const m = count(b, ME), i = count(b, IT); games[m > i ? a : i > m ? z : "easy"] += m !== i ? 1 : 0;
}
console.log("wins", games, "slowest move", Math.round(slow), "ms");

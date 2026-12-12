// Plays the computer against itself and times its moves. Run from this folder: node check.mjs
import { begin, choose, moves, pieces, play } from "./rules.ts";
const wins = { easy: 0, medium: 0, hard: 0, draw: 0 }; let slow = 0;
for (const [a, z] of [["easy", "medium"], ["medium", "hard"], ["easy", "hard"]]) for (let g = 0; g < 4; g++) {
  let b = begin(), who = g % 2 ? 1 : -1, quiet = 0, n = 0;
  for (; n < 300 && quiet < 60; n++) { if (!moves(b, who).length) break; const t = performance.now(), m = choose(b, who, who === 1 ? a : z, Math.random); slow = Math.max(slow, performance.now() - t); const was = pieces(b, -who); b = play(b, m); quiet = pieces(b, -who) < was ? 0 : quiet + 1; who = -who; }
  if (moves(b, who).length) wins.draw++; else wins[who === 1 ? z : a]++;
}
console.log("wins", wins, "slowest move", Math.round(slow), "ms");

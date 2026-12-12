// Pits the computer's strengths against each other. Run from this folder: node check.mjs
import { begin, choose, draw, grid, over, score } from "./rules.ts";
const g = grid(5), wins = {}; let slow = 0;
for (const [a, z] of [["easy", "medium"], ["medium", "hard"]]) for (let n = 0; n < 10; n++) {
  let s = begin(g), who = n % 2; while (!over(s)) { const t = performance.now(), l = choose(g, s, who === 0 ? a : z, Math.random); slow = Math.max(slow, performance.now() - t); const r = draw(g, s, l, who); s = r.s; if (!r.closed.length) who = 1 - who; }
  const k = score(s, 0) > score(s, 1) ? a : score(s, 1) > score(s, 0) ? z : "draw"; wins[k] = (wins[k] ?? 0) + 1;
}
console.log(wins, "slowest move", Math.round(slow), "ms");

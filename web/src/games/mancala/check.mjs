// Pits the computer's strengths against each other. Run from this folder: node check.mjs
import { begin, choose, sow } from "./rules.ts";
const wins = {}; let slow = 0;
for (const [a, z] of [["easy", "medium"], ["medium", "hard"]]) for (let g = 0; g < 10; g++) {
  let b = begin(), who = g % 2; for (;;) { const t = performance.now(), p = choose(b, who, who === 0 ? a : z, Math.random); slow = Math.max(slow, performance.now() - t); const r = sow(b, p); b = r.b; if (r.over) break; who = r.again ? who : 1 - who; }
  const k = b[6] > b[13] ? a : b[13] > b[6] ? z : "draw"; wins[k] = (wins[k] ?? 0) + 1;
}
console.log(wins, "slowest move", Math.round(slow), "ms");

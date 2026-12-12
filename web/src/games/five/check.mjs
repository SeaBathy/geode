// Pits the computer's strengths against each other. Run from this folder: node check.mjs
import { choose, line, N } from "./rules.ts";
const wins = {}; let slow = 0;
for (const [a, z] of [["easy", "medium"], ["medium", "hard"]]) for (let n = 0; n < 10; n++) {
  const b = Array(N * N).fill(0); let who = 1 + (n % 2), win = 0;
  for (let m = 0; m < N * N && !win; m++) { const t = performance.now(), i = choose(b, who, who === 1 ? a : z, Math.random); slow = Math.max(slow, performance.now() - t); b[i] = who; if (line(b, i).length) win = who; who = 3 - who; }
  const k = `${a}-${z}: ${win === 1 ? a : win === 2 ? z : "draw"}`; wins[k] = (wins[k] ?? 0) + 1;
}
console.log(wins, "slowest move", Math.round(slow), "ms");

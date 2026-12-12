// Pits the computer's strengths against each other and times them. Run from this folder: node check.mjs
import { begin, choose, play, result } from "./rules.ts";
const wins = {}; let slow = 0;
for (const [a, z] of [["easy", "medium"], ["medium", "hard"]]) for (let g = 0; g < 8; g++) {
  let s = begin(1 + (g % 2)), r = 0; for (let n = 0; n < 400 && !(r = result(s)); n++) { const t = performance.now(), m = choose(s, s.who === 1 ? a : z, Math.random); slow = Math.max(slow, performance.now() - t); s = play(s, m); }
  const k = `${a}-${z}: ${r === 1 ? a : r === 2 ? z : "draw"}`; wins[k] = (wins[k] ?? 0) + 1;
}
console.log(wins, "slowest move", Math.round(slow), "ms");

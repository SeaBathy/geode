// Runs sumo bouts between computer players to check they end, and how the stronger one fares. Run from this folder: node check.mjs
import { sumoBegin, sumoStep, sumoAim } from "./rules.ts";
let wins = 0, longest = 0; const N = 400;
for (let g = 0; g < N; g++) { const s = sumoBegin(); s.a.x = (Math.random() - 0.5) * 0.4; let loser = -1, t = 0; while (loser < 0 && t < 60) { loser = sumoStep(s, 1 / 60, sumoAim(s, s.a, s.b), sumoAim(s, s.b, s.a), 1, 0.8); t += 1 / 60; } longest = Math.max(longest, t); if (loser === 1) wins++; }
console.log(`full force beats 80% force ${Math.round(100 * wins / N)}%, longest bout ${longest.toFixed(1)} s`);

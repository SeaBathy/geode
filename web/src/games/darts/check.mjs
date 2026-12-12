// Throws nine darts at treble 20 for players who let go at different moments, level by level. Run from this folder: node check.mjs
import { begin, plan, throwAt, wobble, T20, DARTS } from "./rules.ts";
function game(n, timing) {
  const { sway, target } = plan(n), s = begin(Math.floor(Math.random() * 1e9));
  for (let k = 0; k < DARTS; k++) { const held = 0.7 + (Math.random() - 0.5) * timing, t = Math.random() * 100, [dx, dy] = wobble(t, held, sway, 7); throwAt(s, T20[0] + dx + (Math.random() - 0.5) * 0.1, T20[1] + dy + (Math.random() - 0.5) * 0.1); }
  return s.total >= target;
}
for (const n of [1, 5, 10, 20, 30, 40, 60, 100]) { const row = [["first try", 0.9], ["good", 0.5], ["expert", 0.25]].map(([who, tm]) => { let w = 0; for (let g = 0; g < 2000; g++) if (game(n, tm)) w++; return `${who} ${(w / 20).toFixed(0)}%`; }); console.log("level", n, "target", plan(n).target, "sway", plan(n).sway.toFixed(2), row.join("  ")); }

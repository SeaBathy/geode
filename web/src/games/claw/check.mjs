// Plays each level with players who react a little late, and reports how often they reach the target. Run from this folder: node check.mjs
import { begin, drop, step, want, plan } from "./rules.ts";
function run(n, late) {
  const s = begin(n, Math.floor(Math.random() * 1e9)), ev = []; let t = 0, at = -1;
  for (;;) { if (at < 0 && want(s)) at = t + late * Math.random(); if (at >= 0 && t >= at) { drop(s); at = -1; } ev.length = 0; step(s, 1 / 60, ev); t += 1 / 60; if (ev.some((e) => e.type === "won")) return true; if (s.time <= 0) return false; }
}
for (const n of [1, 5, 10, 20, 30, 40, 60, 100]) { const row = [["casual", 0.25], ["good", 0.1], ["expert", 0.03]].map(([w, l]) => { let k = 0; for (let g = 0; g < 300; g++) if (run(n, l)) k++; return `${w} ${Math.round(k / 3)}%`; }); console.log("level", n, "target", plan(n).target, row.join("  ")); }

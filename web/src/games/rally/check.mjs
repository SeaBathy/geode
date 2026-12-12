// Drives many runs with the careful driver, slowed by a reaction delay. Run from this folder: node check.mjs
import { begin, step, steer, pilot } from "./rules.ts";
function run(lag) { const s = begin(Math.random() * 2 ** 31), ev = []; let t = 0, aim = s.x, next = 0; for (;;) { if (t >= next) { aim = pilot(s); next = t + lag; } steer(s, aim, 1 / 60); ev.length = 0; step(s, 1 / 60, ev); t += 1 / 60; if (s.hearts <= 0 || t > 900) return [s.score, Math.round(t)]; } }
for (const [who, lag] of [["first try", 0.45], ["casual", 0.32], ["good", 0.22], ["expert", 0.12]]) { const r = Array.from({ length: 80 }, () => run(lag)).sort((a, b) => a[0] - b[0]); console.log(who.padEnd(10), "median", r[40][0], `(${r[40][1]} s)`, "one in ten", r[72][0], "best", r[79][0]); }

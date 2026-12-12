// Guards the balloon with the careful pilot, slowed by a reaction delay. Run from this folder: node check.mjs
import { begin, step, pilot, score } from "./rules.ts";
function run(lag) { const s = begin(Math.random() * 2 ** 31), ev = []; let t = 0, aim = [s.sx, s.sy], next = 0; for (;;) { if (t >= next) { aim = pilot(s); next = t + lag; } ev.length = 0; step(s, 1 / 60, ev, aim[0], aim[1]); t += 1 / 60; if (s.popped || t > 600) return [score(s), Math.round(t)]; } }
for (const [who, lag] of [["first try", 0.35], ["casual", 0.25], ["good", 0.15], ["expert", 0.08]]) { const r = Array.from({ length: 80 }, () => run(lag)).sort((a, b) => a[0] - b[0]); console.log(who.padEnd(10), "median", r[40][0], `(${r[40][1]} s)`, "one in ten", r[72][0], "best", r[79][0]); }

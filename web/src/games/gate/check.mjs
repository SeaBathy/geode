// Plays many runs with players who react late now and then. Run from this folder: node check.mjs
import { begin, step, tap, want } from "./rules.ts";
function run(late, slip) {
  const s = begin(Math.random() * 2 ** 31), ev = []; let t = 0, queue = [];
  for (;;) {
    if (want(s) && !queue.length) queue.push(t + late * (0.5 + Math.random()) + (Math.random() < slip ? 0.12 : 0));
    if (queue.length && t >= queue[0]) { queue.shift(); tap(s); }
    ev.length = 0; step(s, 1 / 60, ev); t += 1 / 60;
    if (ev.some((e) => e.type === "lost") || t > 600) return [s.score, t];
  }
}
for (const [who, late, slip] of [["first try", 0.1, 0.06], ["casual", 0.07, 0.04], ["good", 0.05, 0.02], ["expert", 0.035, 0.008]]) { const r = Array.from({ length: 300 }, () => run(late, slip)).sort((a, b) => a[0] - b[0]); console.log(who.padEnd(10), "median", r[150][0], `(${Math.round(r[150][1])} s)`, "one in ten", r[270][0], "one in a hundred", r[297][0]); }

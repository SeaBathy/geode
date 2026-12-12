// Plays many runs with players who need a certain difference to notice, and some time to scan. Run from this folder: node check.mjs
import { begin, step, tap } from "./rules.ts";
function run(eye, scan) {
  const s = begin(Math.random() * 2 ** 31), ev = []; let t = 0, wait = -1;
  for (;;) {
    if (wait < 0) { const see = s.amount / (s.kind === "shade" ? 0.07 : s.kind === "size" ? 0.06 : 0.12); wait = t + 0.4 + s.N * s.N * scan * (1 + (Math.random() * 2) / Math.max(0.2, see - eye)); }
    if (t >= wait) { ev.length = 0; const miss = Math.random() < 0.04 * eye; tap(s, miss ? (s.odd + 1) % (s.N * s.N) : s.odd, ev); wait = -1; }
    ev.length = 0; step(s, 1 / 30, ev); t += 1 / 30;
    if (s.time <= 0 || t > 900) return [s.score, t];
  }
}
for (const [who, eye, scan] of [["first try", 1.2, 0.06], ["casual", 1, 0.05], ["good", 0.7, 0.035], ["expert", 0.4, 0.025]]) { const r = Array.from({ length: 300 }, () => run(eye, scan)).sort((a, b) => a[0] - b[0]); console.log(who.padEnd(10), "median", r[150][0], `(${Math.round(r[150][1])} s)`, "one in ten", r[270][0], "one in a hundred", r[297][0]); }

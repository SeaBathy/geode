// Plays many runs with pilots who react late and wobble. Run from this folder: node check.mjs
import { begin, pilot, step } from "./rules.ts";
function run(late, wobble) {
  const s = begin(Math.random() * 2 ** 31), ev = [], seen = []; let t = 0;
  for (;;) { seen.push(pilot(s)); const p = seen[Math.max(0, seen.length - 1 - Math.round(late * 60))]; const f = [p[0] + (Math.random() - 0.5) * wobble, p[1] + (Math.random() - 0.5) * wobble]; ev.length = 0; step(s, 1 / 60, f, ev); t += 1 / 60; if (ev.some((e) => e.type === "lost") || t > 900) return [s.score, s.wave, t]; }
}
for (const [who, late, wob] of [["first try", 0.35, 3], ["casual", 0.25, 2], ["good", 0.16, 1.2], ["expert", 0.1, 0.6]]) { const r = Array.from({ length: 200 }, () => run(late, wob)).sort((a, b) => a[0] - b[0]), m = r[100]; console.log(who.padEnd(10), "median", m[0], `(wave ${m[1]}, ${Math.round(m[2])} s)`, "one in ten", r[180][0], "one in a hundred", r[198][0]); }

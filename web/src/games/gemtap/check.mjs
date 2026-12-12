// Plays many runs with players of different speeds, who sometimes tap a rock by mistake. Run from this folder: node check.mjs
import { begin, step, tap, want } from "./rules.ts";
function run(react, slip) {
  const s = begin(Math.random() * 2 ** 31), ev = []; let t = 0, busy = 0, aim = -1, seen = new Map();
  for (;;) {
    // A player notices a gem after their reaction time, and can tap about once every react seconds.
    s.holes.forEach((h, i) => { if (h && !seen.has(h)) seen.set(h, t); });
    if (t >= busy) {
      const i = want(s), h = s.holes[i];
      if (i >= 0 && t - seen.get(h) >= react) { tap(s, i, ev); busy = t + react * 0.6; }
      else if (Math.random() < slip / 60) { const r = s.holes.findIndex((h) => h && h.kind === "rock" && !h.gone && h.t > 0.1); if (r >= 0) { tap(s, r, ev); busy = t + react * 0.6; } }
    }
    ev.length = 0; step(s, 1 / 60, ev); t += 1 / 60;
    if (s.hearts <= 0 || t > 900) return [s.score, t];
  }
}
for (const [who, react, slip] of [["first try", 0.55, 0.3], ["casual", 0.45, 0.2], ["good", 0.36, 0.1], ["expert", 0.29, 0.05]]) { const r = Array.from({ length: 300 }, () => run(react, slip)).sort((a, b) => a[0] - b[0]); console.log(who.padEnd(10), "median", r[150][0], `(${Math.round(r[150][1])} s)`, "one in ten", r[270][0], "one in a hundred", r[297][0]); }

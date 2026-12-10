// Writes data.ts: how fast the chain rolls on levels 1-120. A casual player fires every two seconds with a shaky hand, and one shot in four is wild;
// speeds rise until that player wins as often as we want without a rescue. Run with Node 24 or later: node tune.mjs
import { writeFileSync } from "node:fs";
import { COURSES } from "./tracks.ts";
import { Game, level, seeded, TICK, Track } from "./rules.ts";

const LEVELS = 120, RUNS = 8;
export function play(n, speed, run, every = 1.8, shaky = 0.08) {
  const L = level(n, COURSES.length, speed), g = new Game(L, new Track(COURSES[L.course], L.flip)), r = seeded(`hand ${n} ${run}`);
  let wait = 0.5, t = 0;
  while (!g.done && t < 600) { g.step(); t += TICK; if (g.rolled && (wait -= TICK) <= 0) { const b = g.best(); if (b) { if (b.swap) g.swap(); g.fire(b.angle + (r() + r() - 1) * (r() < 0.25 ? 1.2 : shaky)); } wait = every * (0.7 + 0.6 * r()); } }
  return { won: !g.m.length, t, scared: g.scared, fired: g.fired };
}
if (import.meta.main) {
  const speeds = [], t0 = Date.now();
  for (let n = 1; n <= LEVELS; n++) {
    const want = Math.min(1, Math.max(0.6, 1.05 - n / 220) + (n % 5 === 1 ? 0.2 : 0)), most = n <= 3 ? 0.28 + n * 0.05 : Math.min(1.3, 0.45 + n * 0.011);
    let v = most, all; for (;;) { all = Array.from({ length: RUNS }, (_, i) => play(n, v, i)); if (all.filter((q) => q.won).length / RUNS >= want - 0.01) break; v *= 0.9; if (v < 0.1) throw new Error(`level ${n} cannot be cleared`); }
    speeds.push(Math.round(v * 100) / 100); console.log(n, "speed", speeds.at(-1), "of", most.toFixed(2), "won", all.filter((q) => q.won).length, "seconds", Math.round(all[0].t), "shots", all[0].fired, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  writeFileSync(new URL("./data.ts", import.meta.url), `// Made by tune.mjs. How fast the chain rolls on levels 1-${LEVELS}.\nexport const SPEED = [${speeds.join(", ")}];\n`);
}

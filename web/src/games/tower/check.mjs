// Plays many runs with people of different skill and shows how far they get. Run from this folder: node check.mjs
import { begin, drop, offset, speed } from "./rules.ts";

const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
/** late: how many seconds a tap is usually off. */
function run(late) {
  let s = begin(), time = 0;
  for (;;) {
    // Waits for the first or second pass, then taps a little early or late.
    let t = 0.25; while (Math.abs(offset({ ...s, t })) > speed(s) / 120) t += 1 / 120;
    s = { ...s, t: Math.max(0, t + bell() * late) }; time += t;
    const d = drop(s); if (d.missed || s.score > 2000) return [s.score, time]; s = d.s;
  }
}
for (const [who, late] of [["first try", 0.075], ["casual", 0.05], ["good", 0.034], ["expert", 0.024]]) {
  const r = Array.from({ length: 2000 }, () => run(late)).sort((a, b) => a[0] - b[0]), at = (q) => r[Math.floor(q * r.length)];
  console.log(who.padEnd(10), "median", at(0.5)[0], `(${Math.round(at(0.5)[1])} s)`, "one in ten", at(0.9)[0], "one in a hundred", at(0.99)[0], "one in 500", at(0.998)[0]);
}

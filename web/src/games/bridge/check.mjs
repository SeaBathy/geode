// Plays many runs with people whose holds are a little off. Run from this folder: node check.mjs
import { ahead, begin, grow, here, press, step } from "./rules.ts";
const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
function run(err) {
  const s = begin(Math.random() * 2 ** 31), ev = []; let t = 0;
  for (;;) {
    const want = ahead(s).x + ahead(s).w / 2 - (here(s).x + here(s).w), hold = Math.max(0.02, want / grow(s) + bell() * err);
    press(s, true); for (let k = 0; k < hold * 120; k++) step(s, 1 / 120, ev); press(s, false); t += hold + 0.8;
    for (let k = 0; k < 600 && s.phase !== "wait"; k++) { ev.length = 0; step(s, 1 / 120, ev); if (ev.some((e) => e.type === "lost")) return [s.score, t]; }
    if (s.score > 3000) return [s.score, t];
  }
}
for (const [who, err] of [["first try", 0.09], ["casual", 0.065], ["good", 0.045], ["expert", 0.03]]) { const r = Array.from({ length: 1500 }, () => run(err)).sort((a, b) => a[0] - b[0]); console.log(who.padEnd(10), "median", r[750][0], `(${Math.round(r[750][1])} s)`, "one in ten", r[1350][0], "one in a hundred", r[1485][0]); }

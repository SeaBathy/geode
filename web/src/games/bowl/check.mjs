// Bowls many games with players of different steadiness, and checks the scoring on known games. Run from this folder: node check.mjs
import { begin, launch, step, finish, over, total, aim, totals } from "./rules.ts";
// Scoring checks: a perfect game, all spares of 5, and all nines.
const fake = (balls) => { const s = begin(1); for (const n of balls) { const f = s.frames[s.frames.length - 1]; f.push(n); const t = s.frames.length === 10; if (!t && (n === 10 || f.length === 2)) s.frames.push([]); } return totals(s); };
if (fake(Array(12).fill(10)).at(-1) !== 300) throw new Error("perfect game");
if (fake(Array(21).fill(5)).at(-1) !== 150) throw new Error("all spares");
if (fake(Array(10).fill([9, 0]).flat()).at(-1) !== 90) throw new Error("all nines");
const g = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
function game(err) {
  const s = begin(1); let balls = 0, strikes = 0;
  while (!over(s)) { const [x, a, v, sp] = aim(s), R = launch(s, x + g() * err, a + g() * err * 0.08, v * (1 + g() * err * 0.3), sp * (1 + g() * err)); while (step(R, 1 / 120)); const n = finish(s, R); if (n === 10 && s.frames.flat().length) strikes++; if (++balls > 30) throw new Error("too many balls"); }
  return [total(s), strikes];
}
for (const [who, err] of [["first try", 0.12], ["casual", 0.08], ["good", 0.05], ["expert", 0.025]]) { const r = Array.from({ length: 300 }, () => game(err)).sort((a, b) => a[0] - b[0]); console.log(who.padEnd(10), "median", r[150][0], "one in ten", r[270][0], "best", r[299][0]); }

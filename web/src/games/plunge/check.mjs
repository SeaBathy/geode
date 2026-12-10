// Plays many runs with people of different skill, and a tireless one who shows that there is always a way down. Run from this folder: node check.mjs
import { begin, plan, rotate, step } from "./rules.ts";

const DT = 1 / 120, bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()), many = +(process.argv[2] ?? 300);
/** late: seconds before a new aim. reach: how fast they turn. off: error of the aim in radians. slip: how often they rush it. margin: room they like to leave. */
const people = [["first try", 0.3, 4.2, 0.13, 0.05, 0.16], ["casual", 0.23, 5.5, 0.095, 0.022, 0.15], ["good", 0.17, 7, 0.07, 0.009, 0.13], ["expert", 0.13, 8.5, 0.052, 0.004, 0.11]];
function run([, late, reach, off, slip, margin], most = 900) {
  const s = begin(Math.random() * 2 ** 32), out = []; let aim = 0, at = 0.4, last = -1, v = 0, blaze = 0;
  while (!s.over && s.t < most) {
    // A new aim after every bounce or floor, a moment late.
    const key = s.n * 2 + (s.v < 0 ? 1 : 0); if (key !== last) { last = key; at = s.t + late * Math.exp(bell() * 0.3); }
    if (s.t >= at) { at = s.t + 0.16; aim = plan(s, Math.random() < slip ? 40 : reach * 0.8, 0.02, 1, margin) + bell() * off; }
    const d = aim - s.turn, m = reach * DT; v = Math.abs(d) < m ? d : Math.sign(d) * m; rotate(s, v);
    step(s, DT, out); for (const o of out) if (o.e === "smash") blaze++; out.length = 0;
  }
  return { score: s.points, time: s.t, n: s.n, best: s.best, blaze };
}
for (const p of people) {
  const r = Array.from({ length: many }, () => run(p)), of = (k, q) => { const a = r.map((x) => x[k]).sort((a, b) => a - b); return Math.round(a[Math.floor(q * a.length)]); };
  console.log(p[0].padEnd(10), "median", of("score", 0.5), `(${of("time", 0.5)} s, ${of("n", 0.5)} floors)`, "one in ten worst", of("time", 0.1), "s, one in ten", of("score", 0.9), `(${of("time", 0.9)} s)`, "one in a hundred", of("score", 0.99), "best streak", of("best", 0.5), "smashed", of("blaze", 0.5));
}
const r = Array.from({ length: Math.ceil(many / 10) }, () => run(["", 0, 9, 0, 0, 0.1], 600)), lost = r.filter((x) => x.time < 600); console.log("tireless, 10 minutes each:", r.length, "runs,", lost.length, "lost", lost.map((x) => `floor ${x.n}`).join(", "));

// Plays many runs with people of different skill, and a careful one who shows that there is always room. Run from this folder: node check.mjs
import { begin, plan, speed, steer, step } from "./rules.ts";

const DT = 1 / 120, bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()), many = +(process.argv[2] ?? 60);
/** every: seconds between looks. late: from seeing to steering. off: error of the angle. look: seconds planned ahead. blank: share of moments without attention. */
const people = [["first try", 0.3, 0.26, 0.3, 1.1, 0.3], ["casual", 0.22, 0.2, 0.2, 1.3, 0.17], ["good", 0.15, 0.15, 0.13, 1.6, 0.08], ["expert", 0.1, 0.11, 0.08, 1.9, 0.04]];
function run([, every, late, off, look, blank], most = 900) {
  const s = begin(Math.random() * 2 ** 32), out = [], queue = []; let next = 0, burst = 0, cuts = 0, broke = 0;
  while (!s.over && s.t < most) {
    if (s.t >= next) { next = s.t + every * (1 + Math.random() * 0.4); if (Math.random() < blank) next += 0.35 + Math.random() * 0.5; else queue.push([s.t + late, plan(s, look) + bell() * off]); }
    while (queue.length && queue[0][0] <= s.t) steer(s, queue.shift()[1]);
    step(s, DT, out); for (const o of out) { if (o.e === "burst") burst++; if (o.e === "cut") cuts++; if (o.e === "broke") broke++; } out.length = 0;
  }
  return { score: s.points, time: s.t, by: s.by || "time", most: s.most, burst, cuts, broke };
}
for (const p of people) {
  const r = Array.from({ length: many }, () => run(p)), of = (k, q) => { const a = r.map((x) => x[k]).sort((a, b) => a - b); return Math.round(a[Math.floor(q * a.length)]); }, by = {}; for (const x of r) by[x.by] = (by[x.by] ?? 0) + 1;
  console.log(p[0].padEnd(10), "median", of("score", 0.5), `(${of("time", 0.5)} s)`, "one in ten worst", of("time", 0.1), "s, one in ten", of("score", 0.9), `(${of("time", 0.9)} s)`, "one in a hundred", of("score", 0.99), "longest", of("most", 0.5), "bursts", of("burst", 0.5), "rivals", of("broke", 0.5), "lost to", JSON.stringify(by));
}
const r = Array.from({ length: Math.ceil(many / 10) }, () => run(["", 0.05, 0, 0, 2, 0], 600)); console.log("careful, up to 10 minutes:", r.map((x) => `${Math.round(x.time)} s ${x.by} ${x.score}`).join("; "));
console.log("speed:", [0, 30, 60, 120, 240].map((t) => speed({ t, surge: 0 }).toFixed(1)).join(" "));

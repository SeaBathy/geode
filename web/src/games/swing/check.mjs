// Plays many runs with people of different skill. Run from this folder: node check.mjs [runs]
import { begin, press, step, want } from "./rules.ts";

const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const STEP = 1 / 120;
/** late: seconds a press or a let-go is off. slip: times in a hundred they misjudge one. */
function run({ late, slip }, most = 900) {
  const s = begin(Math.random() * 2 ** 31), out = [], sum = { hook: 0, exact: 0, flight: 0, gem: 0, snap: 0, bounce: 0 }; let time = 0, held = false, at = Infinity, plan = false;
  press(s, true, out); held = true;
  while (time < most) {
    const w = want(s);
    if (w !== held && w !== plan) { plan = w; at = time + Math.max(0, 0.03 + bell() * late) + (Math.random() * 100 < slip ? 0.22 : 0); }
    if (w === held) plan = held;
    if (time >= at) { at = Infinity; held = plan; press(s, held, out); }
    out.length = 0; step(s, STEP, out); time += STEP;
    for (const e of out) { if (e.type in sum) sum[e.type]++; if (e.type === "let" && e.exact) sum.exact++; if (e.type === "lost") return { score: s.score, time, x: s.x, how: "lost", ...sum }; }
  }
  return { score: s.score, time, x: s.x, how: "alive", ...sum };
}
const people = { "first try": { late: 0.11, slip: 6 }, casual: { late: 0.08, slip: 3.5 }, good: { late: 0.055, slip: 1.6 }, expert: { late: 0.04, slip: 0.6 } };
const N = +(process.argv[2] ?? 1000), n = (v) => Math.round(v);
for (const [who, p] of Object.entries({ ...people, "never wrong": { late: 0, slip: 0 } })) {
  const M = who === "never wrong" ? Math.ceil(N / 5) : N, all = Array.from({ length: M }, () => run(p)).sort((a, b) => a.score - b.score), at = (q) => { const r = all[Math.floor(q * M)]; return `${n(r.score)} (${n(r.time)} s)`; }, per = (k) => ((all.reduce((t, r) => t + r[k], 0) / all.reduce((t, r) => t + r.time, 0)) * 60).toFixed(1);
  console.log(who.padEnd(11), "one in ten low", at(0.1), "median", at(0.5), "one in ten", at(0.9), "one in a hundred", at(0.99), "best", at(0.999));
  console.log("            a minute:", ["hook", "exact", "flight", "gem", "snap", "bounce", "x"].map((k) => `${k} ${per(k)}`).join(", "), " ends:", ["lost", "alive"].map((k) => `${k} ${all.filter((r) => r.how === k).length}`).join(" "), " before 12 s:", all.filter((r) => r.time < 12).length);
}

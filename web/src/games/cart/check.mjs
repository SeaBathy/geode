// Plays many runs with people of different skill, and a tireless driver who proves there is always a way through. Run from this folder: node check.mjs
import { HIGH, begin, forkChoice, gap, pace, plan, solid, speed, step, swipe } from "./rules.ts";

const DT = 1 / 120, bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()), many = +(process.argv[2] ?? 300);
/** react: seconds from seeing to swiping. slip: how often a swipe goes wrong. off: timing error of jumps. look: how far ahead they plan. */
const people = [["first try", 0.5, 0.05, 0.1, 1.4, 0.5, 0.2], ["casual", 0.37, 0.016, 0.07, 1.6, 1, 0.5], ["good", 0.28, 0.0055, 0.05, 1.9, 1, 0.8], ["expert", 0.22, 0.002, 0.035, 2.2, 1, 1]];
function run([, react, slip, off, look, greed, bold], most = 1500) {
  const s = begin(Math.random() * 2 ** 32), out = []; let aside = null, hop = null, n = 0, near = 0;
  const late = () => react * Math.exp(bell() * 0.35), oops = () => Math.random() < slip;
  while (!s.over && s.t < most) {
    if (n++ % 4 === 0) {
      const f = s.fork && s.fork.z - s.z < speed(s) * 1.6 ? forkChoice(s, bold) : null, p = f !== null ? (f === s.lane ? null : { way: f < s.lane ? "left" : "right" }) : plan(s, look, greed);
      if (!aside && p && (p.way === "left" || p.way === "right")) { const slipped = oops(); aside = { way: slipped ? (Math.random() < 0.5 ? "left" : "right") : p.way, sure: slipped || f !== null, at: s.t + late() }; }
      // The next thing to jump or duck, thought about separately from where to go.
      const o = s.things.find((q) => !q.gone && q.lane === s.lane && q.z > s.z && q.z - s.z < speed(s) * (0.26 + react * 2)), due = o ? (o.z - s.z) / speed(s) : 9;
      if (!hop && o && !solid(o.k) && o.z !== s.did) hop = { z: o.z, way: oops() ? ["up", "down", ""][Math.floor(Math.random() * 3)] : o.k === HIGH ? "down" : "up", at: s.t + Math.max(late(), due - 0.26 + bell() * off) };
    }
    // Thinks better of a change of track that no longer makes sense, unless it was a slip.
    if (aside && s.t >= aside.at) { if (aside.sure || plan(s, look, greed)?.way === aside.way) swipe(s, aside.way, out); aside = null; }
    if (hop && s.t >= hop.at) { if (s.things.some((q) => q.z === hop.z && q.lane === s.lane && !solid(q.k)) && hop.way) swipe(s, hop.way, out); s.did = hop.z; hop = null; }
    step(s, DT, out); for (const o of out) if (o.e === "near") near++; out.length = 0;
  }
  return { score: s.points, time: s.t, by: s.by, forks: s.forks, near, crystals: s.crystals };
}
for (const p of people) {
  const r = Array.from({ length: many }, () => run(p)).sort((a, b) => a.score - b.score), at = (q) => r[Math.floor(q * r.length)], by = {}; for (const x of r) by[x.by] = (by[x.by] ?? 0) + 1;
  const t = r.map((x) => x.time).sort((a, b) => a - b), tq = (q) => Math.round(t[Math.floor(q * r.length)]);
  console.log(p[0].padEnd(10), "median", at(0.5).score, `(${tq(0.5)} s)`, "one in ten worst", tq(0.1), "s, one in ten", at(0.9).score, `(${tq(0.9)} s)`, "one in a hundred", at(0.99).score, "lost to", JSON.stringify(by));
}
const robot = ["robot", 0, 0, 0, 2.4, 1, 1], r = Array.from({ length: Math.ceil(many / 10) }, () => run(robot, 900)), lost = r.filter((x) => x.time < 900);
console.log("tireless driver, 15 minutes each:", r.length, "runs,", lost.length, "lost", lost.map((x) => `${Math.round(x.time)} s by ${x.by}`).join(", "));
console.log("speed and gap:", [0, 15, 30, 60, 90, 120, 180, 300, 600].map((t) => `${t}s ${pace(t).toFixed(1)} m/s ${gap(t).toFixed(2)} s`).join(" | "));

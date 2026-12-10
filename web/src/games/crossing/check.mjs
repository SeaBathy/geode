// Plays many runs with people of different skill, and a tireless one who proves there is always a way through. Run from this folder: node check.mjs
import { begin, creep, hard, move, plan, step } from "./rules.ts";

const DT = 1 / 120, bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()), many = +(process.argv[2] ?? 60);
/** think: seconds between hops. off: how early or late a hop is. slip: hops without looking. look: ticks planned ahead. care: room left to be safe. */
const people = [["first try", 0.42, 0.15, 0.022, 26, 0.3, 0.3], ["casual", 0.28, 0.1, 0.008, 28, 0.3, 0.6], ["good", 0.17, 0.065, 0.0035, 30, 0.25, 1], ["expert", 0.1, 0.045, 0.0015, 32, 0.2, 1]];
function run([, think, off, slip, look, care, greed], most = 900) {
  const s = begin(Math.random() * 2 ** 32), out = []; let due = null, ready = 0.3, idle = 0;
  while (!s.over && s.real < most) {
    if (!due && s.hop >= 1 && s.real >= ready) {
      const p = Math.random() < slip ? { way: "up", wait: 0 } : plan(s, look, care, greed, think) ?? (++idle > 8 ? plan(s, look, 0.05, greed) : null);
      if (p) { due = { way: p.way, at: s.real + Math.max(0, p.wait + (off ? bell() * off * Math.min(1, 0.3 + p.wait * 2) : 0)) }; idle = 0; } else ready = s.real + 0.07;
    }
    if (due && s.real >= due.at) { move(s, due.way, out); due = null; ready = s.real + 0.135 + think * Math.exp(bell() * 0.4) * (off ? 1 : 0); }
    step(s, DT, out); out.length = 0;
  }
  return { score: s.points, time: s.real, rows: s.top, by: s.by, home: s.home };
}
for (const p of people) {
  const r = Array.from({ length: many }, () => run(p)), of = (k, q) => { const a = r.map((x) => x[k]).sort((a, b) => a - b); return Math.round(a[Math.floor(q * a.length)]); }, by = {}; for (const x of r) by[x.by] = (by[x.by] ?? 0) + 1;
  console.log(p[0].padEnd(10), "median", of("score", 0.5), `(${of("time", 0.5)} s, ${of("rows", 0.5)} rows)`, "one in ten worst", of("time", 0.1), "s, one in ten", of("score", 0.9), `(${of("time", 0.9)} s)`, "one in a hundred", of("score", 0.99), "home", of("home", 0.5), "lost to", JSON.stringify(by));
}
const robot = Array.from({ length: Math.ceil(many / 6) }, () => run(["", 0, 0, 0, 34, 0.12, 0.5], 600)), lost = robot.filter((x) => x.time < 600);
console.log("tireless, 10 minutes each:", robot.length, "runs,", lost.length, "lost", lost.map((x) => `${Math.round(x.time)} s, row ${x.rows}, ${x.by}`).join("; "), "rows", robot.map((x) => x.rows).join(" "));
console.log("mist, rows a second:", [5, 30, 60, 100, 200, 400].map((n) => `${n}: ${creep(n).toFixed(2)} (${hard(n).toFixed(2)})`).join(", "));

// Plays many runs with people of different skill, and checks that the way up never breaks. Run from this folder: node check.mjs
import { aim, begin, floor, guide, ledgeX, step, BLINK, BRITTLE, RISE, THORN } from "./rules.ts";

const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const STEP = 1 / 120;
/** think: seconds to notice and answer. off: how far from the middle they aim. slip: ledges misjudged, out of a hundred. bold: how much height tempts them. */
function run({ think, off, slip, bold }, most = 900) {
  const s = begin(Math.random() * 2 ** 31), out = [], sum = { hop: 0, crisp: 0, stomp: 0, seed: 0, ride: 0, gift: 0, pop: 0, spring: 0 }; let time = 0, next = 0, wrong = 0, to = s.x, goal = null, plan = s.x;
  while (time < most) {
    if (time >= next) {
      // Acts on what was decided a moment ago.
      to = plan; next = time + think * (0.7 + Math.random() * 0.6); const a = aim(s, bold);
      if (a && a.l !== goal) { goal = a.l; wrong = bell() * off + (Math.random() * 100 < slip ? (Math.random() < 0.5 ? -1 : 1) * 1.5 : 0); }
      plan = guide(s, a && { x: a.x + wrong });
    }
    out.length = 0; step(s, to, STEP, out); time += STEP;
    for (const e of out) { if (e.type in sum) sum[e.type]++; if (e.type === "hop" && e.crisp) sum.crisp++; if (e.type === "lost") return { score: s.score, time, y: s.top, how: e.how, ...sum }; }
  }
  return { score: s.score, time, y: s.top, how: "alive", ...sum };
}
const people = { "first try": { think: 0.24, off: 0.6, slip: 6, bold: 0.6 }, casual: { think: 0.18, off: 0.45, slip: 3, bold: 0.75 }, good: { think: 0.13, off: 0.32, slip: 1.2, bold: 0.9 }, expert: { think: 0.09, off: 0.22, slip: 0.4, bold: 1 } };
const N = +(process.argv[2] ?? 1000), n = (v) => Math.round(v);
for (const [who, p] of Object.entries({ ...people, "never wrong": { think: 0.02, off: 0, slip: 0, bold: 0.8 } })) {
  const M = who === "never wrong" ? Math.ceil(N / 10) : N, all = Array.from({ length: M }, () => run(p)).sort((a, b) => a.score - b.score), at = (q) => { const r = all[Math.floor(q * M)]; return `${n(r.score)} (${n(r.time)} s)`; }, per = (k) => ((all.reduce((t, r) => t + r[k], 0) / all.reduce((t, r) => t + r.time, 0)) * 60).toFixed(1);
  console.log(who.padEnd(11), "one in ten low", at(0.1), "median", at(0.5), "one in ten", at(0.9), "one in a hundred", at(0.99), "best", at(0.999));
  console.log("            a minute:", ["hop", "crisp", "stomp", "seed", "spring", "ride", "gift", "pop"].map((k) => `${k} ${per(k)}`).join(", "), " up", per("y"), " ends:", ["mist", "fell", "thorn", "foe", "alive"].map((k) => `${k} ${all.filter((r) => r.how === k).length}`).join(" "), " before 12 s:", all.filter((r) => r.time < 12).length);
}

// The way up: from every height there is another ledge, not thorns, within reach of a plain hop of 4.1.
let worst = 0, after = 0, ways = 0;
for (let seed = 1; seed <= 300; seed++) {
  const s = begin(seed * 7919); const seen = new Map();
  while (s.y < 3000) { for (const l of s.ledges) if (l.kind !== THORN) seen.set(l, l.y + (l.kind === RISE ? l.amp : 0)); s.ride = 1; step(s, s.x, STEP * 4, []); }
  const list = [...seen].sort((a, b) => a[0].y - b[0].y); for (let i = 1; i < list.length; i++) { const d = list[i][1] - list[i - 1][0].y + (list[i - 1][0].kind === RISE ? list[i - 1][0].amp : 0); worst = Math.max(worst, d); if ([BRITTLE, BLINK].includes(list[i - 1][0].kind)) after = Math.max(after, d); ways++; }
}
console.log(`300 ways of 3000: ${ways} ledges, highest step ${worst.toFixed(2)} of 4.1, after a ledge that does not last ${after.toFixed(2)}`);

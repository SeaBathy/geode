// Plays many games with players of different speed and aim. Run from this folder: node check.mjs
import { aim, begin, fire, step } from "./rules.ts";
const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
function game({ wait, miss }) {
  const s = begin(Math.random() * 2 ** 31), ev = [], aimed = new Map(); let t = 0, ready = 0;
  for (;;) {
    ev.length = 0; step(s, 1 / 60, ev); t += 1 / 60;
    if (ev.some((e) => e.type === "lost") || t > 1800) return [s.score, s.wave, t];
    for (const [id, until] of aimed) if (until < t) aimed.delete(id);
    if (t >= ready) { const a = aim(s, new Set(aimed.keys())); if (a) { fire(s, a[0] + bell() * miss, a[1] + bell() * miss, ev); aimed.set(a[2], t + 1.4); ready = t + wait * (0.6 + Math.random() * 0.8); } }
  }
}
for (const [who, p] of Object.entries({ "first try": { wait: 0.9, miss: 0.55 }, casual: { wait: 0.65, miss: 0.42 }, good: { wait: 0.48, miss: 0.3 }, expert: { wait: 0.36, miss: 0.2 } })) {
  const r = Array.from({ length: 300 }, () => game(p)).sort((a, b) => a[0] - b[0]), m = r[150];
  console.log(who.padEnd(10), "median", m[0], `(wave ${m[1]}, ${Math.round(m[2])} s)`, "one in ten", r[270][0], "one in a hundred", r[297][0]);
}

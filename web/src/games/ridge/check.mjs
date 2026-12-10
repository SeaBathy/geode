// Plays many runs with people of different skill, and checks that the path never breaks. Run from this folder: node check.mjs
import { begin, due, on, past, speed, step, tap } from "./rules.ts";

const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const STEP = 1 / 120;
/** late: how many seconds a tap is usually off. slip: corners seen too late, out of a thousand. bold: how often they take the harder lane or the right colour. tricks: taps in the air. */
function run({ late, slip, bold, tricks }, most = 900) {
  const s = begin(Math.random() * 2 ** 31), out = [], sum = { turn: 0, exact: 0, gem: 0, glide: 0, gift: 0, leap: 0, net: 0 }; let time = 0, at = Infinity, goal = null, last = -9;
  while (time < most) {
    if (s.glide <= 0 && s.air <= 0) {
      const q = s.tiles.find((t) => !t.side && t !== goal && t.go !== s.dir && (s.dir ? Math.abs(t.x - s.x) < 0.7 && t.z - s.z < 1.3 && t.z > s.z - 0.4 : Math.abs(t.z - s.z) < 0.7 && t.x - s.x < 1.3 && t.x > s.x - 0.4));
      if (q) {
        goal = q; let go = true; if (q.go === 2) { const a = s.tiles.find((t) => !t.side && t.n === q.n + 1 && t.hue === s.hue); go = a ? (Math.random() < bold + 0.2 ? (s.dir ? a.z === q.z : a.x === q.x) : Math.random() < 0.5) : Math.random() < bold; }
        // Two taps close together are harder to time.
        const wait = -past(s, q) / speed(s), hurry = Math.max(0, 0.45 - (time + wait - last)) * 1.5; if (go) at = time + wait + bell() * late * (1 + hurry) + (Math.random() * 1000 < slip ? 0.2 : 0);
      }
    }
    if (time >= at) { at = Infinity; last = time; tap(s, out); }
    if (s.air > 1 && s.tricks < tricks && Math.random() < STEP * 6) tap(s, out);
    step(s, STEP, out); time += STEP;
    for (const e of out) { if (e.type in sum) sum[e.type]++; if (e.type === "turn" && e.exact) sum.exact++; if (e.type === "glide") at = Infinity; if (e.type === "net") { goal = null; at = Infinity; } if (e.type === "fall") return { score: s.score, time, far: s.far, kind: s.zones.filter((z) => z.n <= s.far).pop().kind, ...sum }; } out.length = 0;
  }
  return { score: s.score, time, far: s.far, kind: -1, ...sum };
}
const people = { "first try": { late: 0.085, slip: 14, bold: 0.2, tricks: 0 }, casual: { late: 0.06, slip: 7, bold: 0.4, tricks: 1 }, good: { late: 0.042, slip: 3, bold: 0.7, tricks: 2 }, expert: { late: 0.032, slip: 1, bold: 0.9, tricks: 3 } };
const N = +(process.argv[2] ?? 1000), n = (v) => Math.round(v);
for (const [who, p] of Object.entries({ ...people, "never wrong": { late: 0, slip: 0, bold: 0.5, tricks: 1 } })) {
  const M = who === "never wrong" ? Math.ceil(N / 5) : N, all = Array.from({ length: M }, () => run(p)).sort((a, b) => a.score - b.score), at = (q) => { const r = all[Math.floor(q * M)]; return `${n(r.score)} (${n(r.time)} s)`; }, per = (k) => ((all.reduce((t, r) => t + r[k], 0) / all.reduce((t, r) => t + r.time, 0)) * 60).toFixed(1);
  console.log(who.padEnd(11), "one in ten low", at(0.1), "median", at(0.5), "one in ten", at(0.9), "one in a hundred", at(0.99), "best", at(0.999));
  console.log("            a minute:", ["turn", "exact", "gem", "glide", "gift", "leap", "net", "far"].map((k) => `${k} ${per(k)}`).join(", "), " ends by kind:", [-1, 0, 1, 2, 3, 4, 5, 6, 7].map((k) => all.filter((r) => r.kind === k).length).join(" "), " before 12 s:", all.filter((r) => r.time < 12).length);
}

// Follows both sides of every fork: each tile on the way leads to the next one, or to a landing beyond a gap.
let cells = 0, broken = 0;
for (let seed = 1; seed <= 100; seed++) {
  const s = begin(seed * 7919), all = new Map(), key = (x, z) => `${x},${z}`; let t = 0;
  while (s.far < 1500 && t++ < 1e5) { for (const q of s.tiles) if (!q.side) all.set(key(q.x, q.z), { ...q, pad: q.pad || all.get(key(q.x, q.z))?.pad }); if (due(s, seed % 2 === 0)) tap(s, []); s.safe = 1; step(s, STEP, []); }
  for (const q of all.values()) { if (q.n > s.far) continue; cells++; for (const d of q.go === 2 ? [0, 1] : [q.go]) { let ok = false; for (let i = 1; i <= (q.pad ? 8 : 1) && !ok; i++) ok = all.has(d ? key(q.x, q.z + i) : key(q.x + i, q.z)); if (!ok) { broken++; if (broken < 5) console.log("broken", q); } } }
}
console.log(`100 paths of 1500 cells: ${cells} tiles, ${broken} broken`);

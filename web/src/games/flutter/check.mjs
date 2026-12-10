// Plays many runs with people of different skill, and proves that there is always a way through. Run from this folder: node check.mjs
import { begin, draught, extend, kick, lift, press, size, speed, steer, step, touches, wayAt, H, lowAt, topAt } from "./rules.ts";

const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const STEP = 1 / 120;
/** think: seconds between decisions. off: how far from the right line they aim. slip: attention lost, times a minute. bold: goes for gold. */
function run({ think, off, slip, bold }) {
  const s = begin(Math.random() * 2 ** 31), out = [], sum = { mote: 0, near: 0, blaze: 0, gate: 0, smash: 0, shell: 0 }; let time = 0, next = 0, wrong = 0, want = false;
  // Gold near the line is fetched by the bold; the lane beside an island is chosen once, as it comes into view.
  const lane = new Map(), line = (x) => {
    const w = wayAt(s, x), i = s.rocks.find((q) => !q.kind && Math.abs(q.x - x) < q.a + 2.5);
    if (i) {
      if (!lane.has(i)) { const safe = Math.sign(wayAt(s, i.x) - i.y); lane.set(i, i.a > 4 ? (Math.random() < 0.5 ? 1 : -1) : Math.random() < bold * 0.8 ? -safe : safe); }
      const d = lane.get(i); return (d < 0 ? topAt(s, i.x) + i.y - i.b : lowAt(s, i.x) + i.y + i.b) / 2 + wrong;
    }
    for (const m of s.motes) if (m.gold && Math.abs(m.x - x) < 0.6) return w + (m.y - w) * bold + wrong;
    return w + wrong;
  };
  while (time < 900) {
    if (time >= next) {
      press(s, want); next = time + think * (0.7 + Math.random() * 0.6); if (Math.random() < (slip * think) / 60) next += 0.35;
      wrong = wrong * 0.8 + bell() * off * 0.6;
      // Decides now and acts at the next decision, having guessed where the moth will be by then.
      const lag = next - time; let y = s.y, v = s.v; for (let q = 0; q < lag; q += 0.02) { v = lift(v, s.held, 0, 0.02); y += v * 0.02; }
      want = steer(s, line, v, y, s.x + speed(s.x) * lag);
    }
    out.length = 0; step(s, STEP, out); time += STEP;
    for (const e of out) { if (e.type in sum) sum[e.type]++; if (e.type === "hit") return { score: s.score, time, x: s.x, kind: s.zones.filter((z) => z.x < s.x).pop().kind, ...sum }; }
  }
  return { score: s.score, time, x: s.x, kind: -1, ...sum };
}
const people = { "first try": { think: 0.2, off: 0.75, slip: 5, bold: 0 }, casual: { think: 0.16, off: 0.55, slip: 3, bold: 0.3 }, good: { think: 0.12, off: 0.42, slip: 1.5, bold: 0.6 }, expert: { think: 0.09, off: 0.3, slip: 0.7, bold: 0.65 } };
const N = +(process.argv[2] ?? 1000), n = (v) => Math.round(v);
if (N > 0) for (const [who, p] of Object.entries(people)) {
  const all = Array.from({ length: N }, () => run(p)).sort((a, b) => a.score - b.score), at = (q) => { const r = all[Math.floor(q * N)]; return `${n(r.score)} (${n(r.time)} s)`; }, per = (k) => ((all.reduce((t, r) => t + r[k], 0) / all.reduce((t, r) => t + r.time, 0)) * 60).toFixed(1);
  console.log(who.padEnd(10), "one in ten low", at(0.1), "median", at(0.5), "one in ten", at(0.9), "one in a hundred", at(0.99), "best", at(0.999));
  console.log("           a minute:", ["mote", "near", "blaze", "gate", "smash", "shell"].map((k) => `${k} ${per(k)}`).join(", "), " ends by kind:", [-1, 0, 1, 2, 3, 4, 5, 6].map((k) => all.filter((r) => r.kind === k).length).join(" "), " before 12 s:", all.filter((r) => r.time < 12).length);
}

/** Follows every place and speed the moth can have, with a body a little too big, choosing ten times a second. */
function proof(seed, far) {
  const s = begin(seed), Y = 150, V = 41, cell = H / Y, r = size(s) + 0.06; let now = new Uint8Array(Y * V * 2), least = 1e9; now[(72 * V + 20) * 2] = 1;
  while (s.x < far) {
    const free = [], push = []; for (let i = 0; i < 12; i++) { s.x += speed(s.x) * STEP; if (i % 3 === 2) { const f = new Uint8Array(Y); for (let y = 0; y < Y; y++) f[y] = touches(s, s.x, (y + 0.5) * cell, s.x, r) ? 0 : 1; free.push(f); push.push(draught(s, s.x)); } }
    extend(s); const next = new Uint8Array(Y * V * 2); let alive = 0;
    for (let i = 0; i < now.length; i++) if (now[i]) for (const held of [0, 1]) {
      let y = (Math.floor(i / 2 / V) + 0.5) * cell, v = ((Math.floor(i / 2) % V) - 20) * 0.375, good = true; if (held && !(i & 1)) v = kick(v);
      for (let k = 0; k < 4 && good; k++) { v = lift(v, !!held, push[k], 1 / 40); y += v / 40; good = y > 0 && y < H && !!free[k][Math.floor(y / cell)]; }
      if (good) { const j = (Math.floor(y / cell) * V + Math.round(v / 0.375) + 20) * 2 + held; if (!next[j]) { next[j] = 1; alive++; } }
    }
    if (!alive) return { seed, stuck: s.x }; least = Math.min(least, alive); now = next;
  }
  return { least };
}
let stuck = 0, least = 1e9; const caves = +(process.argv[3] ?? 40);
for (let i = 0; i < caves; i++) { const p = proof(i * 7919 + 1, 5000); if (p.stuck) { stuck++; console.log("no way through", p); } else least = Math.min(least, p.least); }
console.log(`${caves} caves of 5000 units: ${stuck} blocked; never fewer than ${least} ways of being alive`);

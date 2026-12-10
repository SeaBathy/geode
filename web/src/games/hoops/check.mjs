// Plays many runs with people of different skill, and looks for hoops nobody could hit. Run from this folder: node check.mjs [runs]
import * as r from "./rules.ts";

const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()), DT = 1 / 120;
/** turn: degrees a flick goes wrong. long: how much its length varies. lead: how badly moving hoops and wind are judged. late: seconds the release is off. think: seconds between throws. */
const people = { "first try": { turn: 3.4, long: 0.34, lead: 0.36, late: 0.08, think: 1.1 }, casual: { turn: 2.5, long: 0.25, lead: 0.26, late: 0.055, think: 0.95 }, good: { turn: 1.7, long: 0.17, lead: 0.17, late: 0.035, think: 0.8 }, expert: { turn: 1.15, long: 0.11, lead: 0.1, late: 0.022, think: 0.7 } };
/** On the screen the rim is 8.3 units above the ball, and a metre there is 4.7 units: see game.ts. */
const metres = (degrees) => (Math.tan((degrees * Math.PI) / 180) * 8.3) / 4.7;

function play(who) {
  const p = people[who], s = r.begin(Math.floor(Math.random() * 1e9)), bias = bell() * p.long; let think = p.think, learnt = 1;
  while (!s.over && s.t < 1500) {
    if (!s.ball && (think -= DT) <= 0) {
      const gold = s.hoops.findIndex((h) => h.kind === 1), i = s.hoops[0].kind === 2 ? Math.floor(Math.random() * 2) : gold > 0 && p.turn < 2 && s.lives > 1 ? gold : 0, h = s.hoops[i];
      const [x, len] = r.ideal(s, i, 0), plain = r.ideal({ ...s, wind: 0, age: s.age }, i)[0], now = (r.hx(s, h) * r.FAR) / h.z, guess = now + (plain - now) * (1 + bell() * p.lead) + (x - plain) * (1 + bell() * p.lead);
      if (r.blocked(s, guess, len, bell() * p.late)) { think = 0.05; } else {
        learnt *= 0.8; const speed = h.amp * h.w; r.launch(s, guess + metres(bell() * p.turn) + bell() * p.late * speed, len * Math.exp(bell() * p.long + bias * learnt)); think = p.think * (0.7 + Math.random() * 0.6);
      }
    }
    r.step(s, DT, () => {});
  }
  return s;
}
const at = (a, q) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))];
const n = +(process.argv[2] ?? 1000);
for (const who of Object.keys(people)) {
  const a = Array.from({ length: n }, () => play(who)), k = (f) => a.map(f), sc = k((s) => s.score), ti = k((s) => s.t);
  console.log(who.padEnd(10), "median", at(sc, 0.5), `(${Math.round(at(ti, 0.5))} s, ${at(k((s) => s.made), 0.5)} baskets)`, "one in ten", at(sc, 0.9), `(${Math.round(at(ti, 0.9))} s)`, "one in fifty", at(sc, 0.98), "one in 500", at(sc, 0.998), "quickest", Math.round(at(ti, 0.05)), "s", "fires", at(k((s) => s.fires), 0.5), "hit rate", (k((s) => s.made).reduce((x, y) => x + y) / k((s) => s.thrown).reduce((x, y) => x + y)).toFixed(2));
}
// Every hoop that is dealt can be hit cleanly within a few seconds.
let hoops = 0, bad = 0, waits = 0;
for (let i = 0; i < Math.min(60, n / 8); i++) {
  const s = r.begin(i * 7919 + 3);
  for (let k = 0; k < 120; k++) {
    let done = false; hoops++;
    for (let w = 0; w < 5 && !done; w += 0.1) for (const extra of [0, 0.04, -0.04]) { const q = structuredClone(s); q.age += w; const [x, len] = r.ideal(q, 0); if (r.blocked(q, x, len)) continue; const was = q.made + q.perks.length; r.launch(q, x + extra, len); while (q.ball && !q.over) r.step(q, DT, () => {}); if (q.made + q.perks.length > was) { done = true; waits = Math.max(waits, w); break; } }
    if (!done) bad++;
    // Go on from a basket, whatever it took.
    const b = { ...r.START, y: r.hy(s, s.hoops[0]) + 0.01, x: r.hx(s, s.hoops[0]), z: s.hoops[0].z, vx: 0, vy: -3, vz: 0, t: 1, rim: 0, bank: false, in: -1, done: false, spin: 0 }; s.ball = b; s.block = null; r.step(s, DT, () => {}); s.old = [];
  }
}
console.log(`${hoops} hoops dealt, ${bad} that could not be hit; the longest wait for a way past a slab was ${waits.toFixed(1)} s`);

// Plays many games with people of different skill. Run from this folder: node check.mjs [games]
import * as r from "./rules.ts";

const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()), DT = 1 / 120, AHEAD = 0.12;
/** off: how many seconds a press is usually early or late. aim: how well they wait for the right spot on the flipper. miss: balls they simply do not see in time. */
const people = { "first try": { off: 0.06, aim: 0.5, miss: 0.16 }, casual: { off: 0.042, aim: 0.35, miss: 0.09 }, good: { off: 0.027, aim: 0.22, miss: 0.04 }, expert: { off: 0.017, aim: 0.12, miss: 0.015 } };
export function play(who, count = {}, most = 1500) {
  const p = people[who], s = r.begin(Math.floor(Math.random() * 1e9)), hands = { left: false, right: false, pull: false }, due = [null, null], until = [0, 0], spot = [1.2, 1.2], blind = [0, 0]; let t = 0, pulled = 0, pull = 0;
  const emit = (what) => { count[what] = (count[what] ?? 0) + 1; };
  while (!s.over && t < most) {
    t += DT;
    if (r.waiting(s)) { if (!hands.pull) { hands.pull = true; pull = 0.15 + Math.random() * 0.8; pulled = 0; } else if ((pulled += DT) > pull) { hands.pull = false; r.step(s, DT, hands, emit); continue; } }
    for (const i of [0, 1]) {
      const name = i ? "right" : "left";
      if (due[i] === null && !hands[name] && t > blind[i] && r.wanted(s, i, AHEAD, spot[i])) { if (Math.random() < p.miss) blind[i] = t + 0.5; else due[i] = t + Math.max(0, AHEAD + bell() * p.off); }
      if (due[i] !== null && t >= due[i]) { hands[name] = true; until[i] = t + 0.16; due[i] = null; spot[i] = 0.75 + Math.random() * 0.75 + bell() * p.aim * 0.5; }
      if (hands[name] && t > until[i]) hands[name] = false;
    }
    r.step(s, DT, hands, emit);
  }
  return { score: s.score, time: t, s };
}
const at = (a, q) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))];
if (process.argv[1]?.endsWith("check.mjs")) for (const who of Object.keys(people)) {
  const n = +(process.argv[2] ?? 200), count = {}, a = Array.from({ length: n }, () => play(who, count)), sc = a.map((x) => x.score), ti = a.map((x) => x.time);
  console.log(who.padEnd(10), "median", at(sc, 0.5), `(${Math.round(at(ti, 0.5))} s)`, "one in ten", at(sc, 0.9), `(${Math.round(at(ti, 0.9))} s)`, "one in fifty", at(sc, 0.98), "low", at(ti, 0.1).toFixed(0), "s");
  if (process.argv[3]) console.log(Object.entries(count).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join("  "));
}

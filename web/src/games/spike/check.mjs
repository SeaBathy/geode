// Plays many runs with people of different skill and shows how far they get. Run from this folder: node check.mjs
import * as r from "./rules.ts";

const DT = 1 / 120, bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
/** late: how many seconds a throw is usually off, and three times as much now and then. sure: how many times that they leave as room, until they grow tired of waiting. */
function run({ late, sure, wise, slow, perfect }) {
  const s = r.begin((Math.random() * 2 ** 31) | 0); let time = 0, rest = 1, waited = 0, due = -1;
  while (s.phase !== "over" && time < 1500 && s.n < 200) {
    time += DT; rest -= DT;
    if (s.phase === "pick" && s.t > 1.2) r.choose(s, Math.floor(Math.random() * 3));
    if (s.phase !== "play") due = -1; else if (s.t > r.ENTER && s.cool <= 0) {
      if (due >= 0) { due -= DT; if (due <= 0) { r.toss(s); due = -1; rest = slow * (0.7 + Math.random() * 0.6); waited = 0; } }
      else if (rest <= 0 && !s.fly.length) {
        waited += DT;
        // Sees the place coming, aims to throw a moment from now, and is a little off.
        const ahead = 0.12, spare = late * sure * (perfect ? 1 : Math.max(0.3, 1 - waited / 6)), at = ahead + r.FLIGHT;
        if (s.w.gold || [0, -1, 1, -0.5, 0.5].every((k) => r.room(s, at + spare * k, wise) > 0.02)) due = Math.max(DT, ahead + (perfect ? 0 : bell() * late * (Math.random() < 0.03 ? 3 : 1)));
      }
    }
    r.step(s, DT);
  }
  return [s.score, time, s.n];
}
let bad = 0; for (let i = 0; i < 100; i++) { const [, , n] = run({ late: 0.02, sure: 1, wise: true, slow: 0.05, perfect: true }); if (n < 200) { bad++; } }
console.log(bad ? `${bad} of 100 perfect runs got stuck` : "100 perfect runs all broke 200 wheels");
for (const [who, p] of [["first try", { late: 0.095, sure: 1.7, wise: false, slow: 0.5 }], ["casual", { late: 0.055, sure: 2.6, wise: false, slow: 0.4 }], ["good", { late: 0.04, sure: 3.1, wise: true, slow: 0.28 }], ["expert", { late: 0.03, sure: 3.6, wise: true, slow: 0.18 }]]) {
  const l = Array.from({ length: 1000 }, () => run(p)).sort((a, b) => a[0] - b[0]), at = (q) => l[Math.floor(q * l.length)], show = (q) => `${at(q)[0]} (${Math.round(at(q)[1])} s, wheel ${at(q)[2] + 1})`;
  console.log(who.padEnd(10), "one in ten low", show(0.1), "| median", show(0.5), "| one in ten", show(0.9), "| one in 100", show(0.99), "| one in 500", show(0.998));
}

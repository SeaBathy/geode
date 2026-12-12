// Plays thousands of games with the careful player and shows the scores. Run from this folder: node check.mjs
import { BOXES, done, FIVE, keep, pick, total, worth, EXTRA } from "./rules.ts";
const roll = (d, hold) => d.map((v, i) => (hold[i] ? v : 1 + Math.floor(Math.random() * 6)));
const scores = [];
for (let g = 0; g < 4000; g++) {
  const c = { box: BOXES.map(() => null), extra: 0 };
  while (!done(c)) {
    let d = roll([1, 1, 1, 1, 1], [0, 0, 0, 0, 0]);
    for (let k = 0; k < 2; k++) d = roll(d, keep(c, d));
    if (c.box[FIVE] === 50 && worth(d, FIVE) === 50) c.extra += EXTRA;
    const i = pick(c, d); c.box[i] = worth(d, i);
  }
  scores.push(total(c));
}
scores.sort((a, b) => a - b); const at = (q) => scores[Math.floor(q * scores.length)];
console.log("median", at(0.5), "one in four", at(0.75), "one in ten", at(0.9), "one in a hundred", at(0.99), "best", scores.at(-1));

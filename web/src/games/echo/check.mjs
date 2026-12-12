// Grows long sequences and checks the pads, the speed and the backwards rounds. Run from this folder: node check.mjs
import { begin, grow, padsFor, beat, backwards } from "./rules.ts";
const s = begin(7); for (let i = 0; i < 30; i++) grow(s);
for (let i = 2; i < s.seq.length; i++) if (s.seq[i] === s.seq[i - 1] && s.seq[i] === s.seq[i - 2]) throw new Error("three in a row");
s.seq.forEach((v, i) => { if (v >= padsFor(i + 1)) throw new Error("pad out of range"); });
console.log("lengths 1, 6, 11, 20:", [1, 6, 11, 20].map((n) => `${padsFor(n)} pads, ${beat(n).toFixed(2)} s`).join("; "), "| backwards at", [...Array(31).keys()].filter(backwards).join(" "));

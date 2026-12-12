// Deals many rounds and checks them. Run from this folder: node check.mjs
import { deal, result } from "./rules.ts";
import { CATEGORIES } from "./words.ts";
for (const [c, l] of Object.entries(CATEGORIES)) { if (new Set(l).size !== l.length || l.length < 12) throw new Error("list " + c); }
const seen = new Map();
for (let k = 0; k < 5000; k++) { const p = 3 + (k % 6), R = deal(p, k, CATEGORIES); if (R.outsider < 0 || R.outsider >= p || R.starter === R.outsider || R.options.length !== 12 || !R.options.includes(R.word) || new Set(R.options).size !== 12) throw new Error("bad round"); seen.set(R.outsider, (seen.get(R.outsider) ?? 0) + 1); if (result(R, R.outsider, R.word) !== "outsider" || result(R, R.outsider, (R.word + 1) % 20) !== "group" || result(R, (R.outsider + 1) % p, -1) !== "outsider") throw new Error("result"); }
console.log("5000 rounds fine;", Object.keys(CATEGORIES).length, "categories,", Object.values(CATEGORIES).flat().length, "words");

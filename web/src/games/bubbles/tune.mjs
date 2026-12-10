// Writes data.ts: a fair number of shots for levels 1-200, from a player who takes the best shot on offer and never plans ahead.
// Run from this folder with Node 24 or later: node tune.mjs
import { writeFileSync } from "node:fs";
import { best, fire, fly, make, won } from "./rules.ts";

function seeded(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
}
const GAMES = 12, out = [];
for (let n = 1; n <= 200; n++) {
  const first = make(n, seeded(`bubbles  ${n}`), []), took = [];
  for (let g = 0; g < GAMES; g++) {
    let s = { ...first, seed: g ? (first.seed + g * 7919) | 0 : first.seed };
    while (!won(s) && s.used < 150) { const b = best(s, 90); if (b.swap) s = { ...s, now: s.next, next: s.now }; s = fire(s, fly(s.g, b.angle).to).s; }
    took.push(s.used);
  }
  took.sort((a, b) => a - b);
  const ease = Math.max(0, 1 - n / 120), at = took[GAMES * 0.75];
  out.push(Math.ceil(at * (1.25 + 0.6 * ease)) + 5);
  if (n <= 6 || n % 10 === 0) console.log(n, `bubbles ${first.g.filter((c) => c >= 0).length}, colours ${new Set(first.g).size - 1}, median ${took[GAMES / 2]}, 3/4 ${at}, worst ${took.at(-1)} ->`, out.at(-1));
}
writeFileSync(new URL("./data.ts", import.meta.url), `// Made by tune.mjs. Shots allowed on levels 1-200.\nexport const SHOTS = [${out.join(", ")}];\n`);

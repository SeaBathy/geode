// Writes data.ts: a fair move count for levels 1-200, from a greedy player who cannot see what falls in next.
// Run from this folder with Node 24 or later: node tune.mjs
import { writeFileSync } from "node:fs";
import { best, deal, level, play, won } from "./rules.ts";

export function seeded(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
}
if (import.meta.main) {
const GAMES = 24, out = [];
for (let n = 1; n <= 200; n++) {
  const r = seeded(`gems  ${n}`), L = level(n, r, []), first = deal(L, r), took = [];
  for (let g = 0; g < GAMES; g++) {
    let s = { ...first, seed: g ? (first.seed + g * 7919) | 0 : first.seed, moves: 200 };
    while (!won(s) && s.used < 200) s = play(L, s, ...best(L, s));
    took.push(s.used);
  }
  took.sort((a, b) => a - b);
  // Early levels give far more than needed; by level 120 the greedy player still wins about three games in four.
  const ease = Math.max(0, 1 - n / 120), at = took[Math.floor(GAMES * 0.75)];
  out.push(Math.max(10, Math.ceil(at * (1.08 + 0.6 * ease)) + 1));
  if (n <= 12 || n % 15 < 3) console.log(n, JSON.stringify(L.goals), `colours ${L.colours.length}`, `median ${took[GAMES / 2]}, 3/4 ${at}, worst ${took.at(-1)}`, "->", out.at(-1));
}
writeFileSync(new URL("./data.ts", import.meta.url), `// Made by tune.mjs. Moves allowed on levels 1-200.\nexport const MOVES = [${out.join(", ")}];\n`);
}

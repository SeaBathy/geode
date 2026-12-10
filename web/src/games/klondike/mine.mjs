// Finds winnable Solitaire deals and writes seeds.ts. Run from this folder: node mine.mjs <seconds per variant>
// Every seed kept was solved by the same solver, with the same budget, that the game uses for hints.
import { writeFileSync } from "node:fs";
import { deal, finish, legal, play, solve, won, ease } from "./rules.ts";

const limit = (+process.argv[2] || 120) * 1000, WANT = 600;
let h = 1; const random = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
const out = {};
/** Plays a solution through with the real rules and counts moves until the game would finish by itself. */
function check(seed, s, moves, draw) {
  let p = s, hands = 0, done = false;
  for (const m of moves) { if (!legal(p, m)) throw new Error(`illegal move in seed ${seed}`); if (!done && finish(p, draw)) done = true; if (!done) hands++; p = play(p, m, draw); }
  if (!won(p)) throw new Error(`not won: ${seed}`);
  return hands;
}
for (const draw of [1, 3]) {
  // The first levels: short deals that careless play also wins, out of many thousands.
  let first = [];
  const stop = Date.now() + limit / 2;
  for (let seed = 1e6; Date.now() < stop; seed++) { const s = deal(seed), r = solve(s, draw, [90]); if (r.result === "won") { const hands = check(seed, s, r.moves, draw); if (hands < 85) first.push({ seed, hands, ease: ease(s, draw, 40, random), nodes: r.nodes }); } }
  first = first.sort((a, b) => a.hands - 40 * a.ease - (b.hands - 40 * b.ease)).slice(0, 15);
  const found = [], end = Date.now() + limit; let tried = 0, slow = 0;
  for (let seed = 1; Date.now() < end; seed++) {
    const s = deal(seed); tried++;
    const t = performance.now(), r = solve(s, draw); slow = Math.max(slow, performance.now() - t);
    if (r.result !== "won") continue;
    const hands = check(seed, s, r.moves, draw);
    found.push({ seed, hands, ease: ease(s, draw, 40, random), nodes: r.nodes });
  }
  // Easiest first: how often a careless player wins, with a nudge for short games.
  const rank = (f) => f.ease - f.hands / 400 - f.nodes / 400000;
  found.sort((a, b) => rank(b) - rank(a));
  // A short run of the very easiest, then an even sample down to the hardest.
  const head = [...first, ...found.slice(0, 20)], rest = found.slice(20), need = Math.min(WANT - head.length, rest.length);
  const pick = [...head, ...Array.from({ length: need }, (_, i) => rest[Math.floor((i * rest.length) / need)])];
  out[draw] = pick.map((f) => f.seed.toString(36)).join(" ");
  console.log(`draw ${draw}: ${found.length} of ${tried} solved, slowest ${slow.toFixed()} ms`);
  for (const i of [0, 1, 2, 5, 10, 20, 50, 100, 200, 300, 400, 500, 599]) if (pick[i]) console.log(i + 1, JSON.stringify(pick[i]));
}
writeFileSync(new URL("./seeds.ts", import.meta.url), `// Made by mine.mjs: winnable deals, easy to hard, in base 36.\nexport const seeds: Record<string, string> = {\n  one: "${out[1]}",\n  three: "${out[3]}",\n};\n`);

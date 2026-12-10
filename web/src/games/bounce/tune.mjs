// Writes data.ts: how tough the bricks of levels 1-150 are, and how many volleys a sharp player needs.
// A casual player picks the best of four random directions. Numbers rise until that player wins about as often as we want,
// then a sharper one (18 directions) must clear the level without help. Run with Node 24 or later: node tune.mjs
import { writeFileSync } from "node:fs";
import { after, best, lost, make, seeded, won, worth } from "./rules.ts";
import { SHAPES } from "./shapes.ts";

const LEVELS = 150, RUNS = 7;
function casual(s, r) {
  while (!won(s) && !lost(s)) { let top = -Infinity, next; for (let i = 0; i < 4; i++) { const q = after(s, { angle: 0.25 + r() * (Math.PI - 0.5), fire: false }), v = worth(q); if (v > top) { top = v; next = q; } } s = next; }
  return won(s);
}
function sharp(s) { while (!won(s) && !lost(s)) s = after(s, { angle: best(s, 18), fire: false }); return won(s) ? s.volleys : 0; }

const power = [], par = [], t0 = Date.now();
for (let n = 1; n <= LEVELS; n++) {
  // Nearly certain at first, about even by level 120, with a rest after every fifth level.
  const want = Math.max(0.45, 1 - n / 200) + (n % 5 === 1 ? 0.2 : 0), rate = (p) => { let w = 0; for (let i = 0; i < RUNS; i++) if (casual(make(SHAPES, n, p), seeded(`${n} ${i}`))) w++; return w / RUNS; };
  let lo = 1, hi = n <= 3 ? 2 + n : 8 + n * 0.9;
  for (let k = 0; k < 5 && hi - lo > 0.6; k++) { const mid = (lo + hi) / 2; if (rate(mid) >= Math.min(1, want)) lo = mid; else hi = mid; }
  // People aim less well than either, so the first sixty levels are softer still.
  let p = Math.round(lo * (n <= 3 ? 1 : 0.55 + 0.4 * Math.min(1, n / 60)) * 10) / 10, v = sharp(make(SHAPES, n, p));
  while (!v && p > 1) { p = Math.round(p * 9) / 10; v = sharp(make(SHAPES, n, p)); }
  // The mirror image must be winnable too, as later levels use it.
  while (p > 1 && !(v && sharp(make(SHAPES, n, p, true)))) { p = Math.round(p * 9) / 10; v = sharp(make(SHAPES, n, p)); }
  if (!v) throw new Error(`level ${n} cannot be cleared`);
  power.push(p); par.push(v); console.log(n, "power", p, "volleys", v, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
writeFileSync(new URL("./data.ts", import.meta.url), `// Made by tune.mjs. How tough each level's bricks are, and the volleys a sharp player needed to clear it.\nexport const POWER = [${power.join(", ")}];\nexport const PAR = [${par.join(", ")}];\n`);

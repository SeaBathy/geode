// Digs a few mines with a steady player (four hits a second) to see how the pace holds up: node check.mjs (Node 24 or later)
import * as r from "./rules.ts";

function chain(s, broke) { const todo = [...broke]; let n = 0; while (todo.length) { const b = todo.shift(); if (b.kind !== r.SPARK && b.kind !== r.KEG) continue; n++; const far = b.kind === r.KEG ? r.reach(s) + 0.6 : 1; for (const j of r.around(s, b.i, far)) todo.push(...r.hit(s, j, r.blast(s) * (r.what(s, j) === r.SPARK ? 3 : 1))); } return n; }
export function dig(seed, best, minutes) {
  const s = r.begin(seed, best), marks = []; let hits = 0, chains = 0, wait = 0, longest = 0, buys = 0;
  while (hits < minutes * 60 * 4) {
    const t = r.wish(s); if (t >= 0) { r.buy(s, t); buys++; longest = Math.max(longest, wait); wait = 0; continue; }
    hits++; wait++;
    const i = r.pickCell(s), was = s.deep; let b = r.hit(s, i, r.power(s)); if (r.below(s)) b = b.concat(r.hit(s, i + r.COLS, r.power(s) * r.below(s)));
    if (hits % 4 === 0 && s.lv[r.MOLE]) b = b.concat(r.hit(s, r.pickCell(s), r.mole(s)));
    if (s.bombs && hits % 60 === 0) { s.bombs--; for (const j of [i, ...r.around(s, i, r.reach(s))]) b = b.concat(r.hit(s, j, r.blast(s))); }
    chains = Math.max(chains, chain(s, b)); r.tidy(s);
    for (let d = 50; d < 2000; d += 50) if (was < d && s.deep >= d) marks.push(`${d} m ${(hits / 240).toFixed(1)} min`);
  }
  return { deep: s.deep, marks: marks.join(", "), lv: s.lv.join("/"), ore: r.short(s.ore), chains, buys, longestWaitSeconds: longest / 4, saved: JSON.stringify(s).length };
}
let best = 0;
for (let n = 1; n <= 4; n++) { const g = dig(n * 977, best, 30); console.log(`mine ${n} from ${best}`, g); best = Math.max(best, g.deep); }
console.log("two hours in one mine", dig(5, 0, 120));

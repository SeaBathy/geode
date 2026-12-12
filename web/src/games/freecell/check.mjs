// Solves many deals and reports how long it takes and how many needed more searching. Run from this folder: node check.mjs
import { deal, level, play, solve, won } from "./rules.ts";

let fail = 0, slow = 0, len = 0; const times = [];
for (let i = 1; i <= 200; i++) {
  const t = performance.now(), p = solve(deal(i * 977), 40000), ms = performance.now() - t; times.push(ms);
  if (!p) { fail++; continue; } let s = deal(i * 977); for (const m of p) s = play(s, m); if (!won(s)) throw new Error("bad plan " + i); len += p.length;
}
times.sort((a, b) => a - b);
console.log("200 deals: unsolved", fail, "median ms", times[100].toFixed(0), "slowest", times[199].toFixed(0), "average moves", (len / (200 - fail)).toFixed(0));
for (const n of [1, 10, 40]) { const t = performance.now(); const l = level(n, 12345); console.log("level", n, "moves", l.plan.length, "made in", (performance.now() - t).toFixed(0), "ms"); }

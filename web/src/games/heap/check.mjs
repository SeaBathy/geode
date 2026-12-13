// Makes levels and plays them with the simple player. Run from this folder: node check.mjs
import { fresh, greedy, make, sets } from "./rules.ts";
function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
for (const n of [1, 2, 3, 5, 8, 12, 20, 30, 50, 80]) {
  let wins = 0, ms = 0, raw = 0; const tries = 12;
  for (let k = 0; k < tries; k++) { const t = performance.now(), L = make(n, 24, rng(n * 977 + k)); ms += performance.now() - t; if (greedy(L, fresh(L))) wins++; }
  // How often a level straight from the heap, before any retries, is won by the simple player.
  for (let k = 0; k < tries; k++) { const r = rng(n * 31 + k); const L = make(n, 24, r); raw += greedy(L) ? 1 : 0; }
  console.log(`level ${n}: ${sets(n) * 3} items, won ${wins}/${tries}, making ${(ms / tries).toFixed(0)} ms, time ${make(n, 24, rng(1)).time} s`);
}

// Plays every level to the end with the game's own careful player and reports how often it needed the free removal.
// Run from this folder with Node 24 or later: node check.mjs
import { best, dead, level, place, remove, won, worst } from "./rules.ts";

function seeded(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
}
const bands = {};
for (let n = 1; n <= 240; n++) {
  const { L, s: first } = level(n, seeded(`hexes  ${n}`));
  let s = first, removed = 0;
  while (!won(L, s)) { if (s.used > 2000) throw new Error(`level ${n} did not finish`); if (dead(L, s)) { s = remove(s, worst(s)); removed++; } const b = best(L, s); s = place(L, s, b.slot, b.at).s; }
  const k = `${Math.floor((n - 1) / 20) * 20 + 1}-${Math.floor((n - 1) / 20) * 20 + 20}`, t = (bands[k] ??= { placed: 0, removed: 0, clean: 0 });
  t.placed += s.used / 20; t.removed += removed / 20; t.clean += removed ? 0 : 1;
  if (n < 4) console.log(`level ${n}: ${L.cells.length} cells, goal ${L.goal}, placed ${s.used}, removed ${removed}`);
}
for (const [k, t] of Object.entries(bands)) console.log(`levels ${k}: ${t.placed.toFixed(0)} stacks placed, ${t.removed.toFixed(1)} removed, ${t.clean} of 20 with none removed`);

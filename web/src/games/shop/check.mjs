// Plays days 1-400 with the sensible player, and again with a careless one. Run with Node 24 or later: node check.mjs
import { act, advise, copy, dead, head, make, NAME, practise, room, won, isMaker, sell, clear } from "./rules.ts";

export function seeded(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
}
/** Taps any maker while there is a free cell and misses a third of what could be joined. */
function careless(d, from, r) {
  const s = copy(from); let stuck = 0, n = 0;
  while (!won(s) && n++ < 1500) {
    if (dead(s)) { stuck++; if (stuck > 2) return { won: false, stuck, n }; clear(s); continue; }
    let m = advise(d, s);
    if (!m) return { won: false, stuck, n };
    const on = s.cells.flatMap((v, i) => (isMaker(v) ? [i] : []));
    if ((m.k === "sell" || (m.k === "merge" && r() < 0.6)) && room(s)) m = { k: "pop", i: on[Math.floor(r() * on.length)] };
    act(d, s, m);
  }
  return { won: won(s), stuck, n };
}
let bad = 0, slow = 0, lost = 0, hurt = 0;
for (let n = 1; n <= 400; n++) {
  const t = performance.now(), { day, state, tries } = make(n, seeded(`shop  ${n}`)), ms = performance.now() - t, p = practise(day, state), c = careless(day, state, seeded(`c${n}`));
  slow = Math.max(slow, ms); if (!p.ok) { bad++; console.log("cannot finish", n, p); } if (!c.won) lost++; if (c.stuck) hurt++;
  const [f, k, fresh] = head(n);
  if (n < 13 || n % 25 < 2 || p.tight < 1) console.log(n, NAME[f][k], fresh ? "new" : "", `families ${day.families.length} orders ${state.orders.length} moves ${p.moves} tightest ${p.tight} dust left ${p.dust} tries ${tries} ${ms.toFixed(0)} ms; careless ${c.won ? "won" : "lost"} stuck ${c.stuck}`);
}
console.log({ bad, slow: Math.round(slow), carelessLost: lost, carelessStuck: hurt });

// Builds many levels of every world and makes sure each can be won and nothing is hidden. Run from this folder: node check.mjs
import { readFileSync } from "node:fs";
import * as r from "./rules.ts";
const read = (n) => JSON.parse(readFileSync(new URL(`../../../public/spot/${n}.json`, import.meta.url))), things = read("things"), places = Object.fromEntries(r.THEMES.map((t) => [t.id, read(t.id)]));
let bad = 0, slow = 0, worst = 1, sum = 0, n = 0; const say = (t) => { if (bad++ < 12) console.log("BAD", t); };
for (const t of r.THEMES) for (const k of [...t.big, ...t.feature, ...t.tree, ...t.small, ...t.stall, ...t.onU, ...t.onV, ...(t.water ?? []), ...(t.lamp ? [t.lamp] : []), "folk7", "ground", "ground.b", "roadu", "roadv", "roaduv", "plaza"]) if (k && !places[t.id][k]) say(`${t.id} has no picture of ${k}`);
for (const k of r.KINDS) if (!things[k]) say(`no picture of ${k}`);
const from = 1, to = +(process.argv[2] ?? 240);
for (let lv = from; lv <= to; lv++) {
  let a = lv * 7919 + 13; const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const place = places[r.themeOf(lv).id], t0 = performance.now(), L = r.make(lv, rnd, { place, things }), ms = performance.now() - t0, P = r.plan(lv); slow = Math.max(slow, ms); sum += ms; n++;
  const count = new Map(); for (const i of L.items) count.set(i.k, (count.get(i.k) ?? 0) + 1); const all = { ...place, ...things };
  for (const [k, m] of L.goals) { if (m % 3) say(`${lv}: goal not in threes`); if ((count.get(k) ?? 0) < m) say(`${lv}: only ${count.get(k)} of ${m} ${r.KINDS[k]}`); }
  for (const [k, m] of count) if (m % 3) say(`${lv}: ${m} of ${r.KINDS[k]}`);
  for (const p of L.puts) if (p.i >= 0) { const v = r.seen(things[p.n], p.x, p.y, p.z, L.puts, all); worst = Math.min(worst, v); if (v < 0.5) say(`${lv}: ${p.n} only ${v.toFixed(2)} in sight`); }
  let s = r.begin(), guard = 0; while (!r.done(L, s) && guard++ < 400) { const q = r.next(L, s); if (!q.length) { say(`${lv}: stuck`); break; } for (const i of q) { s = r.take(L, s, i).s; if (r.full(s)) say(`${lv}: tray full`); } } if (!r.done(L, s) || s.tray.length) say(`${lv}: not won`);
  if ([1, 2, 5, 10, 11, 20, 30, 40, 60, 100, 200].includes(lv)) console.log(`level ${lv} ${L.theme} ${L.w}x${L.h}: ${L.goals.map(([k, m]) => `${m} ${r.KINDS[k]}`).join(", ")}; ${L.items.length} things of ${P.trios * 3 + (P.spare * P.kinds + P.more) * 3}, ${L.puts.length} pictures, ${L.time} s, built in ${ms.toFixed(0)} ms`);
}
console.log(`${n} levels, ${bad} problems, least in sight ${worst.toFixed(2)}, build ${(sum / n).toFixed(0)} ms, slowest ${slow.toFixed(0)} ms`); process.exit(bad ? 1 : 0);

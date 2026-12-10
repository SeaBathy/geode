// Plays many runs with people of different skill, then with each power put first, to show that every way of building up is worth while.
// Run from this folder: node check.mjs [runs]
import { bot } from "./bot.ts";
import { begin, choose, FINAL, step } from "./rules.ts";

const DT = 1 / 60, bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
export const people = {
  "first try": { every: 0.5, far: 2.6, blur: 0.8, miss: 0.25, greed: 0.5, plan: 0 },
  casual: { every: 0.32, far: 3.4, blur: 0.5, miss: 0.14, greed: 0.7, plan: 0.5 },
  good: { every: 0.2, far: 4.4, blur: 0.25, miss: 0.06, greed: 0.9, plan: 0.85 },
  expert: { every: 0.12, far: 5.5, blur: 0.1, miss: 0.02, greed: 1, plan: 1 },
};
export function run(k, first = -1) {
  const f = Math.exp(bell() * 0.2), b = bot({ ...k, every: k.every * f, blur: k.blur * f }), s = begin(Math.random()), ev = [], marks = {}; let most = 0, work = 0, steps = 0, slowest = 0;
  if (first >= 0) { s.weapons.fill(0); s.weapons[first] = 2; }
  while (!s.dead && s.t < 900) {
    if (s.cards.length) { let i = b.pick(s); if (first >= 0) { const j = s.cards.findIndex((c) => c % 10 === first && c < 30); if (j >= 0) i = j; } ev.length = 0; choose(s, i, ev); }
    else { const [x, y] = b.think(s, s.t); ev.length = 0; const a = performance.now(); step(s, DT, x, y, ev); const d = performance.now() - a; work += d; steps++; if (s.foes.length > 120 && d > slowest) slowest = d; }
    most = Math.max(most, s.foes.length); for (const e of ev) { if (e.type === "boss") marks[`b${e.n}`] = s.t; if (e.type === "kill" && e.f.k === 7) marks[`k${e.f.n}`] = s.t - marks[`b${e.f.n}`]; if (e.type === "take" && e.card >= FINAL && e.card < 30) marks.final ??= s.t; if (e.type === "gift" && e.cards.some((c) => c >= FINAL && c < 30)) marks.final ??= s.t; if (e.type === "level") marks[`l${s.level}`] ??= s.t; }
  }
  return { s, most, marks, ms: work / steps };
}
const n = +(process.argv[2] ?? 200);
for (const [who, k] of Object.entries(people)) {
  const r = Array.from({ length: n }, () => run(k)), by = (f) => { const l = r.map(f).filter((v) => v !== undefined).sort((a, b) => a - b); return (q) => (l.length ? Math.round(l[Math.min(l.length - 1, Math.floor(q * l.length))]) : "-"); }, score = by((q) => q.s.score), time = by((q) => q.s.t), share = (f) => `${Math.round((100 * r.filter(f).length) / n)}%`;
  console.log(who.padEnd(10), `median ${score(0.5)} (${time(0.5)} s, level ${by((q) => q.s.level)(0.5)}, ${by((q) => q.s.kills)(0.5)} kills)`, `one in ten low ${time(0.1)} s`, `one in ten ${score(0.9)} (${time(0.9)} s)`, `one in a hundred ${score(0.99)} (${time(0.99)} s)`, `longest ${time(1)} s`, `| bosses beaten ${[0, 1, 2].map((i) => `${share((q) => q.marks[`k${i}`])} in ${by((q) => q.marks[`k${i}`])(0.5)} s`).join(", ")}`, `| a final form ${share((q) => q.marks.final)} at ${by((q) => q.marks.final)(0.5)} s`, `| most creatures ${by((q) => q.most)(0.9)}`, `| ms a step ${(r.reduce((a, q) => a + q.ms, 0) / n).toFixed(3)}`);
}
console.log("Good player who puts one power first:"); const names = ["Spark", "Petals", "Embers", "Thunder", "Frost", "Crescent", "Seeds", "Wisps"];
for (let w = 0; w < 8; w++) { const r = Array.from({ length: Math.ceil(n / 2) }, () => run(people.good, w)).map((q) => q.s.t).sort((a, b) => a - b); console.log(names[w].padEnd(9), `median ${Math.round(r[r.length >> 1])} s, one in ten ${Math.round(r[Math.floor(r.length * 0.9)])} s`); }

// Plays many runs with people of different skill and shows how far they get, then a tireless player to prove there is a way through.
// Run from this folder: node check.mjs [runs]
import { bot } from "./bot.ts";
import { arms, begin, level, rescue, step, where } from "./rules.ts";

const DT = 1 / 60, bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
export const people = {
  "first try": { late: 0.5, every: 0.3, blur: 0.36, look: 0.6, many: 5, miss: 0.2, speed: 7, greed: 0.3 },
  casual: { late: 0.36, every: 0.2, blur: 0.25, look: 0.75, many: 9, miss: 0.11, speed: 9, greed: 0.5 },
  good: { late: 0.28, every: 0.13, blur: 0.15, look: 0.9, many: 16, miss: 0.05, speed: 12, greed: 0.8 },
  expert: { late: 0.22, every: 0.09, blur: 0.08, look: 1, many: 30, miss: 0.02, speed: 15, greed: 1 },
};
function run(k, most = 900) {
  // Nobody is equally sharp every time.
  const f = Math.exp(bell() * 0.18), b = bot({ ...k, late: k.late * f, blur: k.blur * f, every: k.every * f }, where), s = begin(Math.random()), ev = [], hits = [];
  let x = s.x, y = s.y, busy = 0, boss = 0, bossTime = [];
  while (!s.dead && s.t < most) {
    const [tx, ty] = b.think(s, s.t), dx = tx - x, dy = ty - y, far = Math.hypot(dx, dy), go = k.speed * DT; if (far > go) { x += (dx / far) * go; y += (dy / far) * go; } else { x = tx; y = ty; }
    ev.length = 0; step(s, DT, x, y, ev); busy = Math.max(busy, s.bullets.length);
    for (const e of ev) { if (e.type === "hit") { const f = s.foes.find((q) => q.k === 11); hits.push(f ? `boss${f.a}` : `form${s.last.at(-1)}`); } if (e.type === "boss") boss = s.t; if (e.type === "kill" && e.f.k === 11) bossTime[s.bosses] = s.t - boss; if (e.type === "bossGone") bossTime.push(99); }
  }
  return { s, hits, busy, bossTime };
}
const n = +(process.argv[2] ?? 500), where_ = {};
for (const [who, k] of Object.entries(people)) {
  const r = Array.from({ length: n }, () => run(k)), by = (f) => { const l = r.map(f).sort((a, b) => a - b); return (q) => Math.round(l[Math.min(n - 1, Math.floor(q * n))]); }, score = by((q) => q.s.score), time = by((q) => q.s.t), sec = by((q) => q.s.sector);
  console.log(who.padEnd(10), `median ${score(0.5)} (${time(0.5)} s, sector ${sec(0.5)})`, `one in ten low ${time(0.1)} s`, `one in ten ${score(0.9)} (${time(0.9)} s)`, `one in a hundred ${score(0.99)} (${time(0.99)} s, sector ${sec(0.99)})`, `grazes ${by((q) => q.s.grazes)(0.5)}`, `most shots ${by((q) => q.busy)(0.95)}`, `bosses fell in ${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const l = r.map((q) => q.bossTime[i]).filter((v) => v).sort((a, b) => a - b); return l.length > n / 50 ? Math.round(l[l.length >> 1]) : "-"; }).join(" ")}`);
  console.log("           lost in sector", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => `${i}: ${Math.round((100 * r.filter((q) => q.s.sector === i).length) / n)}%`).join("  "));
  for (const q of r) for (const h of q.hits) (where_[h] ??= {})[who] = (where_[h][who] ?? 0) + 1;
}
console.log("Hits by what was on:"); console.log(Object.entries(where_).sort().map(([h, v]) => `${h} ${Object.values(v).join("/")}`).join("  "));
// The way through. A tireless player flies on through every sector, no faster than a hand. Whenever it is hit, the last five seconds
// are played again from the same moment along other ways, until one comes out untouched. None may be left over.
{
  const k = { late: 0.02, every: 1 / 60, blur: 0, look: 1.1, many: 99, miss: 0, speed: 12, greed: 0.4 }, many = Math.max(6, n / 25); let hits = 0, stuck = 0, deepest = 0, tries = [];
  for (let i = 0; i < many; i++) {
    let s = begin(Math.random()), b = bot(k, where), past = [], x = s.x, y = s.y; const ev = [];
    const go = (s, p, tx, ty) => { const dx = tx - p[0], dy = ty - p[1], far = Math.hypot(dx, dy), m = k.speed * DT; if (far > m) { p[0] += (dx / far) * m; p[1] += (dy / far) * m; } else { p[0] = tx; p[1] = ty; } ev.length = 0; step(s, DT, p[0], p[1], ev); return ev.some((e) => e.type === "hit"); };
    const p = [x, y]; let f = 0;
    while (s.t < 600) {
      if (f++ % 30 === 0) { past.push([JSON.stringify(s), p[0], p[1]]); if (past.length > 10) past.shift(); }
      if (go(s, p, ...b.think(s, s.t))) {
        hits++; let free = false, t = 0; const [was, px, py] = past[0];
        for (; t < 1500 && !free; t++) {
          const c = JSON.parse(was), q = [px, py], own = bot({ ...k, look: 0.6 + Math.random(), greed: Math.random() * 0.6 }, where); free = true; let wx = 1 + Math.random() * 8, wy = 8 + Math.random() * 8, until = Math.random() * 1.5;
          for (let j = 0; j < 320 && free; j++) { if (j * DT > until + 0.4) { until = j * DT + Math.random(); wx = 1 + Math.random() * 8; wy = 7 + Math.random() * 9; } if (go(c, q, ...(j * DT < until ? [wx, wy] : own.think(c, c.t)))) free = false; }
        }
        tries.push(t); if (!free) { stuck++; console.log("no way found", s.sector, s.last.at(-1), s.foes.find((q) => q.k === 11)?.a); } rescue(s); s.safe = 2; past = [];
        past.push([JSON.stringify(s), p[0], p[1]]);
      }
    }
    deepest = Math.max(deepest, s.sector);
  }
  console.log(`way through: ${many} runs of ten minutes up to sector ${deepest}, ${hits} hits looked into, ${stuck} without a way out (most tries ${Math.max(0, ...tries)})`);
}

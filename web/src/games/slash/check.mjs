// Plays many runs with people of different skill and shows how far they get. Run from this folder: node check.mjs
import * as r from "./rules.ts";

const DT = 1 / 120, bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
/** rest: seconds between two swipes. see: how long something must be in sight first. off: how far from its target a swipe passes. many: how many stones they line up. blind: how often they miss a bomb in the way. */
function run({ rest, see, off, many, blind }, most = 1500) {
  const why = { bomb: 0, drop: 0 }, s = r.begin((Math.random() * 2 ** 31) | 0), age = new Map(); let wait = 0.5, stroke = null, total = 0;
  while (s.phase !== "over" && s.t < most && total < most * 2) {
    for (const e of r.step(s, DT)) if (e.k === "drop") why.drop++; total += DT; wait -= DT;
    for (const p of s.list) age.set(p, (age.get(p) ?? 0) + DT); if (age.size > 300) for (const p of age.keys()) if (!s.list.includes(p)) age.delete(p);
    if (stroke) { const k = stroke, u = k.t / k.long, v = Math.min(1, (k.t + DT) / k.long), at = (w) => [k.x + k.dx * w, k.y + k.dy * w]; for (const e of r.cut(s, ...at(u), ...at(v), DT)) if (e.k === "bomb") why.bomb++; k.t += DT; if (v >= 1) { stroke = null; r.lift(s); } continue; }
    if (wait > 0) continue;
    // Goes for what will fall first, along the line that takes most others with it and keeps clear of the bombs it has noticed.
    const seen = s.list.filter((p) => age.get(p) > see && p.y < s.H - 0.8), ahead = 0.09, slow = s.frost > 0 ? 0.45 : 1, soon = (p) => [p.x + p.vx * ahead * slow, p.y + p.vy * ahead * slow + (p.pull * (ahead * slow) ** 2) / 2], bombs = seen.filter((p) => p.kind === "bomb" && Math.random() > blind), stones = seen.filter((p) => p.kind !== "bomb");
    if (!stones.length) continue;
    const urgent = (p) => { const v = p.vy, b = s.H - p.y; return p.pull ? (-v + Math.sqrt(Math.max(0, v * v + 2 * p.pull * b))) / p.pull : 0; };
    stones.sort((a, b) => urgent(a) + (a.free && a.kind === "gem" ? 3 : 0) - urgent(b) - (b.free && b.kind === "gem" ? 3 : 0));
    const p = stones[0], [px, py] = soon(p); let best = null;
    // Waits for more to come up while there is time.
    if (many > 1 && s.due.length && urgent(p) > 0.9) continue;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI, c = Math.cos(a), n = Math.sin(a); let take = 0, bad = false; for (const q of stones) { const [x, y] = soon(q), d = Math.abs((x - px) * n - (y - py) * c), along = Math.abs((x - px) * c + (y - py) * n); if (d < q.r * 0.8 && along < 5) take++; } for (const q of bombs) { const [x, y] = soon(q), d = Math.abs((x - px) * n - (y - py) * c), along = Math.abs((x - px) * c + (y - py) * n); if (d < q.r + off * 1.2 && along < 5) bad = true; } const worth = Math.min(take, many) - (bad ? 20 : 0); if (!best || worth > best.worth) best = { worth, c, n, bad }; }
    if (best.bad && urgent(p) > 0.35) continue;
    const e = bell() * off, l = best.bad ? 1.4 : 4.6, x = px - best.n * e, y = py + best.c * e; stroke = { x: x - best.c * l, y: y - best.n * l, dx: best.c * l * 2, dy: best.n * l * 2, t: 0, long: best.bad ? 0.06 : 0.14 }; wait = rest * (0.7 + Math.random() * 0.6);
  }
  return [s.score, s.t, s.zone, why];
}
// Fairness: every wave of 400 long runs must be open, whatever the zone.
let waves = 0, shut = 0; for (let i = 0; i < 400; i++) { const s = i % 4 ? r.begin(i * 7919) : r.begin(i * 7919, 24, 13); s.zone = i % 14; for (let j = 0; j < 120 * 60; j++) { const had = new Set([...s.list, ...s.due.map((q) => q.p)]), frenzy = s.frenzy > 0; r.step(s, DT); if (s.phase === "perk") r.cut(s, 0, r.perkSpot(s, 0)[1], s.W, r.perkSpot(s, 0)[1], 0.05); s.lives = 3;
  const now = [...s.list.map((p) => ({ at: 0, p })), ...s.due], fresh = now.filter((q) => !had.has(q.p)); if (!frenzy && fresh.length && fresh[0].p.kind !== "geode") { waves++; if (!r.fair(s.H, fresh, now.filter((q) => had.has(q.p)), 0.25)) shut++; } } }
console.log(`${waves} waves, ${shut} with a stone that cannot be cut safely`);
for (const [who, p] of [["first try", { rest: 0.65, see: 0.5, off: 0.8, many: 1, blind: 0.2 }], ["casual", { rest: 0.58, see: 0.4, off: 0.6, many: 2, blind: 0.09 }], ["good", { rest: 0.34, see: 0.3, off: 0.45, many: 4, blind: 0.03 }], ["expert", { rest: 0.24, see: 0.24, off: 0.32, many: 6, blind: 0.01 }]]) {
  const l = Array.from({ length: 250 }, () => run(p)).sort((a, b) => a[0] - b[0]), at = (q) => l[Math.floor(q * l.length)], show = (q) => `${at(q)[0]} (${Math.round(at(q)[1])} s, zone ${at(q)[2] + 1})`;
  console.log(who.padEnd(10), "one in ten low", show(0.1), "| median", show(0.5), "| one in ten", show(0.9), "| one in 100", show(0.99), "| lives lost to bombs", Math.round((100 * l.reduce((n, x) => n + x[3].bomb, 0)) / l.reduce((n, x) => n + x[3].bomb + x[3].drop, 0)) + "%");
}

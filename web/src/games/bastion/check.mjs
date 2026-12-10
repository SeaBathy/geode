// Plays whole runs with a careful and a casual builder and shows how far they get. Run from this folder: node check.mjs [runs]
import { begin, build, canPlace, COURSES, DESIGNS, nearPath, round, RBE, startRound, statsOf, step, upgrade, budget, FW, FH } from "./rules.ts";

const id = (n) => DESIGNS.findIndex((d) => d.id === n);
/** Places near the path that see the most of it from a given reach. */
function spots(s, reach) {
  const c = COURSES[s.course], out = [];
  for (let x = 0.5; x < FW; x += 0.5) for (let y = 0.5; y < FH; y += 0.5) {
    if (!canPlace(s, x, y)) continue;
    let seen = 0; for (let d = 0; d < c.len; d += 0.25) { const p = pt(c, d); if (Math.hypot(p[0] - x, p[1] - y) < reach) seen++; }
    out.push({ x, y, seen });
  }
  return out.sort((a, b) => b.seen - a.seen);
}
function pt(c, d) { let i = 1; while (i < c.pts.length - 1 && c.cum[i] < d) i++; const a = c.pts[i - 1], b = c.pts[i], k = Math.min(1, (d - c.cum[i - 1]) / (c.cum[i] - c.cum[i - 1])); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }

const PLAN = [["dart"], ["dart"], ["dart", 0], ["spire"], ["dart", 1], ["dart", 1], ["dart", 0], ["mortar"], ["spire", 1], ["dart"], ["dart", 1], ["dart", 1], ["mortar", 0], ["frost"], ["storm"], ["storm", 1], ["lance"], ["lance", 1], ["mortar", 1], ["dart", 0], ["spire", 0], ["storm", 1], ["storm", 0], ["mine"], ["storm"], ["storm", 1], ["lance", 0], ["frost", 1], ["honey"], ["honey", 0], ["storm", 0], ["mortar", 0], ["mine", 0], ["lance", 0], ["dart", 0], ["storm", 0], ["mortar", 0], ["spire", 0], ["spire", 0], ["lance", 1], ["storm"], ["storm", 1], ["storm", 1], ["storm", 0], ["storm", 0], ["lance", 0], ["mine", 1], ["mine", 1], ["storm"], ["storm", 1], ["storm", 1], ["storm", 0], ["storm", 0], ["storm", 0], ["mortar"], ["mortar", 0], ["mortar", 0], ["mortar", 1]];
function play(course, careful, seed) {
  const s = begin(course, seed), rnd = (() => { let a = seed; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  let plan = 0, time = 0; const ev = [];
  const spend = () => {
    for (let guard = 0; guard < 40 && plan < PLAN.length; guard++) {
      const [name, path] = PLAN[plan], d = id(name);
      if (careful < 1 && rnd() > careful) return;
      if (path === undefined) {
        if (s.money < DESIGNS[d].cost) return;
        const list = spots(s, Math.min(4, statsOf(d, [0, 0]).range || 2)), pick = list[Math.floor(careful >= 1 ? 0 : rnd() * Math.min(list.length, 12))];
        if (!pick || !build(s, d, pick.x, pick.y)) { plan++; continue; }
      } else {
        const i = s.towers.map((t, k) => [t, k]).filter(([t]) => t.design === d).filter(([t]) => t.lv[path] < 3 && !(t.lv[path] >= 1 && t.lv[1 - path] >= 2) && !(t.lv[path] >= 1 && t.lv[1 - path] >= 1 && t.lv[path] + 1 >= 2 && t.lv[1 - path] >= 2)).sort((a, b) => b[0].lv[path] - a[0].lv[path])[0]?.[1];
        if (i === undefined) { plan++; continue; }
        const t = s.towers[i]; if (t.lv[path] >= 3 || (t.lv[1 - path] >= 1 && t.lv[path] >= 1 && t.lv[1 - path] >= 2)) { plan++; continue; }
        if (s.money < DESIGNS[d].paths[path][t.lv[path]].cost) return;
        if (!upgrade(s, i, path)) { plan++; continue; }
      }
      plan++;
    }
  };
  const leaks = {};
  for (;;) {
    spend(); startRound(s);
    while (s.live) { ev.length = 0; const was = new Map(s.bubbles.map((b) => [b.id, b])); step(s, 1 / 60, ev); time += 1 / 60; if (ev.some((e) => e.type === "leak")) for (const b of was.values()) if (b.hp > 0 && b.d >= COURSES[s.course].len - 0.2) leaks[(b.camo ? "camo " : "") + b.t] = (leaks[(b.camo ? "camo " : "") + b.t] ?? 0) + 1; if (ev.some((e) => e.type === "lost")) { if (process.env.WHY) console.log("lost round", s.round, "towers", s.towers.map((t) => DESIGNS[t.design].id + t.lv.join("")).join(" "), "money", s.money, "plan", plan, "leaked", JSON.stringify(leaks)); return [s.round - 1, time, s.towers.length]; } }
    if (s.round >= 120) return [s.round, time, s.towers.length];
  }
}
const N = +(process.argv[2] ?? 8);
console.log("pops in rounds 1, 10, 20, 30, 40, 60:", [1, 10, 20, 30, 40, 60].map(budget).join(", "));
for (const [who, careful] of [["casual", 0.55], ["good", 0.85], ["expert", 1]]) {
  const runs = []; for (let c = 0; c < COURSES.length; c++) for (let k = 0; k < N / COURSES.length; k++) runs.push(play(c, careful, 1000 + k * 31 + c));
  runs.sort((a, b) => a[0] - b[0]); const m = runs[Math.floor(runs.length / 2)];
  console.log(who.padEnd(7), "rounds:", runs.map((r) => r[0]).join(" "), "| median", m[0], `(${Math.round(m[1] / 60)} min of play)`);
}

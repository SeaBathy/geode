// Makes levels.ts. Run from this folder with Node 24 or later: node generate.mjs
// Every level is solved to the end before it is kept.
import { writeFileSync } from "node:fs";
import { begin, done, encode, HIGH, nextOut, place, SHAPES, taken, WIDE } from "./rules.ts";

const COUNT = 200;
let seed = 20261210;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (a) => a[Math.floor(rnd() * a.length)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** What level n should be like. hard is the number of drags beyond one for each gate passed. */
const plan = (n) => {
  const breather = n > 10 && n % 5 === 0;
  return {
    w: n < 4 ? 4 : n < 14 ? 5 : 6, h: n < 4 ? 5 : n < 9 ? 6 : n < 30 ? 7 : 8,
    colours: clamp(2 + Math.floor(n / 5), 2, 7), fill: clamp(0.3 + n * 0.012, 0.3, 0.68) - (breather ? 0.06 : 0),
    axis: n < 12 ? 0 : clamp(1 + Math.floor(n / 25), 1, 4), double: n < 25 ? 0 : clamp(1 + Math.floor((n - 25) / 40), 1, 3),
    shapes: n < 3 ? 6 : n < 8 ? 10 : 22, hard: n < 4 ? 0 : clamp(n * 0.08, 1, 15) * (breather ? 0.5 : 1),
  };
};

function attempt(p) {
  const { w, h } = p, l = { w, h, gates: [], blocks: [] }, order = [2, 0, 1, 4, 3, 5, 6];
  const used = [w, h, w, h].map((n) => Array(n).fill(false));
  for (let k = 0; k < p.colours; k++) for (let tries = 0; tries < 40; tries++) {
    const side = int(0, 3), len = pick([1, 2, 2, 2, 3, 3]), at = int(0, used[side].length - len);
    if (used[side].slice(at, at + len).some(Boolean)) continue;
    used[side].fill(true, at, at + len); l.gates.push({ side, at, len, c: order[k] }); break;
  }
  if (l.gates.length < p.colours) return null;
  const can = (shape, axis) => l.gates.filter((g) => (g.side % 2 ? HIGH : WIDE)[shape] <= g.len && (!axis || (g.side % 2 === 1) === (axis === 1))).map((g) => g.c);
  const uses = new Map(l.gates.map((g) => [g.c, 0]));
  let cells = 0, axes = p.axis, doubles = p.double;
  for (let tries = 0; tries < 500 && cells < p.fill * w * h; tries++) {
    const shape = rnd() < 0.12 && p.shapes > 10 ? int(22, 23) : int(tries > 300 ? 0 : 1, p.shapes - 1), x = int(0, w - WIDE[shape]), y = int(0, h - HIGH[shape]), rows = taken(l, l.blocks.map((b) => b.y * w + b.x));
    if (SHAPES[shape].some(([a, b]) => rows[y + b] & (1 << (x + a)))) continue;
    const axis = axes > 0 ? int(1, 2) : 0, cs = can(shape, axis);
    if (!cs.length) continue;
    const least = Math.min(...cs.map((c) => uses.get(c))), c = [pick(cs.filter((k) => uses.get(k) <= least + 1))];
    if (axis) axes--; else if (doubles > 0) { const other = cs.filter((k) => k !== c[0]); if (other.length) { c.push(pick(other)); doubles--; } }
    c.forEach((k) => uses.set(k, uses.get(k) + 1)); l.blocks.push({ shape, x, y, axis, c }); cells += SHAPES[shape].length;
  }
  if (axes || doubles || [...uses.values()].some((n) => !n)) return null;
  return l;
}
function measure(l) {
  let s = begin(l), drags = 0, stages = 0, start = 0;
  while (!done(s)) {
    const r = nextOut(l, s, 700);
    if (!r) return null;
    if (!stages) start = r.moves.length;
    stages++; drags += r.moves.length;
    for (const m of r.moves) s = place(l, s, m).state;
  }
  return { hard: drags - stages, drags, start };
}

const full = (l) => l.blocks.reduce((n, b) => n + SHAPES[b.shape].length, 0) / (l.w * l.h);
/** Takes one block away, adds one, or both. */
function change(l, p) {
  const blocks = l.blocks.slice(), gone = rnd() < 0.5 ? blocks.splice(int(0, blocks.length - 1), 1)[0] : null, axis = gone?.axis ?? 0, two = gone?.c.length === 2;
  for (let tries = 0; tries < 60; tries++) {
    const shape = rnd() < 0.15 ? int(22, 23) : int(1, p.shapes - 1), x = int(0, l.w - WIDE[shape]), y = int(0, l.h - HIGH[shape]);
    const t = { ...l, blocks }, r = taken(t, blocks.map((b) => b.y * l.w + b.x));
    if (SHAPES[shape].some(([a, b]) => r[y + b] & (1 << (x + a)))) continue;
    const cs = l.gates.filter((g) => (g.side % 2 ? HIGH : WIDE)[shape] <= g.len && (!axis || (g.side % 2 === 1) === (axis === 1))).map((g) => g.c);
    if (cs.length < (two ? 2 : 1)) continue;
    const c = [pick(cs)]; if (two) c.push(pick(cs.filter((k) => k !== c[0])));
    blocks.push({ shape, x, y, axis, c }); break;
  }
  const uses = l.gates.map((g) => blocks.filter((b) => b.c.includes(g.c)).length);
  return uses.some((n) => !n || n > 4) ? null : { ...l, blocks };
}

const out = [];
for (let n = 1; n <= COUNT; n++) {
  const p = plan(n), far = (l, m) => Math.abs(m.hard - p.hard) + (n < 14 ? 0 : Math.abs(full(l) - p.fill) * 25) + (m.start > (n < 12 ? 1 : 3) ? 5 : 0);
  let best = null, off = 1e9;
  const tryOut = (l) => { const m = l && measure(l); if (m && far(l, m) <= off) { off = far(l, m); best = { l, m }; } };
  // A loose board that can be solved, then small changes that keep it so, until it is as full and as hard as planned.
  while (!best) tryOut(attempt(n < 14 ? p : { ...p, fill: Math.min(p.fill, 0.42) }));
  for (const until = Date.now() + (n < 14 ? 400 : 3000); Date.now() < until && off > 0.7;) tryOut(n < 14 ? attempt(p) : change(best.l, p));
  out.push(encode(best.l));
  console.log(n, `${best.l.w}x${best.l.h}`, "blocks", best.l.blocks.length, "wanted", p.hard.toFixed(1), full(best.l).toFixed(2), JSON.stringify(best.m));
}
writeFileSync(new URL("levels.ts", import.meta.url), `// Made by generate.mjs, which solved every one. The format is in rules.ts.\nexport const LEVELS = \`\n${out.join("\n")}\n\`.trim().split("\\n");\n`);

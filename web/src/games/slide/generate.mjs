// Makes levels.ts. Run from this folder with Node 24 or later: node generate.mjs
// Every level is solved to the end before it is kept. Takes about ten minutes on six cores.
import { writeFileSync } from "node:fs";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { LEVELS } from "./levels.ts";
import { begin, decode, done, encode, HIGH, nextOut, place, SHAPES, taken, WIDE } from "./rules.ts";

/** The first levels are kept as they are: people learn the game on them. */
const COUNT = 300, KEEP = 29, WORKERS = 6;
let seed = 20261210;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (a) => a[Math.floor(rnd() * a.length)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** What level n should be like. hard counts the drags needed before each block can leave; long preparations count for more than many short ones. */
const plan = (n) => {
  const breather = n > 30 && n % 5 === 1; // just after every fifth level, so that 50 and 100 are hard
  return {
    w: n < 4 ? 4 : n < 14 ? 5 : n < 45 ? 6 : n < 120 ? 7 : 8, h: n < 4 ? 5 : n < 9 ? 6 : n < 30 ? 7 : n < 75 ? 8 : 9,
    colours: clamp(2 + Math.floor(n / 5), 2, 7), fill: clamp(0.3 + n * 0.012, 0.3, n < 60 ? 0.68 : 0.72) - (breather ? 0.06 : 0),
    axis: n < 12 ? 0 : clamp(1 + Math.floor(n / 25), 1, 6), double: n < 25 ? 0 : clamp(1 + Math.floor((n - 25) / 35), 1, 5),
    shapes: n < 3 ? 6 : n < 8 ? 10 : 22, hard: (n < 4 ? 0 : n < 30 ? clamp(n * 0.08, 1, 15) : 2.4 + Math.pow(n - 29, 0.85) * 0.5) * (breather ? 0.5 : 1),
  };
};

/** Colours whose gate a block at x, y could use. A block that moves along one line has to be in line with its gate. */
const can = (l, shape, axis, x, y) => l.gates.filter((g) => (g.side % 2 ? HIGH : WIDE)[shape] <= g.len && (!axis || ((g.side % 2 === 1) === (axis === 1) && (axis === 1 ? y >= g.at && y + HIGH[shape] <= g.at + g.len : x >= g.at && x + WIDE[shape] <= g.at + g.len)))).map((g) => g.c);

function attempt(p) {
  const { w, h } = p, l = { w, h, gates: [], blocks: [] }, order = [2, 0, 1, 4, 3, 5, 6];
  const used = [w, h, w, h].map((n) => Array(n).fill(false));
  for (let k = 0; k < p.colours; k++) for (let tries = 0; tries < 40; tries++) {
    const side = int(0, 3), len = pick([1, 2, 2, 2, 3, 3]), at = int(0, used[side].length - len);
    if (used[side].slice(at, at + len).some(Boolean)) continue;
    used[side].fill(true, at, at + len); l.gates.push({ side, at, len, c: order[k] }); break;
  }
  if (l.gates.length < p.colours) return null;
  const uses = new Map(l.gates.map((g) => [g.c, 0]));
  let cells = 0, axes = p.axis, doubles = p.double;
  for (let tries = 0; tries < 500 && cells < p.fill * w * h; tries++) {
    const shape = rnd() < 0.12 && p.shapes > 10 ? int(22, 23) : int(tries > 300 ? 0 : 1, p.shapes - 1), x = int(0, w - WIDE[shape]), y = int(0, h - HIGH[shape]), rows = taken(l, l.blocks.map((b) => b.y * w + b.x));
    if (SHAPES[shape].some(([a, b]) => rows[y + b] & (1 << (x + a)))) continue;
    const axis = axes > 0 ? int(1, 2) : 0, cs = can(l, shape, axis, x, y);
    if (!cs.length) continue;
    const least = Math.min(...cs.map((c) => uses.get(c))), c = [pick(cs.filter((k) => uses.get(k) <= least + 1))];
    if (axis) axes--; else if (doubles > 0) { const other = cs.filter((k) => k !== c[0]); if (other.length) { c.push(pick(other)); doubles--; } }
    c.forEach((k) => uses.set(k, uses.get(k) + 1)); l.blocks.push({ shape, x, y, axis, c }); cells += SHAPES[shape].length;
  }
  if (axes || doubles || [...uses.values()].some((n) => !n)) return null;
  return l;
}
function measure(l, budget) {
  let s = begin(l), drags = 0, stages = 0, start = 0, deep = 0, hard = 0;
  while (!done(s)) {
    const r = nextOut(l, s, budget);
    if (!r) return null;
    if (!stages) start = r.moves.length;
    stages++; hard += (r.moves.length - 1) ** 1.6; deep = Math.max(deep, r.moves.length); drags += r.moves.length;
    for (const m of r.moves) s = place(l, s, m).state;
  }
  return { hard: +hard.toFixed(1), drags, stages, start, deep };
}

const full = (l) => l.blocks.reduce((n, b) => n + SHAPES[b.shape].length, 0) / (l.w * l.h);
/** Takes one block away, adds one, or both. */
function change(l, p) {
  const blocks = l.blocks.slice(), gone = rnd() < 0.5 ? blocks.splice(int(0, blocks.length - 1), 1)[0] : null, axis = gone?.axis ?? 0, two = gone?.c.length === 2;
  for (let tries = 0; tries < 60; tries++) {
    const shape = rnd() < 0.15 ? int(22, 23) : int(1, p.shapes - 1), x = int(0, l.w - WIDE[shape]), y = int(0, l.h - HIGH[shape]);
    const t = { ...l, blocks }, r = taken(t, blocks.map((b) => b.y * l.w + b.x));
    if (SHAPES[shape].some(([a, b]) => r[y + b] & (1 << (x + a)))) continue;
    const cs = can(l, shape, axis, x, y);
    if (cs.length < (two ? 2 : 1)) continue;
    const c = [pick(cs)]; if (two) c.push(pick(cs.filter((k) => k !== c[0])));
    blocks.push({ shape, x, y, axis, c }); break;
  }
  const uses = l.gates.map((g) => blocks.filter((b) => b.c.includes(g.c)).length);
  return uses.some((n) => !n || n > (l.w > 6 ? 6 : 4)) ? null : { ...l, blocks };
}

const hardness = (t) => measure(decode(t), 30000).hard;
function build(n) {
  seed = 20261210 + n * 7919;
  const p = plan(n), far = (l, m) => Math.abs(m.hard - p.hard) + Math.abs(full(l) - p.fill) * 25 + (m.start > 3 + n / 100 ? 5 : 0);
  let best = null, off = 1e9;
  const tryOut = (l) => { const m = l && measure(l, n < 45 ? 700 : n < 120 ? 2500 : 5000); if (m && far(l, m) <= off) { off = far(l, m); best = { l, m }; } };
  // A loose board that can be solved, then small changes that keep it so, until it is as full and as hard as planned.
  while (!best) tryOut(attempt({ ...p, fill: Math.min(p.fill, 0.42) }));
  for (const until = Date.now() + 5000 + Math.min(12000, n * 80); Date.now() < until && off > 0.7;) tryOut(change(best.l, p));
  return { n, text: encode(best.l), note: `${best.l.w}x${best.l.h} blocks ${best.l.blocks.length} wanted ${p.hard.toFixed(1)} ${full(best.l).toFixed(2)} ${JSON.stringify(best.m)}` };
}

if (!isMainThread) parentPort.on("message", (n) => (n ? parentPort.postMessage(build(n)) : process.exit()));
else {
  const out = LEVELS.slice(0, KEEP);
  let next = KEEP + 1;
  await Promise.all(Array.from({ length: WORKERS }, () => new Promise((end, fail) => {
    const w = new Worker(new URL(import.meta.url)), more = () => w.postMessage(next <= COUNT ? next++ : 0);
    w.on("message", (r) => { out[r.n - 1] = r.text; console.log(r.n, r.note); more(); }); w.on("error", fail); w.on("exit", end); more();
  })));
  // Where the search fell short of the plan, the order still goes from hard to harder.
  const top = out.map((_, i) => i).filter((i) => i >= 119 && i % 5), sorted = top.map((i) => out[i]).sort((a, b) => hardness(a) - hardness(b)); top.forEach((i, k) => (out[i] = sorted[k]));
  const head = "// Made by generate.mjs, which solved every one. The format is in rules.ts.";
  writeFileSync(new URL("levels.ts", import.meta.url), [head, "export const LEVELS = `", ...out, '`.trim().split("\\n");', ""].join("\n"));
}

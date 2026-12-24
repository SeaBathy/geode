// Proves the rules and measures the levels.
//   node check.mjs          about a minute: the rules, and win rates from a few games of every level
//   node check.mjs long     the same with far more random play and games, and strict win-rate limits level by level
//   node check.mjs table    measures the move limits again and writes data.ts (several minutes)
//   node check.mjs table 300 4,17   the same for some levels only, 300 games each
import { registerHooks } from "node:module";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
registerHooks({ resolve: (name, ctx, next) => next(/^\.\/[a-z]+$/.test(name) ? `${name}.ts` : name, ctx) });
const r = await import("./rules.ts"), { HANDMADE, MADE } = await import("./levels.ts"), { MOVES } = await import("./data.ts");
const mode = process.argv[2] ?? "", long = mode === "long", ALL = HANDMADE + MADE, began = performance.now();
const { ROW, COL, BOMB, DART, PRISM, EMPTY, VOID, BOX, VASE, CLAM, VINE, DROP } = r;
function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const seconds = () => `${((performance.now() - began) / 1000).toFixed(0)} s`;
const options = (L, s) => { const out = r.moves(L, s); s.p.forEach((_, i) => { if (r.canTap(s, i)) out.push([i, -1]); }); return out; };

// ---- players ----
/** Takes what looks best before anything falls, and one time in seven any move at all, as people do. */
function simple(L, s, x) { const all = options(L, s); if (x() < 0.15) return all[Math.floor(x() * all.length)]; let top = all[0], v = -1; for (const m of all) { const g = r.glance(L, s, m[0], m[1]) + x(); if (g > v) { v = g; top = m; } } return top; }
const any = (L, s, x) => { const all = options(L, s); return all[Math.floor(x() * all.length)]; };
function game(n, seed, player, table = MOVES) { const x = rng(seed), L = r.level(n, x, table); let s = r.deal(L, x); while (!r.won(s) && !r.lost(L, s)) { const m = player(L, s, x); [s] = r.play(L, s, m[0], m[1]); } return r.won(s); }

// ---- measuring move limits ----
if (mode === "table") {
  const GAMES = +(process.argv[3] ?? 300), CAP = 110, out = [], cleared = [], only = process.argv[4]?.split(",").map(Number);
  for (let n = 1; n <= ALL; n++) {
    if (only && !only.includes(n)) { out.push(MOVES[n - 1]); continue; }
    const runs = [];
    for (let k = 0; k < GAMES; k++) {
      const x = rng(n * 7919 + k * 104729), L = r.level(n, x, [])
      if (L.tide) L.tide = { start: 0, rise: 0, push: 0 }; L.moves = 999; let s = r.deal(L, x); const log = [];
      while (!r.won(s) && log.length < CAP) { const m = simple(L, s, x), [t, steps] = r.play(L, s, m[0], m[1]); s = t; log.push(steps.map((q) => q.gone.length + q.boxes.length + q.vases.length + q.clams.filter((c) => c[1] < 0).length + q.vines.cut.length)); }
      runs.push({ log, won: r.won(s) });
    }
    const tide = n % 15 === 0, hard = n % 10 === 0, aim = hard ? 0.525 : 0.905;
    const wins = (T) => runs.filter((g) => { if (!g.won) return false; if (!tide) return g.log.length <= T; const { start, rise, push } = r.level(n, () => 0, Array(ALL).fill(T)).tide; let h = start; for (let m = 0; m < g.log.length; m++) { for (const q of g.log[m]) h = Math.max(0, h - push * q); if (m < g.log.length - 1 && (h = Math.min(1, h + rise)) >= 1) return false; } return true; }).length / GAMES;
    let best = 1; for (let T = 2; T <= CAP; T++) if (Math.abs(wins(T) - aim) < Math.abs(wins(best) - aim)) best = T;
    if (tide) cleared.push(runs.flatMap((g) => g.log.map((m) => m.reduce((a, b) => a + b, 0))).reduce((a, b, _, l) => a + b / l.length, 0).toFixed(1));
    out.push(best); const w = wins(best); if (Math.abs(w - aim) > 0.05 || best > 36 || best < 15) console.log(`level ${n}: ${best} moves, ${(w * 100).toFixed(0)}% win${runs.some((g) => !g.won) ? `, ${runs.filter((g) => !g.won).length} games never finished` : ""}`);
    if (n % 40 === 0) console.log(`measured ${n} (${seconds()})`);
  }
  console.log(`cleared per move in tide levels: ${cleared.join(" ")}`);
  writeFileSync(new URL("./data.ts", import.meta.url), `// Moves for each level, measured by check.mjs (node check.mjs table): a simple player wins about nine first tries in ten,\n// and about half on every tenth level. In tide levels the number sets how fast the water rises. After the last one they repeat.\nexport const MOVES: number[] = [\n${Array.from({ length: Math.ceil(out.length / 20) }, (_, k) => `  ${out.slice(k * 20, k * 20 + 20).join(", ")},`).join("\n")}\n];\n`);
  console.log(`wrote data.ts (${seconds()})`); process.exit(0);
}

// ---- proofs about one position and one step list ----
const sum = (a) => a.reduce((x, y) => x + y, 0), top = (L, x) => { for (let y = 0; y < L.h; y++) if (L.cells[y * L.w + x]) return y; return L.h; };
function sound(L, s, note) {
  s.need.forEach((n, g) => assert(Number.isInteger(n) && n >= 0, `${note}: goal ${g} is ${n}`));
  if (L.tide) assert(s.tide >= 0 && s.tide <= 1, `${note}: tide ${s.tide}`); else assert(s.tide === undefined);
  s.p.forEach((p, i) => {
    assert.equal(p === VOID, !L.cells[i], `${note}: hole at ${i}`);
    for (const [code, list] of [[BOX, s.box], [VASE, s.vase], [CLAM, s.clam], [VINE, s.vine], [DROP, s.drop]]) assert.equal(p === code, list[i] > 0, `${note}: code ${p} and its list differ at ${i}`);
    if (s.chain[i]) assert(p >= 0, `${note}: a ribbon on nothing at ${i}`);
    if (p >= 0) assert(r.colour(p) === -1 ? r.kind(p) === PRISM : L.colours.includes(r.colour(p)) && r.kind(p) <= DART, `${note}: odd gem ${p}`);
    if (p !== EMPTY) return;
    // A gap is only right where nothing can reach: a blocker or tied gem above in the column, and beside that too.
    const x = i % L.w, y = (i - x) / L.w; let k = y - 1; while (k >= top(L, x) && (s.p[k * L.w + x] === EMPTY || s.p[k * L.w + x] === VOID)) k--;
    assert(k >= top(L, x), `${note}: gap at ${i} under an open sky`);
    const held = (j) => !r.movable(s.p[j]) || s.chain[j]; assert(held(k * L.w + x), `${note}: gap at ${i} under a loose gem`);
    if (y) for (const u of [x - 1, x + 1]) if (u >= 0 && u < L.w) assert(held((y - 1) * L.w + u), `${note}: gap at ${i} beside a loose gem`);
  });
  // Goals can still be reached: enough of everything is left.
  const left = (g, have) => assert(s.need[g] <= have, `${note}: goal ${g} wants ${s.need[g]}, ${have} left`), count = (a) => a.filter(Boolean).length;
  left(6, count(s.box)); left(7, count(s.lawn)); left(8, count(s.chain)); left(9, L.cells.filter((c, i) => c && !s.grass[i]).length); left(10, count(s.vase)); left(11, count(s.clam)); left(12, count(s.vine)); left(13, count(s.drop));
}
/** Rebuilds the new state from the old one and the steps alone. */
function replay(L, s0, a, b, steps) {
  const s = structuredClone(s0), off = (i) => { s.p[i] = EMPTY; }; if (b >= 0) [s.p[a], s.p[b]] = [s.p[b], s.p[a]];
  for (const st of steps) {
    for (const [i, p] of st.turned) s.p[i] = p;
    for (const [i, was] of st.gone) { assert.equal(s.p[i], was, `gone at ${i}`); assert.equal(s.chain[i], 0); off(i); }
    for (const [i, n] of st.boxes) { assert.equal(s.box[i] - 1, n); s.box[i] = n; if (!n) off(i); }
    for (const [i, n] of st.vases) { assert.equal(s.vase[i] - 1, n); s.vase[i] = n; if (!n) off(i); }
    for (const [i, o] of st.clams) { assert.equal(s.p[i], CLAM); if (o < 0) { assert.equal(s.clam[i], r.OPEN, "a shut clam was hit"); s.clam[i] = 0; off(i); } else { assert.equal(s.clam[i], o ? r.SHUT : r.OPEN); s.clam[i] = o ? r.OPEN : r.SHUT; } }
    for (const i of st.vines.cut) { assert.equal(s.p[i], VINE); s.vine[i] = 0; off(i); }
    for (const i of st.lawn) { assert.equal(s.lawn[i], 1); s.lawn[i] = 0; } for (const i of st.chains) { assert.equal(s.chain[i], 1); s.chain[i] = 0; } for (const i of st.grass) { assert.equal(s.grass[i], 0); s.grass[i] = 1; }
    for (const [i, to] of st.drops) if (to < 0) { assert.equal(s.p[i], DROP); assert(r.isExit(L, i)); off(i); }
    for (const [i, p] of st.made) s.p[i] = p;
    const was = [...s.p], rolls = st.drops.filter((d) => d[1] >= 0), moved = [...st.fall.map(([i, x, y]) => [i, x, y]), ...rolls.map(([f, t]) => [t, f % L.w, Math.floor(f / L.w)])];
    for (const [, x, y] of moved) if (y >= top(L, x)) { assert.notEqual(was[y * L.w + x], EMPTY); off(y * L.w + x); }
    for (const [i, x, y] of moved) { assert.equal(s.p[i], EMPTY, `two pieces land on ${i}`); s.p[i] = y >= top(L, x) ? was[y * L.w + x] : st.after[i]; }
    for (const i of st.vines.grown) { assert.equal(r.kind(s.p[i]), 0); s.p[i] = VINE; s.vine[i] = 1; }
    assert.deepEqual(s.p, st.after); s.need = [...st.need]; if (L.tide) s.tide = st.tide; else assert.equal(st.tide, undefined);
  }
  s.drop = s.p.map((p) => (p === DROP ? 1 : 0)); return s;
}
const same = (a, b, L, note) => { const x = { ...a, seed: 0, moves: 0 }, y = { ...b, seed: 0, moves: 0 }; assert.deepEqual(x, y, note); };

// ---- every level is fair ----
const seen = new Set();
for (let n = 1; n <= ALL + 260; n++) {
  const note = `level ${n}`, L = r.level(n, rng(n), MOVES), size = L.w * L.h; assert(L.w >= 7 && L.w <= 9 && L.h >= 7 && L.h <= 9, `${note}: ${L.w}x${L.h}`);
  for (const k of ["cells", "boxes", "lawn", "chains", "grass", "vases", "clams", "vines", "drops"]) assert.equal(L[k].length, size, `${note}: ${k}`);
  assert(L.goals.length > 0 && L.goals.length <= 4 && L.goals.every(([, k]) => k > 0), `${note}: goals ${JSON.stringify(L.goals)}`); assert.equal(new Set(L.goals.map((g) => g[0])).size, L.goals.length, note);
  for (const [g] of L.goals) if (g < 6) assert(L.colours.includes(g), `${note}: goal colour missing`);
  assert.equal(new Set(L.colours).size, L.colours.length); assert(L.tide || (L.moves >= 15 && L.moves <= 36), `${note}: ${L.moves} moves`); assert.equal(!!L.tide, n % 15 === 0); assert.equal(L.hard, n % 10 === 0);
  L.drops.forEach((d, i) => { if (d) assert(!r.isExit(L, i), `${note}: trolley starts at the bottom`); });
  assert.deepEqual(L, r.level(n, rng(n + 1), MOVES), `${note} changes`);
  if (n <= ALL) { const key = JSON.stringify([L.w, L.cells, L.boxes, L.lawn, L.chains, L.grass, L.vases, L.clams, L.vines, L.drops, L.goals]); assert(!seen.has(key), `${note} is a copy`); seen.add(key); }
  for (let k = 0; k < 6; k++) { const s = r.deal(L, rng(n * 31 + k)); sound(L, s, note); assert(!r.won(s) && !r.lost(L, s) && r.moves(L, s).length >= 3, note); assert(!matched(L, s.p), `${note} starts with a match`); }
}
/** Written apart from the rules on purpose. */
function matched(L, p) { const c = (x, y) => (x < L.w && y < L.h ? r.colour(p[y * L.w + x]) : -1); for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const q = c(x, y); if (q >= 0 && ((c(x + 1, y) === q && c(x + 2, y) === q) || (c(x, y + 1) === q && c(x, y + 2) === q) || (c(x + 1, y) === q && c(x, y + 1) === q && c(x + 1, y + 1) === q))) return true; } return false; }
console.log(`levels: ${ALL + 260} built, dealt and sound (${seconds()})`);

// ---- specials ----
// A 9x9 board where no gem matches: colours step so that no three, and no square, agree.
const blank = () => { const w = 9, h = 9, z = () => Array(81).fill(0); const L = { w, h, cells: Array(81).fill(1), colours: [0, 1, 2, 3, 4], boxes: z(), lawn: z(), chains: z(), grass: z(), vases: z(), clams: z(), vines: z(), drops: z(), goals: [[5, 99]], moves: 50, hard: false }, s = r.deal(L, rng(3)); s.p = s.p.map((_, i) => ((i % 9) + 2 * Math.floor(i / 9)) % 5); L.colours = [0, 1, 2, 3, 4, 5]; return [L, s]; };
const put = (s, list) => { for (const [x, y, p] of list) s.p[y * 9 + x] = p; };
{
  // What each shape makes. The gem at (4,4) comes from (4,3) and completes it.
  const shapes = { "four across": [[[2, 4], [3, 4], [5, 4]], COL], square: [[[5, 4], [4, 5], [5, 5]], DART], "L": [[[5, 4], [6, 4], [4, 5], [4, 6]], BOMB], "T": [[[3, 4], [5, 4], [4, 5], [4, 6]], BOMB], "five across": [[[2, 4], [3, 4], [5, 4], [6, 4]], PRISM], three: [[[5, 4], [6, 4]], 0] };
  for (const [name, [cells, makes]] of Object.entries(shapes)) {
    const [L, s] = blank(); put(s, cells.map(([x, y]) => [x, y, 5])); put(s, [[4, 3, 5]]);
    const [t, steps] = r.play(L, s, 3 * 9 + 4, 4 * 9 + 4), m = steps[0].made; assert.equal(steps[0].gone.length, cells.length + (makes ? 0 : 1), name);
    if (makes) { assert.equal(m.length, 1, name); assert.deepEqual([m[0][0], r.kind(m[0][1])], [40, makes], name); } else assert.equal(m.length, 0); assert.equal(steps[0].need[5], 99 - cells.length - 1, `${name} counts every gem`); same(replay(L, s, 31, 40, steps), t, L, name);
  }
  { const [L, s] = blank(); put(s, [[4, 2, 5], [4, 3, 5], [4, 5, 5], [3, 4, 5]]); const [, st] = r.play(L, s, 39, 40); assert.equal(r.kind(st[0].made[0][1]), ROW, "four down"); }
  { const [L, s] = blank(); put(s, [[4, 2, 5], [4, 3, 5], [4, 5, 5], [4, 6, 5], [3, 4, 5]]); const [, st] = r.play(L, s, 39, 40); assert.equal(r.kind(st[0].made[0][1]), PRISM, "five down"); }
  // Every single special by tap and by swap, and every pair both ways round: each pair clears more than either alone.
  const of = (k) => (k === PRISM ? 47 : k * 8 + 5), names = ["", "lance across", "lance down", "box", "dove", "orb"], others = [[2, 2, 5], [6, 2, 5], [2, 6, 5], [6, 6, 5]], fired = (list, x = 4, y = 4) => { const [L, s] = blank(); put(s, others); put(s, list); const b = list.length > 1 ? y * 9 + x : -1, a = b < 0 ? y * 9 + x : y * 9 + x + 1, [t, steps] = r.play(L, s, a, b); assert(steps.length, "nothing happened"); same(replay(L, s, a, b, steps), t, L, "pair"); sound(L, t, "pair"); assert.equal(t.moves, s.moves - 1); return steps[0]; }, alone = [0];
  for (let k = ROW; k <= PRISM; k++) { alone[k] = fired([[4, 4, of(k)]]).gone.length; const w = fired([[4, 4, of(k)], [5, 4, 1]]); assert(w.gone.length >= (k === DART ? 5 : 9), `${names[k]} swapped with a gem`); }
  const rows = [];
  for (let a = ROW; a <= PRISM; a++) for (let b = ROW; b <= PRISM; b++) {
    const st = fired([[4, 4, of(a)], [5, 4, of(b)]]), n = st.gone.length; if (b >= a) rows.push(`${names[a]} + ${names[b]} ${n}`);
    if (a === PRISM || b === PRISM) { if (a === b) assert.equal(n, 81, "two orbs clear all"); else assert(n > Math.max(alone[a], alone[b]), `${names[a]} + ${names[b]}: ${n}`); }
    else assert(n > Math.max(alone[a], alone[b]), `${names[a]} + ${names[b]}: ${n} against ${alone[a]} and ${alone[b]}`);
    if (a === DART && b === DART) assert.equal(st.fx.filter((f) => f.k === "dart" && f.r).length, 3); if (Math.max(a, b) === DART && Math.min(a, b) < DART) assert(st.fx.some((f) => f.k === (Math.min(a, b) === ROW ? "row" : Math.min(a, b) === COL ? "col" : "bomb")), "the carried special goes off");
    // In every corner too.
    for (const [x, y] of [[0, 0], [7, 0], [0, 8], [7, 8]]) fired([[x, y, of(a)], [x + 1, y, of(b)]], x, y);
  }
  // An orb with a special turns every gem of its colour into one, and they all go off.
  for (const k of [ROW, COL, BOMB, DART]) { const st = fired([[4, 4, 47], [5, 4, of(k)]]); assert.equal(st.turned.length, 4); for (const [i, p] of st.turned) { assert(r.kind(p) === k || (k <= COL && r.kind(p) <= COL)); assert(st.gone.some((g) => g[0] === i)); } }
  // One special sets off another, of every kind, which sets off a third.
  for (let k = ROW; k <= PRISM; k++) { const [L, s] = blank(); put(s, [[4, 4, of(ROW)], [8, 4, of(COL)], [8, 0, of(k)]]); const st = r.play(L, s, 40, -1)[1][0]; assert(st.fx.some((f) => f.i === 8), `${names[k]} is set off in a chain`); assert(st.gone.length >= 17); }
  { const [L, s] = blank(); s.chain[40] = 1; put(s, [[4, 4, of(BOMB)]]); assert.equal(r.play(L, s, 40, -1)[1].length, 0, "a tied special can't be tapped"); }
  console.log(`specials: cleared alone ${alone.slice(1).join(", ")}; pairs: ${rows.join(", ")}`);
}

// ---- the new things, one at a time ----
{
  const near4 = (code, list, value) => { const [L, s] = blank(); put(s, [[3, 4, 5], [4, 3, 5], [5, 4, 5]]); s.p[49] = code; s[list][49] = value; return [L, s]; };
  { const [L, s] = near4(VASE, "vase", 2), [t, st] = r.play(L, s, 31, 40); assert.deepEqual(st[0].vases, [[49, 1]]); assert(t.vase[49] < 2); }
  { const [L, s] = near4(CLAM, "clam", r.SHUT); s.need[11] = 1; const [t, st] = r.play(L, s, 31, 40); assert.equal(st[0].clams.length, 0, "a shut clam can't be hit"); assert.deepEqual(st.find((q) => q.clams.length).clams, [[49, 1]]); assert.equal(t.clam[49], r.OPEN); assert.equal(r.boost(L, s, "hammer", 49)[1].length, 0); }
  { const [L, s] = near4(CLAM, "clam", r.OPEN); s.need[11] = 1; const [t, st] = r.play(L, s, 31, 40); assert.deepEqual(st[0].clams, [[49, -1]]); assert.equal(t.need[11], 0); }
  { const [L, s] = near4(VINE, "vine", 1); L.vines[49] = 1; const [, st] = r.play(L, s, 31, 40); assert.deepEqual(st[0].vines.cut, [49]); assert(st.every((q) => !q.vines.grown.length)); }
  { const [L, s] = near4(5, "vine", 0); s.p[49] = 3; s.p[80] = VINE; s.vine[80] = 1; L.vines[80] = 1; const [t, st] = r.play(L, s, 31, 40); if (!st.some((q) => q.vines.cut.length)) { assert.equal(st.flatMap((q) => q.vines.grown).length, 1); assert.equal(sum(t.vine), 2); } }
  { const [L, s] = blank(); s.need[13] = 1; s.p[4] = DROP; s.drop[4] = 1; put(s, [[4, 4, 5 + 8 * COL]]); const [t, st] = r.play(L, s, 40, -1); assert.equal(t.need[13], 1 - st.flatMap((q) => q.drops).filter((d) => d[1] < 0).length); }
}

// ---- mixing the board, also when most of it is one colour ----
{
  let recoloured = 0; const TIMES = 1500;
  for (let g = 0; g < TIMES; g++) {
    const x = rng(g + 77), L = r.level(1 + (g % ALL), x, MOVES), s = r.deal(L, x), c = L.colours[0]; if (g % 2) s.p = s.p.map((p, i) => (p >= 0 && !s.chain[i] && x() < [0, 0.25, 0, 0.85][g % 4] ? c : p));
    const [t, steps] = r.boost(L, s, "shuffle", 0), note = `mixing ${g}`; if (steps[0].made.length) recoloured++;
    same(replay(L, s, undefined, -1, steps), t, L, note); sound(L, t, note); assert(!matched(L, t.p) && r.moves(L, t).length, note);
  }
  console.log(`mixing: ${TIMES} boards, ${recoloured} needed new colours`);
}

// ---- random play: nothing throws, steps replay, saves replay ----
{
  const until = long ? 60000 : 6000; let moves = 0, games = 0, mixed = 0, tides = 0; const met = {};
  const PLAYS = ["hammer", "arrow", "cannon", "shuffle"];
  for (let g = 0; moves < until; g++) {
    const n = 1 + ((g * 37) % (ALL + 60)), x = rng(g + 5), L = r.level(n, x, MOVES); let s = r.deal(L, x); games++; s.moves = 999;
    if (g % 3 === 0) [s] = r.starters(L, s, ["rocket", "bomb", "orb"]);
    for (let k = 0; k < 45 && !r.won(s) && !(L.tide && s.tide >= 1); k++) {
      const before = JSON.stringify(s), note = `level ${n}, game ${g}, move ${k}`; let a, b = -1, go;
      if (x() < 0.08) { const what = PLAYS[Math.floor(x() * 4)], i = Math.floor(x() * s.p.length); go = (q) => r.boost(L, q, what, i); }
      else { const m = x() < 0.3 ? simple(L, s, x) : any(L, s, x); assert(m, `${note}: no move`); [a, b] = m; if (x() < 0.5 && b >= 0) [a, b] = [b, a]; go = (q) => r.play(L, q, a, b); }
      const [t, steps] = go(s); assert.equal(JSON.stringify(s), before, `${note}: the old state was changed`); assert.deepEqual(JSON.parse(JSON.stringify(go(JSON.parse(before)))), [t, steps], `${note}: not the same from a save`);
      try { same(replay(L, s, a, b, steps), t, L, note); } catch (e) { e.message = `${note}: ${e.message}`; throw e; }
      sound(L, t, note); if (!r.won(t)) { assert(!matched(L, t.p), `${note}: a match is left`); assert(options(L, t).length, `${note}: stuck`); }
      for (const st of steps) { for (const q of ["boxes", "vases", "chains", "lawn", "grass", "drops", "clams"]) if (st[q].length) met[q] = (met[q] ?? 0) + 1; if (st.vines.grown.length) met.grown = (met.grown ?? 0) + 1; if (st.vines.cut.length) met.cut = (met.cut ?? 0) + 1; }
      s = t; moves++;
    }
    if (r.won(s)) { const [t, steps] = r.finale(L, s); same(replay(L, s, undefined, -1, steps), t, L, `finale, game ${g}`); sound(L, t, "finale"); }
    if (L.tide) tides++;
  }
  console.log(`random play: ${moves} moves in ${games} games (${tides} tide), all replayed; steps with ${JSON.stringify(met)} (${seconds()})`);
}

// ---- how hard ----
{
  assert.equal(MOVES.length, ALL, "data.ts is out of date: run node check.mjs table"); const GAMES = +(process.argv[3] ?? (long ? 200 : 16)), rates = [], luck = []; let bad = [];
  for (let n = 1; n <= ALL; n++) { let w = 0, q = 0; for (let k = 0; k < GAMES; k++) w += game(n, 5e6 + n * 1009 + k, simple); for (let k = 0; k < GAMES / 4; k++) q += game(n, 9e6 + n * 1009 + k, any); rates.push(w / GAMES); luck.push(q / Math.ceil(GAMES / 4)); if (!w) bad.push(`level ${n} was never won`); }
  const pc = (a) => (a.length ? `${((sum(a) / a.length) * 100).toFixed(0)}%` : "-"), pick = (from, to, f, a = rates) => a.filter((_, i) => i + 1 >= from && i + 1 <= to && f(i + 1));
  for (let from = 1; from <= ALL; from += from <= HANDMADE ? 20 : 60) {
    const to = from + (from <= HANDMADE ? 19 : 59), easy = pick(from, to, (n) => n % 10), hard = pick(from, to, (n) => n % 10 === 0), e = sum(easy) / easy.length, h = sum(hard) / hard.length, slack = 1.8 / Math.sqrt(GAMES * hard.length);
    console.log(`levels ${from}-${to}: ordinary ${pc(easy)} (${pc([Math.min(...easy)])} to ${pc([Math.max(...easy)])}), hard ${pc(hard)}, tide ${pc(pick(from, to, (n) => n % 15 === 0 && n % 10))}, a random player ${pc(pick(from, to, () => true, luck))}`);
    if (e < 0.85 || e > 0.95) bad.push(`ordinary levels ${from}-${to}: ${pc(easy)}`); if (h < 0.45 - slack || h > 0.6 + slack) bad.push(`hard levels ${from}-${to}: ${pc(hard)}`);
  }
  if (long) { const out = rates.flatMap((v, i) => { const [lo, hi] = (i + 1) % 10 ? [0.85, 0.95] : [0.45, 0.6]; return v < lo || v > hi ? [[i + 1, v, v < lo - 0.07 || v > hi + 0.07]] : []; }); console.log(`outside the aim: ${out.map(([n, v]) => `${n} ${(v * 100).toFixed(0)}%`).join(", ") || "none"}`); for (const [n, v, far] of out) if (far) bad.push(`level ${n}: ${(v * 100).toFixed(0)}%`); }
  assert.equal(bad.length, 0, bad.join("; "));
}
console.log(`all good (${seconds()})`);

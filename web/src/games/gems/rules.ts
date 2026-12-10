// Gem Match rules: pure data, no drawing. The game and the tuning script both play through these functions.
// A cell holds a number: colour + 8 * kind, EMPTY, or VOID where the board has no cell.

export const EMPTY = -1, VOID = -2;
export const PLAIN = 0, ROW = 1, COL = 2, BLAST = 3, PRISM = 4, STONE = 5, CRATE = 6, IRON = 7; // an iron crate takes two hits
export const FROST = 8, ROCK = 9, WOOD = 10; // goals beside the gem colours 0-7
/** The six gem colours that are easiest to tell apart. */
export const COLOURS = [0, 4, 2, 1, 7, 3];
export const kind = (p: number) => p >> 3, colour = (p: number) => (p < 0 || p >> 3 >= PRISM ? -1 : p & 7);
const PRISM_P = PRISM << 3, STONE_P = STONE << 3;
export const crate = (p: number) => p >= CRATE << 3;

export interface Level {
  w: number; h: number;
  /** First and last row of each column. */
  top: number[]; bot: number[];
  colours: number[];
  goals: [what: number, n: number][];
  frost: number[];
  /** Crates on the board at the start: 1 wood, 2 iron. */
  crates: number[];
  moves: number;
}
export interface State { p: number[]; frost: number[]; seed: number; moves: number; used: number; need: number[]; /** Stones still to drop in. */ rocks: number }

const clone = (s: State): State => ({ ...s, p: [...s.p], frost: [...s.frost], need: [...s.need] });
/** The state carries its own generator, so a saved game and an undone move fall out the same way again. */
function next(s: State) { s.seed = (s.seed + 0x9e3779b9) | 0; let t = s.seed ^ (s.seed >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }
const pick = <T>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)];

export const inside = (L: Level, x: number, y: number) => x >= 0 && x < L.w && y >= L.top[x] && y <= L.bot[x];
export const near = (L: Level, a: number, b: number) => Math.abs((a % L.w) - (b % L.w)) + Math.abs(Math.floor(a / L.w) - Math.floor(b / L.w)) === 1;
export const won = (s: State) => s.need.every((n) => n <= 0);

// ---- levels ---------------------------------------------------------------------------------

/** Rows cut from the top and bottom of columns, from the edge inwards. Boards are symmetrical. */
const shapes: [number[], number[]][] = [[[0, 0, 0, 0], [0, 0, 0, 0]], [[1, 0, 0, 0], [1, 0, 0, 0]], [[2, 1, 0, 0], [0, 0, 0, 0]], [[0, 0, 0, 1], [0, 0, 0, 0]], [[0, 0, 0, 0], [2, 1, 0, 0]], [[2, 1, 0, 0], [2, 1, 0, 0]], [[0, 0, 1, 2], [0, 0, 0, 0]], [[0, 1, 0, 0], [0, 1, 0, 0]]];

/** moves[n] comes from tune.mjs, which measured how many a plain greedy player needs. Past the table, its second half repeats on new boards. */
export function level(n: number, random: () => number, moves: number[]): Level {
  const size = moves.length, e = size && n > size ? size / 2 + 1 + ((n - 1) % (size / 2)) : n;
  const w = e <= 2 ? 6 : e <= 8 ? 7 : 8, h = e <= 2 ? 6 : e <= 5 ? 7 : 8;
  const shape = e < 7 ? shapes[0] : shapes[[0, 1, 2, 0, 3, 4, 1, 5, 6, 7][e % 10]], cut = (a: number[], x: number) => a[Math.min(x, w - 1 - x)] ?? 0;
  const top = Array.from({ length: w }, (_, x) => cut(shape[0], x)), bot = Array.from({ length: w }, (_, x) => h - 1 - cut(shape[1], x));
  const count = e <= 4 ? 4 : e <= 30 ? 5 : e % 5 % 2 && e % 3 !== 2 ? 6 : 5, bag = [...COLOURS];
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  const colours = bag.slice(0, count), hard = Math.min(1, e / 120);
  const L: Level = { w, h, top, bot, colours, goals: [], frost: Array(w * h).fill(0), crates: Array(w * h).fill(0), moves: moves[e - 1] ?? 99 };
  const type = e === 1 ? 0 : e < 14 ? [1, 0, 2][e % 3] : [1, 0, 2, 3][e % 4];
  // Crates sit in mirrored pairs low on the board, where they are in the way but can be reached.
  const stack = (want: number, iron: number) => {
    const spots: [number, number][] = [];
    for (let x = 0; x < Math.ceil(w / 2); x++) for (let y = L.top[x] + 2; y <= L.bot[x]; y++) spots.push([random() * 3 - y * 0.5, y * w + x]);
    spots.sort((a, b) => a[0] - b[0]);
    for (const [, i] of spots) { if (want <= 0) break; const x = i % w, j = i - x + (w - 1 - x), k = random() < iron ? 2 : 1; L.crates[i] = L.crates[j] = k; want -= i === j ? 1 : 2; }
  };
  if (type === 0) {
    const kinds = e === 1 ? 1 : e < 12 ? 2 : 3, each = e === 1 ? 38 : Math.round(e < 12 ? 24 + e : 25 + hard * 20);
    L.goals = colours.slice(0, kinds).map((c, i) => [c, each - i * 2]);
  } else if (type === 1) {
    // Frost grows from the middle columns in mirrored pairs, so it always makes a pattern.
    const want = Math.round(10 + hard * 22), thick = e > 20 ? Math.min(0.5, (e - 20) / 120) : 0, cells: [number, number][] = [];
    const bias = pick(random, [0, 1, 2]), score = (x: number, y: number) => { const u = Math.abs(x - (w - 1) / 2), v = Math.abs(y - (h - 1) / 2); return (bias === 0 ? u + v : bias === 1 ? Math.max(u, v) * 1.4 : Math.abs(u - v) * 1.3 + 0.4 * u) + (x === 0 ? 1.2 : 0) + (y === top[x] || y === bot[x] ? 1.2 : 0) + (bot[x] - top[x] < 5 ? 3 : 0) + random() * 0.9; };
    for (let x = 0; x < Math.ceil(w / 2); x++) for (let y = top[x]; y <= bot[x]; y++) cells.push([score(x, y), y * w + x]);
    cells.sort((a, b) => a[0] - b[0]);
    let left = want;
    for (const [, i] of cells) { if (left <= 0) break; const x = i % w, j = i - x + (w - 1 - x), k = random() < thick ? 2 : 1; L.frost[i] = L.frost[j] = k; left -= i === j ? 1 : 2; }
    L.goals = [[FROST, L.frost.reduce((a, b) => a + b, 0)]];
  } else if (type === 2) L.goals = [[ROCK, Math.min(5, 2 + Math.floor(e / 16))]];
  else { stack(Math.round(6 + hard * 12), e > 40 ? Math.min(0.6, (e - 40) / 120) : 0); L.goals = [[WOOD, L.crates.filter(Boolean).length]]; }
  if (type < 2 && e >= 30 && e % 7 === 3) stack(4, e > 60 ? 0.5 : 0);
  return L;
}

export function deal(L: Level, random: () => number): State {
  const s: State = { p: [], frost: [...L.frost], seed: Math.floor(random() * 2 ** 32) | 0, moves: L.moves, used: 0, need: L.goals.map((g) => g[1]), rocks: 0 };
  const rocks = L.goals[0][0] === ROCK ? L.goals[0][1] : 0, start = Math.min(2, rocks);
  do {
    s.p = Array(L.w * L.h).fill(VOID);
    for (let x = 0; x < L.w; x++) for (let y = L.top[x]; y <= L.bot[x]; y++) {
      const i = y * L.w + x;
      if (L.crates[i]) { s.p[i] = (L.crates[i] > 1 ? IRON : CRATE) << 3; continue; }
      do s.p[i] = pick(random, L.colours); while ((x > 1 && s.p[i - 1] === s.p[i] && s.p[i - 2] === s.p[i]) || (y > 1 && s.p[i - L.w] === s.p[i] && s.p[i - 2 * L.w] === s.p[i]));
    }
    const at = Array.from({ length: L.w }, (_, x) => x);
    for (let k = 0; k < start; k++) { const x = at.splice(Math.floor(random() * at.length), 1)[0]; s.p[L.top[x] * L.w + x] = STONE_P; }
  } while (moves(L, s).length < 4);
  s.rocks = rocks - start;
  return s;
}

// ---- matching -------------------------------------------------------------------------------

/** Length of the run of one colour through i along a step, and whether it makes a match. */
function runs(L: Level, p: number[], i: number) {
  const c = colour(p[i]), x = i % L.w, y = (i - x) / L.w;
  if (c < 0) return false;
  const go = (dx: number, dy: number) => { let n = 0, u = x + dx, v = y + dy; while (u >= 0 && u < L.w && v >= 0 && v < L.h && colour(p[v * L.w + u]) === c) { n++; u += dx; v += dy; } return n; };
  return go(1, 0) + go(-1, 0) >= 2 || go(0, 1) + go(0, -1) >= 2;
}
const swapped = (p: number[], a: number, b: number) => { [p[a], p[b]] = [p[b], p[a]]; };
const special = (p: number) => kind(p) > PLAIN && kind(p) < STONE;
export function legal(L: Level, p: number[], a: number, b: number) {
  if (p[a] < 0 || p[b] < 0 || !near(L, a, b)) return false;
  const ka = kind(p[a]), kb = kind(p[b]);
  if ((ka === STONE && kb === STONE) || ka >= CRATE || kb >= CRATE) return false;
  if ((special(p[a]) && special(p[b])) || (ka === PRISM && kb !== STONE) || (kb === PRISM && ka !== STONE)) return true;
  swapped(p, a, b);
  const ok = runs(L, p, a) || runs(L, p, b);
  swapped(p, a, b);
  return ok;
}
export function moves(L: Level, s: State) {
  const out: [number, number][] = [];
  for (let i = 0; i < s.p.length; i++) { if (s.p[i] < 0) continue; if ((i + 1) % L.w && legal(L, s.p, i, i + 1)) out.push([i, i + 1]); if (i + L.w < s.p.length && legal(L, s.p, i, i + L.w)) out.push([i, i + L.w]); }
  return out;
}

/** One thing that goes: cell, what was there, seconds after the wave starts, and the cell it slides into when it helps make a new gem. */
export interface Hit { i: number; p: number; at: number; into?: number; frost?: boolean }
export interface Beam { k: "row" | "col" | "blast" | "bolt"; i: number; to: number; at: number; c: number }
export interface Wave { hits: Hit[]; made: { i: number; p: number }[]; turned: { i: number; p: number; at: number }[]; beams: Beam[]; matches: number }

/** Finds everything that goes at once, takes it off the board, and says when each piece goes. Null if nothing does. */
export function wave(L: Level, s: State, by: { swap?: [number, number]; set?: number[] } = {}): Wave | null {
  const { w, h } = L, p = s.p, out: Wave = { hits: [], made: [], turned: [], beams: [], matches: 0 };
  const when = new Map<number, number>(), into = new Map<number, number>(), done = new Set<number>();
  const hit = (i: number, at: number) => { if (p[i] < 0 || kind(p[i]) === STONE || done.has(i)) return; const o = when.get(i); if (o === undefined || at < o) when.set(i, at); };
  const xy = (i: number) => [i % w, Math.floor(i / w)];
  const line = (i: number, across: boolean, at: number, c: number) => { const [x, y] = xy(i); out.beams.push({ k: across ? "row" : "col", i, to: i, at, c }); if (across) for (let u = 0; u < w; u++) hit(y * w + u, at + Math.abs(u - x) * 0.028); else for (let v = 0; v < h; v++) hit(v * w + x, at + Math.abs(v - y) * 0.028); };
  const blast = (i: number, r: number, at: number, c: number) => { const [x, y] = xy(i); out.beams.push({ k: "blast", i, to: r, at, c }); for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { const d = Math.hypot(u - x, v - y); if (d <= r) hit(v * w + u, at + d * 0.045); } };
  const every = (c: number) => p.flatMap((q, i) => (colour(q) === c && !done.has(i) ? [i] : []));

  // Stones that have reached the foot of their column.
  for (let x = 0; x < w; x++) { const i = L.bot[x] * w + x; if (p[i] === STONE_P) { out.hits.push({ i, p: STONE_P, at: 0 }); done.add(i); } }

  let combo = false;
  if (by.swap) {
    const [a, b] = by.swap, ka = kind(p[a]), kb = kind(p[b]), from = b, c = Math.max(colour(p[a]), colour(p[b]), 0);
    const take = (...l: number[]) => l.forEach((i) => { done.add(i); out.hits.push({ i, p: p[i], at: 0 }); });
    combo = true;
    if (ka === PRISM && kb === PRISM) { take(a, b); blast(from, 20, 0.1, 7); }
    else if ((ka === PRISM && kb < PRISM) || (kb === PRISM && ka < PRISM)) {
      const prism = ka === PRISM ? a : b, other = ka === PRISM ? b : a, k = kind(p[other]), target = colour(p[other]);
      take(prism);
      every(target).sort((i, j) => Math.hypot(xy(i)[0] - xy(prism)[0], xy(i)[1] - xy(prism)[1]) - Math.hypot(xy(j)[0] - xy(prism)[0], xy(j)[1] - xy(prism)[1])).forEach((i, n) => {
        const at = 0.06 + n * 0.035;
        out.beams.push({ k: "bolt", i: prism, to: i, at, c: target });
        if (k !== PLAIN && kind(p[i]) === PLAIN) { p[i] = target + 8 * (k === BLAST ? BLAST : next(s) < 0.5 ? ROW : COL); out.turned.push({ i, p: p[i], at: at + 0.08 }); }
        hit(i, k === PLAIN ? at + 0.1 : 0.75 + n * 0.07);
      });
    } else if (special(p[a]) && special(p[b])) {
      take(a, b);
      const [x, y] = xy(from);
      if (ka === BLAST && kb === BLAST) blast(from, 3.2, 0.08, c);
      else if (ka === BLAST || kb === BLAST) for (let d = -1; d <= 1; d++) { if (y + d >= 0 && y + d < h) line((y + d) * w + x, true, 0.06 + Math.abs(d) * 0.06, c); if (x + d >= 0 && x + d < w) line(y * w + x + d, false, 0.2 + Math.abs(d) * 0.06, c); }
      else { line(from, true, 0.04, c); line(from, false, 0.04, c); }
    } else combo = false;
  }
  by.set?.forEach((i, n) => hit(i, n * 0.09));

  if (!combo) {
    // Runs of three or more, joined where they cross.
    const across = new Map<number, number>(), down = new Map<number, number>();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; ) { const c = colour(p[y * w + x]); let n = 1; while (x + n < w && c >= 0 && colour(p[y * w + x + n]) === c) n++; if (c >= 0 && n >= 3) for (let k = 0; k < n; k++) across.set(y * w + x + k, n); x += n; }
    for (let x = 0; x < w; x++) for (let y = 0; y < h; ) { const c = colour(p[y * w + x]); let n = 1; while (y + n < h && c >= 0 && colour(p[(y + n) * w + x]) === c) n++; if (c >= 0 && n >= 3) for (let k = 0; k < n; k++) down.set((y + k) * w + x, n); y += n; }
    const seen = new Set<number>();
    for (const first of [...across.keys(), ...down.keys()]) {
      if (seen.has(first)) continue;
      const group = [first], c = colour(p[first]); seen.add(first);
      for (const i of group) for (const [d, m] of [[1, across], [-1, across], [w, down], [-w, down]] as const) { const j = i + d; if (m.has(i) && m.has(j) && !seen.has(j) && colour(p[j]) === c && (Math.abs(d) === w || Math.floor(i / w) === Math.floor(j / w))) { seen.add(j); group.push(j); } }
      out.matches++;
      const longest = Math.max(...group.map((i) => Math.max(across.get(i) ?? 0, down.get(i) ?? 0))), cross = group.find((i) => across.has(i) && down.has(i));
      let made = -1;
      if (longest >= 5) made = PRISM_P; else if (cross !== undefined) made = c + 8 * BLAST; else if (longest === 4) made = c + 8 * (across.has(group[0]) ? COL : ROW);
      if (made >= 0) {
        const at = by.swap?.find((i) => group.includes(i) && kind(p[i]) === PLAIN) ?? (cross !== undefined && kind(p[cross]) === PLAIN ? cross : (group.filter((i) => kind(p[i]) === PLAIN)[1] ?? first));
        out.made.push({ i: at, p: made });
        group.forEach((i) => { if (kind(p[i]) === PLAIN) into.set(i, at); });
      }
      group.forEach((i) => hit(i, 0));
    }
  }

  // Earliest first, so one gem setting off another reads as a wave.
  while (when.size) {
    let i = -1, at = Infinity;
    for (const [j, t] of when) if (t < at) { i = j; at = t; }
    when.delete(i); done.add(i);
    const q = p[i], k = kind(q);
    if (k === IRON) { p[i] = CRATE << 3; out.turned.push({ i, p: p[i], at }); continue; }
    out.hits.push({ i, p: q, at, into: into.get(i) });
    // A gem bursting beside a crate cracks it.
    if (colour(q) >= 0) for (const j of [i - w, i + w, i % w ? i - 1 : -1, (i + 1) % w ? i + 1 : -1]) if (j >= 0 && j < p.length && crate(p[j])) hit(j, at + 0.06);
    if (k === ROW || k === COL) line(i, k === ROW, at + 0.03, colour(q));
    else if (k === BLAST) blast(i, 2, at + 0.05, colour(q));
    else if (k === PRISM) { const best = L.colours.map((c) => [every(c).length, c]).sort((a, b) => b[0] - a[0])[0][1]; every(best).forEach((j, n) => { out.beams.push({ k: "bolt", i, to: j, at: at + 0.05 + n * 0.03, c: best }); hit(j, at + 0.15 + n * 0.03); }); }
  }
  if (!out.hits.length) return null;
  for (const x of out.hits) {
    p[x.i] = EMPTY;
    if (s.frost[x.i] > 0 && kind(x.p) !== STONE) { s.frost[x.i]--; x.frost = true; }
    L.goals.forEach(([g], n) => { if ((g === ROCK && x.p === STONE_P) || (g === FROST && x.frost) || (g === WOOD && crate(x.p)) || g === colour(x.p)) s.need[n] = Math.max(0, s.need[n] - 1); });
  }
  for (const m of out.made) p[m.i] = m.p;
  return out;
}

/** Drops everything and fills from above. `from` is a row: above the column's top for new pieces. */
export function fall(L: Level, s: State, refill = true) {
  const out: { x: number; from: number; to: number; p: number; fresh: boolean }[] = [];
  for (let x = 0; x < L.w; x++) {
    let to = L.bot[x];
    for (let y = to; y >= L.top[x]; y--) { const i = y * L.w + x, q = s.p[i]; if (q < 0) continue; if (to !== y) { s.p[to * L.w + x] = q; s.p[i] = EMPTY; out.push({ x, from: y, to, p: q, fresh: false }); } to--; }
    if (refill) for (let n = 1; to >= L.top[x]; to--, n++) {
      const rock = s.rocks > 0 && s.p.filter((q) => q === STONE_P).length < 2 && next(s) < 0.35;
      if (rock) s.rocks--;
      const q = rock ? STONE_P : pick(() => next(s), L.colours);
      s.p[to * L.w + x] = q; out.push({ x, from: L.top[x] - n, to, p: q, fresh: true });
    }
  }
  return out;
}

/** Moves pieces about until there is a move and no ready-made match. Returns where each cell's piece came from. */
export function shuffle(L: Level, s: State): number[] {
  const cells = s.p.flatMap((q, i) => (q >= 0 && kind(q) < STONE ? [i] : [])), was = [...s.p];
  for (let t = 0; ; t++) {
    const from = s.p.map((_, i) => i), order = [...cells];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(next(s) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    cells.forEach((i, n) => { from[i] = order[n]; s.p[i] = was[order[n]]; });
    // A hopeless mix of colours is very rare; change a few plain gems rather than leave the player stuck.
    if (t > 60) for (const i of cells) if (kind(s.p[i]) === PLAIN && next(s) < 0.3) s.p[i] = pick(() => next(s), L.colours);
    if (!cells.some((i) => runs(L, s.p, i)) && moves(L, s).length) return from;
  }
}

/** Plays a whole move with no pictures. */
export function play(L: Level, s: State, a: number, b: number): State {
  const n = clone(s);
  swapped(n.p, a, b); n.moves--; n.used++;
  let v = wave(L, n, { swap: [a, b] });
  while (v) { fall(L, n); v = wave(L, n); }
  if (!won(n) && !moves(L, n).length) shuffle(L, n);
  return n;
}

/** A blast with no swap, all the way to rest. */
export function boom(L: Level, s: State, set: number[]): State {
  const n = clone(s);
  let v = wave(L, n, { set });
  while (v) { fall(L, n); v = wave(L, n); }
  if (!won(n) && !moves(L, n).length) shuffle(L, n);
  return n;
}

/** What a sensible player would do: look at what each swap clears now, without knowing what falls in next. */
export function best(L: Level, s: State): [number, number] | null {
  let top = -Infinity, out: [number, number] | null = null;
  const rocks = (q: State) => q.p.reduce((n, v, i) => (v === STONE_P ? n + Math.floor(i / L.w) - L.bot[i % L.w] : n), 0);
  for (const [a, b] of moves(L, s)) {
    const n = clone(s), high = rocks(s);
    let v = 0;
    swapped(n.p, a, b);
    for (let w = wave(L, n, { swap: [a, b] }), k = 0; w && k < 5; w = wave(L, n), k++) {
      v += w.hits.length + w.made.reduce((t, m) => t + [0, 7, 7, 10, 20][kind(m.p)], 0) - w.hits.reduce((t, x) => t + [0, 5, 5, 7, 16, 0, 0, 0][kind(x.p)], 0);
      fall(L, n, false);
    }
    s.need.forEach((q, i) => { v += (q - n.need[i]) * (L.goals[i][0] === ROCK ? 40 : L.goals[i][0] === FROST ? 12 : L.goals[i][0] === WOOD ? 14 : 5); });
    if (L.goals[0][0] === ROCK) v += (rocks(n) - high) * 7;
    v += (Math.floor(a / L.w) / L.h) * 1.5; // low matches stir more of the board
    if (v > top) { top = v; out = [a, b]; }
  }
  return out;
}

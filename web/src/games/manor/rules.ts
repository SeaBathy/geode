// Gem Manor rules: pure data, no drawing and no imports, so check.mjs can play them in Node.
// A cell holds a gem (colour + 8 * kind), EMPTY, VOID where the board has no cell, or BOX. Boxes have layers.

export const EMPTY = -1, VOID = -2, BOX = -3;
export const PLAIN = 0, ROW = 1, COL = 2, BOMB = 3, DART = 4, PRISM = 5;
/** Goals: gem colours 0-5, then boxes, lawn to clear, chains to break and grass to spread. */
export const BOXES = 6, LAWN = 7, CHAINS = 8, GRASS = 9, GOALS = 10;
export const kind = (p: number) => (p < 0 ? -1 : p >> 3), colour = (p: number) => (p < 0 || p >> 3 === PRISM ? -1 : p & 7);
export const isGem = (p: number) => p >= 0;
const make = (c: number, k: number) => c + 8 * k;

export interface Level {
  w: number; h: number;
  /** 1 where the board has a cell. */
  cells: number[];
  colours: number[];
  /** Box layers (1-3) at the start. */
  boxes: number[];
  lawn: number[];
  /** Gems held in place by a chain at the start. */
  chains: number[];
  /** Cells with grass at the start; matches spread it. */
  grass: number[];
  goals: [what: number, n: number][];
  moves: number;
  /** A tougher level, every tenth. */
  hard: boolean;
}
export interface State { p: number[]; box: number[]; lawn: number[]; chain: number[]; grass: number[]; /** By goal: colours 0-5, BOXES, LAWN, CHAINS, GRASS. */ need: number[]; moves: number; seed: number }

export function clone(s: State): State { return { p: [...s.p], box: [...s.box], lawn: [...s.lawn], chain: [...s.chain], grass: [...s.grass], need: [...s.need], moves: s.moves, seed: s.seed }; }
/** The state carries its own generator, so an undone or reloaded move falls out the same way again. */
function rand(s: State) { s.seed = (s.seed + 0x9e3779b9) | 0; let t = s.seed ^ (s.seed >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }
export const won = (s: State) => s.need.every((n) => n <= 0);
export const near = (L: Level, a: number, b: number) => Math.abs((a % L.w) - (b % L.w)) + Math.abs(Math.floor(a / L.w) - Math.floor(b / L.w)) === 1;

// ---- making levels --------------------------------------------------------------------------

/** Shapes: rows cut from corners or the middle. 1 keeps a cell. */
function shape(w: number, h: number, kind: number): number[] {
  const out = Array(w * h).fill(1), cut = (x: number, y: number) => { if (x >= 0 && x < w && y >= 0 && y < h) out[y * w + x] = 0; };
  const mirror = (x: number, y: number) => { cut(x, y); cut(w - 1 - x, y); };
  if (kind === 1) { mirror(0, 0); mirror(0, h - 1); }
  else if (kind === 2) { mirror(0, 0); mirror(1, 0); mirror(0, 1); }
  else if (kind === 3) { for (let y = 3; y < h - 3; y++) mirror(0, y); }
  else if (kind === 4) { mirror(Math.floor(w / 2) - 1, 0); mirror(Math.floor(w / 2) - 1, h - 1); if (w % 2) cut(Math.floor(w / 2), 0); }
  else if (kind === 5) { mirror(0, h - 1); mirror(1, h - 1); mirror(0, h - 2); }
  return out;
}

/** Level n. moves[n - 1] comes from check.mjs, which measured how many a simple player needs. */
export function level(n: number, random: () => number, table: number[]): Level {
  const e = table.length && n > table.length ? table.length / 2 + 1 + ((n - 1) % (table.length / 2)) : n;
  const w = e <= 3 ? 7 : 8, h = e <= 3 ? 7 : e <= 10 ? 8 : 9, cells = shape(w, h, e < 6 ? 0 : [0, 1, 2, 3, 4, 5][e % 6]);
  const count = e > 30 && e % 10 === 0 ? 6 : 5, bag = [0, 1, 2, 3, 4, 5];
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  const L: Level = { w, h, cells, colours: bag.slice(0, count), boxes: Array(w * h).fill(0), lawn: Array(w * h).fill(0), chains: Array(w * h).fill(0), grass: Array(w * h).fill(0), goals: [], moves: table[e - 1] ?? 30, hard: e % 10 === 0 };
  const hard = Math.min(1, e / 100 + (L.hard ? 0.25 : 0)), type = e === 1 ? 0 : e < 8 ? [0, 1, 2, 1, 3, 2][e % 6] : [0, 1, 2, 5, 1, 4, 3, 5][e % 8];
  const inside = (i: number) => cells[i] === 1;
  // Boxes in mirrored pairs, in the lower half where gems pile on them.
  const boxes = (want: number, thick: number) => {
    const spots: [number, number][] = [];
    for (let y = 2; y < h; y++) for (let x = 0; x < Math.ceil(w / 2); x++) { const i = y * w + x; if (inside(i)) spots.push([random() * 2.5 - y * 0.4 + (x === 0 ? 0.6 : 0), i]); }
    spots.sort((a, b) => a[0] - b[0]);
    for (const [, i] of spots) { if (want <= 0) break; const x = i % w, j = i - x + (w - 1 - x), k = 1 + (random() < thick ? 1 : 0) + (random() < thick * 0.4 ? 1 : 0); L.boxes[i] = L.boxes[j] = k; want -= i === j ? 1 : 2; }
  };
  const lawn = (want: number) => {
    const spots: [number, number][] = [], cx = (w - 1) / 2, cy = (h - 1) / 2, bend = random();
    for (let y = 0; y < h; y++) for (let x = 0; x < Math.ceil(w / 2); x++) { const i = y * w + x; if (inside(i) && !L.boxes[i]) spots.push([(bend < 0.5 ? Math.abs(x - cx) + Math.abs(y - cy) : Math.abs(y - h + 1) * 1.3) + random() * 1.5, i]); }
    spots.sort((a, b) => a[0] - b[0]);
    for (const [, i] of spots) { if (want <= 0) break; const x = i % w, j = i - x + (w - 1 - x); L.lawn[i] = L.lawn[j] = 1; want -= i === j ? 1 : 2; }
  };
  // Chains in mirrored pairs anywhere a gem lies.
  const chains = (want: number) => {
    const spots: [number, number][] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < Math.ceil(w / 2); x++) { const i = y * w + x; if (inside(i) && !L.boxes[i]) spots.push([random(), i]); }
    spots.sort((a, b) => a[0] - b[0]);
    for (const [, i] of spots) { if (want <= 0) break; const x = i % w, j = i - x + (w - 1 - x); L.chains[i] = L.chains[j] = 1; want -= i === j ? 1 : 2; }
  };
  if (type === 4) { chains(Math.round(8 + hard * 12)); L.goals = [[CHAINS, L.chains.filter(Boolean).length]]; if (e > 15) boxes(4, 0.3); }
  else if (type === 5) {
    // Grass starts in one or two patches and has to be spread over every free cell.
    for (const x of [0, Math.floor(w / 2), w - 1]) { const i = (h - 1) * w + x; for (const j of [i, i - w, x ? i - 1 : i + 1]) if (inside(j)) L.grass[j] = 1; }
    if (e > 20) boxes(Math.round(4 + hard * 6), 0.3);
    L.goals = [[GRASS, Math.min(cells.filter((c, i) => c && !L.boxes[i] && !L.grass[i]).length, Math.round(26 + hard * 16))]];
  }
  else if (type === 0) { const kinds = e === 1 ? 1 : e < 10 ? 2 : 3, each = e === 1 ? 30 : Math.round(26 + e * 0.4 + hard * 16); L.goals = L.colours.slice(0, kinds).map((c, i) => [c, each - i * 2]); }
  else if (type === 1) { boxes(Math.round(14 + hard * 14), Math.min(0.8, 0.15 + e / 60)); L.goals = [[BOXES, L.boxes.filter(Boolean).length]]; }
  else if (type === 2) { lawn(Math.round(18 + hard * 14)); L.goals = [[LAWN, L.lawn.filter(Boolean).length]]; }
  else { boxes(Math.round(10 + hard * 8), Math.min(0.6, 0.1 + e / 80)); lawn(Math.round(14 + hard * 10)); L.goals = [[BOXES, L.boxes.filter(Boolean).length], [LAWN, L.lawn.filter(Boolean).length]]; }
  if (type === 2 && e > 20) { boxes(4, 0.3); }
  if (L.hard && type !== 4) chains(6);
  if (L.hard) L.goals.push(...(L.chains.some(Boolean) && !L.goals.some((g) => g[0] === CHAINS) ? [[CHAINS, L.chains.filter(Boolean).length] as [number, number]] : []));
  if (type === 0 && e > 12) { boxes(Math.round(4 + hard * 6), hard * 0.4); }
  return L;
}

/** What is still wanted, by goal: colours 0-5, BOXES and LAWN. */
export function needOf(L: Level) { const n = Array(GOALS).fill(0); for (const [k, v] of L.goals) n[k] = v; return n; }
export function deal(L: Level, random: () => number): State {
  const s: State = { p: [], box: [...L.boxes], lawn: [...L.lawn], chain: [...L.chains], grass: [...L.grass], need: needOf(L), moves: L.moves, seed: Math.floor(random() * 2 ** 31) };
  do {
    s.p = L.cells.map((c, i) => (!c ? VOID : L.boxes[i] ? BOX : EMPTY));
    for (let i = 0; i < s.p.length; i++) if (s.p[i] === EMPTY) { const x = i % L.w; do s.p[i] = L.colours[Math.floor(random() * L.colours.length)]; while ((x > 1 && s.p[i - 1] === s.p[i] && s.p[i - 2] === s.p[i]) || (i >= 2 * L.w && s.p[i - L.w] === s.p[i] && s.p[i - 2 * L.w] === s.p[i]) || square(L, s.p, i)); }
  } while (moves(L, s).length < 3);
  return s;
}
/** Whether i completes a two-by-two of one colour with the cells above and to its left. */
function square(L: Level, p: number[], i: number) { const x = i % L.w; if (x < 1 || i < L.w) return false; const c = colour(p[i]); return c >= 0 && colour(p[i - 1]) === c && colour(p[i - L.w]) === c && colour(p[i - L.w - 1]) === c; }

// ---- matching -------------------------------------------------------------------------------

/** Groups of matched cells: each with the cells, its colour and the special gem it makes (or PLAIN). */
interface Group { cells: number[]; c: number; makes: number }
function groups(L: Level, p: number[]): Group[] {
  const { w, h } = L, n = w * h, hr = new Int8Array(n), vr = new Int8Array(n), sq = new Int8Array(n), col = (i: number) => colour(p[i]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; ) { const c = col(y * w + x); let e = x + 1; while (e < w && c >= 0 && col(y * w + e) === c) e++; if (c >= 0 && e - x >= 3) for (let k = x; k < e; k++) hr[y * w + k] = e - x; x = e; }
  for (let x = 0; x < w; x++) for (let y = 0; y < h; ) { const c = col(y * w + x); let e = y + 1; while (e < h && c >= 0 && col(e * w + x) === c) e++; if (c >= 0 && e - y >= 3) for (let k = y; k < e; k++) vr[k * w + x] = e - y; y = e; }
  for (let y = 0; y + 1 < h; y++) for (let x = 0; x + 1 < w; x++) { const i = y * w + x, c = col(i); if (c >= 0 && col(i + 1) === c && col(i + w) === c && col(i + w + 1) === c) sq[i] = sq[i + 1] = sq[i + w] = sq[i + w + 1] = 1; }
  const seen = new Uint8Array(n), out: Group[] = [];
  for (let i = 0; i < n; i++) {
    if (seen[i] || !(hr[i] || vr[i] || sq[i])) continue;
    const c = col(i), list: number[] = [], todo = [i]; seen[i] = 1;
    while (todo.length) { const j = todo.pop()!; list.push(j); const x = j % w; for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) if (k >= 0 && k < n && !seen[k] && col(k) === c && (hr[k] || vr[k] || sq[k])) { seen[k] = 1; todo.push(k); } }
    const long = Math.max(...list.map((j) => Math.max(hr[j], vr[j]))), cross = list.some((j) => hr[j] && vr[j]) || (list.some((j) => hr[j]) && list.some((j) => vr[j]) && list.length >= 5);
    const makes = long >= 5 ? PRISM : cross ? BOMB : long === 4 ? (list.some((j) => hr[j] === 4) ? COL : ROW) : list.some((j) => sq[j]) ? DART : PLAIN;
    out.push({ cells: list, c, makes });
  }
  return out;
}

/** Something to show: a line, a blast, a dart's flight or a colour wipe. */
export interface Fx { k: "row" | "col" | "bomb" | "dart" | "prism"; i: number; to: number; r: number }
/** One step of a move: what went, what was made, and then where everything fell from. */
export interface Step { gone: [cell: number, was: number, delay: number][]; made: [cell: number, p: number][]; boxes: [cell: number, left: number][]; lawn: number[]; chains: number[]; grass: number[]; fx: Fx[]; fall: [cell: number, fromX: number, fromY: number][]; /** The board once it has fallen. */ after: number[] }

/** Clears cells, sets off special gems in them, knocks boxes. Fills `st`. */
function blowUp(L: Level, s: State, st: Step, start: [cell: number, delay: number, grass?: boolean][], keep = new Set<number>()) {
  const { w, h } = L, when = new Map<number, number>(), knocked = new Map<number, number>(), freed = new Set<number>(), green = new Set<number>(), queue: [number, number, boolean][] = [];
  const hit = (i: number, t: number, g = false) => {
    if (i < 0 || i >= w * h || s.p[i] === VOID) return;
    if (s.p[i] === BOX) { if (!knocked.has(i)) knocked.set(i, t); return; }
    if (s.p[i] < 0) return;
    if (g) green.add(i);
    // A chain breaks first; the gem it held stays.
    if (s.chain[i]) { freed.add(i); return; }
    if (keep.has(i)) return; const o = when.get(i); if (o !== undefined && o <= t) return; when.set(i, t); queue.push([i, t, g]);
  };
  for (const [i, t, g] of start) hit(i, t, g ?? !!s.grass[i]);
  // Special gems that go off set off what is around them, in turn. Those set off on grass spread it.
  for (let q = 0; q < queue.length; q++) {
    const [i, t, g] = queue[q], p = s.p[i], k = kind(p), x = i % w, y = Math.floor(i / w), hitG = (j: number, tt: number) => hit(j, tt, g);
    
    if (k === ROW) { st.fx.push({ k: "row", i, to: i, r: 0 }); for (let u = 0; u < w; u++) hitG(y * w + u, t + Math.abs(u - x) * 0.03); }
    else if (k === COL) { st.fx.push({ k: "col", i, to: i, r: 0 }); for (let v = 0; v < h; v++) hitG(v * w + x, t + Math.abs(v - y) * 0.03); }
    else if (k === BOMB) { st.fx.push({ k: "bomb", i, to: i, r: 2 }); area(L, i, 2, (j, d) => hitG(j, t + d * 0.05)); }
    else if (k === DART) { st.fx.push({ k: "dart", i, to: i, r: 0 }); for (const j of [i - 1, i + 1, i - w, i + w]) if (Math.abs((j % w) - x) + Math.abs(Math.floor(j / w) - y) === 1) hitG(j, t + 0.05); const to = target(L, s, new Set(when.keys())); if (to >= 0) { st.fx.push({ k: "dart", i, to, r: 1 }); hitG(to, t + 0.45); } }
    else if (k === PRISM) { const c = most(L, s); st.fx.push({ k: "prism", i, to: i, r: c }); s.p.forEach((o, j) => { if (colour(o) === c) hitG(j, t + 0.2 + Math.hypot((j % w) - x, Math.floor(j / w) - y) * 0.03); }); }
  }
  for (const i of freed) { s.chain[i] = 0; st.chains.push(i); if (s.need[CHAINS] > 0) s.need[CHAINS]--; }
  for (const i of green) if (!s.grass[i] && s.p[i] !== BOX) { s.grass[i] = 1; st.grass.push(i); if (s.need[GRASS] > 0) s.need[GRASS]--; }
  for (const [i, t] of when) { st.gone.push([i, s.p[i], t]); const c = colour(s.p[i]); if (c >= 0 && s.need[c] > 0) s.need[c]--; if (s.lawn[i]) { s.lawn[i] = 0; st.lawn.push(i); s.need[LAWN] = Math.max(0, s.need[LAWN] - 1); } s.p[i] = EMPTY; }
  for (const [i] of knocked) { s.box[i]--; st.boxes.push([i, s.box[i]]); if (!s.box[i]) { s.p[i] = EMPTY; s.need[BOXES]--; if (s.lawn[i]) { s.lawn[i] = 0; st.lawn.push(i); s.need[LAWN]--; } } }
}
function area(L: Level, i: number, r: number, f: (j: number, d: number) => void) { const x = i % L.w, y = Math.floor(i / L.w); for (let v = y - r; v <= y + r; v++) for (let u = x - r; u <= x + r; u++) if (u >= 0 && u < L.w && v >= 0 && v < L.h) f(v * L.w + u, Math.max(Math.abs(u - x), Math.abs(v - y))); }
/** The colour there is most of. */
function most(L: Level, s: State) { const n = new Map<number, number>(); for (const p of s.p) { const c = colour(p); if (c >= 0) n.set(c, (n.get(c) ?? 0) + 1); } let best = L.colours[0], m = -1; for (const [c, k] of n) if (k > m) { m = k; best = c; } return best; }
/** Where a dart flies: a box, then lawn, then a gem of a colour still wanted, and otherwise anywhere. */
export function target(L: Level, s: State, skip = new Set<number>()) {
  const score = (i: number) => (s.p[i] === BOX ? 40 + (s.need[BOXES] > 0 ? 40 : 0) : s.p[i] >= 0 ? (s.lawn[i] && s.need[LAWN] > 0 ? 60 : 0) + (s.chain[i] && s.need[CHAINS] > 0 ? 60 : 0) + (!s.grass[i] && s.need[GRASS] > 0 ? 15 : 0) + (s.need[colour(s.p[i])] > 0 ? 20 : 0) : -1);
  let best = -1, b = 0;
  for (let i = 0; i < s.p.length; i++) { if (skip.has(i)) continue; const v = score(i); if (v < 0) continue; const r = v + rand(s) * 10; if (r > b) { b = r; best = i; } }
  return best;
}

/** Lets gems fall into gaps, sliding round boxes, and drops new ones in from the top. */
function fall(L: Level, s: State, st: Step) {
  const { w, h } = L, from: [number, number][] = s.p.map((_, i) => [i % w, Math.floor(i / w)]), born = Array(w).fill(0);
  const open = (i: number) => s.p[i] === EMPTY, gem = (i: number) => s.p[i] >= 0 && !s.chain[i];
  const move = (a: number, b: number) => { s.p[b] = s.p[a]; s.p[a] = EMPTY; from[b] = from[a]; };
  for (let guard = 0; guard < 200; guard++) {
    let moved = false;
    // Straight down first, everywhere.
    for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!open(i)) continue;
      // Cells above the top of a column are outside the board: new gems come in through there.
      const top = firstRow(L, x); let k = y - 1; while (k >= top && s.p[k * w + x] === EMPTY) k--;
      if (k >= top && gem(k * w + x)) { move(k * w + x, i); moved = true; }
      else if (k >= top) { /* a chained gem, a crate or a gap: wait for a slide */ }
      else if (k < top) { s.p[i] = fresh(L, s, i); from[i] = [x, top - 1 - born[x]++]; moved = true; }
    }
    if (moved) continue;
    // Then one slide from beside a blocker.
    for (let y = h - 1; y > 0 && !moved; y--) for (let x = 0; x < w && !moved; x++) {
      const i = y * w + x; if (!open(i)) continue;
      for (const dx of [-1, 1]) { const u = x + dx; if (u < 0 || u >= w) continue; const j = (y - 1) * w + u; if (gem(j)) { move(j, i); moved = true; break; } }
    }
    if (!moved) break;
  }
  from.forEach(([fx, fy], i) => { if (s.p[i] >= 0 && (fx !== i % w || fy !== Math.floor(i / w))) st.fall.push([i, fx, fy]); });
  st.after = [...s.p];
}
/** A new gem. Mostly one that makes no match where it lands, so a move doesn't set off endless chains by luck. */
function fresh(L: Level, s: State, i: number) {
  let p = 0;
  for (let k = 0; k < 4; k++) { p = L.colours[Math.floor(rand(s) * L.colours.length)]; s.p[i] = p; if (!groups(L, s.p).some((g) => g.cells.includes(i)) || rand(s) < 0.25) break; }
  return p;
}
function firstRow(L: Level, x: number) { for (let y = 0; y < L.h; y++) if (L.cells[y * L.w + x]) return y; return L.h; }
const empty = (): Step => ({ gone: [], made: [], boxes: [], lawn: [], chains: [], grass: [], fx: [], fall: [], after: [] });

/** Clears every match on the board, making special gems; then falls. Null if there was nothing. */
function settle(L: Level, s: State, prefer: number[] = []): Step | null {
  const gs = groups(L, s.p); if (!gs.length) return null;
  const st = empty(), start: [number, number, boolean?][] = [], keep = new Set<number>(), made: [number, number][] = [];
  for (const g of gs) {
    if (g.makes !== PLAIN) { const at = g.cells.find((i) => prefer.includes(i)) ?? g.cells.sort((a, b) => b - a)[Math.floor(g.cells.length / 2)]; keep.add(at); made.push([at, g.makes === PRISM ? make(7, PRISM) : make(g.c, g.makes)]); }
    const green = g.cells.some((i) => s.grass[i]);
    for (const i of g.cells) start.push([i, 0, green]);
    // A match knocks boxes beside it.
    for (const i of g.cells) for (const j of [i % L.w ? i - 1 : -1, (i + 1) % L.w ? i + 1 : -1, i - L.w, i + L.w]) if (j >= 0 && j < s.p.length && s.p[j] === BOX) start.push([j, 0.02]);
  }
  // The gem that turns special must itself go off if it was special before.
  for (const [at] of made) { const was = kind(s.p[at]); if (was > PLAIN || s.chain[at]) keep.delete(at); }
  blowUp(L, s, st, start, keep);
  for (const [at, p] of made) { if (s.p[at] === EMPTY || keep.has(at)) { s.p[at] = p; st.made.push([at, p]); if (s.lawn[at]) { s.lawn[at] = 0; st.lawn.push(at); s.need[LAWN]--; } } }
  fall(L, s, st);
  return st;
}

/** Can these two swap? Gems next to each other, and either one is special or they make a match. */
export function legal(L: Level, p: number[], a: number, b: number, chain?: number[]) {
  if (!isGem(p[a]) || !isGem(p[b]) || !near(L, a, b) || chain?.[a] || chain?.[b]) return false;
  if (kind(p[a]) > PLAIN || kind(p[b]) > PLAIN) return true;
  [p[a], p[b]] = [p[b], p[a]]; const ok = groups(L, p).some((g) => g.cells.includes(a) || g.cells.includes(b)); [p[a], p[b]] = [p[b], p[a]];
  return ok;
}
export function moves(L: Level, s: State) {
  const out: [number, number][] = [];
  for (let i = 0; i < s.p.length; i++) { if (!isGem(s.p[i])) continue; if ((i + 1) % L.w && legal(L, s.p, i, i + 1, s.chain)) out.push([i, i + 1]); if (i + L.w < s.p.length && legal(L, s.p, i, i + L.w, s.chain)) out.push([i, i + L.w]); }
  return out;
}

/** Swaps a and b (or with b = -1, sets off the special gem at a) and plays out everything that follows. */
export function play(L: Level, s0: State, a: number, b: number): [State, Step[]] {
  const s = clone(s0), steps: Step[] = []; s.moves--;
  if (b >= 0) [s.p[a], s.p[b]] = [s.p[b], s.p[a]];
  const at = b >= 0 ? b : a, other = b >= 0 ? a : -1, pa = s.p[at], pb = other >= 0 ? s.p[other] : EMPTY, ka = kind(pa), kb = kind(pb);
  // Special gems swapped, or tapped, go off at once, and two together make something bigger.
  if (ka > PLAIN || kb > PLAIN) {
    const st = empty(), start: [number, number][] = [], keep = new Set<number>();
    const both = ka > PLAIN && kb > PLAIN, prism = ka === PRISM ? at : kb === PRISM ? other : -1;
    if (prism >= 0) {
      const o = prism === at ? other : at, po = o >= 0 ? s.p[o] : EMPTY, ko = kind(po), x = prism % L.w, y = Math.floor(prism / L.w);
      if (ko === PRISM) { st.fx.push({ k: "prism", i: prism, to: o, r: -1 }); s.p.forEach((q, j) => { if (q >= 0 || q === BOX) start.push([j, 0.15 + Math.hypot((j % L.w) - x, Math.floor(j / L.w) - y) * 0.04]); }); }
      else {
        const c = o >= 0 ? colour(po) : most(L, s); st.fx.push({ k: "prism", i: prism, to: o, r: c }); s.p[prism] = EMPTY; st.gone.push([prism, make(7, PRISM), 0]);
        // A prism with a special gem turns every gem of that colour into one like it.
        s.p.forEach((q, j) => { if (colour(q) !== c) return; if (ko > PLAIN && ko !== PRISM) { const turned = make(c, ko === ROW || ko === COL ? (rand(s) < 0.5 ? ROW : COL) : ko); s.p[j] = turned; st.made.push([j, turned]); } start.push([j, 0.25 + Math.hypot((j % L.w) - x, Math.floor(j / L.w) - y) * 0.035]); });
      }
    } else if (both) {
      const big = Math.max(ka, kb), small = Math.min(ka, kb), c = colour(pa);
      s.p[other] = EMPTY; st.gone.push([other, pb, 0]); s.p[at] = make(c, PLAIN);
      const lines = (rows: number[], cols: number[]) => { for (const r of rows) for (let u = 0; u < L.w; u++) start.push([r * L.w + u, 0.02 + Math.abs(u - (at % L.w)) * 0.03]); for (const col of cols) for (let v = 0; v < L.h; v++) start.push([v * L.w + col, 0.02 + Math.abs(v - Math.floor(at / L.w)) * 0.03]); };
      const ax = at % L.w, ay = Math.floor(at / L.w), clamp = (v: number, n: number) => (v >= 0 && v < n ? [v] : []);
      if (big <= COL) { st.fx.push({ k: "row", i: at, to: at, r: 0 }, { k: "col", i: at, to: at, r: 0 }); lines([ay], [ax]); }
      else if (big === BOMB && small <= COL) { st.fx.push({ k: "row", i: at, to: at, r: 1 }, { k: "col", i: at, to: at, r: 1 }); lines([ay - 1, ay, ay + 1].flatMap((v) => clamp(v, L.h)), [ax - 1, ax, ax + 1].flatMap((v) => clamp(v, L.w))); }
      else if (big === BOMB && small === BOMB) { st.fx.push({ k: "bomb", i: at, to: at, r: 4 }); area(L, at, 4, (j, d) => start.push([j, 0.02 + d * 0.05])); }
      else if (big === DART && small === DART) { st.fx.push({ k: "bomb", i: at, to: at, r: 1 }); area(L, at, 1, (j) => start.push([j, 0.02])); for (let k = 0; k < 3; k++) { const to = target(L, s, new Set(start.map((q) => q[0]))); if (to >= 0) { st.fx.push({ k: "dart", i: at, to, r: 1 }); start.push([to, 0.45 + k * 0.08]); } } }
      else {
        // A dart carries the other special gem to its target, where it goes off.
        const carried = small === DART ? big : small, to = target(L, s); st.fx.push({ k: "dart", i: at, to: Math.max(0, to), r: 1 }); start.push([at, 0]);
        if (to >= 0) { if (s.p[to] >= 0) s.p[to] = make(Math.max(0, colour(s.p[to])), carried); else start.push([to, 0.45]); start.push([to, 0.45]); }
      }
      if (!start.some((q) => q[0] === at)) start.push([at, 0]);
    } else { start.push([ka > PLAIN ? at : other, 0]); }
    blowUp(L, s, st, start, keep); fall(L, s, st); steps.push(st);
  } else {
    const st = settle(L, s, [at, other]); if (st) steps.push(st);
  }
  // Then everything that falls into place by itself.
  for (let k = 0; k < 40; k++) { const st = settle(L, s); if (!st) break; steps.push(st); }
  if (!won(s) && !moves(L, s).length) steps.push(reshuffle(L, s));
  return [s, steps];
}
/** No move left: the gems are mixed until there is one. Shown as one step where everything moves. */
export function reshuffle(L: Level, s: State): Step {
  const st = empty(), cells = s.p.flatMap((p, i) => (p >= 0 && !s.chain[i] ? [i] : [])), was = cells.map((i) => s.p[i]);
  for (let tries = 0; tries < 60; tries++) {
    const order = cells.map((_, k) => k); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    cells.forEach((c, k) => (s.p[c] = was[order[k]]));
    if (!groups(L, s.p).length && moves(L, s).length) { cells.forEach((c, k) => st.fall.push([c, cells[order[k]] % L.w, Math.floor(cells[order[k]] / L.w)])); st.after = [...s.p]; return st; }
  }
  // Very crowded boards: new colours where needed.
  cells.forEach((c) => { s.p[c] = L.colours[Math.floor(rand(s) * L.colours.length)]; st.made.push([c, s.p[c]]); });
  st.after = [...s.p]; return st;
}

/** How good a move looks: goals reached most, then special gems made and gems cleared. */
export function value(L: Level, s: State, a: number, b: number) {
  const [t, steps] = play(L, s, a, b); let v = 0;
  s.need.forEach((n, k) => { if (n > 0) v += (n - Math.max(0, t.need[k])) * 10; });
  for (const st of steps) v += st.gone.length + st.made.reduce((x, [, p]) => x + kind(p) * 6, 0) + st.boxes.length * 4;
  return v + (won(t) ? 1000 : 0);
}
/** The best-looking move, or null. Tapping a lone special counts as a move with b = -1. */
export function best(L: Level, s: State): [number, number] | null {
  let top: [number, number] | null = null, v = -1;
  for (const [a, b] of moves(L, s)) { const x = value(L, s, a, b); if (x > v) { v = x; top = [a, b]; } }
  return top;
}

/** The hammer: smashes one cell without using a move. */
export function smash(L: Level, s0: State, i: number): [State, Step[]] {
  const s = clone(s0), st = empty(); blowUp(L, s, st, [[i, 0]]); fall(L, s, st); const steps = [st];
  for (let k = 0; k < 40; k++) { const t = settle(L, s); if (!t) break; steps.push(t); }
  if (!won(s) && !moves(L, s).length) steps.push(reshuffle(L, s));
  return [s, steps];
}
/** A level won with moves to spare: each spare move turns a gem into a rocket that goes off. */
export function finale(L: Level, s0: State): [State, Step[]] {
  const s = clone(s0), steps: Step[] = [];
  for (let m = Math.min(s.moves, 12); m > 0 && steps.length < 40; m--) {
    const cells = s.p.flatMap((p, i) => (kind(p) === PLAIN && !s.chain[i] ? [i] : [])); if (!cells.length) break;
    const i = cells[Math.floor(rand(s) * cells.length)], st = empty(); s.p[i] = make(colour(s.p[i]), rand(s) < 0.5 ? ROW : COL); st.made.push([i, s.p[i]]);
    blowUp(L, s, st, [[i, 0.25]]); fall(L, s, st); steps.push(st); s.moves--;
    for (let k = 0; k < 10; k++) { const t = settle(L, s); if (!t) break; steps.push(t); }
  }
  s.moves = 0;
  return [s, steps];
}

/** Boosters used during a level: they cost no move. */
export type Booster = "hammer" | "arrow" | "cannon" | "shuffle";
export function boost(L: Level, s0: State, b: Booster, i: number): [State, Step[]] {
  if (b === "shuffle") { const s = clone(s0); return [s, [reshuffle(L, s)]]; }
  const s = clone(s0), st = empty(), x = i % L.w, y = Math.floor(i / L.w), start: [number, number][] = [];
  if (b === "hammer") { start.push([i, 0]); st.fx.push({ k: "bomb", i, to: i, r: 0 }); }
  else if (b === "arrow") { st.fx.push({ k: "row", i, to: i, r: 0 }); for (let u = 0; u < L.w; u++) start.push([y * L.w + u, Math.abs(u - x) * 0.03]); }
  else { st.fx.push({ k: "col", i, to: i, r: 0 }); for (let v = 0; v < L.h; v++) start.push([v * L.w + x, Math.abs(v - y) * 0.03]); }
  blowUp(L, s, st, start); fall(L, s, st); const steps = [st];
  for (let k = 0; k < 40; k++) { const t = settle(L, s); if (!t) break; steps.push(t); }
  if (!won(s) && !moves(L, s).length) steps.push(reshuffle(L, s));
  return [s, steps];
}
/** Boosters chosen before a level: special pieces placed on the board at the start. */
export type Starter = "rocket" | "bomb" | "orb";
export function starters(L: Level, s0: State, list: Starter[]): [State, [number, number][]] {
  const s = clone(s0), out: [number, number][] = [];
  for (const b of list) {
    const cells = s.p.flatMap((p, i) => (kind(p) === PLAIN && !s.chain[i] && !out.some((o) => o[0] === i) ? [i] : [])); if (!cells.length) break;
    const i = cells[Math.floor(rand(s) * cells.length)], c = colour(s.p[i]);
    s.p[i] = b === "rocket" ? make(c, rand(s) < 0.5 ? ROW : COL) : b === "bomb" ? make(c, BOMB) : make(7, PRISM); out.push([i, s.p[i]]);
  }
  return [s, out];
}

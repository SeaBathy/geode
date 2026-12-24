// Queen Match rules: pure data, no drawing, so check.mjs can play them in Node. Only the level plans are imported.
// Grown from Gem Manor's rules (our own code). A cell holds a gem (colour + 8 * kind), or one of the negative codes below.
import { plan } from "./levels";

export const EMPTY = -1, VOID = -2, BOX = -3, VASE = -4, CLAM = -5, VINE = -6, DROP = -7;
export const PLAIN = 0, ROW = 1, COL = 2, BOMB = 3, DART = 4, PRISM = 5;
/** Goals: gem colours 0-5, then hat boxes, ink, ribbons, carpet, vases, pearls, vines and trolleys. */
export const BOXES = 6, LAWN = 7, CHAINS = 8, GRASS = 9, VASES = 10, PEARLS = 11, VINES = 12, DROPS = 13, GOALS = 14;
/** State.clam and Level.clams: no clam, shut, open. */
export const SHUT = 1, OPEN = 2;
export const kind = (p: number) => (p < 0 ? -1 : p >> 3), colour = (p: number) => (p < 0 || p >> 3 === PRISM ? -1 : p & 7);
export const isGem = (p: number) => p >= 0;
/** Gems and trolleys fall, slide and can be swapped; everything else stays put. */
export const movable = (p: number) => p >= 0 || p === DROP;
/** Things that stay put until they are hit from beside or by a special. */
export const isBlocker = (p: number) => p <= BOX && p >= VINE;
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
  /** Hits each vase needs (2 at the start). */
  vases?: number[];
  /** 0, SHUT or OPEN. */
  clams?: number[];
  vines?: number[];
  /** Where trolleys start. */
  drops?: number[];
  /** Tide levels: the water starts here (0-1), rises this much after each move, and each thing cleared pushes it back. */
  tide?: { start: number; rise: number; push: number };
  goals: [what: number, n: number][];
  /** Move limit; NO_LIMIT in tide levels. */
  moves: number;
  /** A tougher level, every tenth. */
  hard: boolean;
}
export const NO_LIMIT = 999;
export interface State {
  p: number[]; box: number[]; lawn: number[]; chain: number[]; grass: number[];
  /** Hits left. */ vase?: number[]; /** 0, SHUT or OPEN. */ clam?: number[]; /** 1 where p is VINE. */ vine?: number[]; /** 1 where p is DROP. */ drop?: number[];
  /** Height of the water, 0-1; only in tide levels. */ tide?: number;
  /** What is still wanted, by goal. */ need: number[]; moves: number; seed: number;
}
type Full = State & { vase: number[]; clam: number[]; vine: number[]; drop: number[] };

export function clone(s: State): Full {
  const none = () => Array(s.p.length).fill(0) as number[];
  const t: Full = { p: [...s.p], box: [...s.box], lawn: [...s.lawn], chain: [...s.chain], grass: [...s.grass], vase: s.vase ? [...s.vase] : none(), clam: s.clam ? [...s.clam] : none(), vine: s.vine ? [...s.vine] : none(), drop: s.drop ? [...s.drop] : none(), need: [...s.need], moves: s.moves, seed: s.seed };
  if (s.tide !== undefined) t.tide = s.tide; return t;
}
/** The state carries its own generator, so an undone or reloaded move falls out the same way again. */
function rand(s: State) { s.seed = (s.seed + 0x9e3779b9) | 0; let t = s.seed ^ (s.seed >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }
export const won = (s: State) => s.need.every((n) => n <= 0);
/** Out of moves, or the water has reached the queen. */
export const lost = (L: Level, s: State) => !won(s) && (L.tide ? (s.tide ?? 0) >= 1 : s.moves <= 0);
export const near = (L: Level, a: number, b: number) => Math.abs((a % L.w) - (b % L.w)) + Math.abs(Math.floor(a / L.w) - Math.floor(b / L.w)) === 1;
/** The lowest cell of its column, where a trolley leaves the board. */
export function isExit(L: Level, i: number) { if (!L.cells[i]) return false; for (let j = i + L.w; j < L.cells.length; j += L.w) if (L.cells[j]) return false; return true; }
/** Whether the hammer would do anything here (not on a hole, a trolley or a shut clam). */
export const canHit = (s: State, i: number) => isGem(s.p[i]) || (isBlocker(s.p[i]) && (s.p[i] !== CLAM || s.clam?.[i] === OPEN));
const less = (s: State, goal: number, n = 1) => { if (goal >= 0) s.need[goal] = Math.max(0, s.need[goal] - n); };

// ---- making levels --------------------------------------------------------------------------

/** What each letter of a plan puts in its cell. */
const INK = "iXbdu", HATS: Record<string, number> = { 1: 1, 2: 2, 3: 3, b: 1, d: 2 };
/** Level n: its plan from levels.ts, with moves from data.ts (measured by check.mjs). A level's board is fixed; only the deal varies. */
export function level(n: number, _random: () => number, table: number[]): Level {
  const P = plan(n), all = P.map, at = (f: (c: string) => number) => all.map(f), T = table[P.entry - 1] ?? 30;
  const L: Level = {
    w: P.w, h: all.length / P.w, cells: at((c) => (c === "_" ? 0 : 1)), colours: P.colours,
    boxes: at((c) => HATS[c] ?? 0), lawn: at((c) => (INK.includes(c) ? 1 : 0)), chains: at((c) => (c === "x" || c === "X" ? 1 : 0)), grass: at((c) => (c === "g" ? 1 : 0)),
    vases: at((c) => (c === "v" || c === "u" ? 2 : 0)), clams: at((c) => (c === "c" ? SHUT : c === "o" ? OPEN : 0)), vines: at((c) => (c === "w" ? 1 : 0)), drops: at((c) => (c === "t" ? 1 : 0)),
    goals: [], moves: T, hard: n % 10 === 0,
  };
  const sum = (a: number[]) => a.filter(Boolean).length;
  const every: Record<number, number> = { [BOXES]: sum(L.boxes), [LAWN]: sum(L.lawn), [CHAINS]: sum(L.chains), [GRASS]: all.filter((c) => ".tixX".includes(c)).length, [VASES]: sum(L.vases!), [PEARLS]: sum(L.clams!), [VINES]: sum(L.vines!), [DROPS]: sum(L.drops!) };
  L.goals = P.goals.map(([g, k]) => [g, g < BOXES ? k : k ? Math.min(k, every[g]) : every[g]]);
  // The table's number is then how many average moves it takes for the water to come up.
  if (P.tide) { L.tide = { start: 0.3, rise: 1.4 / T, push: 0.7 / (T * 11) }; L.moves = NO_LIMIT; }
  return L;
}

/** What is still wanted, by goal. */
export function needOf(L: Level) { const n = Array(GOALS).fill(0); for (const [k, v] of L.goals) n[k] = v; return n; }
export function deal(L: Level, random: () => number): State {
  const no = L.cells.map(() => 0);
  const s: Full = { p: [], box: [...L.boxes], lawn: [...L.lawn], chain: [...L.chains], grass: [...L.grass], vase: [...(L.vases ?? no)], clam: [...(L.clams ?? no)], vine: [...(L.vines ?? no)], drop: [...(L.drops ?? no)], need: needOf(L), moves: L.moves, seed: Math.floor(random() * 2 ** 31) };
  if (L.tide) s.tide = L.tide.start;
  do {
    s.p = L.cells.map((c, i) => (!c ? VOID : s.box[i] ? BOX : s.vase[i] ? VASE : s.clam[i] ? CLAM : s.vine[i] ? VINE : s.drop[i] ? DROP : EMPTY));
    for (let i = 0; i < s.p.length; i++) if (s.p[i] === EMPTY) do s.p[i] = L.colours[Math.floor(random() * L.colours.length)]; while (joins(L, s.p, i));
  } while (moves(L, s).length < 3);
  return s;
}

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

/** Whether the gem at i is part of a match: the same answer as groups(), for one cell and much faster. */
function joins(L: Level, p: number[], i: number) {
  const { w, h } = L, c = colour(p[i]); if (c < 0) return false;
  const x = i % w, y = (i - x) / w, same = (u: number, v: number) => u >= 0 && u < w && v >= 0 && v < h && colour(p[v * w + u]) === c;
  const l = same(x - 1, y), r = same(x + 1, y), u = same(x, y - 1), d = same(x, y + 1);
  if ((l && r) || (l && same(x - 2, y)) || (r && same(x + 2, y)) || (u && d) || (u && same(x, y - 2)) || (d && same(x, y + 2))) return true;
  return (l && u && same(x - 1, y - 1)) || (r && u && same(x + 1, y - 1)) || (l && d && same(x - 1, y + 1)) || (r && d && same(x + 1, y + 1));
}

/** Something to show: a line, a blast, a dart's flight or a colour wipe. */
export interface Fx { k: "row" | "col" | "bomb" | "dart" | "prism"; i: number; to: number; r: number }
/** One step of a move. In order: `turned` change kind, everything in `gone` and the blocker lists goes, trolleys leave, `made` appear, then all falls. */
export interface Step {
  gone: [cell: number, was: number, delay: number][];
  /** Specials that are on the board once the blast is over. */
  made: [cell: number, p: number][];
  boxes: [cell: number, left: number][]; lawn: number[]; chains: number[]; grass: number[]; fx: Fx[];
  /** Where each gem that moved came from. A row above the column's first cell means a new gem. Trolleys are in `drops`. */
  fall: [cell: number, fromX: number, fromY: number][];
  /** The board once it has fallen. */
  after: number[];
  /** Gems that change into a special just before the blast (mirror orb with a special, and the finale). */
  turned?: [cell: number, p: number][];
  vases?: [cell: number, left: number][];
  /** 1 opens, 0 shuts, -1 its pearl is taken and the clam goes. */
  clams?: [cell: number, open: number][];
  vines?: { cut: number[]; grown: number[] };
  /** Trolleys: to = -1 leaves the board (before the fall), otherwise rolls with the fall. */
  drops?: [from: number, to: number][];
  /** Height of the water after this step (tide levels only). */
  tide?: number;
  /** What is still wanted after this step, by goal. */
  need?: number[];
}
type Whole = Step & Required<Pick<Step, "turned" | "vases" | "clams" | "vines" | "drops">>;

type Hit = [cell: number, delay: number, grass?: boolean];
interface Extra { /** Cells whose gem stays, to become a special. */ keep?: Set<number>; /** Specials that go without going off by themselves: their pair does something bigger. */ spent?: Set<number>; /** A special of this kind goes off here, whatever the cell holds. */ fire?: [cell: number, kind: number, delay: number, grass: boolean][] }
/** Clears cells, sets off special gems in them, knocks blockers. Fills `st`. */
function blowUp(L: Level, s: Full, st: Whole, start: Hit[], { keep = new Set(), spent = new Set(), fire = [] }: Extra = {}) {
  const { w, h } = L, when = new Map<number, number>(), knocked = new Set<number>(), freed = new Set<number>(), green = new Set<number>(), queue: [number, boolean][] = [];
  const hit = (i: number, t: number, g = false) => {
    if (i < 0 || i >= w * h) return;
    if (isBlocker(s.p[i])) { if (s.p[i] !== CLAM || s.clam[i] === OPEN) knocked.add(i); return; }
    if (s.p[i] < 0) return;
    if (g) green.add(i);
    // A chain breaks first; the gem it held stays.
    if (s.chain[i]) { freed.add(i); return; }
    if (keep.has(i)) return; const o = when.get(i); if (o === undefined) queue.push([i, g]); if (o === undefined || t < o) when.set(i, t);
  };
  const setOff = (i: number, k: number, t: number, g: boolean) => {
    const x = i % w, y = Math.floor(i / w);
    if (k === ROW) { st.fx.push({ k: "row", i, to: i, r: 0 }); for (let u = 0; u < w; u++) hit(y * w + u, t + Math.abs(u - x) * 0.03, g); }
    else if (k === COL) { st.fx.push({ k: "col", i, to: i, r: 0 }); for (let v = 0; v < h; v++) hit(v * w + x, t + Math.abs(v - y) * 0.03, g); }
    else if (k === BOMB) { st.fx.push({ k: "bomb", i, to: i, r: 2 }); area(L, i, 2, (j, d) => hit(j, t + d * 0.05, g)); }
    else if (k === DART) { st.fx.push({ k: "dart", i, to: i, r: 0 }); for (const j of beside(L, i)) hit(j, t + 0.05, g); const to = target(L, s, new Set([...when.keys(), ...knocked])); if (to >= 0) { st.fx.push({ k: "dart", i, to, r: 1 }); hit(to, t + 0.45, g); } }
    else if (k === PRISM) { const c = most(L, s); st.fx.push({ k: "prism", i, to: i, r: c }); s.p.forEach((o, j) => { if (colour(o) === c) hit(j, t + 0.2 + Math.hypot((j % w) - x, Math.floor(j / w) - y) * 0.03, g); }); }
  };
  for (const [i, t, g] of start) hit(i, t, g ?? !!s.grass[i]);
  for (const [i, k, t, g] of fire) setOff(i, k, t, g);
  // Special gems that go off set off what is around them, in turn. Those set off on grass spread it.
  for (let q = 0; q < queue.length; q++) { const [i, g] = queue[q]; if (kind(s.p[i]) > PLAIN && !spent.has(i)) setOff(i, kind(s.p[i]), when.get(i)!, g); }
  const mop = (i: number) => { if (s.lawn[i]) { s.lawn[i] = 0; st.lawn.push(i); less(s, LAWN); } };
  for (const i of freed) { s.chain[i] = 0; st.chains.push(i); less(s, CHAINS); }
  for (const i of green) if (!s.grass[i]) { s.grass[i] = 1; st.grass.push(i); less(s, GRASS); }
  for (const [i, t] of when) { st.gone.push([i, s.p[i], t]); less(s, colour(s.p[i])); mop(i); s.p[i] = EMPTY; }
  for (const i of knocked) {
    const p = s.p[i];
    if (p === BOX) { st.boxes.push([i, --s.box[i]]); if (s.box[i]) continue; less(s, BOXES); }
    else if (p === VASE) { st.vases.push([i, --s.vase[i]]); if (s.vase[i]) continue; less(s, VASES); }
    else if (p === CLAM) { s.clam[i] = 0; st.clams.push([i, -1]); less(s, PEARLS); }
    else { s.vine[i] = 0; st.vines.cut.push(i); less(s, VINES); }
    s.p[i] = EMPTY; mop(i);
  }
  if (L.tide) s.tide = Math.max(0, s.tide! - L.tide.push * (st.gone.length + st.boxes.length + st.vases.length + st.clams.length + st.vines.cut.length));
}
function beside(L: Level, i: number) { const x = i % L.w, n = L.w * L.h, out: number[] = []; if (x) out.push(i - 1); if (x < L.w - 1) out.push(i + 1); if (i >= L.w) out.push(i - L.w); if (i + L.w < n) out.push(i + L.w); return out; }
function area(L: Level, i: number, r: number, f: (j: number, d: number) => void) { const x = i % L.w, y = Math.floor(i / L.w); for (let v = y - r; v <= y + r; v++) for (let u = x - r; u <= x + r; u++) if (u >= 0 && u < L.w && v >= 0 && v < L.h) f(v * L.w + u, Math.max(Math.abs(u - x), Math.abs(v - y))); }
/** The colour there is most of. */
function most(L: Level, s: State) { const n = new Map<number, number>(); for (const p of s.p) { const c = colour(p); if (c >= 0) n.set(c, (n.get(c) ?? 0) + 1); } let best = L.colours[0], m = -1; for (const [c, k] of n) if (k > m) { m = k; best = c; } return best; }
/** Where a dove flies: something the goals need (or that holds up a trolley), else a gem of a wanted colour, else anywhere. */
export function target(L: Level, s: State, skip = new Set<number>()) {
  const { need } = s, under = new Set<number>();
  if (need[DROPS] > 0) s.p.forEach((p, i) => { if (p === DROP) for (let j = i + L.w; j < s.p.length; j += L.w) under.add(j); });
  const want = (g: number, v: number) => (need[g] > 0 ? v : 0);
  const score = (i: number) => {
    const p = s.p[i]; if (!canHit(s, i)) return -1;
    const v = (under.has(i) ? 45 : 0) + (s.lawn[i] ? want(LAWN, 60) : 0);
    if (p === BOX) return 20 + v + want(BOXES, 60); if (p === VASE) return 20 + v + want(VASES, 60); if (p === CLAM) return 20 + v + want(PEARLS, 75); if (p === VINE) return 25 + v + want(VINES, 60);
    return v + (s.chain[i] ? 10 + want(CHAINS, 60) : 0) + (s.grass[i] ? 0 : want(GRASS, 15)) + (colour(p) >= 0 ? want(colour(p), 40) : 0);
  };
  let best = -1, b = 0;
  for (let i = 0; i < s.p.length; i++) { if (skip.has(i)) continue; const v = score(i); if (v < 0) continue; const r = v + rand(s) * 10; if (r > b) { b = r; best = i; } }
  return best;
}

/** Lets gems and trolleys fall into gaps (straight through holes in the board, and sliding round blockers), and drops new gems in from the top. */
function fall(L: Level, s: Full, st: Whole) {
  const { w, h } = L, from: [number, number][] = s.p.map((_, i) => [i % w, Math.floor(i / w)]), born = Array(w).fill(0), tops = Array.from({ length: w }, (_, x) => firstRow(L, x));
  const loose = (i: number) => movable(s.p[i]) && !s.chain[i];
  const move = (a: number, b: number) => { s.p[b] = s.p[a]; s.p[a] = EMPTY; from[b] = from[a]; };
  for (let guard = 0; guard < 2000; guard++) {
    let moved = false;
    // Straight down first, everywhere.
    for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (s.p[i] !== EMPTY) continue;
      const top = tops[x]; let k = y - 1; while (k >= top && (s.p[k * w + x] === EMPTY || s.p[k * w + x] === VOID)) k--;
      if (k < top) { s.p[i] = fresh(L, s, i); from[i] = [x, top - 1 - born[x]++]; moved = true; }
      else if (loose(k * w + x)) { move(k * w + x, i); moved = true; }
    }
    if (moved) continue;
    // Then one slide from beside a blocker.
    for (let y = h - 1; y > 0 && !moved; y--) for (let x = 0; x < w && !moved; x++) {
      if (s.p[y * w + x] !== EMPTY) continue;
      for (const u of [x - 1, x + 1]) if (u >= 0 && u < w && loose((y - 1) * w + u)) { move((y - 1) * w + u, y * w + x); moved = true; break; }
    }
    if (!moved) break;
  }
  from.forEach(([fx, fy], i) => { if (!movable(s.p[i]) || (fx === i % w && fy === Math.floor(i / w))) return; if (s.p[i] === DROP) st.drops.push([fy * w + fx, i]); else st.fall.push([i, fx, fy]); });
  close(s, st);
}
/** Notes how things stand at the end of a step. */
function close(s: Full, st: Whole) { s.p.forEach((p, i) => { s.drop[i] = p === DROP ? 1 : 0; }); st.after = [...s.p]; st.need = [...s.need]; if (s.tide !== undefined) st.tide = s.tide; }
/** A new gem. Mostly one that makes no match where it lands, so a move doesn't set off endless chains by luck. */
function fresh(L: Level, s: State, i: number) {
  let p = 0;
  for (let k = 0; k < 4; k++) { p = L.colours[Math.floor(rand(s) * L.colours.length)]; s.p[i] = p; if (!joins(L, s.p, i) || rand(s) < 0.25) break; }
  return p;
}
function firstRow(L: Level, x: number) { for (let y = 0; y < L.h; y++) if (L.cells[y * L.w + x]) return y; return L.h; }
const empty = (): Whole => ({ gone: [], made: [], boxes: [], lawn: [], chains: [], grass: [], fx: [], fall: [], after: [], turned: [], vases: [], clams: [], vines: { cut: [], grown: [] }, drops: [] });

/** Clears every match on the board, making special gems, and lets trolleys at the bottom leave. Nothing falls yet. Null if there was nothing. */
function match(L: Level, s: Full, prefer: number[] = []): Whole | null {
  const gs = groups(L, s.p), out = s.p.flatMap((p, i) => (p === DROP && isExit(L, i) ? [i] : [])); if (!gs.length && !out.length) return null;
  const st = empty(), start: Hit[] = [], keep = new Set<number>(), made: [number, number][] = [];
  for (const g of gs) {
    if (g.makes !== PLAIN) {
      const free = g.cells.filter((i) => !s.chain[i]).sort((a, b) => b - a), at = free.find((i) => prefer.includes(i)) ?? free[Math.floor(free.length / 2)];
      // A gem that was special already goes off first, and the new one takes its place.
      if (at !== undefined) { if (kind(s.p[at]) === PLAIN) keep.add(at); made.push([at, g.makes === PRISM ? make(7, PRISM) : make(g.c, g.makes)]); }
    }
    const green = g.cells.some((i) => s.grass[i]);
    for (const i of g.cells) { start.push([i, 0, green]); for (const j of beside(L, i)) if (isBlocker(s.p[j])) start.push([j, 0.02]); }
  }
  blowUp(L, s, st, start, { keep });
  for (const i of out) { s.p[i] = EMPTY; st.drops.push([i, -1]); less(s, DROPS); }
  for (const [at, p] of made) { if (keep.has(at)) { less(s, colour(s.p[at])); if (s.lawn[at]) { s.lawn[at] = 0; st.lawn.push(at); less(s, LAWN); } } s.p[at] = p; st.made.push([at, p]); }
  return st;
}
/** Matches and falls until all is still. */
function settle(L: Level, s: Full, steps: Step[], prefer?: number[], most = 80) { for (let k = 0; k < most; k++) { const st = match(L, s, k ? [] : prefer); if (!st) return; fall(L, s, st); steps.push(st); } }

/** Can these two swap? Neighbours, neither tied down, and either one is special or they make a match. A trolley can be swapped too. */
export function legal(L: Level, p: number[], a: number, b: number, chain?: number[]) {
  if (!movable(p[a]) || !movable(p[b]) || !near(L, a, b) || chain?.[a] || chain?.[b]) return false;
  if (kind(p[a]) > PLAIN || kind(p[b]) > PLAIN) return true;
  if (p[a] === p[b]) return false;
  [p[a], p[b]] = [p[b], p[a]]; const ok = joins(L, p, a) || joins(L, p, b); [p[a], p[b]] = [p[b], p[a]];
  return ok;
}
/** Can the special at i be set off by a tap? */
export const canTap = (s: State, i: number) => kind(s.p[i]) > PLAIN && !s.chain[i];
export function moves(L: Level, s: State) {
  const out: [number, number][] = [];
  for (let i = 0; i < s.p.length; i++) { if (!movable(s.p[i])) continue; if ((i + 1) % L.w && legal(L, s.p, i, i + 1, s.chain)) out.push([i, i + 1]); if (i + L.w < s.p.length && legal(L, s.p, i, i + L.w, s.chain)) out.push([i, i + L.w]); }
  return out;
}

/** The swap and its first blast, before anything falls. */
function first(L: Level, s: Full, a: number, b: number): Whole | null {
  if (b >= 0) [s.p[a], s.p[b]] = [s.p[b], s.p[a]];
  const at = b >= 0 ? b : a, other = b >= 0 ? a : -1, ka = kind(s.p[at]), kb = other >= 0 ? kind(s.p[other]) : -1;
  if (ka <= PLAIN && kb <= PLAIN) return match(L, s, [at, other]);
  // Special gems swapped, or tapped, go off at once, and two together make something bigger.
  const st = empty(), start: Hit[] = [], ax = at % L.w, ay = Math.floor(at / L.w), g = !!s.grass[at] || (other >= 0 && !!s.grass[other]), far = (j: number) => Math.hypot((j % L.w) - ax, Math.floor(j / L.w) - ay);
  const prism = ka === PRISM ? at : kb === PRISM ? other : -1;
  if (prism >= 0) {
    const o = prism === at ? other : at, po = o >= 0 ? s.p[o] : EMPTY, ko = kind(po);
    // Two orbs clear the whole board.
    if (ko === PRISM) { st.fx.push({ k: "prism", i: prism, to: o, r: -1 }); s.p.forEach((q, j) => { if (q >= 0 || isBlocker(q)) start.push([j, 0.15 + far(j) * 0.04, g]); }); blowUp(L, s, st, start, { spent: new Set([at, other]) }); return st; }
    const c = colour(po) >= 0 ? colour(po) : most(L, s); st.fx.push({ k: "prism", i: prism, to: o >= 0 ? o : prism, r: c }); start.push([prism, 0, g]);
    // An orb with a special gem turns every gem of that colour into one like it, and all go off.
    s.p.forEach((q, j) => { if (colour(q) !== c) return; if (ko > PLAIN && kind(q) === PLAIN) { s.p[j] = make(c, ko <= COL ? (rand(s) < 0.5 ? ROW : COL) : ko); st.turned.push([j, s.p[j]]); } start.push([j, 0.25 + far(j) * 0.035, g]); });
    blowUp(L, s, st, start, { spent: new Set([prism]) }); return st;
  }
  if (ka <= PLAIN || kb <= PLAIN) { blowUp(L, s, st, [[ka > PLAIN ? at : other, 0]]); return st; }
  const big = Math.max(ka, kb), small = Math.min(ka, kb), spent = new Set([at, other]), fire: Extra["fire"] = []; start.push([at, 0, g], [other, 0, g]);
  const lines = (r: number) => { st.fx.push({ k: "row", i: at, to: at, r }, { k: "col", i: at, to: at, r }); for (let d = -r; d <= r; d++) { if (ay + d >= 0 && ay + d < L.h) for (let u = 0; u < L.w; u++) start.push([(ay + d) * L.w + u, 0.02 + Math.abs(u - ax) * 0.03, g]); if (ax + d >= 0 && ax + d < L.w) for (let v = 0; v < L.h; v++) start.push([v * L.w + ax + d, 0.02 + Math.abs(v - ay) * 0.03, g]); } };
  // Lances: a cross. Lance and firework box: a cross three wide. Two boxes: a huge blast.
  if (big <= COL) lines(0);
  else if (big === BOMB && small <= COL) lines(1);
  else if (big === BOMB) { st.fx.push({ k: "bomb", i: at, to: at, r: 4 }); area(L, at, 4, (j, d) => start.push([j, 0.02 + d * 0.05, g])); }
  else {
    // Two doves send out three. A dove with another special carries it to its target, where it goes off.
    st.fx.push({ k: "dart", i: at, to: at, r: 0 }); for (const j of beside(L, at)) start.push([j, 0.05, g]);
    const taken = new Set([at, other, ...beside(L, at)]);
    for (let k = 0; k < (small === DART ? 3 : 1); k++) { const to = target(L, s, taken); if (to < 0) break; taken.add(to); st.fx.push({ k: "dart", i: at, to, r: 1 }); start.push([to, 0.45 + k * 0.08, g]); if (small !== DART) fire.push([to, small, 0.45, g]); }
  }
  blowUp(L, s, st, start, { spent, fire }); return st;
}

/** Swaps a and b (or with b = -1, sets off the special gem at a) and plays out everything that follows. A move that isn't allowed changes nothing. */
export function play(L: Level, s0: State, a: number, b: number): [State, Step[]] {
  const s = clone(s0), steps: Step[] = [];
  if (b >= 0 ? !legal(L, s.p, a, b, s.chain) : !canTap(s, a)) return [s, steps];
  if (!L.tide) s.moves--;
  const st = first(L, s, a, b); if (st) { fall(L, s, st); steps.push(st); }
  settle(L, s, steps);
  if (!won(s)) { const t = turnEnd(L, s, steps.some((q) => q.vines!.cut.length)); if (t) steps.push(t); unstick(L, s, steps); }
  return [s, steps];
}
/** After a move: clams open or shut, vines grow if none was cut, and the water rises. */
function turnEnd(L: Level, s: Full, cut: boolean): Step | null {
  const st = empty(); let any = false;
  s.p.forEach((p, i) => { if (p === CLAM) { s.clam[i] = s.clam[i] === OPEN ? SHUT : OPEN; st.clams.push([i, s.clam[i] === OPEN ? 1 : 0]); any = true; } });
  const vines = s.p.flatMap((p, i) => (p === VINE ? [i] : [])), most = (L.vines ?? []).filter(Boolean).length + 6;
  if (vines.length && !cut && vines.length < most) {
    const spots = [...new Set(vines.flatMap((i) => beside(L, i)))].filter((i) => kind(s.p[i]) === PLAIN && !s.chain[i]);
    if (spots.length) { const i = spots[Math.floor(rand(s) * spots.length)]; s.p[i] = VINE; s.vine[i] = 1; st.vines.grown.push(i); any = true; }
  }
  if (L.tide) { s.tide = Math.min(1, s.tide! + L.tide.rise); any = true; }
  if (!any) return null; close(s, st); return st;
}
function unstick(L: Level, s: Full, steps: Step[]) { if (!won(s) && !moves(L, s).length) steps.push(reshuffle(L, s)); }
/** No move left: the gems are mixed until there is one. Shown as one step where everything moves. */
export function reshuffle(L: Level, s1: State): Step {
  const s = s1 as Full, st = empty(), cells = s.p.flatMap((p, i) => (p >= 0 && !s.chain[i] ? [i] : [])), was = cells.map((i) => s.p[i]);
  // Laid out one by one, each gem where it makes no match; a try that gets stuck starts over.
  for (let tries = 0; tries < 60; tries++) {
    const pool = cells.map((_, k) => k), order: number[] = []; for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    cells.forEach((c) => { s.p[c] = EMPTY; });
    for (const c of cells) { const at = pool.findIndex((k) => { s.p[c] = was[k]; return !joins(L, s.p, c); }); if (at < 0) break; order.push(pool[at]); pool.splice(at, 1); }
    if (order.length === cells.length && moves(L, s).length) { cells.forEach((c, k) => st.fall.push([c, cells[order[k]] % L.w, Math.floor(cells[order[k]] / L.w)])); close(s, st); return st; }
  }
  // Very crowded boards: new colours, and at worst a mirror orb.
  for (let tries = 0; tries < 60; tries++) {
    cells.forEach((c, k) => { s.p[c] = kind(was[k]) === PLAIN ? EMPTY : was[k]; });
    cells.forEach((c) => { if (s.p[c] !== EMPTY) return; const start = Math.floor(rand(s) * L.colours.length); for (let n = 0; n < L.colours.length; n++) { s.p[c] = L.colours[(start + n) % L.colours.length]; if (!joins(L, s.p, c)) break; } });
    if (!groups(L, s.p).length && moves(L, s).length) break;
  }
  if (!moves(L, s).length && cells.length) s.p[cells[0]] = make(7, PRISM);
  cells.forEach((c, k) => { if (s.p[c] !== was[k]) st.made.push([c, s.p[c]]); });
  close(s, st); return st;
}

/** Goals reached count most, then blockers worn down and trolleys cleared a way, then specials made and gems cleared. */
function score(L: Level, s: State, t: State, steps: Step[]) {
  let v = won(t) ? 1000 : 0; const under = new Set<number>();
  s.need.forEach((n, k) => { if (n > 0) v += (n - Math.max(0, t.need[k])) * 10; });
  if (s.need[DROPS] > 0) s.p.forEach((p, i) => { if (p === DROP) for (let j = i + L.w; j < s.p.length; j += L.w) under.add(j); });
  for (const st of steps) {
    v += st.gone.length + st.made.reduce((x, [, p]) => x + kind(p) * 6, 0) + (st.boxes.length + st.vases!.length + st.vines!.cut.length + st.chains.length) * 4;
    if (under.size) { for (const [i] of st.gone) if (under.has(i)) v += 6; for (const [i] of [...st.boxes, ...st.vases!]) if (under.has(i)) v += 6; }
  }
  return v;
}
/** How good a move looks, played right through. */
export function value(L: Level, s: State, a: number, b: number) { const [t, steps] = play(L, s, a, b); return score(L, s, t, steps); }
/** How good a move looks to a player, who can't know what will fall: the first blast only. */
export function glance(L: Level, s: State, a: number, b: number) { const t = clone(s), st = first(L, t, a, b); return st ? score(L, s, t, [st]) : 0; }
const taps = (s: State) => s.p.flatMap((_, i): [number, number][] => (canTap(s, i) ? [[i, -1]] : []));
/** The best-looking move, or null. Tapping a lone special counts as a move with b = -1. */
export function best(L: Level, s: State): [number, number] | null {
  let top: [number, number] | null = null, v = -1;
  for (const [a, b] of [...moves(L, s), ...taps(s)]) { const x = value(L, s, a, b); if (x > v) { v = x; top = [a, b]; } }
  return top;
}

/** Plays out a blast that costs no move: no turn passes, so clams, vines and the water stay as they are. */
function free(L: Level, s: Full, st: Whole, start: Hit[]): [State, Step[]] { blowUp(L, s, st, start); fall(L, s, st); const steps: Step[] = [st]; settle(L, s, steps); unstick(L, s, steps); return [s, steps]; }
/** The hammer: smashes one cell without using a move. No steps come back if there is nothing to hit there. */
export function smash(L: Level, s0: State, i: number): [State, Step[]] { const s = clone(s0); return canHit(s, i) ? free(L, s, empty(), [[i, 0]]) : [s, []]; }
/** A level won with moves to spare: each spare move turns a gem into a lance that goes off, then every special left goes off. A low tide counts as spare moves. */
export function finale(L: Level, s0: State): [State, Step[]] {
  const s = clone(s0), steps: Step[] = [];
  for (let m = L.tide ? Math.round((1 - s.tide!) * 10) : Math.min(s.moves, 12); m > 0 && steps.length < 40; m--) {
    const cells = s.p.flatMap((p, i) => (kind(p) === PLAIN && !s.chain[i] ? [i] : [])); if (!cells.length) break;
    const i = cells[Math.floor(rand(s) * cells.length)], st = empty(); s.p[i] = make(colour(s.p[i]), rand(s) < 0.5 ? ROW : COL); st.turned.push([i, s.p[i]]);
    blowUp(L, s, st, [[i, 0.25]]); fall(L, s, st); steps.push(st); settle(L, s, steps, undefined, 10);
  }
  while (steps.length < 40) { const left = s.p.flatMap((_, i) => (canTap(s, i) ? [i] : [])); if (!left.length) break; const st = empty(); blowUp(L, s, st, left.map((i, k) => [i, Math.min(1, k * 0.1)])); fall(L, s, st); steps.push(st); settle(L, s, steps, undefined, 10); }
  if (!L.tide) s.moves = 0;
  return [s, steps];
}

/** Boosters used during a level: they cost no move. */
export type Booster = "hammer" | "arrow" | "cannon" | "shuffle";
export function boost(L: Level, s0: State, b: Booster, i: number): [State, Step[]] {
  const s = clone(s0), st = empty(), x = i % L.w, y = Math.floor(i / L.w), start: Hit[] = [];
  if (b === "shuffle") return [s, [reshuffle(L, s)]];
  if (b === "hammer") { if (!canHit(s, i)) return [s, []]; start.push([i, 0]); st.fx.push({ k: "bomb", i, to: i, r: 0 }); }
  else if (b === "arrow") { st.fx.push({ k: "row", i, to: i, r: 0 }); for (let u = 0; u < L.w; u++) start.push([y * L.w + u, Math.abs(u - x) * 0.03]); }
  else { st.fx.push({ k: "col", i, to: i, r: 0 }); for (let v = 0; v < L.h; v++) start.push([v * L.w + x, Math.abs(v - y) * 0.03]); }
  return free(L, s, st, start);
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

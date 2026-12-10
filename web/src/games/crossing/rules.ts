// Rules of Safe Crossing. No imports, so check.mjs can play it in Node as it is.
// Rows count upwards from 0, columns run from -4 to 4. Everything that moves is a plain function of time.

export const GRASS = 0, ROAD = 1, RIVER = 2, RAIL = 3, PADS = 4, VENTS = 5, DEN = 6, SIDE = 4;
export interface Row {
  k: number; n: number; dir: number; v: number;
  /** Traffic or logs: middles and lengths on a loop of this length. */
  loop: number; at: number[]; len: number[]; look: number;
  /** Columns from -4 to 4 that are blocked (grass, den) or can be stood on (pads). */
  cells: number[];
  /** Trains and vents: how often, and from when. */
  period: number; phase: number;
  gem: number; baby: number; gifts: number[];
}
export const BUBBLE = 0, SLOW = 1, LIGHT = 2, NONE = 99;
export type Event = { e: "hop"; forward: boolean } | { e: "stuck" | "over" | "saved" | "sink" | "train" | "float" } | { e: "row"; flow: number; bonus: number } | { e: "gem" } | { e: "baby"; n: number } | { e: "home"; n: number; points: number } | { e: "gift"; k: number } | { e: "close" } | { e: "land" };

export interface State {
  seed: number; /** World time, which a slow spell holds back, and real time. */ t: number; real: number;
  row: number; x: number; /** The hop in progress: where from, and how far along. */ fromRow: number; fromX: number; hop: number; face: number;
  /** The log or pad stood on, and since when. */ log: number; stood: number; queue: string;
  rows: Row[]; first: number; top: number; fog: number; points: number; flow: number; best: number; since: number; safe: number;
  babies: number; home: number; gems: number; bubble: 0 | 1; slow: number; light: number;
  /** What the next group of rows is, how many are left, and the columns that can be reached. */
  next: number; left: number; wasKind: number; open: number[];
  over: 0 | 1; by: string;
}
export const HOP = 16 / 120 - 1e-9, CALM = 1.15;
const all = () => Array(9).fill(1);
const plain = (n: number): Row => ({ k: GRASS, n, dir: 1, v: 0, loop: 0, at: [], len: [], look: 0, cells: Array(9).fill(0), period: 0, phase: 0, gem: NONE, baby: NONE, gifts: [] });
export function begin(seed: number): State {
  const s: State = { seed: seed >>> 0 || 1, t: 0, real: 0, row: 0, x: 0, fromRow: 0, fromX: 0, hop: 1, face: 0, log: -1, stood: 0, queue: "", rows: [], first: -6, top: 0, fog: -6, points: 0, flow: 0, best: 0, since: 0, safe: 0, babies: 0, home: 0, gems: 0, bubble: 0, slow: 0, light: 0, next: ROAD, left: 0, wasKind: GRASS, open: all(), over: 0, by: "" };
  for (let n = -6; n < 4; n++) { const r = plain(n); if (n < -1) for (let i = 0; i < 9; i++) r.cells[i] = rnd(s) < 0.35 && Math.abs(i - 4) > 1 ? 1 : 0; s.rows.push(r); }
  grow(s); return s;
}
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) >>> 0; let t = s.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const mod = (a: number, b: number) => ((a % b) + b) % b;
/** 0 at the start, 0.5 around row 90, near 1 after 300. */
export const hard = (n: number) => 1 - Math.exp(-Math.max(0, n) / 165);
/** Rows a second the mist climbs. */
export const creep = (top: number) => (top < 3 ? 0 : 0.42 + 0.95 * hard(top));
export const rowAt = (s: State, n: number): Row | undefined => s.rows[n - s.rows[0].n];
/** Middle of a car or log at world time t. */
export const spot = (r: Row, i: number, t: number) => mod(r.at[i] + r.dir * r.v * t, r.loop) - r.loop / 2;

// ---- making rows ----

function grow(s: State) { while (s.rows[s.rows.length - 1].n < s.row + 18) s.rows.push(make(s, s.rows[s.rows.length - 1].n + 1)); while (s.rows[0].n < Math.min(s.row, Math.floor(s.fog)) - 4) s.rows.shift(); }
const pick = <T,>(s: State, a: T[]) => a[Math.floor(rnd(s) * a.length)];

export const DENS = 24;
function make(s: State, n: number): Row {
  const r = plain(n), d = hard(n), near = n % DENS;
  if (near === 0) { r.k = DEN; r.cells = [1, 0, 1, 1, 0, 1, 1, 0, 1]; const g = [BUBBLE, SLOW, LIGHT].sort(() => rnd(s) - 0.5); r.gifts = g; s.open = r.cells.map((c) => 1 - c); s.left = 0; s.wasKind = GRASS; return r; }
  // Open ground before and after a den.
  if (near === DENS - 1 || near === 1) { s.left = 0; s.open = all(); s.next = -1; return r; }
  if (s.left <= 0) {
    // After anything dangerous comes a place to rest, less and less often.
    if (s.wasKind !== GRASS && rnd(s) < 0.92 - d * 0.35) { s.next = GRASS; s.left = rnd(s) < 0.6 - d * 0.4 ? 2 : 1; }
    else {
      const kinds = [ROAD, ROAD, ROAD]; if (n > 9) kinds.push(RIVER, RIVER); if (n > 18) kinds.push(RAIL); if (n > 28) kinds.push(PADS); if (n > 52) kinds.push(VENTS, VENTS); if (n > 80) kinds.push(RAIL, RIVER);
      let k = pick(s, kinds); if (k === s.wasKind) k = pick(s, kinds); s.next = k; s.left = n < 9 ? 1 : k === ROAD ? 1 + Math.floor(rnd(s) * (n < 20 ? 1.4 : 1.6 + d * 3.4)) : k === RIVER ? 1 + Math.floor(rnd(s) * (1.5 + d * 2.6)) : k === RAIL ? 1 + Math.floor(rnd(s) * (1 + d * 1.6)) : 1 + Math.floor(rnd(s) * (1.2 + d * 1.6));
    }
  }
  s.left--; r.k = s.next < 0 ? GRASS : s.next; const same = rowAt(s, n - 1)?.k === r.k, last = rowAt(s, n - 1); s.wasKind = r.k; r.dir = same && last ? (rnd(s) < 0.75 ? -last.dir : last.dir) : rnd(s) < 0.5 ? -1 : 1;
  if (last?.k === PADS && r.k !== PADS && r.k !== GRASS) s.open = all();
  if (r.k === GRASS) {
    // Blocked here and there, but whatever could be reached leads on.
    const most = last && last.k !== GRASS ? 2 : 3 + Math.round(d * 2);
    for (let i = 0; i < most; i++) { const c = Math.floor(rnd(s) * 9); r.cells[c] = 1; if (!reach(s.open, r.cells).some(Boolean) || reach(s.open, r.cells).filter(Boolean).length < 3) r.cells[c] = 0; }
    lead(s, last, r.cells, 0);
    s.open = reach(s.open, r.cells); const free = s.open.map((o, i) => (o ? i - 4 : NONE)).filter((c) => c !== NONE);
    if (rnd(s) < 0.16 && n > 4) r.baby = pick(s, free); else if (rnd(s) < 0.3) r.gem = pick(s, free);
  } else if (r.k === ROAD) {
    // Three sorts: slow and long, ordinary, and quick ones with more room between them.
    const look = n < 8 ? 1 : n < 16 ? Math.floor(rnd(s) * 2) : Math.floor(rnd(s) * 3), v = [1.35, 2.1, 3.4][look] * (0.6 + 0.4 * Math.min(1, n / 28)) * (1 + d * 0.75) * (0.88 + rnd(s) * 0.24), len = [2.3, 1.5, 1.35][look], early = Math.max(0, 1 - n / 24), gap = Math.max(1.75 + len * 0.1 + early * 1.6, v * (1.95 - d * 0.85));
    r.look = look; r.v = v; lay(s, r, len, gap, gap * (2.1 - d * 0.5)); if (rnd(s) < 0.14) r.gem = Math.floor(rnd(s) * 7) - 3;
  } else if (r.k === RIVER) {
    const v = (0.85 + rnd(s) * 0.5) * (1 + d * 0.95), len = Math.round(Math.max(2, 3.9 - d * 1.5 - rnd(s) * 0.9) * 3) / 3; r.v = v; r.look = rnd(s) < 0.5 ? 0 : 1; lay(s, r, len, 1.1 + d * 0.5, 1.9 + d * 0.7); if (last?.k === RIVER && Math.abs(last.v - v) < 0.2) r.v += 0.3; s.open = all();
  } else if (r.k === RAIL) { r.period = 6.2 - d * 2.2 + rnd(s) * 1.6; r.phase = rnd(s) * r.period; }
  else if (r.k === VENTS) { r.period = 2.5 - d * 0.5 + rnd(s) * 0.4; r.phase = rnd(s) * r.period; r.look = Math.floor(rnd(s) * 2); }
  else if (r.k === PADS) {
    // The pads keep to a line that can be followed.
    const from = last?.k === PADS ? last.cells : s.open, ok = from.map((o, i) => (o ? i : -1)).filter((i) => i >= 0), a = pick(s, ok), b = Math.min(8, Math.max(0, a + (rnd(s) < 0.5 ? -1 : 1)));
    r.cells[a] = r.cells[b] = 1; const c = Math.floor(rnd(s) * 9); if (rnd(s) < 0.8 - d * 0.4) r.cells[c] = 1; if (rnd(s) < 0.25) r.gem = b - 4; lead(s, last, r.cells, 1); s.open = reach(s.open, r.cells.map((q) => 1 - q));
  }
  return r;
}
/** Columns that can be reached in a row: in from below, then sideways. */
function reach(open: number[], cells: number[]) { const q = open.map((o, i) => (o && !cells[i] ? 1 : 0)); for (let i = 1; i < 9; i++) if (q[i - 1] && !cells[i]) q[i] = 1; for (let i = 7; i >= 0; i--) if (q[i + 1] && !cells[i]) q[i] = 1; return q; }
/** No dead ends: every stretch of ground in the row before gets a way on. */
function lead(s: State, last: Row | undefined, cells: number[], good: number) {
  if (!last || (last.k !== GRASS && last.k !== PADS)) return;
  for (let i = 0; i < 9; ) { if ((last.cells[i] ? 1 : 0) !== (last.k === PADS ? 1 : 0)) { i++; continue; } let j = i; while (j < 9 && (last.cells[j] ? 1 : 0) === (last.k === PADS ? 1 : 0)) j++; if (!cells.slice(i, j).some((c) => (c ? 1 : 0) === good)) cells[i + Math.floor(rnd(s) * (j - i))] = good; i = j; }
}
function lay(s: State, r: Row, len: number, least: number, most: number) { let x = 0; while (x < 15) { r.at.push(x + len / 2); r.len.push(len); x += len + least + rnd(s) * (most - least); } r.loop = x; const o = rnd(s) * x; r.at = r.at.map((a) => a + o); }

// ---- what is dangerous ----

export const WARN = 1.15, RUSH = 34, LONG = 15.5, PASS = (LONG + 14) / RUSH;
/** Front of the train along its way, from -7 on, or null if it is far off. */
export const front = (r: Row, t: number) => { const q = mod(t + r.phase, r.period); return q < PASS + 0.8 ? -7 + q * RUSH : r.period - q < 1 ? -7 - (r.period - q) * RUSH : null; };
/** Seconds until the next train; below 0 while it passes. */
export const train = (r: Row, t: number) => { const q = mod(t + r.phase, r.period); return q < PASS ? q - PASS : r.period - q; };
/** 0 to 1 while a vent blows, below 0 otherwise: -0.3 and up is the warning. */
export const vent = (r: Row, col: number, t: number) => { const q = mod(t + r.phase + (mod(col + r.look, 2) ? r.period / 2 : 0), r.period) / r.period; return q < 0.36 ? q / 0.36 : q - 1; };
/** The log under this spot, or -1. */
export function logAt(r: Row, x: number, t: number, slack = 0.28) { for (let i = 0; i < r.at.length; i++) if (Math.abs(spot(r, i, t) - x) < r.len[i] / 2 + slack) return i; return -1; }
const BODY = 0.24;
/** Standing in this row at x: would that be the end? */
export function deadly(r: Row, x: number, t: number, more = 0): boolean {
  if (r.k === ROAD) { for (let i = 0; i < r.at.length; i++) if (Math.abs(spot(r, i, t) - x) < r.len[i] / 2 + BODY + more) return true; return false; }
  if (r.k === RAIL) { const f = front(r, t); return f !== null && x * r.dir < f + BODY + more * 9 && x * r.dir > f - LONG - BODY; }
  if (r.k === VENTS) { const q = vent(r, Math.round(x), t); return q > 0.04 && q < 0.96 ? true : more > 0 && q > -0.05 - more * 0.15; }
  if (r.k === RIVER) return Math.abs(x) > SIDE + 0.9 || logAt(r, x, t, 0.28 - more) < 0;
  if (r.k === PADS) return !r.cells[Math.round(x) + 4];
  return false;
}
/** Where a hop this way would end, or null if something is in the way. */
export function target(s: State, way: string, row = s.row, x = s.x, t = s.t): { row: number; x: number } | null {
  const n = row + (way === "up" ? 1 : way === "down" ? -1 : 0), r = rowAt(s, n), from = rowAt(s, row); if (!r || !from) return null;
  let to = x + (way === "left" ? -1 : way === "right" ? 1 : 0);
  if (r.k === RIVER) {
    // Keeps its place on logs, pulled a little towards a safe spot on them.
    const i = logAt(r, to, t + HOP, 0.65); if (i >= 0) { const m = spot(r, i, t + HOP), h = r.len[i] / 2 - 0.4; to = Math.min(m + h, Math.max(m - h, to)); } return Math.abs(to) > SIDE + 0.8 && way !== "up" ? null : { row: n, x: to };
  }
  to = Math.round(to); if (way !== "up" && way !== "down" && Math.abs(to) > SIDE) return null; to = Math.max(-SIDE, Math.min(SIDE, to));
  if (r.k === GRASS || r.k === DEN) {
    if (!r.cells[to + 4]) return { row: n, x: to };
    // Coming off a log, the next free column will do.
    if (from.k === RIVER) { const side = x > to ? 1 : -1; for (const c of [to + side, to - side]) if (Math.abs(c) <= SIDE && !r.cells[c + 4]) return { row: n, x: c }; }
    // The doors of a den are easy to find.
    if (r.k === DEN && way === "up") { for (const c of [to - 1, to + 1]) if (Math.abs(c) <= SIDE && !r.cells[c + 4]) return { row: n, x: c }; }
    return null;
  }
  return { row: n, x: to };
}

export function move(s: State, way: string, out: Event[]) {
  if (s.over) return;
  if (s.hop < 1) { s.queue = way; return; }
  s.face = way === "left" ? -1 : way === "right" ? 1 : way === "down" ? 2 : 0;
  const to = target(s, way); if (!to) { out.push({ e: "stuck" }); return; }
  // Getting away just in time pays.
  const r = rowAt(s, s.row)!; if (r.k === ROAD && to.row > s.row && s.real - s.stood > 0) for (let q = 0.06; q < 0.26; q += 0.06) if (deadly(r, s.x, s.t + q)) { s.points += 2; out.push({ e: "close" }); break; }
  s.fromRow = s.row; s.fromX = s.x; s.row = to.row; s.x = to.x; s.hop = 0; s.log = -1; out.push({ e: "hop", forward: way === "up" });
}

const prize = (n: number) => 4 * n + n * n;
export function step(s: State, dt: number, out: Event[]) {
  if (s.over) return;
  const rate = s.slow > 0 ? 0.42 : 1, wt = dt * rate; s.t += wt; s.real += dt; s.since += dt; for (const k of ["slow", "light", "safe"] as const) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt);
  if (s.light <= 0) s.fog += creep(s.top) * dt; s.fog = Math.max(s.fog, s.top - 6.5);
  const r = rowAt(s, s.row)!, was = s.hop;
  if (s.hop < 1) {
    s.hop = Math.min(1, s.hop + dt / HOP);
    if (s.hop >= 1 && was < 1) {
      s.stood = s.real; s.log = r.k === RIVER ? logAt(r, s.x, s.t) : -1; out.push({ e: "land" });
      if (s.row > s.top) {
        s.top = s.row; s.points++; s.flow = s.since < CALM ? s.flow + 1 : 1; s.since = 0; s.best = Math.max(s.best, s.flow); let bonus = 0; if (s.flow % 5 === 0) { bonus = Math.min(8, s.flow / 5); s.points += bonus; } out.push({ e: "row", flow: s.flow, bonus }); grow(s);
      }
      const c = Math.round(s.x);
      if (r.gem === c) { r.gem = NONE; s.gems++; s.points += 3; out.push({ e: "gem" }); }
      if (r.baby === c && s.babies < 6) { r.baby = NONE; s.babies++; out.push({ e: "baby", n: s.babies }); }
      if (r.k === DEN && r.gifts.length) {
        const g = r.gifts[(c + 3) / 3]; r.gifts = []; if (g === BUBBLE) s.bubble = 1; else if (g === SLOW) s.slow = 9; else { s.light = 8; s.fog = Math.min(s.fog, s.row - 6); } out.push({ e: "gift", k: g });
        if (s.babies) { const n = s.babies, p = prize(n); s.points += p; s.home += n; s.babies = 0; out.push({ e: "home", n, points: p }); }
      }
    }
  } else if (r.k === RIVER && s.log >= 0) s.x += r.dir * r.v * wt;
  if (r.k === PADS && s.hop >= 1 && s.real - s.stood > 0.7 && s.real - s.stood - dt <= 0.7) out.push({ e: "sink" });
  for (let n = s.row; n < s.row + 7; n++) { const q = rowAt(s, n); if (q?.k === RAIL) { const a = train(q, s.t); if (a <= WARN && a + wt > WARN) out.push({ e: "train" }); } }

  // The first half of a hop still belongs to the row it left.
  let by = "";
  if (s.hop < 0.5) { const f = rowAt(s, s.fromRow); if (f && f.k !== RIVER && f.k !== PADS && deadly(f, s.fromX, s.t)) by = kinds[f.k]; }
  else if (deadly(r, s.x, s.t) && (s.hop >= 1 || (r.k !== RIVER && r.k !== PADS))) by = kinds[r.k];
  if (r.k === PADS && s.hop >= 1 && s.real - s.stood > 1.5) by = "sank";
  if (s.fog > s.row + 0.1) by = "mist";
  if (by && s.safe <= 0) {
    if (s.bubble) {
      s.bubble = 0; s.safe = 1.4; out.push({ e: "saved" });
      // Back to the last firm ground, or on to the next if the mist has that.
      const n = firm(s, -1, s.fog + 2) ?? firm(s, 1) ?? s.row; put(s, n); if (by === "mist") s.fog = s.row - 5;
    } else { s.over = 1; s.by = by; out.push({ e: "over" }); return; }
  } else if (by) { const n = firm(s, -1, s.fog + 1) ?? firm(s, 1); if (n !== null) put(s, n); }
  if (s.queue && s.hop >= 1) { const q = s.queue; s.queue = ""; move(s, q, out); }
}
const kinds = ["", "road", "river", "train", "river", "vent", ""];
/** The nearest row of firm ground this way, or null. */
function firm(s: State, way: number, above = -1e9): number | null { for (let n = s.row; rowAt(s, n) && n > above; n += way) { const k = rowAt(s, n)!.k; if (k === GRASS || k === DEN) return n; } return null; }
function put(s: State, n: number) { const r = rowAt(s, n)!; let c = Math.max(-SIDE, Math.min(SIDE, Math.round(s.x))), d = 0; while (r.cells[c + 4] || Math.abs(c) > SIDE) { d = d > 0 ? -d - 1 : -d + 1; c = Math.max(-SIDE, Math.min(SIDE, Math.round(s.x) + d)); if (Math.abs(d) > 9) break; } s.fromRow = s.row = n; s.fromX = s.x = c; s.hop = 1; s.log = -1; s.queue = ""; s.stood = s.real; }

/** Back on firm ground in a bubble, with the mist pushed away. */
export function rescue(s: State) {
  s.over = 0; s.by = ""; put(s, firm(s, 1) ?? firm(s, -1) ?? s.row); if (s.row > s.top) s.top = s.row; s.fog = s.row - 6.5; s.bubble = 1; s.light = 4; s.safe = 1; s.since = 9; grow(s);
}

// ---- looking ahead, for demo() and check.mjs ----

const TICK = HOP / 2;
/** Tries every way of hopping and waiting for a while, with at least `pause` seconds between hops. Returns the first hop of the best and how long to wait before it. */
export function plan(s: State, ticks = 26, care = 0.16, greed = 1, pause = 0): { way: string; wait: number } | null {
  if (s.hop < 1) return null;
  const world = (i: number) => { const d = i * TICK, q = Math.min(d, s.slow); return s.t + q * 0.42 + d - q; }; interface N { row: number; x: number; way: string; wait: number; worth: number; on: number }
  const layers: Map<number, N>[] = Array.from({ length: ticks + 3 }, () => new Map()), key = (row: number, x: number, on: number) => (row * 1000 + Math.round(x * 3) + 500) * 20 + Math.min(19, Math.ceil(Math.max(0, pause - on) / TICK));
  layers[0].set(0, { row: s.row, x: s.x, way: "", wait: 0, worth: 0, on: Math.max(pause, s.real - s.stood) }); let best: N | null = null, score = -1e9;
  for (let i = 0; i <= ticks; i++) for (const a of layers[i].values()) {
    const t = world(i), r = rowAt(s, a.row); if (!r) continue;
    const firm = r.k === GRASS || r.k === DEN, v = a.worth + (firm ? a.row * 2 : Math.min(a.row - 0.5, s.row + 1) * 1.1 + s.row * 0.9 - 0.6) + (i === ticks ? 0 : -999); if (v > score) { score = v; best = a; }
    if (i === ticks) continue;
    const add = (j: number, row: number, x: number, way: string, worth: number, on: number) => { const k = key(row, x, on), o = layers[j].get(k); if (!o || o.worth < worth) layers[j].set(k, { row, x, way: a.way || way, wait: a.way ? a.wait : way ? i : 0, worth, on }); };
    // Stay: carried along on a log.
    const x2 = r.k === RIVER ? a.x + r.dir * r.v * (world(i + 1) - t) : a.x;
    if (!deadly(r, x2, world(i + 1), care * 0.6) && Math.abs(x2) < SIDE + 0.7 && (r.k !== PADS || a.on < 1.1)) add(i + 1, a.row, x2, "", a.worth - 0.02 + (a.row - s.row) * 0.012, a.on + TICK);
    if (i + 2 > ticks || a.on < pause - 0.001) continue;
    for (const way of ["up", "left", "right", "down"]) {
      const q = target(s, way, a.row, a.x, t); if (!q) continue; const n = rowAt(s, q.row); if (!n || q.row < s.fog + 1.4) continue;
      if (deadly(r, a.x, world(i + 1), 0.05) && r.k !== RIVER && r.k !== PADS) continue;
      if ((n.k !== RIVER && n.k !== PADS && deadly(n, q.x, world(i + 1), care)) || deadly(n, q.x, world(i + 2), care * (n.k === RIVER ? 0.5 : 1)) || (n.k !== RIVER && deadly(n, q.x, world(i + 3), care * 0.5))) continue;
      const c = Math.round(q.x), gain = (n.gem === c ? 1.6 : 0) * greed + (n.baby === c ? 5 : 0) * greed; add(i + 2, q.row, q.x, way, a.worth + gain - (way === "up" ? 0.03 : way === "down" ? 0.3 : 0.12), 0);
    }
  }
  return best && best.way ? { way: best.way, wait: best.wait * TICK } : null;
}

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), nums = (a: unknown, n = -1) => Array.isArray(a) && a.length < 60 && (n < 0 || a.length === n) && a.every(num);
export function ok(s: any): s is State {
  if (!s || typeof s !== "object") return false; const b: any = begin(1);
  for (const k of Object.keys(b)) if (typeof b[k] === "number" ? !num(s[k]) : typeof b[k] === "string" && typeof s[k] !== "string") return false;
  if (s.over || !nums(s.open, 9) || !Array.isArray(s.rows) || s.rows.length < 12 || s.rows.length > 80) return false;
  return s.rows.every((r: any, i: number) => r && r.n === s.rows[0].n + i && r.k >= 0 && r.k <= DEN && nums(r.at) && nums(r.len, r.at.length) && nums(r.cells, 9) && nums(r.gifts) && [r.dir, r.v, r.loop, r.look, r.period, r.phase, r.gem, r.baby].every(num) && (!r.at.length || r.loop > 0) && ((r.k !== RAIL && r.k !== VENTS) || r.period > 1)) && Number.isInteger(s.row) && !!rowAt(s, s.row) && !!rowAt(s, s.row + 8) && Math.abs(s.x) < 9 && s.real >= 0 && s.t >= 0 && s.t < 1e5 && Math.abs(s.fromRow - s.row) < 3 && Math.abs(s.fog - s.row) < 30 && !!rowAt(s, s.fromRow);
}

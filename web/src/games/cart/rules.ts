// Rules of Cart Dash. No imports, so check.mjs can play it in Node as it is.
// Lanes are 0 to 2. Distances are in metres along the track, times in seconds.

export const FREE = 0, LOW = 1, HIGH = 2, PIT = 3, ROCK = 4, WAGON = 5, COMING = 6, DROP = 7;
/** Only another track helps against these. */
export const solid = (k: number) => k >= ROCK;
export interface Thing { k: number; lane: number; z: number; len: number; /** Broken, or already counted. */ gone?: 1; close?: 1 }
/** A crystal. of: how many its line has. prize: from the runaway cart. */
export interface Gem { lane: number; z: number; y: number; line: number; last: 0 | 1; prize?: 1; got?: 1 }
export const MAGNET = 0, SHIELD = 1, DOUBLE = 2;
export interface Gift { k: number; lane: number; z: number; y: number; got?: 1 }

/** Tunnels to choose from at a fork. */
export const QUIET = 0, RICH = 1, WILD = 2, GIFTS = 3, DARK = 4, FLOAT = 5;
export interface Tunnel { name: string; gap: number; speed: number; gems: number; plus: number; from: number }
export const tunnels: Tunnel[] = [
  { name: "Quiet", gap: 1.3, speed: 0.94, gems: 0.6, plus: 0, from: 0 },
  { name: "Rich", gap: 1.04, speed: 1, gems: 1, plus: 0, from: 0 },
  { name: "Wild", gap: 0.94, speed: 1.1, gems: 0.7, plus: 1, from: 0 },
  { name: "Gifts", gap: 1.08, speed: 1, gems: 0.6, plus: 0, from: 40 },
  { name: "Dark", gap: 1.06, speed: 1, gems: 0.75, plus: 2, from: 60 },
  { name: "Floaty", gap: 1.28, speed: 1.02, gems: 0.8, plus: 1, from: 95 },
];
export interface Fork { z: number; kinds: number[] }

export type Event =
  | { e: "jump" | "duck" | "land" | "slide" | "bump" | "block" | "over" | "late" } | { e: "gem"; lane: number; prize: boolean; n: number } | { e: "line"; chain: number; up: boolean } | { e: "missed"; down: boolean }
  | { e: "near"; n: number } | { e: "gift"; k: number } | { e: "zone"; k: number } | { e: "chase" } | { e: "caught"; n: number; all: number } | { e: "spoilt"; k: number };

export interface State {
  seed: number; t: number; z: number;
  /** The cart is between two lanes while slide is below 1. */
  from: number; lane: number; slide: number; y: number; vy: number; duck: number; slam: 0 | 1;
  /** One swipe is kept until it can be done. */
  next: string; wait: number;
  things: Thing[]; gems: Gem[]; gifts: Gift[]; fork: Fork | null;
  zone: number; left: number; forks: number;
  /** Where the next row goes, the lane the crystals lead to, and which lanes a wagon covers until where. */
  row: number; path: number; long: [number, number, number]; pause: number; taught: number; last: string; line: number; giftAt: number; chaseAt: number;
  points: number; crystals: number; chain: number; best: number; lineGot: number; lineAll: number; run: number;
  magnet: number; shield: 0 | 1; double: number; safe: number; sore: number;
  /** Rows the runaway cart still has to go, its lane, and diamonds dropped and caught. */
  chase: number; runaway: number; dropped: number; caught: number; chaseEnd: number;
  over: 0 | 1; by: number;
}

export const SEE = 92, JUMP = 1.9, DUCK = 0.62, HALF = 0.5, CHAIN = 3, HEAP = 4;

export const begin = (seed: number): State => ({
  seed: seed >>> 0 || 1, t: 0, z: 0, from: 1, lane: 1, slide: 1, y: 0, vy: 0, duck: 0, slam: 0, next: "", wait: 0, things: [], gems: [], gifts: [], fork: null, zone: QUIET, left: 330, forks: 0,
  row: 34, path: 1, long: [0, 0, 0], pause: 0, taught: 0, last: "", line: 0, giftAt: 12, chaseAt: 70, points: 0, crystals: 0, chain: 0, best: 0, lineGot: 0, lineAll: 0, run: 0, magnet: 0, shield: 0, double: 0, safe: 0, sore: 0,
  chase: 0, runaway: 1, dropped: 0, caught: 0, chaseEnd: 0, over: 0, by: 0,
});
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) >>> 0; let t = s.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

/** Rises quickly at first and never quite stops. */
export const pace = (t: number) => 12 + 13 * (1 - Math.exp(-t / 105)) + Math.min(4, t / 120);
export const speed = (s: State) => pace(s.t) * tunnels[s.zone].speed * Math.min(1, 0.5 + s.t * 0.5);
/** Seconds between rows. */
export const gap = (t: number) => 0.74 + 0.9 * Math.exp(-t / 88) - Math.min(0.08, t / 6000) + (t > 20 ? 0.06 * Math.sin(t / 7) : 0);
export const heap = (s: State) => Math.min(HEAP, 1 + Math.floor(s.chain / CHAIN));
export const times = (s: State) => (heap(s) + tunnels[s.zone].plus) * (s.double > 0 ? 2 : 1);
const slideTime = (s: State) => Math.max(0.125, 0.18 - s.t * 0.0004);
/** Seconds a jump lasts: snappier as it gets faster. */
export const air = (t: number, zone: number) => (0.56 + 0.1 * Math.exp(-t / 90)) * (zone === FLOAT ? 1.35 : 1);
const gravity = (s: State) => (8 * JUMP) / air(s.t, s.zone) ** 2, lift = (s: State) => (4 * JUMP) / air(s.t, s.zone);

/** Rows of things: one letter a lane, from which second they may come, and how often. */
const rows: [string, number, number][] = [
  ["R..", 0, 3], [".R.", 0, 3], ["RR.", 10, 4], ["R.R", 10, 3], ["LLL", 13, 2], ["L.L", 13, 2], ["L..", 13, 1], ["RLR", 20, 3], ["HHH", 24, 2], ["H.H", 24, 1], ["LRL", 26, 2], ["HRR", 32, 3], ["RHR", 32, 3],
  ["LHL", 38, 2], ["HLH", 38, 2], ["PPP", 36, 3], ["RPR", 46, 2], ["W..", 44, 3], ["W.W", 52, 3], [".W.", 52, 3], ["LRH", 55, 4], ["WL.", 60, 3], ["WHR", 75, 3], ["RRL", 60, 3], ["RRH", 60, 3],
];
const letter = ".LHPRW";
/** Lanes 0 to 2 that can be reached from this one without crossing a wagon. */
const reach = (wall: boolean[], lane: number) => { const r = [false, false, false]; if (wall[lane]) return r; r[lane] = true; for (let i = lane - 1; i >= 0 && !wall[i]; i--) r[i] = true; for (let i = lane + 1; i < 3 && !wall[i]; i++) r[i] = true; return r; };

function addRow(s: State) {
  const z = s.row, ahead = (z - s.z) / Math.max(8, speed(s)), t = s.t + ahead, v = pace(t) * tunnels[s.zone].speed, g = gap(t) * tunnels[s.zone].gap * (s.forks && s.pause > 0 ? 1.35 : 1), wall = s.long.map((e) => e > z - v * 0.62);
  const free = [0, 1, 2].filter((i) => !wall[i]), kinds = [0, 0, 0];
  // Each kind comes alone and whole the first time, so it can be learnt.
  const lesson = s.taught === 0 && t > 13 ? "LLL" : s.taught === 1 && t > 24 ? "HHH" : s.taught === 2 && t > 36 ? "PPP" : "", known = (w: string) => !(w.includes("L") && s.taught < 1) && !(w.includes("H") && s.taught < 2) && !(w.includes("P") && s.taught < 3);
  let pick = ""; if (lesson && free.length === 3) { pick = lesson; s.taught++; }
  for (let n = 0; n < 40 && !pick; n++) {
    let sum = 0; for (const r of rows) if (r[1] <= t) sum += r[2] + (r[1] > t - 25 ? 1 : 0);
    let at = rnd(s) * sum, w = ""; for (const r of rows) if (r[1] <= t && (at -= r[2] + (r[1] > t - 25 ? 1 : 0)) < 0) { w = r[0]; break; }
    if (!w || !known(w) || w === s.last) continue;
    const o = Math.floor(rnd(s) * 3), flip = rnd(s) < 0.5; w = [0, 1, 2].map((i) => w[(flip ? 2 - i : i + (w[0] === w[2] ? 0 : o)) % 3]).join("");
    // No new wagon beside an old one, and every group of lanes that belong together keeps a way through.
    const walls = wall.map((b, i) => b || w[i] === "W"); if (w.includes("W") && (wall.some(Boolean) || z > s.left - v * 3.2)) continue;
    let good = true; for (const i of free) if (w[i] !== "W" && ![0, 1, 2].some((j) => reach(walls, i)[j] && !"RW".includes(w[j]))) good = false;
    // Someone in the lane of a new wagon needs a lane beside it to go to.
    for (const i of free) if (w[i] === "W" && ![i - 1, i + 1].some((j) => j >= 0 && j < 3 && !"RW".includes(w[j]))) good = false;
    // When rows come quickly, one track aside must be enough.
    if (g < 0.95) for (const i of free) if (w[i] !== "W" && ![i - 1, i, i + 1].some((j) => j >= 0 && j < 3 && !walls[j] && !"RW".includes(w[j]))) good = false;
    if (good) pick = w;
  }
  if (!pick) pick = "...";
  s.last = pick;
  for (let i = 0; i < 3; i++) {
    if (wall[i]) continue;
    let k = letter.indexOf(pick[i]), len = 0.7;
    if (k === ROCK) { const x = rnd(s); if (t > 60 && x < 0.28) k = COMING; else if (t > 88 && x > 0.72) k = DROP; len = 1; }
    if (k === PIT) len = v * 0.2; if (k === WAGON) { len = v * (g * (1.3 + rnd(s) * 1.2)); s.long[i] = z + len + HALF; }
    kinds[i] = k; if (k) s.things.push({ k, lane: i, z, len });
  }
  // The crystals show one way through, not always the easy one.
  const before = reach(wall.map((b, i) => b && s.long[i] > z - v * g * 0.6), s.path), open = [0, 1, 2].filter((i) => !wall[i] && !solid(kinds[i])), near = open.filter((i) => before[i]), from = near.length ? near : open;
  const to = from[Math.floor(rnd(s) * from.length)] ?? s.path;
  const fill = s.chase > 0 || rnd(s) < tunnels[s.zone].gems;
  if (fill && open.length) {
    const prize = s.chase > 0, n = prize ? 3 : 5 + (s.zone === RICH ? 2 : 0), space = Math.min(2.6, (v * g * 0.62) / n), k = kinds[to], line = ++s.line;
    // Over a low thing they follow the jump; otherwise they end just after it.
    const half = (v * air(t, s.zone)) / 2, first = k === LOW || k === PIT ? z + (k === PIT ? v * 0.1 : 0.35) - ((n - 1) / 2) * space : z - (n - 2) * space;
    for (let i = 0; i < n; i++) { const q = first + i * space, mid = k === PIT ? z + v * 0.1 : z + 0.35, d = (q - mid) / half; s.gems.push({ lane: to, z: q, y: k === LOW || k === PIT ? Math.max(0, JUMP * 0.92 * (1 - d * d)) : 0, line, last: i === n - 1 ? 1 : 0, ...(prize ? { prize: 1 as const } : {}) }); }
  }
  if (s.chase > 0) { s.runaway = to; s.dropped += 3; if (--s.chase === 0) s.chaseEnd = z + 4; }
  s.path = to;
  if (t > s.giftAt && !s.chase) {
    // Off the way of the crystals if there is room, so it is a choice.
    const other = open.filter((i) => i !== to && kinds[i] === FREE), lane = other[0] ?? to;
    s.gifts.push({ k: Math.floor(rnd(s) * 3), lane, z: z + v * g * 0.45, y: 0 }); s.giftAt = t + (s.zone === GIFTS ? 5 : 15) + rnd(s) * 5;
    if (s.long[lane] > z + v * g * 0.4) s.gifts.pop();
  }
  if (t > s.chaseAt && z < s.left - v * 9 && !s.chase) { s.chase = 8; s.dropped = s.caught = 0; s.chaseEnd = 0; s.chaseAt = t + 55; s.runaway = to; }
  s.pause = Math.max(0, s.pause - 1); s.row = z + v * g;
}
function build(s: State) {
  while (s.row < s.z + SEE) {
    if (s.row < s.left) { addRow(s); continue; }
    if (s.fork) return;
    // A clear stretch, then the fork. One of the three is always an easy one.
    const v = speed(s), z = Math.max(s.left, s.long[0], s.long[1], s.long[2]) + v * 1.7, t = s.t + 5, open = [RICH, WILD, GIFTS, DARK, FLOAT].filter((k) => tunnels[k].from <= t && k !== s.zone), kinds = [s.zone === QUIET && t > 45 ? GIFTS : QUIET];
    while (kinds.length < 3) { const k = open[Math.floor(rnd(s) * open.length)]; if (k !== undefined && !kinds.includes(k)) kinds.push(k); else if (open.length < 2) kinds.push(QUIET); }
    for (let i = 2; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    s.fork = { z, kinds }; return;
  }
}

/** True if this lane is blocked for the cart as it is now. */
function blocked(s: State, lane: number, side = false): Thing | null {
  for (const o of s.things) {
    if (o.lane !== lane || o.gone || o.z > s.z + HALF || o.z + o.len < s.z - (o.k === PIT ? -0.2 : HALF)) continue;
    if (solid(o.k)) return o;
    if (side) continue;
    if (o.k === LOW && s.y < 0.62) return o;
    if (o.k === HIGH && (s.duck <= 0 || s.y > 0.9)) return o;
    if (o.k === PIT && s.y <= 0 && s.z > o.z + 0.2) return o;
  }
  return null;
}
/** up, down, left or right. Kept for a moment if it can't be done yet. */
export function swipe(s: State, way: string, out: Event[]) {
  if (s.over) return;
  const dir = way === "left" ? -1 : way === "right" ? 1 : 0;
  if (dir) {
    if (s.slide < 1) {
      // Straight back is always possible at once; another step waits its turn.
      if (s.lane + dir === s.from) { const f = s.from; s.from = s.lane; s.lane = f; s.slide = 1 - s.slide; out.push({ e: "slide" }); } else { s.next = way; s.wait = 0.3; }
      return;
    }
    const to = s.lane + dir; if (to < 0 || to > 2) { out.push({ e: "late" }); return; }
    mark(s); s.from = s.lane; s.lane = to; s.slide = 0; out.push({ e: "slide" });
  } else if (way === "up") {
    if (s.y > 0) { s.next = way; s.wait = 0.24; return; }
    mark(s); s.vy = lift(s); s.y = 0.001; s.duck = 0; s.slam = 0; out.push({ e: "jump" });
  } else { if (s.y > 0) { s.slam = 1; s.vy = Math.min(s.vy, -16); } s.duck = DUCK + (s.y > 0 ? 0.08 : 0); mark(s); out.push({ e: "duck" }); }
}
/** Leaving it to the last moment pays. */
function mark(s: State) { const v = speed(s); for (const o of s.things) if (o.lane === s.lane && !o.gone && o.z > s.z && o.z - s.z - HALF < v * 0.2 && o.k !== PIT) o.close = 1; }

export function step(s: State, dt: number, out: Event[]) {
  if (s.over) return;
  const v = speed(s); s.t += dt; s.z += v * dt; s.run += v * dt * times(s);
  if (s.run >= 1) { const n = Math.floor(s.run); s.points += n; s.run -= n; }
  for (const k of ["magnet", "double", "safe", "sore", "duck"] as const) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt);
  if (s.slide < 1) s.slide = Math.min(1, s.slide + dt / slideTime(s));
  if (s.y > 0) { s.vy -= gravity(s) * dt; s.y += s.vy * dt; if (s.y <= 0) { s.y = 0; s.vy = 0; s.slam = 0; out.push({ e: "land" }); } }
  if (s.next) { s.wait -= dt; const w = s.next; if (s.wait <= 0) s.next = ""; else if (w === "up" ? s.y <= 0 : s.slide >= 1) { s.next = ""; swipe(s, w, out); } }
  build(s);

  const a = blocked(s, s.from), b = s.from === s.lane ? a : blocked(s, s.lane), hit = s.slide < 0.35 ? a : s.slide > 0.65 || s.slide >= 1 ? b : a && b ? b : null;
  if (hit && s.safe <= 0) {
    // Steering into the side of something only knocks the cart back, once.
    const side = solid(hit.k) && hit === b && s.from !== s.lane && hit.z < s.z - HALF * 0.2 && !blocked(s, s.from, true);
    if (side && s.sore <= 0) { const f = s.from; s.from = s.lane; s.lane = f; s.slide = 1 - Math.min(0.99, s.slide); s.sore = 4; s.next = ""; s.chain = Math.max(0, s.chain - CHAIN); out.push({ e: "bump" }); }
    else if (s.shield) { s.shield = 0; s.safe = 1.3; hit.gone = 1; out.push({ e: "block" }); }
    else { s.over = 1; s.by = hit.k; out.push({ e: "over" }); return; }
  }
  if (s.slide >= 1) s.from = s.lane;

  const here = s.slide < 0.5 ? s.from : s.lane;
  for (const g of s.gems) {
    if (g.z > s.z + 0.8) break;
    if (!g.got) {
      const lure = s.magnet > 0 && g.z <= s.z + 0.5;
      if (lure || (g.lane === here && Math.abs(g.z - s.z) < 0.8 && Math.abs(g.y - s.y) < 1.15)) {
        g.got = 1; s.crystals++; s.lineGot++; const n = (g.prize ? 12 : 4) * times(s); s.points += n; if (g.prize) s.caught++; out.push({ e: "gem", lane: g.lane, prize: !!g.prize, n: s.lineGot });
      }
    }
  }
  while (s.gems.length && s.gems[0].z < s.z - 0.8) {
    const g = s.gems.shift()!; s.lineAll++;
    if (g.last) {
      const full = s.lineGot >= s.lineAll, was = heap(s); s.lineGot = s.lineAll = 0;
      if (full) { s.chain++; s.best = Math.max(s.best, s.chain); s.points += 5 * times(s); out.push({ e: "line", chain: s.chain, up: heap(s) > was }); }
      else { s.chain = Math.max(0, Math.min(s.chain, CHAIN * HEAP) - 2); out.push({ e: "missed", down: heap(s) < was }); }
    }
  }
  for (const g of s.gifts) if (!g.got && Math.abs(g.z - s.z) < 0.9 && (g.lane === here || (s.magnet > 0 && Math.abs(g.lane - here) < 2)) && s.y < 1.6) {
    g.got = 1; if (g.k === SHIELD) s.shield = 1; else if (g.k === MAGNET) s.magnet = 9; else s.double = 10; out.push({ e: "gift", k: g.k });
  }
  while (s.gifts.length && s.gifts[0].z < s.z - 3) s.gifts.shift();
  for (const o of s.things) if (o.close && !o.gone && o.z + Math.min(o.len, 1) < s.z) { o.close = undefined; const n = 10 * times(s); s.points += n; out.push({ e: "near", n }); }
  while (s.things.length && s.things[0].z + s.things[0].len < s.z - 7) s.things.shift();
  if (s.chase === 8 && s.dropped === 0 && s.chaseEnd === 0) out.push({ e: "chase" });
  if (s.chaseEnd && s.z > s.chaseEnd + 2) { s.chaseEnd = 0; const all = s.dropped, n = s.caught; if (n >= all * 0.8) s.points += 150 * times(s); out.push({ e: "caught", n, all }); }
  if (s.fork && s.z >= s.fork.z) { s.zone = s.fork.kinds[here]; s.forks++; s.left = s.fork.z + pace(s.t) * tunnels[s.zone].speed * (19 + Math.min(6, s.forks)); s.row = s.fork.z + pace(s.t) * 2.1; s.pause = 2; s.path = here; s.fork = null; s.long = [0, 0, 0]; out.push({ e: "zone", k: s.zone }); build(s); }
}

/** Clears the next seconds and gives a shield. */
export function rescue(s: State) {
  const far = s.z + speed(s) * 2.6; s.things = s.things.filter((o) => o.z > far); s.over = 0; s.shield = 1; s.safe = 1.5; s.y = s.vy = s.duck = s.slam = 0; s.next = ""; s.from = s.lane; s.slide = 1; s.sore = 0;
}

/** What a careful driver does next, found by trying every way through the next seconds. Used by demo() and check.mjs. */
export interface Plan { way: string; /** Seconds until the thing that asks for it. */ due: number }
const TICK = 0.05, worth = new Float64Array(3 * 64), wall = new Uint8Array(3 * 64), busy = new Uint8Array(3 * 64);
export function plan(s: State, look = 2.4, greed = 1): Plan | null {
  const v = speed(s), n = Math.min(58, Math.round(look / TICK)), lane = s.lane;
  worth.fill(0); wall.fill(0); busy.fill(0);
  for (const o of s.things) if (!o.gone) { const a = Math.max(0, Math.floor((o.z - s.z - HALF - 0.2) / v / TICK)), b = Math.min(n, Math.ceil((o.z + o.len + HALF + 0.2 - s.z) / v / TICK)); for (let i = a; i < b; i++) { if (solid(o.k)) wall[i * 3 + o.lane] = 1; else { busy[i * 3 + o.lane] = 1; for (let j = 1; j < 6 && i - j >= 0; j++) busy[(i - j) * 3 + o.lane] = 1; if (i === a) worth[i * 3 + o.lane] -= 0.4; } } }
  for (const g of s.gems) { const i = Math.floor((g.z - s.z) / v / TICK); if (i >= 0 && i < n && !g.got) worth[i * 3 + g.lane] += (g.prize ? 1.4 : 0.5) * greed; }
  for (const g of s.gifts) { const i = Math.floor((g.z - s.z) / v / TICK); if (i >= 0 && i < n && !g.got) worth[i * 3 + g.lane] += 2 * greed; }
  // From the far end back: the best that can still be had from each lane, and whether that starts with a move.
  let go = 0;
  for (let i = n - 1; i >= 0; i--) for (let l = 0; l < 3; l++) {
    const at = i * 3 + l; if (wall[at]) { worth[at] = -1000 + i; continue; }
    let soon = 0; for (let j = 1; j < 24 && i + j < n; j++) if (wall[at + j * 3]) { soon = j < 10 ? 0.3 : 0.06; break; }
    let best = worth[at] - soon + (i + 1 < n ? worth[at + 3] : 0), dir = 0;
    if (i + 5 < n && !wall[at + 3] && !busy[at]) for (const d of [-1, 1]) if (l + d >= 0 && l + d < 3) { const q = at + d; if (wall[q] || wall[q + 3] || wall[q + 6] || wall[q + 9] || busy[q + 3]) continue; const w = worth[q + 12] - 0.35; if (w > best) { best = w; dir = d; } }
    worth[at] = best; if (!i && l === lane) go = dir;
  }
  if (go && s.slide >= 1) return { way: go < 0 ? "left" : "right", due: 0.3 };
  const o = s.things.find((q) => q.lane === lane && !q.gone && q.z + q.len > s.z && !(q.k === HIGH && s.duck > 0.1 && q.z < s.z + v * s.duck) && !(q.k !== HIGH && s.y > 0 && q.z < s.z + v * 0.3) && q.z < s.z + v * look);
  return o && !solid(o.k) ? { way: o.k === HIGH ? "down" : "up", due: (o.z - s.z) / v } : null;
}

/** The lane to take at a fork: bold from 0 to 1 says how much danger is welcome. Null without a fork. */
export function forkChoice(s: State, bold: number) { if (!s.fork) return null; const like = [1 - bold, 0.8, bold * 1.2, 0.95, bold * 1.3, bold]; let best = 0; s.fork.kinds.forEach((k, i) => { if (like[k] > like[s.fork!.kinds[best]]) best = i; }); return best; }

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), list = (v: unknown, keys: string[], most = 300) => Array.isArray(v) && v.length <= most && v.every((o: any) => o && keys.every((k) => num(o[k])));
export function ok(s: any): s is State {
  if (!s || typeof s !== "object") return false;
  const b: any = begin(1);
  for (const k of Object.keys(b)) if (typeof b[k] === "number" ? !num(s[k]) : typeof b[k] === "string" && typeof s[k] !== "string") return false;
  // Places must fit together, or the next step would have to build the whole way between them.
  if (!list(s.things, ["z"]) || !list(s.gems, ["z"]) || !list(s.gifts, ["z"])) return false;
  const by = (z: number, from: number, to: number) => z >= s.z + from && z <= s.z + to; if (!by(s.row, -60, 400) || !by(s.left, -60, 2000) || (s.fork && !by(s.fork.z, -60, 400)) || [...s.things, ...s.gems, ...s.gifts].some((o: any) => !by(o.z, -120, 400))) return false;
  return s.over === 0 && s.t >= 0 && s.t < 1e5 && s.run < 50 && s.run >= 0 && s.y >= 0 && s.y < 9 && [s.lane, s.from, s.path, s.runaway].every((l: number) => [0, 1, 2].includes(l)) && !!tunnels[s.zone] && list(s.things, ["k", "lane", "z", "len"]) && list(s.gems, ["lane", "z", "y", "line", "last"]) && list(s.gifts, ["k", "lane", "z", "y"])
    && list([s.long], ["0", "1", "2"]) && (s.fork === null || (num(s.fork?.z) && Array.isArray(s.fork.kinds) && s.fork.kinds.length === 3 && s.fork.kinds.every((k: number) => !!tunnels[k])));
}

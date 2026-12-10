// Rules of Land Claim. No imports, so check.mjs can play it in Node as it is.
// The field is a grid of cells. The player walks from cell to cell; creatures move freely. Everything is measured in cells.

/** 0 is open, 1 is claimed land, 2 is the unfinished line. */
export type Cell = number;
export type Relic = "boots" | "fuse" | "heart" | "hush" | "purse" | "long" | "keen";
export type Boost = "frost" | "swift" | "ward" | "gem";
export interface Beast { kind: "beast" | "mite" | "dart" | "crawl"; x: number; y: number; /** Direction in radians, or 0 to 3 for crawlers. */ a: number; v: number; r: number; /** Seconds in its present mood: darters rest, aim and dash; crawlers hatch. */ t: number }
export interface Thing { kind: Relic | Boost; x: number; y: number; relic: boolean; /** Seconds left, for boosts. */ left: number }
export interface State {
  seed: number; n: number; w: number; h: number; cells: Cell[]; /** Cells that were open at the start. */ all: number; done: number;
  x: number; y: number; dir: number; want: number; /** Share of the way to the next cell. */ go: number; /** Cells of the line, and the land it left from. */ line: number[]; from: number; /** How far the fire has come along the line, or -1. */ burn: number;
  beasts: Beast[]; things: Thing[]; phase: "play" | "won" | "over"; t: number; field: number; safe: number; lives: number; score: number; biggest: number; caught: number; wait: number;
  frost: number; swift: number; ward: number; relics: Relic[];
}
export type Event = { k: "step" } | { k: "leave" } | { k: "claim"; cells: number[]; share: number; points: number; caught: Beast[]; things: Thing[]; split: boolean; narrow: boolean } | { k: "burn"; at: number } | { k: "hurt"; line: number[]; by: "fire" | "touch" } | { k: "won"; points: number; over: number } | { k: "block" } | { k: "hatch"; b: Beast } | { k: "dash"; b: Beast } | { k: "thing"; q: Thing };

export const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], NEED = 0.75, LIVES = 3, EDGE = 2, RELICS: Relic[] = ["boots", "fuse", "heart", "hush", "purse", "long", "keen"], BOOSTS: Boost[] = ["frost", "swift", "ward", "gem"];
const rnd = (s: { seed: number }) => { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const f = (s: State, a: number, b: number) => a + (b - a) * rnd(s), pick = <T>(s: State, l: T[]) => l[Math.floor(rnd(s) * l.length)];
export const has = (s: State, p: Relic) => s.relics.reduce((n, x) => n + (x === p ? 1 : 0), 0);
export const need = (s: State) => NEED - 0.03 * has(s, "keen"), share = (s: State) => s.done / s.all;
export const pace = (s: State) => 15 * (1 + 0.1 * has(s, "boots")) * (s.swift > 0 ? 1.4 : 1);
const quick = (s: State) => Math.min(1.8, 0.86 + s.n * 0.075) * 0.94 ** has(s, "hush");
export const at = (s: State, x: number, y: number) => (x < 0 || y < 0 || x >= s.w || y >= s.h ? 1 : s.cells[y * s.w + x]);

/** Who lives in a field. Something new comes in nearly every one of the first eight. */
export function crowd(n: number): Beast["kind"][] {
  const l: Beast["kind"][] = ["beast"]; if (n >= 4 && n % 2 === 0) l.push("beast"); const mites = [0, 1, 2, 1, 1, 3, 2, 2][n] ?? 2 + (n % 3), darts = n < 3 ? 0 : n < 6 ? 1 : 1 + Math.min(2, Math.floor((n - 4) / 4));
  for (let i = 0; i < mites; i++) l.push("mite"); for (let i = 0; i < darts; i++) l.push("dart"); return l;
}
/** A new field, with the same player. */
export function open(s: State, w: number, h: number) {
  s.w = w; s.h = h; s.cells = Array.from({ length: w * h }, (_, i) => { const x = i % w, y = Math.floor(i / w); return x < EDGE || y < EDGE || x >= w - EDGE || y >= h - EDGE ? 1 : 0; }); s.all = s.cells.reduce((n, c) => n + (c ? 0 : 1), 0); s.done = 0;
  Object.assign(s, { x: Math.floor(w / 2), y: h - 2, dir: -1, want: -1, go: 0, line: [], from: -1, burn: -1, beasts: [], things: [], phase: "play", field: 0, safe: 0, wait: 10, frost: 0, swift: 0, ward: 0 });
  for (const kind of crowd(s.n)) { const big = kind === "beast"; s.beasts.push({ kind, x: f(s, w * 0.25, w * 0.75), y: f(s, h * 0.2, h * 0.5), a: f(s, 0, 6.28), v: (big ? 8.5 : kind === "mite" ? 9.5 : 6.5) * f(s, 0.92, 1.08), r: big ? (s.n % 5 === 4 ? 2.3 : 1.7) : 0.95, t: f(s, 0, 2) }); }
  // Two relics in different halves. The first one enclosed is kept and the other goes; both at once, and both are kept.
  const can = RELICS.filter((p) => has(s, p) < (p === "heart" ? 9 : p === "keen" ? 2 : 3)), one = pick(s, can), two = pick(s, can.filter((p) => p !== one)), side = rnd(s) < 0.5;
  s.things.push({ kind: one, x: Math.floor(f(s, w * 0.15, w * 0.35)), y: Math.floor(h * (side ? f(s, 0.15, 0.3) : f(s, 0.6, 0.78))), relic: true, left: 1 }, { kind: two, x: Math.floor(f(s, w * 0.65, w * 0.85)), y: Math.floor(h * (side ? f(s, 0.6, 0.78) : f(s, 0.15, 0.3))), relic: true, left: 1 });
}
export function begin(seed: number, w = 36, h = 54): State { const s = { seed: seed | 0, n: 0, t: 0, lives: LIVES, score: 0, biggest: 0, caught: 0, relics: [] } as unknown as State; open(s, w, h); return s; }
export function next(s: State, w: number, h: number) { s.n++; open(s, w, h); }

const out: Event[] = [];
/** Which way the player wants to go: 0 right, 1 down, 2 left, 3 up. It happens at the next cell. */
export const steer = (s: State, d: number) => { s.want = d; };
/** Stands still, which only works on land. */
export const halt = (s: State) => { if (!s.line.length) { s.dir = s.want = -1; s.go = 0; } };
/** Moves on by dt. The list is used again on the next call. */
export function step(s: State, dt: number): Event[] {
  out.length = 0; if (s.phase !== "play") return out;
  s.t += dt; s.field += dt; s.safe = Math.max(0, s.safe - dt); s.frost = Math.max(0, s.frost - dt); s.swift = Math.max(0, s.swift - dt); s.ward = Math.max(0, s.ward - dt);
  walk(s, dt); if (s.phase !== "play") return out;
  roam(s, dt); if (s.phase !== "play") return out;
  if (s.burn >= 0) { s.burn += dt * pace(s) * 1.45 * 0.88 ** has(s, "fuse"); if (s.burn >= s.line.length) hurt(s, "fire"); }
  if (s.phase !== "play") return out;
  for (let i = s.things.length - 1; i >= 0; i--) { const q = s.things[i]; if (!q.relic && (q.left -= dt) <= 0) s.things.splice(i, 1); }
  if ((s.wait -= dt) <= 0) { s.wait = f(s, 11, 17); const q: Thing = { kind: pick(s, BOOSTS), x: Math.floor(f(s, 4, s.w - 4)), y: Math.floor(f(s, 4, s.h - 4)), relic: false, left: 12 }; if (at(s, q.x, q.y) === 0) { s.things.push(q); out.push({ k: "thing", q }); } }
  // Dusk: whoever stays too long gets company on the land.
  const crawlers = s.beasts.filter((b) => b.kind === "crawl").length; if (s.field > Math.max(28, 55 - s.n * 2.5) + crawlers * 22 && crawlers < 3) { const spot = far(s); const b: Beast = { kind: "crawl", x: spot % s.w, y: Math.floor(spot / s.w), a: Math.floor(rnd(s) * 4), v: 7 + Math.min(4, s.n * 0.4), r: 0.8, t: -2 }; s.beasts.push(b); out.push({ k: "hatch", b }); }
  return out;
}
/** The corner of the border farthest from the player. */
const far = (s: State) => { let best = 0, d = -1; for (const [x, y] of [[0, 0], [s.w - 1, 0], [0, s.h - 1], [s.w - 1, s.h - 1]]) { const e = Math.hypot(x - s.x, y - s.y); if (e > d) { d = e; best = y * s.w + x; } } return best; };
/** Can the player take a step this way? Back along the line always works: it is wound in. */
function can(s: State, d: number) { const x = s.x + DX[d], y = s.y + DY[d]; if (x < 0 || y < 0 || x >= s.w || y >= s.h) return false; return at(s, x, y) !== 2 || (s.line.length > 1 && s.line[s.line.length - 2] === y * s.w + x); }
function walk(s: State, dt: number) {
  if (s.dir < 0) { if (s.want < 0) return; if (!can(s, s.want)) { s.want = -1; return; } s.dir = s.want; s.want = -1; s.go = 0; }
  const target = (s.y + DY[s.dir]) * s.w + s.x + DX[s.dir], land = s.cells[s.y * s.w + s.x] === 1 && s.cells[target] === 1, back = s.line.length > 0 && (target === s.line[s.line.length - 2] || (s.line.length === 1 && target === s.from)); s.go += dt * pace(s) * (land ? 1.5 : back ? 1.4 : 1);
  if (s.go < 1) return; s.go -= 1; const was = s.y * s.w + s.x; s.x += DX[s.dir]; s.y += DY[s.dir]; const i = s.y * s.w + s.x, c = s.cells[i];
  if (c === 2) { s.cells[s.line.pop()!] = 0; if (s.burn > s.line.length - 1) s.burn = Math.max(0, s.line.length - 1); }
  else if (c === 1) { if (s.line.length) { if (s.line.length === 1 && i === s.from) { s.cells[s.line.pop()!] = 0; s.burn = -1; } else claim(s); s.dir = -1; s.go = 0; return; } }
  else { if (!s.line.length) { s.from = was; out.push({ k: "leave" }); } s.line.push(i); s.cells[i] = 2; out.push({ k: "step" }); for (let j = s.things.length - 1; j >= 0; j--) { const q = s.things[j]; if (q && Math.abs(q.x - s.x) + Math.abs(q.y - s.y) < 2) { gain(s, q); out.push({ k: "claim", cells: [], share: 0, points: 0, caught: [], things: [q], split: false, narrow: false }); } } }
  if (s.want >= 0 && can(s, s.want)) { s.dir = s.want; s.want = -1; } else if (!can(s, s.dir)) { s.dir = -1; s.go = 0; if (s.line.length) out.push({ k: "block" }); }
}
/** Takes a relic or boost. Taking one relic sends the other away. */
function gain(s: State, q: Thing, both = false) {
  s.things.splice(s.things.indexOf(q), 1); const more = 1 + 0.4 * has(s, "long");
  if (q.relic) { if (q.kind === "heart") s.lives = Math.min(6, s.lives + 1); else s.relics.push(q.kind as Relic); if (!both) s.things = s.things.filter((o) => !o.relic); }
  else if (q.kind === "frost") s.frost = 6 * more; else if (q.kind === "swift") s.swift = 8 * more; else if (q.kind === "ward") s.ward = 9 * more; else s.score += 150 * (s.n + 1);
}
/** Which cells a beast can still reach. Everything else falls to the player. Also says how many separate parts hold a beast. */
export function reach(s: { w: number; h: number; beasts: Beast[] }, cells: Cell[]) {
  const seen = new Uint8Array(cells.length); let parts = 0; const stack: number[] = [];
  for (const b of s.beasts) { if (b.kind !== "beast") continue; const i = near(s, cells, b); if (i < 0 || seen[i]) continue; parts++; seen[i] = 1; stack.push(i); while (stack.length) { const j = stack.pop()!; for (const k of [j + 1, j - 1, j + s.w, j - s.w]) if (!seen[k] && cells[k] === 0) { seen[k] = 1; stack.push(k); } } }
  return { seen, parts };
}
/** The open cell nearest to a creature. */
function near(s: { w: number; h: number }, cells: Cell[], b: Beast) { const x = Math.floor(b.x), y = Math.floor(b.y); for (let r = 0; r < Math.max(s.w, s.h); r++) { let best = -1, d = 99999; for (let v = y - r; v <= y + r; v++) for (let u = x - r; u <= x + r; u++) { if (Math.max(Math.abs(u - x), Math.abs(v - y)) !== r || u < 0 || v < 0 || u >= s.w || v >= s.h || cells[v * s.w + u]) continue; const e = (u + 0.5 - b.x) ** 2 + (v + 0.5 - b.y) ** 2; if (e < d) { d = e; best = v * s.w + u; } } if (best >= 0) return best; } return -1; }
/** A large piece pays far more than the same land in small ones. */
export const worth = (s: State, part: number) => { const p = part * 100; return Math.round(p * (10 + p * 0.9) * (1 + s.n * 0.12) * (1 + 0.2 * has(s, "purse"))); };
function claim(s: State) {
  const narrow = s.burn >= 0 && s.line.length - s.burn < 7, was = reach(s, s.cells.map((c) => (c === 2 ? 0 : c))).parts; for (const i of s.line) s.cells[i] = 1; const { seen, parts } = reach(s, s.cells), got = [...s.line]; s.line = []; s.burn = -1; s.from = -1;
  for (let i = 0; i < s.cells.length; i++) if (s.cells[i] === 0 && !seen[i]) { s.cells[i] = 1; got.push(i); }
  s.done += got.length; const part = got.length / s.all, caught = s.beasts.filter((b) => (b.kind === "mite" || b.kind === "dart") && at(s, Math.floor(b.x), Math.floor(b.y)) === 1); s.beasts = s.beasts.filter((b) => !caught.includes(b)); for (const b of s.beasts) if (b.kind === "beast") settle(s, b);
  const things = s.things.filter((q) => at(s, q.x, q.y) === 1), two = things.filter((q) => q.relic).length > 1; for (const q of things) if (s.things.includes(q)) gain(s, q, two);
  let points = worth(s, part) + Math.round(120 * caught.length * caught.length * (1 + s.n * 0.12)); if (parts > was) points += 300 * (s.n + 1); if (narrow) points = Math.round(points * 1.5); s.score += points; s.caught += caught.length; s.biggest = Math.max(s.biggest, Math.round(part * 100));
  out.push({ k: "claim", cells: got, share: part, points, caught, things, split: parts > was, narrow });
  if (share(s) >= need(s)) { const over = Math.floor((share(s) - need(s)) * 100), more = Math.round((200 + over * 40 + Math.max(0, 60 - s.field) * 4) * (1 + s.n * 0.12)); s.score += more; s.phase = "won"; out.push({ k: "won", points: more, over }); }
}
/** Puts a beast that ended up inside land back into the open. */
function settle(s: State, b: Beast) { const i = near(s, s.cells, b); if (i < 0) return; const x = i % s.w, y = Math.floor(i / s.w); if (x !== Math.floor(b.x) || y !== Math.floor(b.y)) { b.x = x + 0.5; b.y = y + 0.5; } }
function hurt(s: State, by: "fire" | "touch") {
  const line = s.line; for (const i of line) s.cells[i] = 0; if (s.from >= 0) { s.x = s.from % s.w; s.y = Math.floor(s.from / s.w); } s.line = []; s.from = -1; s.burn = -1; s.dir = s.want = -1; s.go = 0; s.lives--; s.safe = 2; out.push({ k: "hurt", line, by }); if (s.lives <= 0) s.phase = "over";
}
function roam(s: State, dt: number) {
  const slow = (s.frost > 0 ? 0.4 : 1) * quick(s), px = s.x + 0.5 + (s.dir >= 0 ? DX[s.dir] * s.go : 0), py = s.y + 0.5 + (s.dir >= 0 ? DY[s.dir] * s.go : 0), solid = (x: number, y: number) => at(s, Math.floor(x), Math.floor(y)) === 1;
  for (const b of s.beasts) {
    b.t += dt * (s.frost > 0 ? 0.4 : 1);
    if (b.kind === "crawl") { if (b.t > 0) crawl(s, b, dt * (s.frost > 0 ? 0.4 : 1)); if (b.t > 0 && s.safe <= 0 && !s.line.length && Math.hypot(b.x + 0.5 - px, b.y + 0.5 - py) < 1.5) { hurt(s, "touch"); return; } continue; }
    let v = b.v * slow;
    if (b.kind === "dart") { const p = b.t % 4.2; if (p > 2.6 && p < 3.4) { v = 0; b.a = Math.atan2(py - b.y, px - b.x); } else if (p >= 3.4) { if (b.t - dt <= b.t - p + 3.4) out.push({ k: "dash", b }); v *= 2.5; } } else if (b.kind === "beast") b.a += Math.sin(s.t * 1.7 + b.v * 9) * dt * 0.9;
    const vx = Math.cos(b.a) * v * dt, vy = Math.sin(b.a) * v * dt; let cx = Math.cos(b.a), cy = Math.sin(b.a), hit = false;
    if (solid(b.x + vx + Math.sign(vx) * b.r, b.y)) { cx = -cx; hit = true; } else b.x += vx; if (solid(b.x, b.y + vy + Math.sign(vy) * b.r)) { cy = -cy; hit = true; } else b.y += vy;
    // A little unevenness, so that nothing bounces along the same path for ever.
    if (hit) { b.a = Math.atan2(cy, cx) + f(s, -0.22, 0.22); if (solid(b.x, b.y)) settle(s, b); }
    if (!s.line.length || s.safe > 0) continue;
    if (Math.hypot(b.x - px, b.y - py) < b.r + 0.45) { if (s.ward > 0) continue; hurt(s, "touch"); return; }
    if (s.ward <= 0 && s.burn < 0) { const r = Math.ceil(b.r), x = Math.floor(b.x), y = Math.floor(b.y); for (let j = y - r; j <= y + r && s.burn < 0; j++) for (let i = x - r; i <= x + r; i++) if (at(s, i, j) === 2 && Math.hypot(Math.max(0, Math.abs(i + 0.5 - b.x) - 0.5), Math.max(0, Math.abs(j + 0.5 - b.y) - 0.5)) < b.r * 0.85) { s.burn = Math.max(0, s.line.indexOf(j * s.w + i)); out.push({ k: "burn", at: j * s.w + i }); break; } }
  }
}
/** Crawlers follow the shore: land cells that touch open ground. */
function crawl(s: State, b: Beast, dt: number) {
  const shore = (x: number, y: number) => { if (x < 0 || y < 0 || x >= s.w || y >= s.h || at(s, x, y) !== 1) return false; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (x + i >= 0 && y + j >= 0 && x + i < s.w && y + j < s.h && at(s, x + i, y + j) !== 1) return true; return false; };
  const d = b.a, cx = Math.round(b.x), cy = Math.round(b.y), gone = DX[d] * (b.x - cx) + DY[d] * (b.y - cy), move = b.v * dt;
  if (gone <= 0 && gone + move >= 0) { b.x = cx; b.y = cy; const ways = [d, (d + 1) % 4, (d + 3) % 4].filter((e) => shore(cx + DX[e], cy + DY[e])); if (ways.length) b.a = ways.length > 1 && rnd(s) < 0.4 ? ways[1] : ways[0]; else { const land = [d, (d + 1) % 4, (d + 3) % 4, (d + 2) % 4].filter((e) => cx + DX[e] >= 0 && cy + DY[e] >= 0 && cx + DX[e] < s.w && cy + DY[e] < s.h && at(s, cx + DX[e], cy + DY[e]) === 1); b.a = land.length > 1 ? pick(s, land.slice(0, land.length - (land.includes((d + 2) % 4) ? 1 : 0))) : (d + 2) % 4; } }
  const nx = b.x + DX[b.a] * move, ny = b.y + DY[b.a] * move; if (nx >= 0 && ny >= 0 && nx <= s.w - 1 && ny <= s.h - 1) { b.x = nx; b.y = ny; } else b.a = (b.a + 2) % 4;
}
/** Lays the field on its side, for a screen that was turned: columns become rows, and everything on it goes along. */
export function tilt(s: State) {
  const { w, h } = s, to = (i: number) => (i % w) * h + Math.floor(i / w), way = (d: number) => [1, 0, 3, 2][d] ?? -1, cells = s.cells.slice(); s.cells.forEach((c, i) => { cells[to(i)] = c; }); s.cells = cells; s.line = s.line.map(to); if (s.from >= 0) s.from = to(s.from); s.dir = way(s.dir); s.want = way(s.want); [s.w, s.h, s.x, s.y] = [h, w, s.y, s.x];
  for (const b of s.beasts) { [b.x, b.y] = [b.y, b.x]; b.a = b.kind === "crawl" ? way(b.a) : Math.PI / 2 - b.a; } for (const q of s.things) [q.x, q.y] = [q.y, q.x];
}
/** Carries on with two lives and the creatures sent away. */
export function rescue(s: State) { s.phase = "play"; s.lives = 2; s.safe = 3; s.frost = 4; s.beasts = s.beasts.filter((b) => b.kind !== "crawl"); s.field = Math.min(s.field, 25); }

// ---- steering ---------------------------------------------------------------------------------

/** A thumb slides anywhere on the screen. The anchor trails `slack` behind it, so a turn needs only a short move from wherever the thumb is. */
export interface Thumb { x: number; y: number }
/** The direction of a slide, or -1 while it is too short or too slanted to tell. Moves the anchor along. */
export function slide(a: Thumb, x: number, y: number, slack: number) {
  const dx = x - a.x, dy = y - a.y, far = Math.max(Math.abs(dx), Math.abs(dy)); if (far < slack || Math.min(Math.abs(dx), Math.abs(dy)) > far * 0.8) { if (far > slack * 3) { a.x = x; a.y = y; } return -1; }
  a.x = x; a.y = y; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
}

// ---- a player for the tests and check.mjs -----------------------------------------------------

/** The shortest way over cells that `ok` allows, to the first that `goal` accepts. Without the start. */
function route(s: State, from: number, ok: (i: number) => boolean, goal: (i: number) => boolean): number[] | null {
  const came = new Map<number, number>([[from, -1]]), q = [from]; for (let h = 0; h < q.length; h++) { const i = q[h]; if (i !== from && goal(i)) { const l: number[] = []; for (let j = i; j !== from; j = came.get(j)!) l.unshift(j); return l; } const x = i % s.w, y = Math.floor(i / s.w); for (let d = 0; d < 4; d++) { const u = x + DX[d], v = y + DY[d], j = v * s.w + u; if (u >= 0 && v >= 0 && u < s.w && v < s.h && !came.has(j) && (ok(j) || goal(j))) { came.set(j, i); q.push(j); } } } return null;
}
/** The quickest way home from an unfinished line. */
export const home = (s: State) => route(s, s.y * s.w + s.x, (i) => s.cells[i] === 0, (i) => s.cells[i] === 1 && i !== s.from) ?? [];
/** The way back along the line, winding it in. */
export const undo = (s: State) => [...s.line.slice(0, -1).reverse(), s.from];
/** Seconds until a creature meets the player on this path, if all go on as they do now for `look` seconds. 9 if they do not meet. */
export function meets(s: State, path: number[], look: number) {
  const v = pace(s), slow = (s.frost > 0 ? 0.4 : 1) * quick(s), dt = 0.05, l = s.beasts.filter((b) => b.kind !== "crawl").map((b) => ({ b, x: b.x, y: b.y, vx: Math.cos(b.a) * b.v * slow, vy: Math.sin(b.a) * b.v * slow })), land = (x: number, y: number) => at(s, Math.floor(x), Math.floor(y)) === 1;
  for (let t = 0; t < look; t += dt) {
    const i = Math.floor(t * v), j = i ? path[i - 1] : s.y * s.w + s.x; if (j === undefined || (i > 0 && s.cells[j] === 1)) return 9; const x = (j % s.w) + 0.5, y = Math.floor(j / s.w) + 0.5;
    for (const q of l) { const p = (q.b.t + t) % 4.2, k = q.b.kind !== "dart" || p < 2.6 ? 1 : p < 3.4 ? 0 : 2.5; if (Math.hypot(q.x - x, q.y - y) < q.b.r + 1.2) return t; if (land(q.x + q.vx * dt * k + Math.sign(q.vx) * q.b.r, q.y)) q.vx = -q.vx; else q.x += q.vx * dt * k; if (land(q.x, q.y + q.vy * dt * k + Math.sign(q.vy) * q.b.r)) q.vy = -q.vy; else q.y += q.vy * dt * k; }
  } return 9;
}
/** Looks at `tries` ways to cut off a piece and takes the one that pays best for its danger. care: how much danger counts. */
export function plan(s: State, tries: number, care: number, longest: number, roll: () => number): number[] {
  const here = s.y * s.w + s.x, shores: number[] = []; for (let i = 0; i < s.cells.length; i++) if (s.cells[i] === 1) { const x = i % s.w, y = Math.floor(i / s.w); for (let d = 0; d < 4; d++) if (at(s, x + DX[d], y + DY[d]) === 0) { shores.push(i * 4 + d); break; } }
  let best: number[] = [], top = -1e9; const speed = pace(s), busy = s.beasts.filter((b) => b.kind !== "crawl"), crawlers = s.beasts.filter((b) => b.kind === "crawl"), base = quick(s);
  for (let k = 0; k < tries && shores.length; k++) {
    const pickd = shores[Math.floor(roll() * shores.length)], start = pickd >> 2, d = pickd & 3, turn = (d + (roll() < 0.5 ? 1 : 3)) % 4, deep = 2 + Math.floor(roll() * roll() * longest), long = 2 + Math.floor(roll() * longest), ways = [[d, deep], [turn, long], [(d + 2) % 4, 99]], path: number[] = []; let x = start % s.w, y = Math.floor(start / s.w), shut = false; const used = new Set<number>();
    for (const [w, n] of ways) { for (let i = 0; i < n && !shut; i++) { x += DX[w]; y += DY[w]; const j = y * s.w + x; if (used.has(j)) { path.length = 0; shut = true; break; } used.add(j); path.push(j); if (at(s, x, y) === 1) shut = true; } if (shut) break; } if (!shut || path.length < 2 || path.length > longest * 2.5) continue;
    const cells = [...s.cells]; for (const i of path) cells[i] = 1; const { seen } = reach(s, cells); let gain = path.length - 1; for (let i = 0; i < cells.length; i++) if (cells[i] === 0 && !seen[i]) gain++;
    const time = path.length / speed, trip = (Math.abs(here % s.w - (start % s.w)) + Math.abs(Math.floor(here / s.w) - Math.floor(start / s.w))) / (speed * 1.5); let risk = 0; for (const b of busy) { let near = 99; for (let i = 0; i < path.length; i += 2) near = Math.min(near, Math.hypot((path[i] % s.w) + 0.5 - b.x, Math.floor(path[i] / s.w) + 0.5 - b.y) - b.r); risk += Math.exp(-near / (2 + b.v * base * (time + trip * 0.6) * 0.45)) * Math.min(2, time); }
    for (const b of crawlers) for (const i of [start, path[path.length - 1]]) risk += Math.exp(-Math.hypot((i % s.w) - b.x, Math.floor(i / s.w) - b.y) / 4) * 0.8;
    const score = Math.sqrt(gain / s.all) * 10 - risk * care - trip * 0.8 - time * 0.3; if (score > top) { const trek = start === here ? [] : route(s, here, (i) => s.cells[i] === 1, (i) => i === start); if (trek) { top = score; best = [...trek, ...path]; } }
  }
  return best;
}
/** The turn to ask for now to stay on a path, and drops what has been walked. A turn is asked for one cell ahead, as it happens on arrival. -1 at the end, -2 when it strayed. */
export function follow(s: State, path: number[]) {
  const here = s.y * s.w + s.x, i = path.indexOf(here); if (i >= 0) path.splice(0, i + 1); if (!path.length) return -1;
  const way = (a: number, b: number) => { const dx = (b % s.w) - (a % s.w), dy = Math.floor(b / s.w) - Math.floor(a / s.w); return Math.abs(dx) + Math.abs(dy) !== 1 ? -2 : dx === 1 ? 0 : dy === 1 ? 1 : dx === -1 ? 2 : 3; }, first = way(here, path[0]); return first === s.dir && path.length > 1 ? way(path[0], path[1]) : first;
}

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), whole = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;
export const ok = (s: any): s is State => !!s && Number.isInteger(s.seed) && [s.n, s.w, s.h, s.all, s.done, s.x, s.y, s.lives, s.score, s.biggest, s.caught].every(whole) && s.w > 10 && s.h > 10 && s.w * s.h < 9000 && s.all > 0 && s.x < s.w && s.y < s.h && s.lives > 0 && Array.isArray(s.cells) && s.cells.length === s.w * s.h && s.cells.every((c: any) => c === 0 || c === 1 || c === 2) && [s.dir, s.want].every((d) => [-1, 0, 1, 2, 3].includes(d)) && [s.go, s.burn, s.t, s.field, s.safe, s.wait, s.frost, s.swift, s.ward].every(num) && ["play", "won"].includes(s.phase)
  && Array.isArray(s.line) && s.line.every((i: any) => whole(i) && s.cells[i] === 2) && s.cells.filter((c: any) => c === 2).length === s.line.length && Number.isInteger(s.from) && s.from >= -1 && s.from < s.cells.length && (!s.line.length || s.from >= 0) && Array.isArray(s.beasts) && s.beasts.length < 40 && s.beasts.every((b: any) => ["beast", "mite", "dart", "crawl"].includes(b?.kind) && [b.x, b.y, b.a, b.v, b.r, b.t].every(num) && (b.kind !== "crawl" || [0, 1, 2, 3].includes(b.a))) && s.beasts.some((b: any) => b.kind === "beast")
  && Array.isArray(s.things) && s.things.every((q: any) => [...RELICS, ...BOOSTS].includes(q?.kind) && whole(q.x) && whole(q.y) && typeof q.relic === "boolean" && num(q.left)) && Array.isArray(s.relics) && s.relics.every((p: any) => RELICS.includes(p));

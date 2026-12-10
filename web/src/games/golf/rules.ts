// Rules of Cavern Links. No imports, so check.mjs and make.mjs can play it in Node as it is.

/** The course lies on 5 by 8 squares of CELL units. */
export const COLS = 5, ROWS = 8, CELL = 2, W = COLS * CELL, H = ROWS * CELL, R = 0.2, CUP = 0.34, TOP = 17, WALL = 0.09;
export interface Seg { ax: number; ay: number; bx: number; by: number }
export interface Box { x: number; y: number; w: number; h: number }
/** Bars slide along themselves, hands turn around their middle. */
export interface Bar { x: number; y: number; dx: number; dy: number; len: number; amp: number; v: number; p: number }
export interface Hand { x: number; y: number; len: number; v: number; p: number }
/** ax, ay pulls the ball; on a strip (fast) it is thrown that way instead. */
export interface Slope extends Box { ax: number; ay: number }
export interface Gate { x: number; y: number; dx: number; dy: number; to: number }
export interface Hole {
  cells: number[]; /** Cut off each square's corners, clockwise from the upper left. */ cuts: number[][]; walls: Seg[]; tee: [number, number]; cup: [number, number]; gem: [number, number] | null;
  sand: { x: number; y: number; rx: number; ry: number }[]; water: Box[]; slopes: Slope[]; strips: Slope[]; posts: { x: number; y: number; r: number }[]; bars: Bar[]; hands: Hand[]; portals: Gate[];
}
export interface Ball { x: number; y: number; vx: number; vy: number; rolling: boolean; /** Rested here last. */ ox: number; oy: number; still: number; inside: number; gem: boolean; hits: number }
export type What = "wall" | "post" | "sand" | "water" | "portal" | "strip" | "cup" | "lip" | "rest" | "gem" | "bar";
export type Emit = (what: What, x: number, y: number, n: number) => void;

const { cos, floor, hypot, max, min, PI, sin } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
export const seeded = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---- making a hole --------------------------------------------------------------------------

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** What may turn up from which level on. At that level it always does. */
export const NEWS: [kind: string, from: number][] = [["sand", 4], ["slope", 7], ["post", 10], ["water", 13], ["bar", 16], ["portal", 20], ["hand", 24], ["strip", 28]];
export const hard = (level: number) => 1 - Math.exp(-(level - 1) / 70);

/** Always the same hole for the same seed and level. Null if the seed leads nowhere. */
export function make(seed: number, level: number): Hole | null {
  const r = seeded(seed), int = (a: number, b: number) => a + floor(r() * (b - a + 1)), d = hard(level) * (level > 6 && level % 5 === 1 ? 0.6 : 1), want = level === 1 ? 4 : level === 2 ? 5 : clamp(int(5, 7) + floor(d * 9 * (0.6 + r() * 0.6)), 5, 16);
  // A path that never touches itself.
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? -1 : y * COLS + x), path = [level < 3 ? at(2, 6) : at(int(0, 4), int(5, 7))], used = new Set(path); let way = 0, straight = 0;
  while (path.length < want) {
    const c = path[path.length - 1], x = c % COLS, y = floor(c / COLS), open = [0, 1, 2, 3].filter((k) => { const n = at(x + DIRS[k][0], y + DIRS[k][1]); return n >= 0 && !used.has(n) && DIRS.every(([a, b]) => { const m = at((n % COLS) + a, floor(n / COLS) + b); return m < 0 || m === c || !used.has(m); }); });
    if (!open.length) break; const on = open.includes(way) && (path.length < 2 || level === 1 || (straight < 3 && r() < 0.55)), k = on ? way : open[floor(r() * open.length)]; straight = k === way ? straight + 1 : 0; way = k; const n = at(x + DIRS[k][0], y + DIRS[k][1]); path.push(n); used.add(n);
  }
  if (path.length < min(want, 5 + floor(d * 6))) return null;
  const n = path.length, dir = (i: number) => DIRS.findIndex(([a, b]) => path[i + 1] - path[i] === b * COLS + a), mid = (c: number): [number, number] => [(c % COLS) * CELL + 1, floor(c / COLS) * CELL + 1], line = (i: number) => i > 0 && i < n - 1 && dir(i - 1) === dir(i);
  const h: Hole = { cells: [], cuts: [], walls: [], tee: mid(path[0]), cup: mid(path[n - 1]), gem: null, sand: [], water: [], slopes: [], strips: [], posts: [], bars: [], hands: [], portals: [] };
  const free = new Set(path.map((_, i) => i).slice(1, n - 1)), cells = new Set(path);
  const kinds = NEWS.filter(([, from]) => from <= level).map(([k]) => k), fresh = NEWS.find(([, from]) => from === level || from === level - 1)?.[0], count = kinds.length ? clamp(int(1, 2) + floor(d * 4.5 * (0.5 + r() * 0.7)), 1, n - 3) : 0, bag = [...(fresh ? [fresh] : []), ...Array.from({ length: count }, () => kinds[floor(r() * kinds.length)])];
  // Two parts with only a portal between them.
  if (bag.includes("portal")) {
    const spots = [...free].filter((i) => i >= 1 && i + 3 < n); if (spots.length) {
      const i = spots[floor(r() * spots.length)], gap = r() < 0.5 && i + 4 < n ? 2 : 1, j = i + gap + 1; for (let k = i + 1; k < j; k++) { cells.delete(path[k]); free.delete(k); } free.delete(i); free.delete(j);
      const a = mid(path[i]), b = mid(path[j]), back = DIRS[(dir(i - 1) + 2) % 4], on = DIRS[dir(j)]; h.portals.push({ x: a[0] - back[0] * 0.35, y: a[1] - back[1] * 0.35, dx: back[0], dy: back[1], to: 1 }, { x: b[0] - on[0] * 0.35, y: b[1] - on[1] * 0.35, dx: on[0], dy: on[1], to: 0 });
    }
  }
  // Wider places, with room for a shorter way or a gem.
  const extra: number[] = []; if (level > 2) for (let k = 0; k < int(0, 2) + (d > 0.4 ? 1 : 0); k++) {
    const i = int(0, n - 2), q = dir(i), s = r() < 0.5 ? (q + 1) % 4 : (q + 3) % 4, two = [path[i], path[i + 1]].map((c) => at((c % COLS) + DIRS[s][0], floor(c / COLS) + DIRS[s][1])); if (!cells.has(path[i]) || !cells.has(path[i + 1]) || two.some((c) => c < 0)) continue;
    // Never joins the two sides of a portal.
    if (h.portals.length && two.some((c) => DIRS.some(([a, b]) => { const m = at((c % COLS) + a, floor(c / COLS) + b); return used.has(m) && m !== path[i] && m !== path[i + 1]; }))) continue; for (const c of two) if (!cells.has(c)) { cells.add(c); used.add(c); extra.push(c); }
  }
  h.cells = [...cells].sort((a, b) => a - b);
  const take = (f: (i: number) => boolean) => { const c = [...free].filter(f); if (!c.length) return -1; const i = c[floor(r() * c.length)]; free.delete(i); return i; };
  const tight = (i: number) => line(i) && [1, 3].every((k) => { const [a, b] = DIRS[(dir(i) + k) % 4], c = path[i]; return !cells.has(at((c % COLS) + a, floor(c / COLS) + b)); });
  for (const k of bag) {
    if (k === "sand") { const i = take(() => true); if (i > 0) { const [x, y] = mid(path[i]); h.sand.push({ x: x + (r() - 0.5) * 0.9, y: y + (r() - 0.5) * 0.9, rx: 0.5 + r() * 0.35, ry: 0.5 + r() * 0.35 }); } }
    if (k === "slope") { const i = take(() => true); if (i > 0) { const q = DIRS[(dir(i) + [0, 1, 2, 3, 1, 3][int(0, 5)]) % 4], f = 3.2 + r() * (1 + d * 2.2), [x, y] = mid(path[i]); h.slopes.push({ x: x - 1, y: y - 1, w: 2, h: 2, ax: q[0] * f, ay: q[1] * f }); } }
    if (k === "post") { const i = take(() => true); if (i > 0) { const [x, y] = mid(path[i]); if (r() < 0.5) h.posts.push({ x, y, r: 0.26 }); else { const [a, b] = DIRS[(dir(i) + 1) % 4]; for (const m of [-1, 1]) h.posts.push({ x: x + a * 0.48 * m, y: y + b * 0.48 * m, r: 0.2 }); } } }
    if (k === "water") { const i = take(tight); if (i > 0) { const [x, y] = mid(path[i]), up = DIRS[dir(i)][0] === 0, side = r() < 0.5 ? -1 : 1, both = d > 0.25 && r() < 0.45; for (const m of both ? [-1, 1] : [side]) { const w = both ? 0.5 : 0.95, o = m < 0 ? -1 : 1 - w; h.water.push(up ? { x: x + o, y: y - 1, w, h: 2 } : { x: x - 1, y: y + o, w: 2, h: w }); } } }
    if (k === "bar") { const i = take(tight); if (i > 0) { const [x, y] = mid(path[i]), up = DIRS[dir(i)][0] === 0; h.bars.push({ x, y, dx: up ? 1 : 0, dy: up ? 0 : 1, len: 0.52, amp: 0.4, v: 1.5 + r() * (0.5 + d), p: r() * 6 }); } }
    if (k === "hand") { const i = take(() => true); if (i > 0) { const [x, y] = mid(path[i]); h.hands.push({ x, y, len: 0.62, v: (r() < 0.5 ? -1 : 1) * (1.3 + r() * (0.4 + d)), p: r() * 6 }); } }
    if (k === "strip") { const i = take(line); if (i > 0) { const [x, y] = mid(path[i]), q = DIRS[dir(i)]; h.strips.push({ x: x - 0.5, y: y - 0.5, w: 1, h: 1, ax: q[0], ay: q[1] }); } }
  }
  // Some squares have a gem a little off the way.
  const nook = extra.length ? mid(extra[floor(r() * extra.length)]) : (() => { const i = take(() => true); return i > 0 ? mid(path[i]) : null; })(); if (level > 2 && nook) h.gem = [nook[0] + (r() - 0.5) * 0.7, nook[1] + (r() - 0.5) * 0.7];
  fence(h); return h;
}
/** Walls around the squares, with slanting corners to bank off. */
function fence(h: Hole) {
  const cells = new Set(h.cells), at = (c: number, k: number) => { const x = (c % COLS) + DIRS[k][0], y = floor(c / COLS) + DIRS[k][1]; return x >= 0 && y >= 0 && x < COLS && y < ROWS && cells.has(y * COLS + x); };
  for (const c of h.cells) {
    const x = (c % COLS) * CELL, y = floor(c / COLS) * CELL, out = [0, 1, 2, 3].map((k) => !at(c, k)), n = out.filter(Boolean).length;
    const cut = [0, 1, 2, 3].map((k) => (out[k] && out[(k + 3) % 4] ? (n === 2 ? 1.15 : 0.5) : 0)); h.cuts.push(cut);
    const p = [[x, y], [x + CELL, y], [x + CELL, y + CELL], [x, y + CELL]], along = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (let k = 0; k < 4; k++) if (out[k]) {
      const [ax, ay] = p[k], [bx, by] = p[(k + 1) % 4], [ex, ey] = along[k], [px, py] = along[(k + 3) % 4], s = cut[k], e = cut[(k + 1) % 4];
      h.walls.push({ ax: ax + ex * s, ay: ay + ey * s, bx: bx - ex * e, by: by - ey * e }); if (s) h.walls.push({ ax: ax + ex * s, ay: ay + ey * s, bx: ax - px * s, by: ay - py * s });
    }
  }
  // Straight stretches become one wall.
  for (let i = 0; i < h.walls.length; i++) for (let j = 0; j < h.walls.length; j++) {
    const a = h.walls[i], b = h.walls[j]; if (i === j || hypot(a.bx - b.ax, a.by - b.ay) > 1e-6 || Math.abs((a.bx - a.ax) * (b.by - b.ay) - (a.by - a.ay) * (b.bx - b.ax)) > 1e-6) continue;
    a.bx = b.bx; a.by = b.by; h.walls.splice(j, 1); if (j < i) i--; j = -1;
  }
}
/** The same hole seen in a mirror: a new one to play, with the same par. */
export function mirror(h: Hole): Hole {
  const m = (x: number) => W - x, box = <T extends Box>(b: T): T => ({ ...b, x: W - b.x - b.w }), slope = (s: Slope): Slope => ({ ...box(s), ax: -s.ax });
  const order = h.cells.map((c, i) => ({ c: floor(c / COLS) * COLS + (COLS - 1 - (c % COLS)), k: [h.cuts[i][1], h.cuts[i][0], h.cuts[i][3], h.cuts[i][2]] }));
  return { cells: order.map((o) => o.c), cuts: order.map((o) => o.k), walls: h.walls.map((s) => ({ ax: m(s.ax), ay: s.ay, bx: m(s.bx), by: s.by })), tee: [m(h.tee[0]), h.tee[1]], cup: [m(h.cup[0]), h.cup[1]], gem: h.gem && [m(h.gem[0]), h.gem[1]],
    sand: h.sand.map((s) => ({ ...s, x: m(s.x) })), water: h.water.map(box), slopes: h.slopes.map(slope), strips: h.strips.map(slope), posts: h.posts.map((p) => ({ ...p, x: m(p.x) })), bars: h.bars.map((b) => ({ ...b, x: m(b.x), dx: -b.dx })), hands: h.hands.map((b) => ({ ...b, x: m(b.x), v: -b.v, p: PI - b.p })), portals: h.portals.map((g) => ({ ...g, x: m(g.x), dx: -g.dx })) };
}

// ---- rolling --------------------------------------------------------------------------------

export const tee = (h: Hole): Ball => ({ x: h.tee[0], y: h.tee[1], vx: 0, vy: 0, rolling: false, ox: h.tee[0], oy: h.tee[1], still: 0, inside: -1, gem: false, hits: 0 });
/** pull 0 to 1: gentle at first, for short putts. */
export const speedOf = (pull: number) => TOP * clamp(pull, 0, 1) ** 1.25;
export function strike(b: Ball, angle: number, pull: number) { const v = speedOf(pull); b.ox = b.x; b.oy = b.y; b.vx = cos(angle) * v; b.vy = sin(angle) * v; b.rolling = true; b.still = 0; b.hits = 0; }
const inside = (q: Box, x: number, y: number) => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h;
export const barAt = (g: Bar, t: number): [number, number] => { const o = g.amp * sin(g.v * t + g.p); return [g.x + g.dx * o, g.y + g.dy * o]; };
export const inSand = (h: Hole, x: number, y: number) => h.sand.some((s) => ((x - s.x) / s.rx) ** 2 + ((y - s.y) / s.ry) ** 2 < 1);

/** Off a line from a to b of some thickness that moves with (ux, uy) where it is hit. */
function bank(b: Ball, ax: number, ay: number, bx: number, by: number, thick: number, e: number, speed?: (x: number, y: number) => [number, number]) {
  const ex = bx - ax, ey = by - ay, t = clamp(((b.x - ax) * ex + (b.y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1), dx = b.x - ax - ex * t, dy = b.y - ay - ey * t, l = hypot(dx, dy); if (l >= R + thick || l === 0) return 0;
  const nx = dx / l, ny = dy / l, [ux, uy] = speed ? speed(ax + ex * t, ay + ey * t) : [0, 0]; b.x += nx * (R + thick - l); b.y += ny * (R + thick - l); const v = (b.vx - ux) * nx + (b.vy - uy) * ny; if (v >= 0) return 0; b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; return -v;
}
/** One step of dt seconds at time t. True while the ball rolls. */
export function roll(h: Hole, b: Ball, t: number, dt: number, emit: Emit): boolean {
  if (!b.rolling) {
    // Bars and hands can nudge a resting ball.
    for (const g of h.hands) { const a = g.v * t + g.p, x = cos(a) * g.len, y = sin(a) * g.len; if (bank(b, g.x - x, g.y - y, g.x + x, g.y + y, 0.09, 0.3, (px, py) => [-g.v * (py - g.y), g.v * (px - g.x)])) b.rolling = true; } return b.rolling;
  }
  const v = hypot(b.vx, b.vy), sandy = inSand(h, b.x, b.y), drag = sandy ? 13 + v * 1.2 : 1.9 + v * 0.62, slow = max(0, v - drag * dt) / (v || 1); let ax = 0, ay = 0;
  for (const s of h.slopes) if (inside(s, b.x, b.y)) { ax += s.ax; ay += s.ay; }
  b.vx = b.vx * slow + ax * dt; b.vy = b.vy * slow + ay * dt; b.x += b.vx * dt; b.y += b.vy * dt;
  for (const s of h.walls) { const k = bank(b, s.ax, s.ay, s.bx, s.by, WALL, 0.72); if (k > 0.4) { b.hits++; emit("wall", b.x, b.y, k); } }
  for (const p of h.posts) { const dx = b.x - p.x, dy = b.y - p.y, l = hypot(dx, dy); if (l < R + p.r && l > 0) { const nx = dx / l, ny = dy / l, k = b.vx * nx + b.vy * ny; b.x = p.x + nx * (R + p.r); b.y = p.y + ny * (R + p.r); if (k < 0) { b.vx -= 1.95 * k * nx; b.vy -= 1.95 * k * ny; if (k < -0.4) emit("post", p.x, p.y, -k); } } }
  for (const g of h.bars) { const [x, y] = barAt(g, t), u = g.amp * g.v * cos(g.v * t + g.p), k = bank(b, x - g.dx * g.len, y - g.dy * g.len, x + g.dx * g.len, y + g.dy * g.len, 0.11, 0.55, () => [g.dx * u, g.dy * u]); if (k > 0.5) emit("bar", b.x, b.y, k); }
  for (const g of h.hands) { const a = g.v * t + g.p, x = cos(a) * g.len, y = sin(a) * g.len, k = bank(b, g.x - x, g.y - y, g.x + x, g.y + y, 0.09, 0.55, (px, py) => [-g.v * (py - g.y), g.v * (px - g.x)]); if (k > 0.5) emit("bar", b.x, b.y, k); }
  for (const s of h.strips) if (inside(s, b.x, b.y) && b.vx * s.ax + b.vy * s.ay < 12) { b.vx += (s.ax * 12 - b.vx) * min(1, dt * 14); b.vy += (s.ay * 12 - b.vy) * min(1, dt * 14); if (b.inside !== 9) { b.inside = 9; emit("strip", b.x, b.y, 0); } }
  let door = -1; h.portals.forEach((g, i) => { if (hypot(b.x - g.x, b.y - g.y) < 0.42) door = i; });
  if (door >= 0 && b.inside !== door) { const g = h.portals[h.portals[door].to], k = max(3.2, hypot(b.vx, b.vy) * 0.9); emit("portal", b.x, b.y, door); b.x = g.x; b.y = g.y; b.vx = g.dx * k; b.vy = g.dy * k; b.inside = h.portals[door].to; } else if (door < 0 && b.inside < 9) b.inside = -1; if (b.inside === 9 && !h.strips.some((s) => inside(s, b.x, b.y))) b.inside = -1;
  if (h.gem && !b.gem && hypot(b.x - h.gem[0], b.y - h.gem[1]) < R + 0.32) { b.gem = true; emit("gem", h.gem[0], h.gem[1], 0); }
  if (h.water.some((q) => inside(q, b.x, b.y))) { emit("water", b.x, b.y, 0); b.x = b.ox; b.y = b.oy; b.vx = b.vy = 0; b.rolling = false; b.inside = -1; return false; }
  // The cup pulls a little at its edge. Too fast, and the ball jumps across.
  const cx = h.cup[0] - b.x, cy = h.cup[1] - b.y, l = hypot(cx, cy), now = hypot(b.vx, b.vy);
  if (l < CUP) { if (now < 8.5 || (now < 10.5 && l < 0.12)) { b.x = h.cup[0]; b.y = h.cup[1]; b.vx = b.vy = 0; b.rolling = false; emit("cup", b.x, b.y, now); return false; } const k = (26 * dt) / (l || 1); b.vx += cx * k; b.vy += cy * k; emit("lip", b.x, b.y, now); } else if (l < CUP + 0.22 && now < 5) { b.vx += (cx / l) * 9 * dt; b.vy += (cy / l) * 9 * dt; }
  const push = hypot(ax, ay), quiet = now < 0.16 && (push < 1.9 || sandy); if (hypot(b.vx, b.vy) < 0.5) b.still += dt; else b.still = 0;
  if (quiet || b.still > 0.6) { b.vx = b.vy = 0; b.rolling = false; b.inside = door; emit("rest", b.x, b.y, 0); return false; } return true;
}

// ---- for the tests: somebody who can see where a ball would go ------------------------------

/** Steps of 0.5 from every spot to the cup, along the course. */
export function field(h: Hole): Float32Array {
  const N = W * 4, M = H * 4, far = new Float32Array(N * M).fill(1e6), block = new Uint8Array(N * M), cells = new Set(h.cells), centre = (i: number): [number, number] => [((i % N) + 0.5) / 4, (floor(i / N) + 0.5) / 4];
  for (let i = 0; i < N * M; i++) { const [x, y] = centre(i); if (!cells.has(floor(y / CELL) * COLS + floor(x / CELL)) || h.water.some((q) => inside({ x: q.x - 0.12, y: q.y - 0.12, w: q.w + 0.24, h: q.h + 0.24 }, x, y)) || h.posts.some((p) => hypot(x - p.x, y - p.y) < p.r + 0.12)) block[i] = 1; for (const s of h.walls) { const ex = s.bx - s.ax, ey = s.by - s.ay, t = clamp(((x - s.ax) * ex + (y - s.ay) * ey) / (ex * ex + ey * ey), 0, 1); if (hypot(x - s.ax - ex * t, y - s.ay - ey * t) < 0.2) block[i] = 1; } }
  const spot = (x: number, y: number) => clamp(floor(y * 4), 0, M - 1) * N + clamp(floor(x * 4), 0, N - 1), todo = [spot(...h.cup)]; far[todo[0]] = 0;
  const doors = h.portals.map((g) => spot(g.x, g.y));
  for (let head = 0; head < todo.length; head++) { const i = todo[head], x = i % N, y = floor(i / N); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const u = x + a, w = y + b, j = w * N + u; if (u < 0 || w < 0 || u >= N || w >= M || block[j]) continue; const l = far[i] + (a && b ? 0.354 : 0.25); if (l < far[j] - 1e-3) { far[j] = l; todo.push(j); } } const k = doors.indexOf(i); if (k >= 0) { const j = doors[h.portals[k].to]; if (far[i] + 0.5 < far[j] - 1e-3) { far[j] = far[i] + 0.5; todo.push(j); } } }
  return far;
}
export const farFrom = (f: Float32Array, x: number, y: number) => { let best = 1e6; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const u = floor(x * 4) + a, v = floor(y * 4) + b; if (u >= 0 && v >= 0 && u < W * 4 && v < H * 4) best = min(best, f[v * W * 4 + u]); } return best; };
/** How a stroke would end: strokes still to come, roughly. 0 is in the cup. */
export function look(h: Hole, f: Float32Array, b: Ball, angle: number, pull: number, t: number): number {
  const q = { ...b }; let sunk = false, wet = false; strike(q, angle, pull); const emit: Emit = (w) => { if (w === "cup") sunk = true; if (w === "water") wet = true; };
  for (let i = 0; i < 700 && roll(h, q, t + i / 100, 1 / 100, emit); i++);
  if (sunk) return 0; return (wet ? 0.25 : 0) + (inSand(h, q.x, q.y) ? 0.35 : 0) + 1 + min(9, farFrom(f, q.x, q.y) / 5.5);
}
/** The best of many tries, none harder than most: some straight at the cup, the rest all around. */
export function best(h: Hole, f: Float32Array, b: Ball, t: number, tries: number, rnd: () => number, most = 1): [angle: number, pull: number, worth: number] {
  let top: [number, number, number] = [0, 0.5, 1e9]; const at = Math.atan2(h.cup[1] - b.y, h.cup[0] - b.x), need = min(1, ((2 + hypot(h.cup[0] - b.x, h.cup[1] - b.y) * 1.05) / TOP) ** 0.8);
  for (let i = 0; i < tries && top[2] > 0; i++) { const near = i < 6 ? [at + (rnd() - 0.5) * 0.03, clamp(need * (0.85 + i * 0.07), 0.08, most)] : i > tries * 0.6 ? [top[0] + (rnd() - 0.5) * 0.16, clamp(top[1] + (rnd() - 0.5) * 0.16, 0.08, most)] : [rnd() * 2 * PI, (0.2 + 0.8 * rnd()) * most], w = look(h, f, b, near[0], near[1], t); if (w < top[2]) top = [near[0], near[1], w]; }
  return top;
}
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const okBall = (b: any): b is Ball => !!b && ["x", "y", "vx", "vy", "ox", "oy", "still", "inside", "hits"].every((k) => num(b[k])) && typeof b.rolling === "boolean" && typeof b.gem === "boolean" && b.x > -1 && b.x < W + 1 && b.y > -1 && b.y < H + 1;

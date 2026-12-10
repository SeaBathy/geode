// Rules of Crystal Pinball. No imports, so check.mjs can play it in Node as it is.

// ---- the table ------------------------------------------------------------------------------
// Everything left of the launch lane is a mirror image around MID.

/** The table is W by H. Playfield from 0 to RIGHT, the launch lane right of it. */
export const W = 10, H = 18.2, RIGHT = 9.25, MID = 4.65, R = 0.27;
export const WALL = 0, SLING = 1, DROP = 2, SPOT = 3, GATE = 4, STOP = 5, BUMPER = 6, POST = 7, DOOR = 8;
/** A line with round ends, r thick on each side. A gate only stops what comes against (nx, ny). */
export interface Seg { ax: number; ay: number; bx: number; by: number; r: number; e: number; k: number; id: number; nx: number; ny: number }
export interface Disc { x: number; y: number; r: number; e: number; k: number; id: number }

const { abs, cos, floor, hypot, max, min, PI, sin } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
export const flip = (x: number) => 2 * MID - x;
export const segs: Seg[] = [], discs: Disc[] = [];
const seg = (ax: number, ay: number, bx: number, by: number, k = WALL, id = 0, r = 0.05, e = 0.42) => { segs.push({ ax, ay, bx, by, r, e, k, id, nx: 0, ny: 0 }); };
const line = (p: number[], e = 0.42) => { for (let i = 2; i < p.length; i += 2) seg(p[i - 2], p[i - 1], p[i], p[i + 1], WALL, 0, 0.05, e); };
const both = (p: number[], e = 0.42) => { line(p, e); line(p.map((v, i) => (i % 2 ? v : flip(v))), e); };

/** The big arch over everything, the launch lane included. */
export const ARCH = { x: 5, y: 5, rx: 4.97, ry: 4.75 };
export const arch: number[] = []; for (let i = 0; i <= 44; i++) { const a = PI + (PI * i) / 44; arch.push(ARCH.x + ARCH.rx * cos(a), ARCH.y + ARCH.ry * sin(a)); }
line(arch, 0.25);

/** The wedge on each side that leads a ball away from the outlane. */
export const WEDGE = [0.05, 9.3, 0.88, 11, 0.88, 11.75, 0.05, 12.3];
/** Between orbit and bumpers; the ramp's mouth is at its lower end. */
export const ISLAND = [0.98, 8.35, 0.98, 5.2, 1.08, 4.5, 1.3, 3.9, 1.62, 3.4, 1.9, 3.5, 2.74, 6.7, 2.74, 8.3];
export const MOUTH = { x0: 1.5, x1: 2.74, y: 8.15 };
line([0.03, 5, 0.03, 18.4]); line([9.97, 5, 9.97, 18.4]);
both(WEDGE); both(ISLAND); both([0.98, 8.35, 1.24, 8.75, 1.5, 8.35, 1.5, 7.4]);
/** The launch lane's wall, and the flap that lets a ball out but not back in. */
line([RIGHT, 18.4, RIGHT, 5.1]);
segs.push({ ax: RIGHT, ay: 5.1, bx: 9.72, by: 3.75, r: 0.04, e: 0.3, k: GATE, id: 0, nx: -0.958, ny: -0.284 });
// The geode in the middle, open below, with three targets in its door.
export const GEODE = [-1.1, 8.25, -1.1, 7.35, -0.94, 6.85, -0.54, 6.5, 0, 6.38, 0.54, 6.5, 0.94, 6.85, 1.1, 7.35, 1.1, 8.25].map((v, i) => (i % 2 ? v : v + MID)), HEART = { x: MID, y: 7.45 };
line(GEODE);
for (let i = 0; i < 3; i++) seg(MID - 0.9 + i * 0.63, 8.35, MID - 0.36 + i * 0.63, 8.35, DROP, i, 0.09, 0.45);
// Round targets on the wedges.
seg(0.4, 9.95, 0.78, 10.73, SPOT, 0, 0.12, 0.5); seg(flip(0.4), 9.95, flip(0.78), 10.73, SPOT, 1, 0.12, 0.5);

/** Three lanes at the very top. */
export const LANES = [-1.62, -0.54, 0.54, 1.62].map((x) => x + MID), LANE_Y = [1.75, 2.5];
for (const x of LANES) seg(x, LANE_Y[0], x, LANE_Y[1], WALL, 0, 0.1, 0.4);
discs.push({ x: 2.45, y: 1.36, r: 0.2, e: 0.4, k: STOP, id: 0 });
discs.push({ x: 3.45, y: 4.2, r: 0.56, e: 0.5, k: BUMPER, id: 0 }, { x: flip(3.45), y: 4.2, r: 0.56, e: 0.5, k: BUMPER, id: 1 }, { x: MID, y: 5.2, r: 0.56, e: 0.5, k: BUMPER, id: 2 });

/** Flippers: pivot, length between the round ends, their radii, and the angles at rest and raised (left one; the right is mirrored). */
export const FLIP = { x: 2.56, y: 15.9, len: 1.78, r0: 0.25, r1: 0.16, rest: 0.49, up: -0.53 };
/** Slingshots, and the lanes beside them that lead to the flippers or past them. */
export const SLINGS = [1.78, 12.85, 1.78, 14.32, 2.82, 14.95];
export const GUIDE = [0.98, 12.75, 0.98, 14.75, FLIP.x + 0.1, 15.62];
both(GUIDE, 0.2);
both([SLINGS[0], SLINGS[1], SLINGS[2], SLINGS[3], SLINGS[4], SLINGS[5]], 0.3);
seg(1.82, 12.85, 2.86, 14.9, SLING, 0, 0.1, 0.5); seg(flip(1.82), 12.85, flip(2.86), 14.9, SLING, 1, 0.1, 0.5);
// Shut while a ball is kept from draining there.
seg(0.05, 15.3, 0.98, 14.9, DOOR, 0, 0.07, 0.3); seg(RIGHT, 15.3, flip(0.98), 14.9, DOOR, 1, 0.07, 0.3);

/** Where the ramps run, raised above the rest, from mouth to inlane. The third number is the height. */
const left = [2.12, 8.3, 0, 2.12, 7.6, 0.25, 2.14, 6.8, 0.6, 2.05, 5.9, 0.9, 1.75, 5.2, 1, 1.25, 4.85, 1.02, 0.78, 5.1, 1, 0.52, 5.75, 0.95, 0.46, 6.8, 0.9, 0.46, 8.4, 0.75, 0.5, 10, 0.55, 0.66, 11.2, 0.4, 1, 12, 0.2, 1.36, 12.7, 0];
interface Rail { x: Float64Array; y: Float64Array; h: Float64Array; n: number; len: number }
/** Smooths the points into even steps of 0.05. */
function rail(p: number[]): Rail {
  const pts: number[][] = []; for (let i = 0; i < p.length; i += 3) pts.push(p.slice(i, i + 3));
  const fine: number[][] = [], at = (i: number) => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 16; k++) { const t = k / 16, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; fine.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
  fine.push(pts[pts.length - 1]);
  const out: number[][] = [fine[0]]; let rest = 0.05;
  for (let i = 1; i < fine.length; i++) { let [x, y, h] = fine[i - 1]; const [u, v, w] = fine[i]; let l = hypot(u - x, v - y); while (l >= rest) { const k = rest / l; x += (u - x) * k; y += (v - y) * k; h += (w - h) * k; l -= rest; rest = 0.05; out.push([x, y, h]); } rest -= l; }
  const n = out.length; return { x: Float64Array.from(out, (q) => q[0]), y: Float64Array.from(out, (q) => q[1]), h: Float64Array.from(out, (q) => q[2]), n, len: (n - 1) * 0.05 };
}
export const rails = [rail(left), rail(left.map((v, i) => (i % 3 ? v : flip(v))))];

// What is near each square of one unit, so a ball only looks at a few things.
const COLS = 12, cells: { s: Seg[]; d: Disc[] }[] = Array.from({ length: COLS * 22 }, () => ({ s: [], d: [] }));
const reach = R + 0.35;
cells.forEach((q, i) => {
  const x = (i % COLS) - 1, y = floor(i / COLS) - 1, hits = (px: number, py: number, r: number) => px > x - r && px < x + 1 + r && py > y - r && py < y + 1 + r;
  for (const s of segs) { const n = Math.ceil(hypot(s.bx - s.ax, s.by - s.ay) / 0.2); for (let k = 0; k <= n; k++) if (hits(s.ax + ((s.bx - s.ax) * k) / n, s.ay + ((s.by - s.ay) * k) / n, s.r + reach)) { q.s.push(s); break; } }
  for (const d of discs) if (hits(d.x, d.y, d.r + reach)) q.d.push(d);
});
const none = { s: [] as Seg[], d: [] as Disc[] };
export const around = (x: number, y: number) => cells[(floor(y) + 1) * COLS + floor(x) + 1] ?? none;

// ---- state ----------------------------------------------------------------------------------

/** rail: -1 on the table, else the ramp it runs on, at distance d with speed v along it. lane: still in the launch lane. fresh: just launched. held: seconds left in the geode. still: seconds without getting anywhere. */
export interface Ball { x: number; y: number; vx: number; vy: number; rail: number; d: number; v: number; lane: boolean; fresh: boolean; held: number; still: number; ox: number; oy: number }
export const RAMPS = 0, STORM = 1, COMETS = 2, SPARKS = 3;
export interface Goal { name: string; text: string; need: number; time: number }
export const GOALS: Goal[] = [{ name: "Ramp run", text: "Shoot the ramps", need: 3, time: 45 }, { name: "Bumper storm", text: "Hit the bumpers", need: 15, time: 45 }, { name: "Comet hunt", text: "Shoot the outer loops", need: 2, time: 45 }, { name: "Spark chase", text: "Hit the side targets", need: 3, time: 45 }];
export interface State {
  t: number; seed: number; score: number; /** Balls left, the one in play included. */ lives: number; balls: Ball[];
  /** Angle and speed of both flippers, from rest (0) to raised (1). */ flipA: [number, number]; flipV: [number, number];
  /** The launch spring, 0 to 1. */ pull: number; pulling: boolean;
  drops: [number, number, number]; lanes: [number, number, number]; aim: number; mult: number; doors: [number, number]; spots: [number, number]; spin: [number, number]; spinV: [number, number];
  /** Seconds of free return for lost balls, and balls waiting to be served. */ saver: number; serve: number; serveIn: number;
  goal: number; goalLeft: number; goalTime: number; next: number; done: number; rank: number; visits: number;
  /** Multiball: worth of the next jackpot, how many were hit, and whether the geode pays the big one. */ multi: boolean; heart: number; jackpot: number; jackpots: number; big: boolean;
  combo: number; comboTime: number; comboWay: number; bestCombo: number; extra: number; loops: number; ramps: number; bumps: number; lit: [number, number, number]; ball: number; waits: number; over: boolean;
}
export type What = "wall" | "bumper" | "sling" | "flip" | "flop" | "drop" | "spot" | "lane" | "skill" | "mult" | "ramp" | "ramped" | "loop" | "spin" | "open" | "enter" | "goal" | "done" | "fail" | "multi" | "jackpot" | "super" | "heart" | "launch" | "door" | "saved" | "lost" | "out" | "over" | "extra" | "combo" | "post" | "inlane" | "serve";
export type Emit = (what: What, x: number, y: number, n: number) => void;
export interface Hands { left: boolean; right: boolean; pull: boolean }

/** Pull of the sloping table, and the speed nothing goes beyond. */
export const G = 15.5, TOP = 33;
const SUB = 8, LANE_X = 9.61, REST_Y = 16.75;
export function luck(s: { seed: number }) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const fresh = (): Ball => ({ x: LANE_X, y: REST_Y, vx: 0, vy: 0, rail: -1, d: 0, v: 0, lane: true, fresh: true, held: 0, still: 0, ox: 0, oy: 0 });

export function begin(seed: number): State {
  return { t: 0, seed, score: 0, lives: 3, balls: [fresh()], flipA: [0, 0], flipV: [0, 0], pull: 0, pulling: false, drops: [1, 1, 1], lanes: [0, 0, 0], aim: 1, mult: 1, doors: [1, 0], spots: [0, 0], spin: [0, 0], spinV: [0, 0], saver: 0, serve: 0, serveIn: 0,
    goal: -1, goalLeft: 0, goalTime: 0, next: 0, done: 0, rank: 1, visits: 0, multi: false, heart: 0, jackpot: 10000, jackpots: 0, big: false, combo: 0, comboTime: 0, comboWay: -1, bestCombo: 0, extra: 0, loops: 0, ramps: 0, bumps: 0, lit: [0, 0, 0], ball: 1, waits: 0, over: false };
}
/** A ball lies in the launch lane and nothing else moves. */
export const waiting = (s: State) => s.balls.length === 1 && s.balls[0].lane && s.balls[0].vy === 0 && !s.serve;

// ---- flippers -------------------------------------------------------------------------------

const SWING = FLIP.up - FLIP.rest, RAISE = 14.4 / abs(SWING), LOWER = 13 / abs(SWING), PUSH = 1500 / abs(SWING), DROPS = 420 / abs(SWING);
export const angle = (a: number) => FLIP.rest + SWING * a;
function swing(s: State, i: number, on: boolean, dt: number) {
  const top = on ? RAISE : -LOWER, v = s.flipV[i], a = on ? PUSH : DROPS; s.flipV[i] = on ? min(top, v + a * dt) : max(top, v - a * dt);
  s.flipA[i] += s.flipV[i] * dt; if (s.flipA[i] >= 1) { s.flipA[i] = 1; s.flipV[i] = min(0, s.flipV[i]); } else if (s.flipA[i] <= 0) { s.flipA[i] = 0; s.flipV[i] = max(0, s.flipV[i]); }
}
/** The flipper is a bar that gets thinner towards its tip. The ball meets it where it is, with the speed that spot has. */
function hitFlipper(s: State, b: Ball, i: number) {
  const m = i ? -1 : 1, px = i ? flip(FLIP.x) : FLIP.x, ox = (b.x - px) * m, oy = b.y - FLIP.y; if (ox < -0.8 || ox > 2.6 || oy < -2.2 || oy > 1.9) return;
  const a = angle(s.flipA[i]), ux = cos(a), uy = sin(a), along = clamp(ox * ux + oy * uy, 0, FLIP.len), r = FLIP.r0 + ((FLIP.r1 - FLIP.r0) * along) / FLIP.len, cx = ux * along, cy = uy * along, dx = ox - cx, dy = oy - cy, l = hypot(dx, dy); if (l >= R + r || l === 0) return;
  const nx = dx / l, ny = dy / l, w = s.flipV[i] * SWING, qx = cx + nx * r, qy = cy + ny * r, sx = -w * qy, sy = w * qx;
  let vx = b.vx * m - sx, vy = b.vy - sy; const vn = vx * nx + vy * ny;
  b.x += nx * (R + r - l) * m; b.y += ny * (R + r - l);
  if (vn >= 0) return;
  // A resting flipper bounces like rubber, duller the harder it is hit. A swinging one carries the ball, which is what makes aiming possible.
  const e = vn > -1.2 ? 0 : abs(w) > 1 ? 0.2 : 0.58 / (1 + 0.022 * -vn), tx = -ny, ty = nx, vt = vx * tx + vy * ty, grip = clamp(vt, -0.1 * (1 + e) * -vn, 0.1 * (1 + e) * -vn);
  vx -= (1 + e) * vn * nx + grip * tx; vy -= (1 + e) * vn * ny + grip * ty; b.vx = (vx + sx) * m; b.vy = vy + sy; if (abs(w) > 4) b.still = 0;
}

// ---- scoring --------------------------------------------------------------------------------

const pay = (s: State, n: number) => { s.score += n * s.rank; return n * s.rank; };
const say = (s: State, emit: Emit, what: What, x: number, y: number, n: number) => emit(what, x, y, pay(s, n));
/** A ramp or loop: worth more for every other one made just before. */
function shot(s: State, way: number, x: number, y: number, emit: Emit) {
  s.combo = s.comboTime > 0 && s.comboWay !== way ? s.combo + 1 : 1; s.comboTime = 5; s.comboWay = way; s.bestCombo = max(s.bestCombo, s.combo);
  const loop = way > 1; if (loop) s.loops++; else s.ramps++;
  say(s, emit, loop ? "loop" : "ramped", x, y, (loop ? 2000 : 3000) * min(5, s.combo)); if (s.combo > 1) emit("combo", x, y, s.combo);
  if (s.heart > 0) say(s, emit, "jackpot", x, y, 15000);
  else if (s.multi && !loop && !s.big) { say(s, emit, "jackpot", x, y, s.jackpot); s.jackpot += 2500; if (++s.jackpots % 3 === 0) { s.big = true; s.drops = [0, 0, 0]; emit("open", HEART.x, HEART.y, 1); } }
  if (s.goal === (loop ? COMETS : RAMPS)) work(s, x, y, emit);
}
function work(s: State, x: number, y: number, emit: Emit) {
  if (--s.goalLeft > 0) { emit("goal", x, y, s.goalLeft); return; }
  s.done |= 1 << s.goal; const n = [0, 1, 2, 3].filter((i) => s.done & (1 << i)).length; say(s, emit, "done", x, y, 20000 + n * 5000);
  if (n === 2 && s.extra < s.rank) { s.extra++; s.lives++; emit("extra", x, y, s.lives); } s.goal = -1; pickNext(s); if (n === 4) { s.next = -1; }
}
function pickNext(s: State) { for (let i = 1; i <= 4; i++) { const k = (max(0, s.next) + i) % 4; if (!(s.done & (1 << k))) { s.next = k; return; } } }
const shut = (s: State) => { s.drops = [1, 1, 1]; };
/** A ball fell into the open geode. */
function enter(s: State, b: Ball, emit: Emit) {
  b.x = HEART.x; b.y = HEART.y; b.vx = b.vy = 0; b.held = 1.1; s.visits++; emit("enter", b.x, b.y, 0);
  if (s.heart > 0) { say(s, emit, "super", b.x, b.y, 30000); b.held = 0.5; return; }
  if (s.multi) { if (s.big) { s.big = false; say(s, emit, "super", b.x, b.y, s.jackpot * 3); } b.held = 0.5; shut(s); return; }
  shut(s);
  if (s.done === 15) { s.heart = 50; s.saver = 50; s.serve += 3; s.serveIn = 1.2; s.goal = -1; emit("heart", b.x, b.y, 0); pay(s, 50000); s.drops = [0, 0, 0]; return; }
  if (s.visits % 3 === 0) { s.multi = true; s.serve += 2; s.serveIn = 1.2; s.saver = max(s.saver, 14); s.jackpots = 0; s.big = false; emit("multi", b.x, b.y, 3); return; }
  if (s.goal < 0) { s.goal = s.next < 0 ? 0 : s.next; s.goalLeft = GOALS[s.goal].need; s.goalTime = GOALS[s.goal].time; emit("goal", b.x, b.y, -1); } else { s.goalTime += 15; say(s, emit, "super", b.x, b.y, 5000); }
}

// ---- one step -------------------------------------------------------------------------------

/** Takes the ball out of something and bounces it off. Returns how hard it hit. */
function bounce(b: Ball, nx: number, ny: number, deep: number, e: number) {
  b.x += nx * deep; b.y += ny * deep; const vn = b.vx * nx + b.vy * ny; if (vn >= 0) return 0;
  const k = vn > -1 ? 0 : e, tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, grip = clamp(vt, 0.05 * vn, -0.05 * vn);
  b.vx -= (1 + k) * vn * nx + grip * tx; b.vy -= (1 + k) * vn * ny + grip * ty; return -vn;
}
const kick = (b: Ball, nx: number, ny: number, v: number) => { const n = b.vx * nx + b.vy * ny; if (n < v) { b.vx += nx * (v - n); b.vy += ny * (v - n); } };

function touch(s: State, b: Ball, emit: Emit) {
  const q = around(b.x, b.y);
  for (const g of q.s) {
    if ((g.k === DROP && !s.drops[g.id]) || (g.k === DOOR && !s.doors[g.id]) || (g.k === GATE && b.vx * g.nx + b.vy * g.ny > 0)) continue;
    const ex = g.bx - g.ax, ey = g.by - g.ay, t = clamp(((b.x - g.ax) * ex + (b.y - g.ay) * ey) / (ex * ex + ey * ey), 0, 1), dx = b.x - g.ax - ex * t, dy = b.y - g.ay - ey * t, l = hypot(dx, dy); if (l >= R + g.r || l === 0) continue;
    const nx = dx / l, ny = dy / l;
    // From behind, the flap opens.
    if (g.k === GATE && nx * g.nx + ny * g.ny <= 0) continue;
    const hard = bounce(b, nx, ny, R + g.r - l, g.e);
    if (hard > 2.5) {
      if (g.k === SLING) { kick(b, nx, ny, 13); s.lit[2] = s.t; say(s, emit, "sling", b.x, b.y, 50); }
      else if (g.k === SPOT) spot(s, g.id, b, emit);
      else if (g.k === WALL && hard > 5) emit("wall", b.x - nx * R, b.y - ny * R, hard);
    }
    if (g.k === DROP && hard > 1.2) { s.drops[g.id] = 0; say(s, emit, "drop", g.ax + ex / 2, g.ay, 500); if (!s.drops.some(Boolean)) { emit("open", HEART.x, HEART.y, 0); pay(s, 1500); } }
    if (g.k === DOOR && hard > 0) { s.doors[g.id] = 0; b.vx = (g.id ? -1 : 1) * 0.4; b.vy = -19.5; b.x = g.id ? flip(0.52) : 0.52; b.y = min(b.y, 14.7); emit("door", b.x, b.y, g.id); }
  }
  for (const g of q.d) {
    if (g.k === STOP && !b.fresh) continue;
    const dx = b.x - g.x, dy = b.y - g.y, l = hypot(dx, dy); if (l >= R + g.r || l === 0) continue;
    const hard = bounce(b, dx / l, dy / l, R + g.r - l, g.e);
    if (g.k === BUMPER) { kick(b, dx / l, dy / l, 12.5); s.bumps++; b.fresh = false; say(s, emit, "bumper", g.x, g.y, (s.goal === STORM ? 500 : 100) * (s.heart > 0 ? 5 : 1)); s.lit[0] = g.id; if (s.goal === STORM) work(s, g.x, g.y, emit); else if (s.goal < 0 && s.done !== 15 && !s.multi && s.bumps % 5 === 0) pickNext(s); }
    else if (g.k === STOP && hard > 2) emit("post", g.x, g.y, 0);
  }
}
function spot(s: State, i: number, b: Ball, emit: Emit) {
  s.spots[i] = 1; say(s, emit, "spot", b.x, b.y, 750); if (s.goal === SPARKS) work(s, b.x, b.y, emit);
  if (s.spots[0] && s.spots[1]) { s.spots = [0, 0]; const k = s.doors[0] ? 1 : 0; if (!s.doors[k]) { s.doors[k] = 1; emit("door", k ? flip(0.5) : 0.5, 14.8, 2); } else pay(s, 2000); }
}
/** Lines on the table that notice a ball passing. */
function sense(s: State, b: Ball, y0: number, emit: Emit) {
  const over = (y: number) => (y0 < y) !== (b.y < y), up = b.y < y0;
  if (over(2.15)) for (let i = 0; i < 3; i++) if (b.x > LANES[i] && b.x < LANES[i + 1]) {
    const x = (LANES[i] + LANES[i + 1]) / 2; if (b.fresh && !up && i === s.aim) { say(s, emit, "skill", x, 2.2, 7500); s.lanes[i] = 1; } else if (!s.lanes[i]) { s.lanes[i] = 1; say(s, emit, "lane", x, 2.2, 500); } else pay(s, 100);
    b.fresh = false; if (s.lanes.every(Boolean)) { s.lanes = [0, 0, 0]; s.mult = min(6, s.mult + 1); emit("mult", x, 2.2, s.mult); pay(s, 2500); }
  }
  for (const i of [0, 1]) {
    const x = i ? flip(b.x) : b.x; if (x > 0.98 || (i && b.x > RIGHT)) continue;
    if (over(6.6)) { s.spinV[i] = clamp(b.vy * 1.3, -34, 34); emit("spin", i ? flip(0.5) : 0.5, 6.6, 0); }
    if (over(5.6) && up && !b.fresh) shot(s, 2 + i, i ? flip(0.6) : 0.6, 5.4, emit);
  }
  if (over(13.6) && !up) for (const i of [0, 1]) { const x = i ? flip(b.x) : b.x; if (x > 0.98 && x < 1.8) { emit("inlane", b.x, 13.6, i); pay(s, 100); } }
}
function ride(s: State, b: Ball, dt: number, emit: Emit) {
  const q = rails[b.rail], i = clamp(floor(b.d / 0.05), 0, q.n - 2), tx = (q.x[i + 1] - q.x[i]) / 0.05, ty = (q.y[i + 1] - q.y[i]) / 0.05, th = (q.h[i + 1] - q.h[i]) / 0.05;
  b.v += (G * ty * 0.8 - th * 22 - b.v * 0.12) * dt; b.d += b.v * dt;
  // Over the top it only has to roll down.
  if (b.d > 4.2 && b.d - b.v * dt <= 4.2 && b.v > 0) shot(s, b.rail, b.x, b.y, emit);
  if (b.d > 4.2) b.v = clamp(b.v, 3, 13);
  const k = clamp(b.d / 0.05 - i, 0, 1); b.x = q.x[i] + (q.x[i + 1] - q.x[i]) * k; b.y = q.y[i] + (q.y[i + 1] - q.y[i]) * k; b.vx = tx * b.v; b.vy = ty * b.v;
  if (b.d >= q.len) { b.rail = -1; b.vx *= 0.3; b.vy = 2.5; } else if (b.d < 0) { b.rail = -1; b.y = MOUTH.y + 0.1; }
}

function move(s: State, b: Ball, dt: number, emit: Emit) {
  if (b.held > 0) { b.held -= dt; if (b.held <= 0) { b.held = 0; b.y = HEART.y + 0.35; b.vy = 7; b.vx = (luck(s) - 0.5) * 5; } return; }
  if (b.rail >= 0) return ride(s, b, dt, emit);
  if (b.lane && b.vy === 0) return;
  const y0 = b.y; b.vy += G * dt; const v = hypot(b.vx, b.vy); if (v > TOP) { b.vx *= TOP / v; b.vy *= TOP / v; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.lane) { if (b.y > REST_Y && b.vy > 0) { b.y = REST_Y; b.vy = b.vx = 0; b.x = LANE_X; return; } if (b.x < 9.1) b.lane = false; }
  touch(s, b, emit); if (b.y > 13) { hitFlipper(s, b, 0); hitFlipper(s, b, 1); touch(s, b, emit); }
  sense(s, b, y0, emit);
  if (y0 > MOUTH.y && b.y <= MOUTH.y) for (const i of [0, 1]) { const x = i ? flip(b.x) : b.x; if (x > MOUTH.x0 && x < MOUTH.x1) { b.rail = i; b.d = 0.02; b.v = max(0, -b.vy); b.still = 0; emit("ramp", b.x, b.y, i); } }
  if (!s.drops.some(Boolean) && b.y < 7.75 && b.y > 6.6 && abs(b.x - MID) < 0.75) enter(s, b, emit);
  // A ball that found a place to rest gets a push.
  if (hypot(b.x - b.ox, b.y - b.oy) > 0.3) { b.ox = b.x; b.oy = b.y; b.still = 0; } else if ((b.still += dt) > 2.5 && !s.flipA[0] && !s.flipA[1]) { b.still = 0; b.vy -= 9; b.vx += (luck(s) - 0.5) * 8; }
}

export function step(s: State, dt: number, h: Hands, emit: Emit) {
  if (s.over) return;
  if (waiting(s)) {
    if (h.pull) { s.pulling = true; s.pull = min(1, s.pull + dt * 1.15); }
    else if (s.pulling) { const b = s.balls[0]; s.pulling = false; b.vy = -(22.75 + 7.9 * s.pull) * (1 + (luck(s) - 0.5) * 0.012); emit("launch", b.x, b.y, s.pull); s.pull = 0; if (!s.saver) s.saver = 13; }
  } else s.pulling = false;
  const idle = waiting(s); s.t += dt;
  if (!idle) {
    if (s.saver > 0) s.saver = max(0, s.saver - dt);
    if (s.comboTime > 0) s.comboTime -= dt;
    if (s.goal >= 0 && !s.multi) { s.goalTime -= dt; if (s.goalTime <= 0) { emit("fail", MID, 9, s.goal); s.goal = -1; pickNext(s); } }
    if (s.heart > 0) { s.heart -= dt; if (s.heart <= 0) { s.heart = 0; s.rank++; s.done = 0; s.next = 0; shut(s); emit("mult", MID, 9, -s.rank); } }
  }
  for (const i of [0, 1] as const) {
    const on = i ? h.right : h.left, was = s.flipA[i]; if (on && was === 0 && s.flipV[i] <= 0 && !idle) { emit("flip", i ? 6.7 : 2.6, 15.9, i); if (!s.balls.some((b) => b.fresh)) s.lanes = i ? [s.lanes[2], s.lanes[0], s.lanes[1]] : [s.lanes[1], s.lanes[2], s.lanes[0]]; }
    if (s.spinV[i]) { const a = s.spin[i]; s.spin[i] += s.spinV[i] * dt; s.spinV[i] *= 1 - 1.3 * dt; if (floor(a / PI) !== floor(s.spin[i] / PI)) say(s, emit, "spin", i ? flip(0.5) : 0.5, 6.6, 150); if (abs(s.spinV[i]) < 2) s.spinV[i] = 0; }
  }
  const d = dt / SUB;
  for (let k = 0; k < SUB; k++) {
    swing(s, 0, h.left && !idle, d); swing(s, 1, h.right && !idle, d);
    for (const b of s.balls) move(s, b, d, emit);
    for (let i = 1; i < s.balls.length; i++) for (let j = 0; j < i; j++) knock(s.balls[i], s.balls[j]);
  }
  // More balls come through the launch lane by themselves.
  if (s.serve > 0 && (s.serveIn -= dt) <= 0 && !s.balls.some((b) => b.lane)) { s.serve--; s.serveIn = 0.9; s.balls.push({ ...fresh(), fresh: false, y: REST_Y - 0.01, vy: -(25.5 + luck(s) * 4) }); emit("serve", LANE_X, REST_Y, 0); }
  for (const b of s.balls) if (b.y > H + 0.4 && !b.lane) {
    b.y = 99; const x = clamp(b.x, 0.6, 8.6);
    if (s.saver > 0) { s.serve++; s.serveIn = max(s.serveIn, 0.5); emit("saved", x, H - 1, 0); } else emit("lost", x, H - 1, 0);
  }
  if (s.balls.some((b) => b.y === 99)) s.balls = s.balls.filter((b) => b.y !== 99);
  if (s.multi && s.balls.length + s.serve <= 1) { s.multi = false; s.big = false; if (s.balls.length) shut(s); }
  if (!s.balls.length && !s.serve) {
    const bonus = pay(s, (s.ramps + s.loops) * 250 * s.mult + s.bumps * 10 * s.mult); s.lives--; s.ball++; s.ramps = s.loops = s.bumps = 0; s.mult = 1; s.saver = 0; s.heart = 0; s.combo = 0; s.comboTime = 0; shut(s);
    if (s.lives <= 0) { s.over = true; emit("over", MID, H - 1, bonus); return; }
    serve(s); emit("out", MID, H - 1, bonus);
  }
}
function serve(s: State) { s.balls = [fresh()]; s.aim = floor(luck(s) * 3); s.doors[0] = 1; s.pull = 0; s.pulling = false; s.saver = 0; }
/** Two balls of the same weight. */
function knock(a: Ball, b: Ball) {
  if (a.rail >= 0 || b.rail >= 0 || a.held || b.held) return; const dx = a.x - b.x, dy = a.y - b.y, l = hypot(dx, dy); if (l >= 2 * R || l === 0) return;
  const nx = dx / l, ny = dy / l, o = R - l / 2, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; a.x += nx * o; a.y += ny * o; b.x -= nx * o; b.y -= ny * o; if (v >= 0) return; const p = -v * 0.95; a.vx += nx * p; a.vy += ny * p; b.vx -= nx * p; b.vy -= ny * p;
}
/** One more ball, with both outlanes shut and a longer time of grace. */
export function rescue(s: State) { s.over = false; s.lives = 1; serve(s); s.doors = [1, 1]; s.saver = 25; }

/** When to press, for the pilot and the simulated players: the moment a ball is in a good place over flipper i within `ahead` seconds. */
export function wanted(s: State, i: number, ahead: number, spot: number): boolean {
  const m = i ? -1 : 1, px = i ? flip(FLIP.x) : FLIP.x;
  for (const b of s.balls) {
    if (b.rail >= 0 || b.held || b.lane || b.y < 12.5) continue;
    let x = (b.x - px) * m, y = b.y - FLIP.y, vx = b.vx * m, vy = b.vy; const ux = cos(FLIP.rest), uy = sin(FLIP.rest);
    for (let t = 0; t < ahead; t += 1 / 120) { vy += G / 120; x += vx / 120; y += vy / 120; const n = x * uy - y * ux; if (x > -0.6 && x < 2 && n < 0.52) { const q = 0.52 - n; x += uy * q; y -= ux * q; const vn = vx * uy - vy * ux; if (vn < 0) { const e = vn > -1.2 ? 1 : 1.5; vx -= e * vn * uy; vy += e * vn * ux; } } }
    const along = x * ux + y * uy, over = x * uy - y * ux; if (along > 0.25 && along < 2.25 && over < 0.85 && over > -0.3 && (along > spot || vy > 9)) return true;
  }
  return false;
}

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export function ok(s: any): s is State {
  const like = begin(0) as any, ball = fresh() as any, same = (a: any, b: any): boolean => (Array.isArray(b) ? Array.isArray(a) && a.length === b.length && a.every(num) : typeof a === typeof b && (typeof a !== "number" || num(a)));
  return !!s && Object.keys(like).every((k) => k === "balls" || same(s[k], like[k])) && Array.isArray(s.balls) && s.balls.length <= 8 && (s.balls.length > 0 || s.serve > 0) && s.balls.every((b: any) => b && Object.keys(ball).every((k) => same(b[k], ball[k])) && b.rail >= -1 && b.rail <= 1 && Number.isInteger(b.rail)) && s.lives > 0 && !s.over && Number.isInteger(s.goal) && s.goal >= -1 && s.goal < 4 && Number.isInteger(s.next) && s.next >= -1 && s.next < 4;
}

// Rules of Hoop Streak. No imports, so check.mjs can play it in Node as it is.
// Metres and seconds: x to the right, y up, z away from the player.

/** Ball radius, where it is thrown from, pull down, rim height, the usual distance, and how steeply it is thrown. */
export const R = 0.112, START = { x: 0, y: 1.48, z: 0 }, G = 9.8, RIM = 2.2, FAR = 4.5, STEEP = 0.96, TUBE = 0.022;
export const WIDER = 0, LIFE = 1, EMBER = 2, CALM = 3, SOFT = 4, GOLD = 5;
export const PERKS = ["Wider rims", "One more life", "Quicker to catch fire", "Slower hoops", "Softer rims", "More golden hoops"];

/** kind 0 plain, 1 gold (small, worth a lot), 2 a choice. It slides by amp and bobs by bob, at w radians a second. */
export interface Hoop { x: number; y: number; z: number; r: number; amp: number; bob: number; w: number; p: number; board: boolean; kind: number; perk: number }
/** A slab of crystal on the way, sliding from side to side. */
export interface Block { z: number; y: number; w: number; h: number; amp: number; v: number; p: number }
export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; rim: number; bank: boolean; in: number; done: boolean; spin: number }
export interface State {
  t: number; seed: number; score: number; lives: number; made: number; thrown: number; /** Baskets in a row, and clean ones in a row. */ streak: number; clean: number; best: number; /** Seconds the fire still burns. */ fire: number; fires: number; /** From this many baskets on, catching fire gives a life back. */ again: number;
  /** Seconds since these hoops came, for their movement. */ age: number; hoops: Hoop[]; block: Block | null; wind: number; ball: Ball | null; old: Ball[]; perks: number[]; /** Baskets since the last choice. */ since: number; over: boolean;
}
export type What = "rim" | "board" | "block" | "basket" | "miss" | "floor" | "fire" | "cold" | "next" | "pick" | "over" | "free" | "life";
export interface News { points: number; clean: boolean; bank: boolean; gold: boolean; perk: number }
export type Emit = (what: What, x: number, y: number, z: number, n: number, news?: News) => void;

const { abs, cos, floor, hypot, max, min, PI, sin, sqrt, tan } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
export function luck(s: { seed: number }) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const has = (s: State, p: number) => s.perks.reduce((n, q) => n + (q === p ? 1 : 0), 0);

// ---- the throw ------------------------------------------------------------------------------

/** Speed that reaches a hoop at distance z and height y. */
export const needed = (z: number, y = RIM) => sqrt((G * z * z) / (2 * cos(STEEP) ** 2 * (z * tan(STEEP) - (y - START.y))));
const USUAL = needed(FAR);
/** Length of a flick, as a share of the screen's height, that reaches the usual distance. A flick half as long or twice as long is only 5% weaker or stronger. */
export const FLICK = 0.24, SOFTEN = 0.07;
export const power = (length: number) => USUAL * (clamp(length, 0.05, 0.9) / FLICK) ** SOFTEN;
export const lengthFor = (v: number) => FLICK * (v / USUAL) ** (1 / SOFTEN);
/** The same flick is always the same throw: where it would cross the usual distance, in metres from the middle, and how long it was. */
export function launch(s: State, across: number, length: number) {
  if (s.ball || s.over) return; const v = power(length), vz = v * cos(STEEP);
  s.ball = { ...START, vx: (vz * across) / FAR, vy: v * sin(STEEP), vz, t: 0, rim: 0, bank: false, in: -1, done: false, spin: 0 }; s.thrown++;
}

// ---- what comes next ------------------------------------------------------------------------

export const pace = (s: State) => (1 + 0.9 * (1 - Math.exp(-s.made / 45)) + s.made * 0.003) * 0.87 ** has(s, CALM);
const hoop = (s: State, x: number, z: number, board: boolean): Hoop => ({ x, y: RIM, z, r: max(0.19, 0.342 - 0.05 * (1 - Math.exp(-s.made / 40)) - s.made * 0.00045) + 0.02 * has(s, WIDER), amp: 0, bob: 0, w: 0, p: 0, board, kind: 0, perk: 0 });
/** Choices come after the 7th basket and then after every tenth. */
export const choiceIn = (s: State) => (s.perks.length ? 10 : 7) - s.since;
function deal(s: State) {
  const n = s.made, r = () => luck(s), span = (a: number, b: number) => a + (b - a) * r(), side = () => (r() < 0.5 ? -1 : 1); s.age = 0; s.block = null; s.wind = 0;
  if (choiceIn(s) <= 0) { const bag = [WIDER, LIFE, EMBER, CALM, SOFT, GOLD].filter((p) => !(p === EMBER && has(s, EMBER) > 1) && has(s, p) < 4), a = bag[floor(r() * bag.length)], rest = bag.filter((p) => p !== a), b = rest[floor(r() * rest.length)]; s.hoops = [a, b].map((perk, i) => ({ ...hoop(s, i ? 0.55 : -0.55, FAR, true), r: 0.33, kind: 2, perk })); return; }
  // An easy one to start with, after every choice, and now and then.
  if (n < 3 || s.since === 0) { s.hoops = [hoop(s, n ? span(-0.35, 0.35) : 0, FAR, true)]; return; }
  const h = hoop(s, span(-0.62, 0.62), n < 6 ? FAR : span(4.15, 4.95), r() < (n < 14 ? 0.85 : 0.6)); s.hoops = [h];
  const kinds: number[] = []; if (n >= 9) kinds.push(1, 1); if (n >= 17) kinds.push(2); if (n >= 22) kinds.push(3); if (n >= 30) kinds.push(4, 5);
  const k = r() < min(0.85, 0.4 + n / 80) && kinds.length ? (n === 9 ? 1 : n === 17 ? 2 : n === 22 ? 3 : kinds[floor(r() * kinds.length)]) : 0, v = pace(s), also = n > 45 && r() < min(0.7, (n - 45) / 90);
  if (k === 1 || k === 4) { h.amp = span(0.3, 0.62); h.x *= 0.35; h.w = span(0.85, 1.15) * v; h.p = side() * PI * 0.5 * r(); }
  if (k === 2 || k === 4) { s.block = { z: 2.5, y: RIM + 0.72, w: span(0.42, 0.6), h: 1.5, amp: 0.75, v: span(1, 1.3) * v, p: r() * 6 }; if (k === 2) h.x *= 0.6; }
  if (k === 3 || k === 5 || also) s.wind = side() * span(0.45, 0.8 + min(0.7, n / 120));
  if (k === 5) { h.amp = span(0.15, 0.4); h.bob = span(0.12, 0.22); h.w = span(0.8, 1.1) * v; h.x *= 0.4; }
  // A small golden hoop beside it: harder, but it pays and lights the ball at once.
  if (n >= 4 && !s.block && r() < 0.24 + 0.14 * has(s, GOLD)) { const way = h.x > 0 ? -1 : 1; h.x = clamp(h.x - way * 0.12, -0.5, 0.5); h.amp = min(h.amp, 0.16); const x = h.x + way * (0.78 + h.amp * 0.5); s.hoops.push({ ...h, x: clamp(x, -0.88, 0.88), y: RIM + 0.12, r: 0.215 + 0.015 * has(s, WIDER), board: false, kind: 1 }); }
}
export function begin(seed: number): State {
  const s: State = { t: 0, seed, score: 0, lives: 3, made: 0, thrown: 0, streak: 0, clean: 0, best: 0, fire: 0, fires: 0, again: 0, age: 0, hoops: [], block: null, wind: 0, ball: null, old: [], perks: [], since: 1, over: false }; deal(s); return s;
}
/** Hoops glide to their places in the first moments. */
export const hx = (s: State, h: Hoop, more = 0) => h.x + h.amp * sin(h.w * (s.age + more) + h.p);
export const hy = (s: State, h: Hoop, more = 0) => h.y + h.bob * cos(h.w * 1.3 * (s.age + more) + h.p);
export const blockX = (s: State, b: Block, more = 0) => b.amp * sin(b.v * (s.age + more) + b.p);
export const still = (s: State) => !s.block && s.hoops.every((h) => !h.amp && !h.bob);

// ---- flight ---------------------------------------------------------------------------------

function knock(b: Ball, nx: number, ny: number, nz: number, deep: number, e: number, ux: number, uy: number) {
  b.x += nx * deep; b.y += ny * deep; b.z += nz * deep; const v = (b.vx - ux) * nx + (b.vy - uy) * ny + b.vz * nz; if (v >= 0) return 0;
  b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; b.vz -= (1 + e) * v * nz; return -v;
}
function fly(s: State, b: Ball, dt: number, emit: Emit) {
  const y0 = b.y; b.t += dt; b.vy -= G * dt; if (b.in < 0) b.vx += s.wind * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.spin += b.vz * dt * 2.2;
  if (b.in >= 0) { // through the net, then down
    b.vx *= 1 - 5 * dt; b.vz *= 1 - 5 * dt; if (b.vy < -2.6 && b.y > RIM - 0.6) b.vy = -2.6;
  } else {
    const soft = 0.4 * 0.72 ** has(s, SOFT);
    for (let i = 0; i < s.hoops.length; i++) {
      const h = s.hoops[i], x = hx(s, h), y = hy(s, h), ux = h.amp * h.w * cos(h.w * s.age + h.p), uy = -h.bob * h.w * 1.3 * sin(h.w * 1.3 * s.age + h.p), dx = b.x - x, dz = b.z - h.z, l = hypot(dx, dz);
      // The rim is a ring: find the nearest spot on it.
      if (l < h.r + 0.3 && abs(b.y - y) < 0.3 && l > 1e-6) { const qx = (dx / l) * (l - h.r), qz = (dz / l) * (l - h.r), qy = b.y - y, d = hypot(qx, qy, qz); if (d < R + TUBE && d > 1e-6) { const v = knock(b, qx / d, qy / d, qz / d, R + TUBE - d, soft, ux, uy); if (v > 0.25) { b.rim++; emit("rim", b.x, y, b.z, v); } } }
      const back = h.z + h.r + 0.1; if (h.board && abs(b.z - back) < R + 0.02 && abs(b.x - x) < 0.56 + R * 0.5 && b.y > y - 0.08 && b.y < y + 0.78 + R * 0.5) { const way = b.z < back ? -1 : 1, v = knock(b, 0, 0, way, R + 0.02 - abs(b.z - back), 0.5, ux, uy); if (v > 0.2) { b.bank = true; emit("board", b.x, b.y, back, v); } }
      if (y0 >= y && b.y < y && b.vy < 0 && l < h.r - 0.02) { score(s, b, i, emit); return; }
    }
    const k = s.block; if (k) { const x = blockX(s, k), dx = b.x - x, dy = b.y - k.y; if (abs(b.z - k.z) < R + 0.06 && abs(dx) < k.w / 2 + R * 0.8 && abs(dy) < k.h / 2 + R * 0.8) { const way = b.z < k.z ? -1 : 1; const v = knock(b, 0, 0, way, R + 0.06 - abs(b.z - k.z), 0.4, 0, 0); if (v > 0.2) emit("block", b.x, b.y, k.z, v); } }
  }
  if (b.y < R && b.vy < 0) { b.y = R; b.vy *= -0.62; b.vx *= 0.8; b.vz *= 0.8; if (b.vy > 0.8) emit("floor", b.x, 0, b.z, b.vy); }
}
/** Until this many baskets a miss costs nothing. */
export const WARM = 3;
/** Clean baskets needed in a row to catch fire, and how long it burns without another basket. */
export const ignite = (s: State) => 3 - has(s, EMBER), BURN = 5.5;
function score(s: State, b: Ball, i: number, emit: Emit) {
  const h = s.hoops[i], clean = !b.rim && !b.bank, hot = s.fire > 0; b.in = i; b.done = true;
  if (h.kind === 2) { s.perks.push(h.perk); if (h.perk === LIFE) s.lives = min(6, s.lives + 1); s.since = 0; emit("pick", b.x, b.y, b.z, h.perk, { points: 0, clean, bank: b.bank, gold: false, perk: h.perk }); next(s, b, emit); return; }
  s.made++; s.since++; s.streak++; s.best = max(s.best, s.streak); s.clean = clean ? s.clean + 1 : max(0, s.clean - 1);
  const gold = h.kind === 1, points = ((clean ? 2 : 1) + (gold ? 4 : 0) + (b.bank && !b.rim ? 1 : 0) + (h.z > 4.8 ? 1 : 0)) * (hot ? 2 : 1); s.score += points;
  emit("basket", b.x, hy(s, h), b.z, s.streak, { points, clean, bank: b.bank && !b.rim, gold, perk: -1 });
  if (hot) s.fire = BURN; else if (gold || s.clean >= ignite(s)) { s.fire = BURN; s.fires++; emit("fire", b.x, b.y, b.z, 0); if (s.lives < 3 && s.made >= s.again) { s.again = s.made + 10 + floor(s.made / 5); s.lives++; emit("life", b.x, b.y, b.z, s.lives); } }
  next(s, b, emit);
}
/** The ball that went in falls on by itself while the next hoops glide in. */
function next(s: State, b: Ball, emit: Emit) { s.old.push(b); if (s.old.length > 3) s.old.shift(); s.ball = null; deal(s); emit("next", 0, 0, 0, s.made); }

export function step(s: State, dt: number, emit: Emit) {
  if (s.over) return; s.t += dt; s.age += dt;
  if (s.fire > 0 && !s.ball && !s.hoops.some((h) => h.kind === 2)) { s.fire = max(0, s.fire - dt); if (!s.fire) { s.clean = 0; emit("cold", 0, 0, 0, 0); } }
  for (let k = 0; k < 3; k++) { if (s.ball) fly(s, s.ball, dt / 3, emit); for (const b of s.old) fly(s, b, dt / 3, () => {}); }
  if (s.old.some((b) => b.t > 4)) s.old = s.old.filter((b) => b.t <= 4);
  const b = s.ball; if (!b) return;
  const low = min(...s.hoops.map((h) => hy(s, h))) - 0.35;
  if ((b.y < low && b.vy < 0 && b.t > 0.5) || b.t > 5) {
    b.in = 9; s.old.push(b); s.ball = null; if (s.hoops[0].kind === 2) return;
    const near = s.hoops[0], far = b.z - near.z, hot = s.fire > 0, free = s.made < WARM; if (!free) s.lives--; s.streak = 0; s.clean = 0; s.fire = 0; emit(free ? "free" : "miss", b.x, b.y, b.z, far); if (hot) emit("cold", 0, 0, 0, 1);
    if (s.lives <= 0) { s.over = true; emit("over", b.x, b.y, b.z, 0); }
  }
}
/** Two more lives and an easy hoop. */
export function rescue(s: State) { s.over = false; s.lives = 2; s.ball = null; s.since = max(0, s.since); s.block = null; s.wind = 0; s.hoops = [hoop(s, 0, FAR, true)]; s.age = 0; }

/** The flick that goes in best, if the ball leaves `wait` seconds from now: [across, length], for hoop i. */
export function ideal(s: State, i: number, wait = 0): [number, number] {
  const h = s.hoops[i]; let v = needed(h.z), t = 0, x = 0; for (let k = 0; k < 4; k++) { t = h.z / (v * cos(STEEP)); v = needed(h.z, hy(s, h, wait + t)); x = hx(s, h, wait + t) - (s.wind * t * t) / 2; }
  return [(x * FAR) / h.z, lengthFor(v)];
}
/** Would this throw meet the slab? */
export function blocked(s: State, across: number, length: number, wait = 0) { const k = s.block; if (!k) return false; const t = k.z / (power(length) * cos(STEEP)); return abs((across * k.z) / FAR - blockX(s, k, wait + t)) < k.w / 2 + R + 0.04; }

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const like = (a: any, b: any) => !!a && typeof a === "object" && Object.keys(b).every((k) => typeof a[k] === typeof b[k] && (typeof b[k] !== "number" || num(a[k])));
export function ok(s: any): s is State {
  const m = begin(1), ball: Ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, rim: 0, bank: false, in: 0, done: false, spin: 0 }, block: Block = { z: 0, y: 0, w: 0, h: 0, amp: 0, v: 0, p: 0 };
  return !!s && Object.entries(m).every(([k, v]) => typeof v !== "number" || num(s[k])) && Array.isArray(s.hoops) && s.hoops.length > 0 && s.hoops.length < 4 && s.hoops.every((h: any) => like(h, m.hoops[0])) && (s.block === null || like(s.block, block)) && (s.ball === null || like(s.ball, ball)) && Array.isArray(s.old) && s.old.length < 9 && s.old.every((b: any) => like(b, ball)) && Array.isArray(s.perks) && s.perks.every((p: any) => Number.isInteger(p) && p >= 0 && p < 6) && s.lives > 0 && s.over === false;
}

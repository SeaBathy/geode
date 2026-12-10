// Rules of Lantern Break. No imports, so check.mjs can play it in Node as it is.

/** The field is W wide; the paddle's top is at PY; below H a ball is gone. In the endless game no brick may pass LINE. */
export const W = 10, H = 17.4, R = 0.21, PY = 15, PH = 0.44, LINE = 12.9;
export const PLAIN = 0, STONE = 1, BOMB = 2, GIFT = 3, PRISM = 4, GHOST = 5, KEY = 6, GATE = 7, SPIKE = 8, BUMPER = 9, CORE = 10, GEM = 11;
export const MULTI = 0, WIDE = 1, FIRE = 2, LASER = 3, CATCH = 4, SHIELD = 5, THORN = 6;

/** Middle, size, hits left. It sways (m 1) or circles (m 2) around its middle by r, at v radians a second from phase p. */
export interface Brick { k: number; x: number; y: number; w: number; h: number; hp: number; max: number; g: number; m: number; r: number; v: number; p: number; hurt: number }
/** dx, dy is a direction of length 1. hold: seconds it still sticks to the paddle, off from its middle. dull: seconds since it did anything useful. */
export interface Ball { x: number; y: number; dx: number; dy: number; kick: number; hold: number; off: number; chain: number; dull: number }
export interface Drop { k: number; x: number; y: number; pair: number }
export interface State {
  t: number; seed: number; endless: boolean; level: number; hue: number; speed: number; base: number;
  bricks: Brick[]; balls: Ball[]; drops: Drop[]; shots: { x: number; y: number }[]; fuses: { t: number; x: number; y: number; chain: number; r: number }[];
  px: number; lives: number; lost: number; score: number; rally: number; best: number; broken: number; total: number;
  wide: number; fire: number; laser: number; catching: number; shield: number; thin: number; reload: number; spit: number; drought: number; pairs: number;
  /** Endless: how far the bricks have come down, how far up they are made, and how many chunks there were. */
  scroll: number; made: number; chunks: number;
  /** Nothing is in play: the ball waits on the paddle. */
  ready: boolean; won: boolean; over: boolean;
}
export type What = "wall" | "stone" | "hurt" | "break" | "paddle" | "boom" | "drop" | "take" | "lost" | "out" | "win" | "gate" | "bumper" | "split" | "saved" | "thorn" | "crush" | "shot" | "zap";
export type Emit = (what: What, x: number, y: number, n: number, g: number) => void;

const { abs, atan2, ceil, cos, floor, hypot, max, min, PI, sin } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
/** Chance, kept in the state so a reload changes nothing. */
export function luck(s: { seed: number }) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

// ---- layouts --------------------------------------------------------------------------------

type Rnd = () => number;
interface Ring { x: number; y: number; r: number; n: number; v: number }
/** # brick, S stone, B bomb, P prism, K key, G gate, O round bumper, a digit its own colour. sway: per row, how far it slides. paint: how colours are spread. */
interface Plan { rows: string[]; sway?: number[]; paint?: number; rings?: Ring[]; core?: boolean }
const grid = (cols: number, rows: number, f: (x: number, y: number) => string) => Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) => f(x, y)).join(""));
/** Distance from the middle column: everything is symmetrical. */
const off = (x: number, cols: number) => abs(x - (cols - 1) / 2);

/** from: the first level that can have it. That level always does. */
const makers: { from: number; moves?: boolean; make: (r: Rnd, d: number) => Plan }[] = [
  // a wall with slits
  { from: 1, make: (r, d) => { const slit = floor(r() * 4), rows = 5 + floor(d * 4); return { rows: grid(9, rows, (x, y) => (off(x, 9) === slit && y > 0 ? "." : "#")) }; } },
  // pyramid, either way up
  { from: 2, make: (r, d) => { const rows = 5 + floor(d * 3), down = r() < 0.5; return { rows: grid(9, rows, (x, y) => (off(x, 9) <= (down ? rows - 1 - y : y) * 0.8 + 0.6 ? "#" : ".")), paint: 2 }; } },
  // columns
  { from: 3, make: (r, d) => { const rows = 6 + floor(d * 4), k = r() < 0.5 ? 0 : 1; return { rows: grid(9, rows, (x, y) => (x % 2 === k ? (y === rows - 1 && d > 0.2 && x % 4 === k ? "S" : "#") : y === 0 ? "#" : ".")), paint: 1 }; } },
  // zigzag bands
  { from: 4, make: (r, d) => { const n = 2 + floor(d * 2 + r()), k = 2 + floor(r() * 2); return { rows: grid(11, n * 3 + 3, (x, y) => { const q = y - abs((off(x, 11) % (2 * k)) - k); return q >= 0 && q < n * 3 && q % 3 < 2 ? "#" : "."; }), paint: 3 }; } },
  // a hollow arena with a treasure inside
  { from: 6, make: (_, d) => ({ rows: grid(11, 10, (x, y) => { const o = off(x, 11), v = abs(y - 4.5); return o <= 1 && v < 1 ? (o ? "#" : "B") : o < 4 && v < 3.5 ? "." : d > 0.25 && o === 5 && v === 4.5 ? "S" : "#"; }), paint: 2 }) },
  // mirrored noise, smoothed into caves
  { from: 7, make: (r, d) => {
    const rows = 9 + floor(d * 2); let g = Array.from({ length: rows }, () => Array.from({ length: 6 }, () => r() < 0.6));
    const at = (x: number, y: number) => y >= 0 && y < rows && x < 6 && g[y][abs(x)];
    for (let i = 0; i < 2; i++) g = g.map((row, y) => row.map((_, x) => { let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (at(x + a, y + b)) n++; return n >= 5 || (n === 4 && at(x, y)); }));
    const thin = g.flat().filter(Boolean).length < 20; return { rows: grid(11, rows, (x, y) => (g[y][off(x, 11)] || (thin && y < 4) ? "#" : ".")), paint: 2 };
  } },
  // chequers
  { from: 8, make: (r, d) => { const n = r() < 0.5 ? 1 : 2; return { rows: grid(9, 8 + floor(d * 3), (x, y) => ((floor(x / n) + floor(y / n)) % 2 ? "." : "#")), paint: 2 }; } },
  // a cave: stone walls, open below
  { from: 9, make: (r, d) => { const rows = 8 + floor(d * 2), mouth = r() < 0.5 ? 1 : 2; return { rows: grid(9, rows, (x, y) => { const o = off(x, 9); return y === rows - 1 ? (o > mouth ? "S" : ".") : o === 4 ? (y > 2 ? "S" : "#") : y === rows - 2 && o <= mouth ? "." : "#"; }) }; } },
  // rows that slide against each other
  { from: 12, moves: true, make: (r, d) => { const rows = 7 + 2 * floor(d * 2), hole = 1 + floor(r() * 2); return { rows: grid(11, rows, (x, y) => (y % 2 || off(x, 11) > 3.5 || (off(x, 11) < hole && y % 4 === 2) ? "." : "#")), sway: Array.from({ length: rows }, (_, y) => (y % 4 ? -1 : 1) * (1.1 + d * 0.5)) }; } },
  // two halls with a stone pillar between
  { from: 14, make: (r, d) => { const gap = floor(r() * 3) + 2; return { rows: grid(11, 8 + floor(d * 2), (x, y) => { const o = off(x, 11); return o === 0 ? (y > 1 ? "S" : "P") : o === 1 ? "." : (y + o) % gap === 0 && y > 0 ? "." : "#"; }), paint: 1 }; } },
  // a locked vault: the key is outside
  { from: 17, make: (r) => { const key = r() < 0.5 ? 0 : 8, n = r() < 0.5 ? 1 : 2; return { rows: grid(9, 9, (x, y) => { const o = off(x, 9); if (y === 8) return x === key ? "K" : x === 8 - key ? "#" : "."; if (o === 4) return y < 7 ? "#" : "."; if (o === 3 || y === 7) return "."; if (y === 0 || o === 2) return "S"; if (y === 6) return "G"; return o === 0 && y === 3 ? "B" : y % n ? "." : "#"; }) }; } },
  // round bumpers between clusters
  { from: 21, make: (r, d) => { const a = r() < 0.5 ? 3 : 0, b = a ? 0 : 4, near = (o: number, y: number) => max(abs(o - a), abs(y - 7)) <= 1 || max(abs(o - b), abs(y - 4)) <= 1; return { rows: grid(11, 10, (x, y) => { const o = off(x, 11); return (o === a && y === 7) || (o === b && y === 4) ? "O" : near(o, y) ? "." : y < 3 + floor(d * 2) || (y < 7 && o % 2 === 1) ? "#" : "."; }) }; } },
  // circling crystals
  { from: 24, moves: true, make: (r, d) => { const v = 0.5 + d * 0.35, n = 9 + floor(d * 3); return r() < 0.5 ? { rows: [], rings: [{ x: 2.75, y: 2.6, r: 1.75, n: n - 1, v }, { x: 7.25, y: 2.6, r: 1.75, n: n - 1, v: -v }, { x: 5, y: 6.2, r: 1.6, n: n - 2, v }] } : { rows: ["...........", "...........", "...........", "...........", ".....#.....", "....###....", "....#.#....", "....###....", ".....#....."], rings: [{ x: 5, y: 3.6, r: 2.6, n, v }, { x: 5, y: 3.6, r: 3.85, n: n + 5, v: -v * 0.7 }] }; } },
  // slanting steps held by stones
  { from: 27, make: (r, d) => { const flip = r() < 0.5; return { rows: grid(11, 9, (x, y) => { const q = (flip ? x : 10 - x) + y; return q % 5 === 4 ? (y > 1 && y % 3 === 1 && d > 0.2 ? "S" : ".") : y > 6 && q % 5 < 2 ? "." : "#"; }), paint: 3 }; } },
];

/** How hard, 0 to 1: rises quickly at first, still rising past level 150, with an easier level after every guardian and every picture. */
export const hard = (level: number) => (1 - Math.exp(-(level - 1) / 60)) * (level < 11 ? 1 : level % 10 === 1 ? 0.7 : level % 10 === 6 ? 0.85 : 1);

function planFor(level: number, r: Rnd, d: number, pictures: string[][]): Plan {
  if (level === 1) return { rows: grid(7, 4, (x, y) => (y === 3 && off(x, 7) > 2 ? "." : "#")) };
  if (level % 10 === 0) { const n = 8 + min(4, floor(level / 30)), v = 0.55 + d * 0.4; return { rows: [], core: true, rings: [{ x: 5, y: 3.9, r: 2.35, n, v }, ...(level > 10 ? [{ x: 5, y: 3.9, r: 3.75, n: n + 4, v: v * -0.65 }] : [])] }; }
  if (level % 10 === 5) return { rows: pictures[(floor(level / 10) + (level > pictures.length * 10 ? floor(r() * pictures.length) : 0)) % pictures.length] };
  const open = makers.filter((m) => m.from <= level);
  return (open.find((m) => m.from === level) ?? open[floor(r() * open.length)]).make(r, d);
}

export const HUES = [[0, 6, 3], [1, 4, 6], [2, 4, 5], [3, 5, 0], [6, 1, 7], [4, 2, 3], [5, 3, 7], [0, 1, 4]];
const brick = (k: number, x: number, y: number, w: number, h: number, hp: number, g: number): Brick => ({ k, x, y, w, h, hp, max: hp, g, m: 0, r: 0, v: 0, p: 0, hurt: -9 });
export const breakable = (b: Brick) => b.k !== STONE && b.k !== GATE && b.k !== BUMPER;
const KINDS: Record<string, number> = { S: STONE, B: BOMB, P: PRISM, K: KEY, G: GATE, O: BUMPER };

/** Turns a plan into bricks with their top at y = top. */
function build(p: Plan, top: number, level: number, d: number, hue: number, r: Rnd): Brick[] {
  const out: Brick[] = [], cols = p.rows[0]?.length ?? 11, pal = HUES[hue % 8], cw = ((W - 0.3) / cols) * (p.sway ? 0.86 : 1), ch = clamp(cw * 0.52, 0.46, 0.6), paint = p.paint ?? 0, left = W / 2 - (cw * cols) / 2;
  p.rows.forEach((row, y) => [...row].forEach((q, x) => {
    if (q === ".") return;
    const o = off(x, cols), shade = paint === 1 ? o : paint === 2 ? (o + abs(y - p.rows.length / 2)) / 2 : paint === 3 ? (x + y) / 3 : y / 2;
    const k = KINDS[q] ?? PLAIN, b = brick(k, left + (x + 0.5) * cw, top + (y + 0.5) * ch, cw - 0.07, ch - 0.07, 1, q >= "0" && q <= "7" ? +q : pal[floor(shade) % 3]);
    if (k === BUMPER) b.w = b.h = 1.05;
    if (p.sway?.[y]) { b.m = 1; b.r = p.sway[y]; b.v = 0.7 + d * 0.5; }
    out.push(b);
  }));
  for (const c of p.rings ?? []) for (let i = 0; i < c.n; i++) out.push({ ...brick(PLAIN, c.x, c.y + top, 0.82, 0.48, 1, pal[c.v > 0 ? 0 : 1]), m: 2, r: c.r, v: c.v, p: (i * 2 * PI) / c.n });
  if (p.core) out.push(brick(CORE, 5, 3.9 + top, 2.3, 1.8, 8 + min(16, floor(level / 10) * 2), pal[2]));
  // Special bricks take the place of plain ones. With prefer, only the 45% that score lowest can be picked.
  const plain = () => out.filter((b) => b.k === PLAIN && b.hp === 1), n = plain().length;
  const pick = (times: number, f: (b: Brick) => void, prefer?: (b: Brick) => number) => { for (let i = 0; i < times; i++) { let c = plain(); if (!c.length) return; if (prefer) c = c.sort((a, b) => prefer(a) - prefer(b)).slice(0, ceil(c.length * 0.45)); f(c[floor(r() * c.length)]); } };
  pick(clamp(ceil(n / 12), 2, 6), (b) => { b.k = GIFT; });
  pick(level < 2 ? 1 : 2 + floor(r() * 2), (b) => { b.k = GEM; }, (b) => b.y);
  if (level >= 4 && !p.core) pick(1 + floor(r() * 2 + n / 45), (b) => { b.k = BOMB; });
  if (level >= 8) pick(r() < 0.6 ? 1 : 0, (b) => { b.k = PRISM; });
  if (level >= 13) pick(r() < 0.45 ? floor(n * (0.06 + d * 0.08)) : 0, (b) => { b.k = GHOST; b.p = r(); });
  if (level >= 23) pick(r() < 0.6 ? 1 + floor(d * 3) : 0, (b) => { b.k = SPIKE; });
  if (level >= 3) pick(floor(n * min(0.7, d * 0.85)), (b) => { b.hp = b.max = d > 0.55 && r() < (d - 0.5) * 0.8 ? 3 : 2; }, (b) => b.y);
  return out;
}

/** Everything that can be broken can be reached from below, the key first where there are gates. */
export function reachable(bricks: Brick[]): boolean {
  const N = 40, cell = W / N, hits = (b: Brick, i: number, more: number) => abs(((i % N) + 0.5) * cell - b.x) < b.w / 2 + more && abs((floor(i / N) + 0.5) * cell - b.y) < b.h / 2 + more;
  const flood = (open: boolean) => {
    const g = new Uint8Array(N * N), todo: number[] = [], walls = bricks.filter((b) => b.k === STONE || b.k === BUMPER || (b.k === GATE && !open));
    for (const b of walls) for (let i = 0; i < N * N; i++) if (hits(b, i, R * 0.95)) g[i] = 1;
    for (let i = N * N - N; i < N * N; i++) if (!g[i]) { g[i] = 2; todo.push(i); }
    while (todo.length) { const i = todo.pop()!, x = i % N; for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && !g[j]) { g[j] = 2; todo.push(j); } }
    return g;
  };
  const touched = (g: Uint8Array, b: Brick) => b.m > 0 || g.some((v, i) => v === 2 && hits(b, i, 0.3));
  if (bricks.some((b) => b.k === GATE)) { const shut = flood(false); if (!bricks.some((b) => b.k === KEY && touched(shut, b))) return false; }
  const g = flood(true); return bricks.every((b) => !breakable(b) || touched(g, b));
}

const blank = (seed: number, endless: boolean, level: number): State => ({
  t: 0, seed, endless, level, hue: 0, speed: 7, base: 2.4, bricks: [], balls: [], drops: [], shots: [], fuses: [], px: W / 2, lives: 3, lost: 0, score: 0, rally: 0, best: 0, broken: 0, total: 0,
  wide: 0, fire: 0, laser: 0, catching: 0, shield: 0, thin: 0, reload: 0, spit: 0, drought: 0, pairs: 0, scroll: 0, made: 0, chunks: 0, ready: true, won: false, over: false,
});
const park = (s: State) => { s.balls = [{ x: s.px, y: PY - R, dx: 0, dy: -1, kick: 0, hold: 1e6, off: 0, chain: 0, dull: 0 }]; s.ready = true; s.rally = 0; };

export function make(level: number, random: Rnd, pictures: string[][]): State {
  const d = hard(level);
  for (let i = 0; ; i++) {
    const s = blank(floor(random() * 2 ** 31), false, level), r = () => luck(s); s.hue = floor((level - 1) / 5) % 8; s.speed = level === 1 ? 9.4 : 10.2 + d * 6; s.base = level < 3 ? 2.6 : 2.4 - d * 0.8;
    s.bricks = build(planFor(level, r, d, pictures), 1.2, level, d, s.hue, r); s.total = s.bricks.filter(breakable).length;
    if (reachable(s.bricks) || i > 20) { park(s); return s; }
  }
}

export function endless(seed: number, pictures: string[][]): State { const s = blank(seed, true, 1); s.made = 5.6; grow(s, pictures); park(s); return s; }
/** Endless: more bricks above the top of the picture. Call it now and then. */
export function grow(s: State, pictures: string[][]) {
  while (s.made + s.scroll > -1) {
    const n = ++s.chunks, level = 1 + (n - 1) * 4, d = hard(level) * 0.7, r = () => luck(s), open = makers.filter((m) => m.from <= level && m.from !== 24 && m.from !== 17);
    const p: Plan = n === 1 ? { rows: grid(8, 4, () => "#") } : n % 4 === 0 ? { rows: pictures[floor(r() * pictures.length)] } : open[floor(r() * open.length)].make(r, d);
    const list = build(p, 0, level, d, floor(n / 2), r), top = s.made - max(...list.map((b) => b.y + b.h / 2)) - 0.6;
    for (const b of list) b.y += top; s.bricks.push(...list); s.made = top;
  }
}
export const drift = (s: State) => 0.1 + 0.3 * (1 - Math.exp(-s.t / 150));

// ---- play -----------------------------------------------------------------------------------

export const width = (s: State) => s.base * (s.wide > 0 ? 1.5 : 1) * (s.thin > 0 ? 0.65 : 1);
export const pace = (s: State) => s.speed * (1 + min(0.28, s.rally * 0.009)) * min(1, 0.75 + s.t * 0.05);
export const bx = (s: State, b: Brick) => (b.m === 1 ? b.x + b.r * sin(s.t * b.v + b.p) : b.m === 2 ? b.x + b.r * cos(s.t * b.v + b.p) : b.x);
export const by = (s: State, b: Brick) => b.y + s.scroll + (b.m === 2 ? b.r * 0.78 * sin(s.t * b.v + b.p) : 0);
/** A ghost brick is there for two thirds of the time. */
export const solid = (s: State, b: Brick) => b.k !== GHOST || (s.t * 0.22 + b.p) % 1 < 0.66;
const round = (b: Brick) => b.k === BUMPER || b.k === CORE;
/** No ball flies nearly level: that is dull. */
const tidy = (b: Ball) => { const l = hypot(b.dx, b.dy) || 1; b.dx /= l; b.dy /= l; if (abs(b.dy) < 0.28) { b.dy = 0.28 * (b.dy < 0 ? -1 : 1); b.dx = 0.96 * (b.dx < 0 ? -1 : 1); } };
const turn = (b: Ball, a: number) => { const c = cos(a), n = sin(a), x = b.dx * c - b.dy * n; b.dy = b.dx * n + b.dy * c; b.dx = x; tidy(b); };
/** Up and away, a radians from straight up. */
const aim = (b: Ball, a: number) => { b.dx = sin(a); b.dy = -cos(a); tidy(b); };
/** After a few seconds of bouncing about for nothing, every bounce goes a little wrong. */
const stray = (s: State, b: Ball) => { if (b.dull > 3.5) turn(b, (luck(s) - 0.5) * min(0.9, (b.dull - 3) * 0.12)); };

function smash(s: State, b: Brick, hits: number, chain: number, emit: Emit) {
  const x = bx(s, b), y = by(s, b); b.hp -= hits; b.hurt = s.t; s.drought = 0;
  if (b.hp > 0) { s.score += 5; emit("hurt", x, y, chain, b.g); return; }
  b.hp = 0; s.broken++; s.best = max(s.best, chain); s.score += b.k === CORE ? 500 : 10 * min(20, max(1, chain)); emit("break", x, y, chain, s.bricks.indexOf(b));
  if (b.k === BOMB) s.fuses.push({ t: 0.09, x, y, chain, r: 1 });
  if (b.k === KEY) for (const q of s.bricks) if (q.k === GATE) { q.hp = 0; emit("gate", bx(s, q), by(s, q), 0, q.g); }
  if (b.k === SPIKE) s.drops.push({ k: THORN, x, y, pair: 0 });
  if (b.k === GIFT) gift(s, x, y, emit);
  if (b.k === PRISM) { emit("split", x, y, 2, b.g); for (const a of [-0.7, 0.7]) if (s.balls.length < 14) s.balls.push({ x, y, dx: sin(a), dy: cos(a), kick: 0, hold: 0, off: 0, chain, dull: 0 }); }
  // A fallen guardian takes the rest with it, one after the other.
  if (b.k === CORE) for (const q of s.bricks) if (q.hp > 0) s.fuses.push({ t: 0.05 + luck(s) * 0.6, x: bx(s, q), y: by(s, q), chain, r: 0.5 });
}
/** Two gifts fall side by side: catching one breaks the other. */
function gift(s: State, x: number, y: number, emit: Emit) {
  const bag = [MULTI, MULTI, WIDE, FIRE, LASER, CATCH, SHIELD].filter((k) => !(k === WIDE && s.wide > 6) && !(k === SHIELD && s.shield > 0) && !(k === CATCH && s.catching > 4));
  const a = bag[floor(luck(s) * bag.length)], rest = bag.filter((k) => k !== a), b = rest[floor(luck(s) * rest.length)];
  if (s.level === 1 && !s.endless) s.drops.push({ k: s.pairs++ ? WIDE : MULTI, x, y, pair: 0 });
  else { const m = clamp(x, 1.9, W - 1.9), pair = ++s.pairs; s.drops.push({ k: a, x: m - 1.3, y, pair }, { k: b, x: m + 1.3, y, pair }); }
  emit("drop", x, y, a, 0);
}
function take(s: State, k: number) {
  if (k === MULTI) for (const b of [...s.balls]) for (const a of [-0.42, 0.42]) if (s.balls.length < 14) { const q = { ...b, hold: 0, dull: 0, chain: 0 }; if (b.hold > 0) aim(q, a); else turn(q, a); s.balls.push(q); }
  if (k === WIDE) s.wide = 16;
  if (k === FIRE) s.fire = 6.5;
  if (k === LASER) { s.laser = 7; s.reload = 0; }
  if (k === CATCH) s.catching = 14;
  if (k === SHIELD) s.shield = 1;
  if (k === THORN) s.thin = 7;
}

/** Sends the waiting ball off, towards a (radians from straight up). */
export function launch(s: State, a: number) { s.ready = false; for (const b of s.balls) { b.hold = 0; aim(b, clamp(a, -1.05, 1.05)); } }
/** Lifting the thumb lets a caught ball go. */
export function release(s: State) { if (!s.ready) for (const b of s.balls) if (b.hold > 0) b.hold = 1e-6; }

/** How deep a ball is in a brick, 0 for not at all, with the way out in nx, ny. */
let nx = 0, ny = 0;
function depth(s: State, q: Brick, b: Ball) {
  const ox = b.x - bx(s, q), oy = b.y - by(s, q), w = q.w / 2, h = q.h / 2;
  if (abs(ox) >= w + R || abs(oy) >= h + R || !solid(s, q)) return 0;
  if (round(q)) { const l = hypot(ox / (w + R), oy / (h + R)); if (l >= 1) return 0; const gx = ox / (w + R) ** 2, gy = oy / (h + R) ** 2, m = hypot(gx, gy); nx = m ? gx / m : 0; ny = m ? gy / m : 1; return (1 - l) * (h + R); }
  const ex = ox - clamp(ox, -w, w), ey = oy - clamp(oy, -h, h), l = hypot(ex, ey);
  if (l >= R) return 0;
  if (l > 1e-9) { nx = ex / l; ny = ey / l; return R - l; }
  if (w - abs(ox) < h - abs(oy)) { nx = ox < 0 ? -1 : 1; ny = 0; return R + w - abs(ox); }
  nx = 0; ny = oy < 0 ? -1 : 1; return R + h - abs(oy);
}

export function step(s: State, dt: number, want: number, emit: Emit) {
  if (s.over) return;
  const half = width(s) / 2, was = s.px, slid = (s.px = clamp(want, half, W - half)) - was;
  if (s.ready) { for (const b of s.balls) { b.x = s.px; b.y = PY - R; } return; }
  s.t += dt; s.drought += dt;
  for (const k of ["wide", "fire", "laser", "catching", "thin"] as const) s[k] = max(0, s[k] - dt);
  if (s.endless) sink(s, dt, emit);

  const left = s.bricks.filter(breakable), pull = left.length <= 5 && !s.endless ? clamp(s.drought - 3, 0, 8) * 0.3 : clamp(s.drought - 10, 0, 8) * 0.25, v = pace(s);
  for (const b of s.balls) {
    if (b.hold > 0) { b.hold -= dt; b.x = clamp(s.px + b.off, R, W - R); b.y = PY - R; if (b.hold <= 0) { b.hold = 0; aim(b, (b.off / half) * 1.05); } continue; }
    b.dull += dt; b.kick = max(0, b.kick - dt * 1.4);
    // While it climbs, the ball leans the way the paddle goes.
    if (b.dy < 0 && slid) turn(b, clamp(slid, -0.5, 0.5) * 0.045);
    // The last stones, and any after a long dry spell, call the ball to them.
    if (pull > 0 && left.length && b.y < PY - 2) {
      let vx = 0, vy = 0, far = 1e9; for (const q of left) { const x = bx(s, q) - b.x, y = by(s, q) - b.y, l = hypot(x, y); if (l < far) { far = l; vx = x; vy = y; } }
      turn(b, clamp(atan2(b.dx * vy - b.dy * vx, b.dx * vx + b.dy * vy), -pull * dt, pull * dt));
    }
    const go = v * (1 + b.kick * 0.45) * dt; b.x += b.dx * go; b.y += b.dy * go;
    if (b.x < R || b.x > W - R || b.y < R) {
      if (b.y < R) { b.y = R; b.dy = abs(b.dy); } else { b.dx = b.x < R ? abs(b.dx) : -abs(b.dx); } b.x = clamp(b.x, R, W - R);
      emit("wall", b.x, b.y, 0, 0); stray(s, b);
    }
    // Only the brick it is deepest in counts, so it never trips over the gap between two.
    let hit: Brick | null = null, deep = 0, ux = 0, uy = 0;
    for (const q of s.bricks) if (q.hp > 0) { const l = depth(s, q, b); if (l > deep) { deep = l; hit = q; ux = nx; uy = ny; } }
    if (hit) {
      const burn = s.fire > 0 && breakable(hit) && hit.k !== CORE;
      if (!burn) { const dot = b.dx * ux + b.dy * uy; if (dot < 0) { b.dx -= 2 * dot * ux; b.dy -= 2 * dot * uy; } b.x = clamp(b.x + ux * deep, R, W - R); b.y += uy * deep; tidy(b); }
      if (breakable(hit)) { b.dull = 0; smash(s, hit, burn ? 9 : 1, ++b.chain, emit); }
      else { hit.hurt = s.t; stray(s, b); if (hit.k === BUMPER) { b.kick = 1; s.score += 5; emit("bumper", bx(s, hit), by(s, hit), 0, hit.g); } else emit("stone", b.x, b.y, 0, 7); }
    }
    // The paddle, wherever it has been during this step, with a little grace at the ends.
    if (b.dy > 0 && b.y > PY - R && b.y < PY + PH && b.x > min(was, s.px) - half - R * 0.8 && b.x < max(was, s.px) + half + R * 0.8) {
      const o = clamp((b.x - s.px) / half, -1, 1), came = atan2(b.dx, b.dy), hold = s.catching > 0 && s.balls.every((q) => q.hold <= 0); b.y = PY - R; s.rally++; b.dull = 0;
      if (hold) { b.hold = 1.6; b.off = o * half; } else aim(b, clamp(o * 1.02 + came * 0.18 + slid * 0.35, -1.12, 1.12));
      emit("paddle", b.x, PY, b.chain, hold ? 1 : 0); b.chain = 0;
    } else if (b.y > PY + 1.1 && s.shield > 0 && b.dy > 0) { s.shield = 0; b.y = PY + 1.1; b.dy = -b.dy; b.dull = 0; emit("saved", b.x, b.y, 0, 6); }
    if (b.y > H + 0.5) emit("lost", clamp(b.x, 0.5, W - 0.5), H - 0.4, s.balls.length, 0);
  }
  // If that does not help either, the light jumps across by itself.
  const patient = left.length <= 5 && !s.endless ? 11 : 22, lamp = s.drought > patient && s.balls.find((b) => b.hold <= 0);
  if (lamp && left.length) { const q = left.reduce((a, b) => (hypot(bx(s, b) - lamp.x, by(s, b) - lamp.y) < hypot(bx(s, a) - lamp.x, by(s, a) - lamp.y) ? b : a)); emit("zap", bx(s, q), by(s, q), lamp.x, lamp.y); smash(s, q, 1, 1, emit); s.drought = patient - 5; }
  if (s.balls.some((b) => b.y > H + 0.5)) s.balls = s.balls.filter((b) => b.y <= H + 0.5);

  for (const d of s.drops) {
    d.y += (d.k === THORN ? 4.4 : 3.1) * dt;
    if (d.y < PY - 0.3 || d.y > PY + PH + 0.2 || abs(d.x - s.px) > half + 0.35) continue;
    take(s, d.k); if (d.k !== THORN) s.score += 50; emit(d.k === THORN ? "thorn" : "take", d.x, PY, d.k, 0); d.y = 99; if (d.pair) for (const q of s.drops) if (q.pair === d.pair) q.y = 99;
  }
  if (s.drops.some((d) => d.y > H)) s.drops = s.drops.filter((d) => d.y <= H);

  if (s.laser > 0 && (s.reload -= dt) <= 0) { s.reload = 0.34; s.shots.push({ x: s.px - half * 0.8, y: PY - 0.2 }, { x: s.px + half * 0.8, y: PY - 0.2 }); emit("shot", s.px, PY, 0, 2); }
  for (const q of s.shots) {
    q.y -= 17 * dt;
    for (const b of s.bricks) if (b.hp > 0 && q.y > 0 && abs(q.x - bx(s, b)) < b.w / 2 + 0.06 && abs(q.y - by(s, b)) < b.h / 2 + 0.1 && solid(s, b)) { if (breakable(b)) smash(s, b, 1, 1, emit); else emit("stone", q.x, q.y, 0, 7); q.y = -9; }
  }
  if (s.shots.length) s.shots = s.shots.filter((q) => q.y > 0);

  for (const f of s.fuses) {
    f.t -= dt; if (f.t > 0) continue;
    const bomb = f.r === 1; if (bomb) emit("boom", f.x, f.y, f.chain, 4);
    for (const b of s.bricks) if (b.hp > 0 && hypot(max(0, abs(bx(s, b) - f.x) - b.w / 2), max(0, abs(by(s, b) - f.y) - b.h / 2)) < (bomb ? 1 : 0.1)) {
      if (breakable(b)) smash(s, b, bomb ? (b.k === CORE ? 2 : 3) : 9, f.chain + 1, emit); else if (b.k === STONE) { b.hp = 0; emit("gate", bx(s, b), by(s, b), 0, 7); }
    }
  }
  if (s.fuses.length) s.fuses = s.fuses.filter((f) => f.t > 0);

  // Guardians throw thorns from level 30 on.
  const core = s.level >= 30 && s.bricks.find((b) => b.k === CORE && b.hp > 0);
  if (core && (s.spit += dt) > 6.5) { s.spit = 0; s.drops.push({ k: THORN, x: clamp(s.px + (luck(s) - 0.5) * 3, 1, W - 1), y: core.y + 1, pair: 0 }); emit("drop", core.x, core.y + 1, THORN, 0); }

  if (s.bricks.some((b) => b.hp <= 0)) s.bricks = s.bricks.filter((b) => b.hp > 0);
  if (!s.endless && !s.fuses.length && !s.bricks.some(breakable)) { s.won = s.over = true; emit("win", W / 2, 5, 0, 0); return; }
  if (!s.balls.length) {
    s.lives--; s.lost++; s.wide = s.fire = s.laser = s.catching = s.thin = 0; s.shots = []; s.drops = [];
    if (s.lives > 0) park(s); else s.over = true;
    emit("out", s.px, PY, s.lives, 0);
  }
}
/** Endless: everything comes down. Stones crumble at the line; anything else there costs the balls in play, and clears some room. */
function sink(s: State, dt: number, emit: Emit) {
  s.scroll += drift(s) * dt; s.speed = 10.2 + 5.2 * (1 - Math.exp(-s.t / 130)); s.base = 2.4 - 0.7 * (1 - Math.exp(-s.t / 150));
  const low = s.bricks.filter((b) => by(s, b) + b.h / 2 > LINE); if (!low.length) return;
  const crossed = low.some(breakable);
  for (const b of s.bricks) if (by(s, b) + b.h / 2 > (crossed ? LINE - 5 : LINE)) { b.hp = 0; emit("gate", bx(s, b), by(s, b), 0, b.k === STONE ? 7 : b.g); }
  if (crossed) { s.balls = []; emit("crush", W / 2, LINE, 0, 2); }
}
/** One more ball, with a wide paddle and a net below. */
export function rescue(s: State) { s.over = false; s.lives = 1; s.shield = 1; s.wide = 16; s.drought = 0; if (s.endless) s.bricks = s.bricks.filter((b) => by(s, b) < LINE - 5); park(s); }

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const all = (a: unknown, most: number, like: object) => Array.isArray(a) && a.length <= most && a.every((o) => o && Object.keys(like).every((k) => num(o[k])));
export function ok(s: any, endless: boolean, level: number): s is State {
  const like = blank(0, endless, level) as any;
  return !!s && s.endless === endless && s.level === level && Object.keys(like).every((k) => Array.isArray(like[k]) || (typeof s[k] === typeof like[k] && (typeof s[k] !== "number" || num(s[k]))))
    && all(s.bricks, 900, brick(0, 0, 0, 0, 0, 0, 0)) && s.bricks.every((b: Brick) => Number.isInteger(b.g) && b.g >= 0 && b.g < 8) && all(s.balls, 20, { x: 0, y: 0, dx: 0, dy: 0, kick: 0, hold: 0, off: 0, chain: 0, dull: 0 }) && s.balls.length > 0
    && all(s.drops, 60, { k: 0, x: 0, y: 0, pair: 0 }) && all(s.shots, 80, { x: 0, y: 0 }) && all(s.fuses, 900, { t: 0, x: 0, y: 0, chain: 0, r: 0 }) && s.lives > 0 && s.hue >= 0 && !s.over;
}

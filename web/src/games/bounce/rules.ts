// Ball Burst: the board, the exact bouncing, and a player that looks one volley ahead. One cell is one unit; y grows downwards.

export const BLOCK = 0, BOMB = 5, ROW = 6, COLUMN = 7, SPLIT = 8, EXTRA = 9; // 1 to 4 are triangles, by the corner that is filled: top left, top right, bottom right, bottom left
/** hp is what is left; for EXTRA it is how many balls it gives. */
export interface Cell { k: number; hp: number; max: number; g: number }
export type Grid = (Cell | null)[];
export interface State { w: number; h: number; g: Grid; queue: (Cell | null)[][]; balls: number; x: number; volleys: number; hits: number; row: number; seed: number; endless: boolean }
export interface Shot { angle: number; fire: boolean; /** The tick at which the player called the balls back. */ stop?: number }

export const R = 0.17, TICK = 1 / 120, STEP = 15 * TICK, LOW = 0.14, FIRE = 3;
const { abs, cos, floor, max, min, PI, sin, sqrt } = Math;

export function seeded(seed: string | number) {
  let h = 2166136261;
  for (const c of `${seed}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
}

// ---- levels ---------------------------------------------------------------------------------

/** Levels past the checked ones come round again, every other time as a mirror image. */
export function which(level: number, checked: number) { if (level <= checked) return { n: level, flip: false }; const from = floor(checked / 2), span = checked - from, i = level - checked - 1; return { n: from + 1 + (i % span), flip: floor(i / span) % 2 === 0 }; }

export function make(shapes: string[][], n: number, power: number, flip = false): State {
  const r = seeded(`ball burst ${n}`), w = 9, h = 12, rows: (Cell | null)[][] = [];
  const add = (shape: string[], tough: number) => {
    const salt = floor(r() * 1000), list = shape.map((line, y) => [...line].map((ch, x): Cell | null => {
      if (ch === ".") return null;
      // The same number on both sides, so shapes look meant.
      const wave = 0.75 + 0.5 * seeded(`${salt} ${min(x, w - 1 - x)} ${y}`)(), hp = max(1, Math.round(power * tough * wave));
      return { k: BLOCK, hp, max: hp, g: +ch };
    }));
    const full = () => { for (let t = 0; t < 200; t++) { const y = floor(r() * list.length), x = floor(r() * w), c = list[y][x]; if (c?.k === BLOCK) return { x, y, c }; } return null; };
    const special = (k: number, many: number) => { for (let i = 0; i < many; i++) { const q = full(); if (q) { q.c.k = k; q.c.hp = q.c.max = max(1, Math.round(q.c.max * 0.7)); } } };
    if (n >= 10) for (let y = 0; y < list.length; y++) for (let x = 0; x < w; x++) { // loose corners are cut off at a slant
      const c = list[y][x], at = (a: number, b: number) => !!list[b]?.[a] && list[b][a]!.k !== EXTRA; if (!c || c.k !== BLOCK) continue;
      const u = at(x, y - 1), d = at(x, y + 1), l = at(x - 1, y), q = at(x + 1, y);
      const cut = !u && !l && d && q ? 3 : !u && !q && d && l ? 4 : !d && !q && u && l ? 1 : !d && !l && u && q ? 2 : 0;
      if (cut) c.k = cut;
    }
    if (n >= 3) special(BOMB, n < 6 ? 1 : 1 + floor(r() * 2));
    if (n >= 5) special(r() < 0.5 ? ROW : COLUMN, n < 12 ? 1 : 1 + floor(r() * 2));
    if (n >= 7) special(SPLIT, 1 + floor(r() * 1.6));
    let extras = 2 + floor(r() * 2);
    for (let t = 0; t < 300 && extras > 0; t++) { const y = floor(r() * list.length), x = floor(r() * w); if (!list[y][x] && (list[y][x - 1] || list[y][x + 1] || list[y + 1]?.[x])) { list[y][x] = { k: EXTRA, hp: n < 20 ? 3 : 5, max: 0, g: 4 }; extras--; } }
    rows.unshift(...list);
  };
  // Shapes come in a shuffled order, a different one each time round. The first few are small.
  const small = shapes.filter((s) => s.length <= 5), turn = floor((n - 1) / shapes.length), deck = shapes.map((s) => s), q = seeded(`deck ${turn}`);
  for (let i = deck.length - 1; i > 0; i--) { const j = floor(q() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  if (n <= 3) add(small[n - 1], 1);
  else { add(deck[(n - 1) % deck.length], 1); if (n >= 14 && n % 5 !== 1) { rows.unshift(Array(w).fill(null)); add(deck[(n + 11) % deck.length], 1.25); } if (n >= 45 && n % 3 === 0) { rows.unshift(Array(w).fill(null)); add(deck[(n + 5) % deck.length], 1.5); } }
  if (flip) for (const row of rows) { row.reverse(); for (const c of row) if (c && c.k >= 1 && c.k <= 4) c.k = [0, 2, 1, 4, 3][c.k]; }
  const g: Grid = Array(w * h).fill(null), low = n <= 3 ? 5 : 6;
  for (let y = low; y >= 0 && rows.length; y--) rows.pop()!.forEach((c, x) => { g[y * w + x] = c; });
  return { w, h, g, queue: rows, balls: 10 + min(20, floor(n / 4)), x: w / 2, volleys: 0, hits: 0, row: 0, seed: 0, endless: false };
}

/** A new row for the endless game: numbers grow with the row, and there is always a ball to pick up. */
function fresh(s: State): (Cell | null)[] {
  const r = seeded(`${s.seed} ${s.row}`), n = s.row, row: (Cell | null)[] = Array(s.w).fill(null), many = 2 + floor(r() * (n < 8 ? 2 : n < 30 ? 3 : 3.8)), g = floor(n / 3) % 7;
  const spots = row.map((_, i) => i); for (let i = spots.length - 1; i > 0; i--) { const j = floor(r() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  row[spots[s.w - 1]] = { k: EXTRA, hp: n % 10 === 0 && n ? 3 : 1, max: 0, g: 4 };
  for (let i = 0; i < many; i++) {
    const roll = r(), k = n > 4 && roll < 0.05 ? BOMB : n > 6 && roll < 0.09 ? ROW : n > 6 && roll < 0.12 ? COLUMN : n > 8 && roll < 0.17 ? SPLIT : n > 5 && roll < 0.34 ? 1 + floor(r() * 4) : BLOCK;
    const hp = max(1, Math.round((n + 1) * (1 + n / 45) * (r() < 0.2 ? 1.8 : 1))); row[spots[i]] = { k, hp, max: hp, g };
  }
  return row;
}
export function endless(seed: number): State {
  const w = 7, h = 9; let s: State = { w, h, g: Array(w * h).fill(null), queue: [], balls: 3, x: w / 2, volleys: 0, hits: 0, row: 0, seed, endless: true };
  for (let i = 0; i < 3; i++) s = down(s);
  return s;
}

const brick = (c: Cell | null): c is Cell => !!c && c.k !== EXTRA;
export const won = (s: State) => !s.endless && !s.g.some(brick) && !s.queue.some((q) => q.some(brick));
export const lost = (s: State) => s.g.slice(-s.w).some(brick);
export const count = (s: State) => s.g.filter(brick).length + s.queue.reduce((n, q) => n + q.filter(brick).length, 0);

/** One row further. Balls to pick up that reach the floor are simply given. */
function down(s: State): State {
  const top = s.endless ? fresh(s) : (s.queue.at(-1) ?? Array(s.w).fill(null));
  let balls = s.balls; const g = [...top, ...s.g.slice(0, -s.w)];
  for (let i = g.length - s.w; i < g.length; i++) { const c = g[i]; if (c?.k === EXTRA) { balls += c.hp; g[i] = null; } }
  return { ...s, g, balls, queue: s.endless ? [] : s.queue.slice(0, -1), row: s.row + 1 };
}
/** After a volley: one row down, and on until there is something worth shooting at. */
export function advance(s: State): State {
  if (won(s)) return s;
  s = down(s);
  for (let t = 0; t < 20 && !lost(s) && !s.g.slice(s.w * (s.endless ? 1 : 3)).some(brick) && (s.endless || s.queue.length || s.g.some(brick)); t++) s = down(s);
  return s;
}
/** Takes away everything in the two lowest rows that hold bricks. */
export function rescue(s: State): { s: State; gone: number[] } {
  const g = [...s.g], gone: number[] = []; let rows = 0;
  for (let y = s.h - 1; y >= 0 && rows < 2; y--) { let any = false; for (let x = 0; x < s.w; x++) if (brick(g[y * s.w + x])) { gone.push(y * s.w + x); g[y * s.w + x] = null; any = true; } if (any) rows++; }
  return { s: { ...s, g }, gone };
}

// ---- bouncing -------------------------------------------------------------------------------

type P = [number, number];
interface Edge { x: number; y: number; nx: number; ny: number; len: number }
const solid = (p: P[]) => ({ points: p, edges: p.map(([x, y], i): Edge => { const [a, b] = p[(i + 1) % p.length], l = sqrt((a - x) ** 2 + (b - y) ** 2); return { x, y, nx: (b - y) / l, ny: -(a - x) / l, len: l }; }) });
const A: P = [0, 0], B: P = [1, 0], C: P = [1, 1], D: P = [0, 1], square = solid([A, B, C, D]);
export const outline: P[][] = [[A, B, C, D], [A, B, D], [A, B, C], [B, C, D], [A, C, D]];
const solids = [square, ...outline.slice(1).map(solid)];

export interface Ball { x: number; y: number; vx: number; vy: number; age: number; cell: number; on: boolean; px: number; py: number }
export type Happening = { t: "hit" | "break" | "extra"; i: number; c: Cell; nx: number; ny: number } | { t: "blast"; i: number; k: number } | { t: "land"; x: number };

/** One volley, run in fixed ticks, so the same shot always ends the same way however fast it is shown. */
export class Volley {
  g: Grid; balls: Ball[] = []; tick = 0; left: number; gained = 0; hits = 0; broken = 0; landed: number | null = null; over = false;
  readonly s: State; readonly shot: Shot; private tell?: (h: Happening) => void;
  private fuses: { at: number; i: number; k: number }[] = []; private gap: number; private vx: number; private vy: number;
  constructor(s: State, shot: Shot, tell?: (h: Happening) => void) {
    this.s = s; this.shot = shot; this.tell = tell;
    this.g = s.g.map((c) => (c ? { ...c } : null)); this.left = s.balls; this.gap = max(3, min(9, floor(420 / s.balls)));
    this.vx = cos(shot.angle); this.vy = -sin(shot.angle);
  }
  get alive() { let n = 0; for (const b of this.balls) if (b.on) n++; return n; }

  step() {
    const { s } = this;
    if (this.shot.stop === this.tick) { this.left = 0; for (const b of this.balls) b.on = false; }
    if (this.left > 0 && this.tick % this.gap === 0) { this.left--; this.balls.push({ x: s.x, y: s.h - R, vx: this.vx, vy: this.vy, age: 0, cell: -1, on: true, px: s.x, py: s.h - R }); }
    for (let i = 0; i < this.fuses.length; i++) if (this.fuses[i].at <= this.tick) { const f = this.fuses.splice(i--, 1)[0]; this.blast(f.i, f.k); }
    let busy = this.left > 0 || this.fuses.length > 0;
    for (const b of this.balls) if (b.on) { this.move(b); busy ||= b.on; }
    this.tick++;
    if (!busy || this.tick > 9000) this.over = true;
  }
  private move(b: Ball) {
    const { w, h } = this.s; let far = STEP;
    b.px = b.x; b.py = b.y;
    // A ball that has been up for long grows heavy, so nothing circles for ever.
    if (++b.age > 900) { b.vy += 0.004; const l = sqrt(b.vx * b.vx + b.vy * b.vy); b.vx /= l; b.vy /= l; }
    for (let n = 0; n < 10 && far > 1e-9; n++) {
      let t = far, nx = 0, ny = 0, at = -2;
      const side = b.vx > 0 ? (w - R - b.x) / b.vx : b.vx < 0 ? (R - b.x) / b.vx : 9, roof = b.vy < 0 ? (R - b.y) / b.vy : 9, floorAt = b.vy > 0 ? (h - R - b.y) / b.vy : 9;
      if (side < t) { t = max(0, side); nx = b.vx > 0 ? -1 : 1; ny = 0; at = -1; }
      if (roof < t) { t = max(0, roof); nx = 0; ny = 1; at = -1; }
      if (floorAt < t) { t = max(0, floorAt); at = -3; }
      if (!this.shot.fire) {
        const ex = b.x + b.vx * t, ey = b.y + b.vy * t, x0 = max(0, floor(min(b.x, ex) - R)), x1 = min(w - 1, floor(max(b.x, ex) + R)), y0 = max(0, floor(min(b.y, ey) - R)), y1 = min(h - 1, floor(max(b.y, ey) + R));
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
          const c = this.g[cy * w + cx]; if (!c || c.k === EXTRA) continue;
          const body = c.k < 5 ? solids[c.k] : square, px = b.x - cx, py = b.y - cy;
          for (const e of body.edges) {
            const into = b.vx * e.nx + b.vy * e.ny; if (into >= 0) continue;
            const gap = (px - e.x) * e.nx + (py - e.y) * e.ny - R; if (gap < -0.01) continue;
            const q = max(0, gap / -into); if (q >= t) continue;
            const along = (px + b.vx * q - e.x) * -e.ny + (py + b.vy * q - e.y) * e.nx;
            if (along >= 0 && along <= e.len) { t = q; nx = e.nx; ny = e.ny; at = cy * w + cx; }
          }
          for (const [vx, vy] of body.points) {
            const dx = px - vx, dy = py - vy, m = dx * b.vx + dy * b.vy; if (m >= 0) continue;
            const k = dx * dx + dy * dy - R * R, disc = m * m - k; if (disc < 0) continue;
            const q = max(0, -m - sqrt(disc)); if (q >= t - 1e-12) continue;
            t = q; const ux = dx + b.vx * q, uy = dy + b.vy * q, l = sqrt(ux * ux + uy * uy) || 1; nx = ux / l; ny = uy / l; at = cy * w + cx;
          }
        }
      }
      b.x += b.vx * t; b.y += b.vy * t; far -= t;
      if (at === -2) break;
      if (at === -3) { b.on = false; b.y = h - R; if (this.landed === null) { this.landed = min(w - 0.5, max(0.5, b.x)); this.tell?.({ t: "land", x: this.landed }); } return; }
      const d = 2 * (b.vx * nx + b.vy * ny); b.vx -= d * nx; b.vy -= d * ny;
      // Nearly level flight would take for ever to come back.
      if (abs(b.vy) < 0.07) { b.vy = b.vy < 0 ? -0.07 : 0.07; }
      const l = sqrt(b.vx * b.vx + b.vy * b.vy); b.vx /= l; b.vy /= l;
      if (at >= 0) this.hit(at, 1, nx, ny);
    }
    const cell = min(h - 1, floor(b.y)) * w + min(w - 1, max(0, floor(b.x))), c = this.g[cell];
    if (c?.k === EXTRA && (b.x - (cell % w) - 0.5) ** 2 + (b.y - floor(cell / w) - 0.5) ** 2 < 0.25) { this.gained += c.hp; this.g[cell] = null; this.tell?.({ t: "extra", i: cell, c, nx: 0, ny: 0 }); }
    else if (this.shot.fire && c && cell !== b.cell) this.hit(cell, FIRE, -b.vx, -b.vy);
    b.cell = cell;
  }
  private hit(i: number, n: number, nx: number, ny: number) {
    const c = this.g[i]; if (!c || c.k === EXTRA) return;
    n = min(n, c.hp); c.hp -= n; this.hits += n;
    if (c.hp > 0) { this.tell?.({ t: "hit", i, c, nx, ny }); return; }
    this.g[i] = null; this.broken++; this.tell?.({ t: "break", i, c, nx, ny });
    if (c.k >= BOMB && c.k <= SPLIT) this.fuses.push({ at: this.tick + (c.k === SPLIT ? 1 : 9), i, k: c.k });
  }
  private blast(i: number, k: number) {
    const { w, h } = this.s, x = i % w, y = floor(i / w); this.tell?.({ t: "blast", i, k });
    if (k === SPLIT) { for (let n = 0; n < 8; n++) { const a = (PI * 2 * (n + 0.37)) / 8; this.balls.push({ x: x + 0.5, y: y + 0.5, vx: cos(a), vy: sin(a), age: 0, cell: i, on: true, px: x + 0.5, py: y + 0.5 }); } return; }
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (k === BOMB ? abs(a - x) < 2 && abs(b - y) < 2 : k === ROW ? b === y : a === x) this.hit(b * w + a, 1e9, 0, 0);
  }
  /** The board once everything has landed, before it steps down. */
  result(): State { const { s } = this; return { ...s, g: this.g, balls: s.balls + this.gained, x: this.landed ?? s.x, volleys: s.volleys + 1, hits: s.hits + this.hits }; }
}
export function run(s: State, shot: Shot) { const v = new Volley(s, shot); while (!v.over) v.step(); return v; }
export const after = (s: State, shot: Shot) => advance(run(s, shot).result());

/** The way the first ball will go: its corners, up to a length. Bricks do not give way here. */
export function path(s: State, angle: number, length: number, fire: boolean): P[] {
  const v = new Volley({ ...s, balls: 1, g: s.g.map((c) => (c && c.k !== EXTRA ? { ...c, k: c.k < 5 ? c.k : BLOCK, hp: 1e9 } : null)) }, { angle, fire });
  const out: P[] = [[s.x, s.h - R]]; let vx = cos(angle), vy = -sin(angle);
  for (let far = 0; far < length && !v.over; far += STEP) { v.step(); const b = v.balls[0]; if (abs(b.vx - vx) + abs(b.vy - vy) > 1e-6) { out.push([b.x, b.y]); vx = b.vx; vy = b.vy; } if (!b.on) break; }
  const b = v.balls[0]; out.push([b.x, b.y]);
  return out;
}

// ---- a player -------------------------------------------------------------------------------

/** How good a board is to be left with: little to break, and nothing low down. */
export function worth(s: State): number {
  if (won(s)) return 1e6 - s.volleys; let v = s.balls * 2;
  s.g.forEach((c, i) => { if (!brick(c)) return; const y = floor(i / s.w); v -= (c.hp + 3) * (1 + 7 * (y / (s.h - 1)) ** 3); if (y === s.h - 1) v -= 1e4; });
  return v;
}
export const angles = (n: number, shift = 0.5) => Array.from({ length: n }, (_, i) => LOW + 0.04 + ((PI - 2 * LOW - 0.08) * (i + shift)) / n);
export function best(s: State, n = 20): number { let top = -Infinity, at = PI / 2; for (const angle of angles(n, 0.31 + (s.volleys % 3) * 0.2)) { const v = worth(after(s, { angle, fire: false })); if (v > top) { top = v; at = angle; } } return at; }

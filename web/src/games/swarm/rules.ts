// Rules of Firefly Hour. No imports, so check.mjs can play it in Node as it is. Lengths are in world units; the firefly is about 0.7 across.

/** mite, skitter, beetle, spitter, cluster, wasp, elite, boss. */
export const MITE = 0, SKITTER = 1, BEETLE = 2, SPITTER = 3, CLUSTER = 4, WASP = 5, ELITE = 6, BOSS = 7;
const SIZE = [0.36, 0.3, 0.56, 0.42, 0.5, 0.42, 0.85, 1.35], LIFE = [9, 6, 34, 16, 24, 15, 260, 1], SPEED = [1.45, 2.5, 1.05, 1.5, 1.3, 1.5, 1.35, 1.5], HURT = [8, 7, 15, 9, 10, 14, 20, 24], WORTH = [1, 1, 3, 2, 3, 2, 12, 40];
/** Weapons 0 to 7 and the charm that completes each: the same number. */
export const SPARK = 0, PETALS = 1, EMBER = 2, THUNDER = 3, FROST = 4, CRESCENT = 5, SEEDS = 6, WISPS = 7;
export const HASTE = 0, REACH = 1, SWIFT = 2, MIGHT = 3, HEART = 4, ECHO = 5, MAGNET = 6, SHELL = 7;
export const TOP = 5, CHARM_TOP = 3, SLOTS = 4, MOST = 190, DAWN = 360, FADE = 510, BOSS_AT = [120, 240, 360];
/** Cards: a weapon, 10 and its charm, 20 and its final form, 30 a berry. */
export const CHARM = 10, FINAL = 20, BERRY = 30;

export interface Foe { id: number; k: number; x: number; y: number; hp: number; max: number; r: number; v: number; d: number; t: number; cold: number; hurt: number; px: number; py: number; /** Pauses before petals and embers can hurt it again. */ cut: number; burn: number; n: number; cool: number; ax: number; ay: number }
export interface Dart { x: number; y: number; vx: number; vy: number; d: number; r: number; go: number; t: number; last: number; big: boolean }
export interface Moon { x: number; y: number; vx: number; vy: number; d: number; r: number; t: number; big: boolean; a: number }
export interface Patch { x: number; y: number; r: number; d: number; t: number; life: number; big: boolean }
export interface Seed { x: number; y: number; fx: number; fy: number; r: number; d: number; t: number; big: boolean }
export interface Wisp { x: number; y: number; vx: number; vy: number; cool: number }
export interface Spit { x: number; y: number; vx: number; vy: number; d: number; t: number }
export interface Bit { x: number; y: number; n: number; home: number }
/** Buds hold a berry, a lodestar that calls in all shards, or a flash that clears the small ones. */
export interface Drop { x: number; y: number; k: number; t: number }
export interface Pool { x: number; y: number; full: number; t: number }
export interface State {
  seed: number; t: number; ids: number; x: number; y: number; hp: number; safe: number; face: number; /** Half the width and height in sight. */ vw: number; vh: number;
  weapons: number[]; finals: boolean[]; charms: number[]; cool: number[]; xp: number; level: number; due: number; cards: number[];
  foes: Foe[]; darts: Dart[]; moons: Moon[]; patches: Patch[]; seeds: Seed[]; wisps: Wisp[]; spits: Spit[]; bits: Bit[]; drops: Drop[]; pool: Pool | null;
  spawn: number; bosses: number; eliteAt: number; poolAt: number; dropAt: number; eventAt: number; spin: number; trail: number; lx: number; ly: number; kills: number; score: number; gifts: number; dead: boolean;
}
export type Event = { type: "kill"; f: Foe } | { type: "hurt"; x: number; y: number; d: number } | { type: "hit" } | { type: "dead" } | { type: "level" } | { type: "take"; card: number } | { type: "gift"; cards: number[]; x: number; y: number } | { type: "shard"; n: number } | { type: "dart" } | { type: "bolt"; x: number; y: number; x2: number; y2: number; chain: boolean }
  | { type: "frost"; r: number; big: boolean } | { type: "blast"; x: number; y: number; r: number; k: number } | { type: "throw" } | { type: "boss"; n: number } | { type: "elite" } | { type: "event"; k: number } | { type: "drop"; k: number } | { type: "pool" } | { type: "poolDone" } | { type: "dawn" } | { type: "fade" } | { type: "lock"; f: Foe };

const { PI, cos, sin, min, max, floor, atan2, abs, sqrt } = Math, len = (x: number, y: number) => sqrt(x * x + y * y);
function rnd(s: State) { let t = (s.seed = (s.seed + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** The first few are already in sight. */
export function begin(seed: number) { const s = fresh(seed); for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI + rnd(s) * 0.5, d = 4.4 + (i % 3) * 1.3; add(s, MITE, cos(a) * d * 0.9, sin(a) * d * 1.25); } return s; }
const fresh = (seed: number): State => ({
  seed: (seed * 0xffffffff) >>> 0, t: 0, ids: 1, x: 0, y: 0, hp: 100, safe: 0, face: 0, vw: 5.5, vh: 9.5, weapons: [1, 0, 0, 0, 0, 0, 0, 0], finals: Array(8).fill(false), charms: Array(8).fill(0), cool: Array(8).fill(0.4), xp: 0, level: 1, due: 0, cards: [],
  foes: [], darts: [], moons: [], patches: [], seeds: [], wisps: [], spits: [], bits: [], drops: [], pool: null, spawn: 0, bosses: 0, eliteAt: 50, poolAt: 26, dropAt: 14, eventAt: 38, spin: 0, trail: 0, lx: 0, ly: 0, kills: 0, score: 0, gifts: 0, dead: false,
});
/** Shards from one level to the next. */
export const need = (level: number) => floor(4 + (level - 1) * 4 + (level - 1) ** 2 * 0.8);
export const most = (s: State) => 100 + s.charms[HEART] * 25;
export const pace = (s: State) => 3.3 * (1 + s.charms[SWIFT] * 0.1);
const might = (s: State) => 1 + s.charms[MIGHT] * 0.18, haste = (s: State) => 1 / (1 + s.charms[HASTE] * 0.14), reach = (s: State) => 1 + s.charms[REACH] * 0.15, echo = (s: State) => (s.charms[ECHO] >= 3 ? 2 : s.charms[ECHO] ? 1 : 0);
/** How far out a shard comes by itself. */
export const pull = (s: State) => 1.25 * (1 + s.charms[MAGNET] * 0.45);

// ---- the night grows -----------------------------------------------------------------------------------

/** After the last boss the long dark begins. In the end the light itself runs out, so that no run lasts longer than ten minutes. */
const late = (s: State) => max(0, s.t - DAWN - 20) / 60;
const tough = (s: State) => (1 + s.t / 62 + (s.t / 145) ** 2.25) * (1 + late(s) * 1.2 + late(s) ** 2 * 1.5), sting = (s: State) => 0.9 + s.t / 260 + late(s) * 2 + late(s) ** 2 * 2.4;
/** Who comes when: shares of each kind by the half minute. */
const MIX = [[1], [0.86, 0.14], [0.65, 0.2, 0.15], [0.5, 0.2, 0.15, 0.15], [0.45, 0.3, 0.2, 0, 0.05], [0.35, 0.2, 0.15, 0.15, 0.15], [0.3, 0.3, 0.1, 0.1, 0.1, 0.1], [0.3, 0.1, 0.25, 0.15, 0.1, 0.1], [0.2, 0.3, 0.15, 0.1, 0.15, 0.1], [0.25, 0.15, 0.2, 0.15, 0.15, 0.1], [0.2, 0.25, 0.2, 0.1, 0.1, 0.15], [0.15, 0.25, 0.2, 0.12, 0.13, 0.15]];
function kind(s: State) { const m = MIX[min(MIX.length - 1, floor(s.t / 30))]; let q = rnd(s); for (let i = 0; i < m.length; i++) if ((q -= m[i]) <= 0) return i; return 0; }
export function add(s: State, k: number, x: number, y: number): Foe {
  const hp = LIFE[k] * tough(s), f: Foe = { id: s.ids++, k, x, y, hp, max: hp, r: SIZE[k], v: SPEED[k] * (0.9 + rnd(s) * 0.2) * (1 + min(0.45, s.t / 900) + min(0.6, late(s) * 0.2)), d: HURT[k] * sting(s), t: 0, cold: 0, hurt: 0, px: 0, py: 0, cut: 0, burn: 0, n: 0, cool: 1 + rnd(s) * 2, ax: 0, ay: 0 };
  s.foes.push(f); return f;
}
/** A place just out of sight, rather ahead of the firefly than behind it. */
function edge(s: State, side = floor(rnd(s) * 4)): [number, number] { const q = rnd(s) * 2 - 1, m = 0.9; return side === 0 ? [s.x + q * (s.vw + m), s.y - s.vh - m] : side === 1 ? [s.x + q * (s.vw + m), s.y + s.vh + m] : side === 2 ? [s.x - s.vw - m, s.y + q * (s.vh + m)] : [s.x + s.vw + m, s.y + q * (s.vh + m)]; }
function director(s: State, dt: number, ev: Event[]) {
  const boss = s.foes.some((f) => f.k === BOSS), rate = (1.3 + s.t / 23 + (s.t / 112) ** 2) * (boss ? 0.5 : 1) * (1 + late(s)) * (0.75 + 0.35 * sin(s.t * 0.21));
  s.spawn += rate * dt; while (s.spawn >= 1) { s.spawn--; if (s.foes.length < MOST - 12) { const [x, y] = edge(s); const k = kind(s); add(s, k, x, y); if (k === SKITTER) for (let i = 0; i < 2; i++) add(s, k, x + rnd(s) - 0.5, y + rnd(s) - 0.5); } }
  if (s.bosses < 3 && s.t >= BOSS_AT[s.bosses]) { const [x, y] = edge(s, 0), f = add(s, BOSS, x, y); f.n = s.bosses; f.hp = f.max = [1500, 5200, 13000][s.bosses]; f.cool = 3; f.r = [1.25, 1.4, 1.5][s.bosses]; s.bosses++; ev.push({ type: "boss", n: f.n }); }
  if (s.t >= s.eliteAt) { s.eliteAt = s.t + 47; const [x, y] = edge(s); add(s, ELITE, x, y); ev.push({ type: "elite" }); }
  // Now and then they come in a pattern: a ring that closes, a stampede, or two walls.
  if (s.t >= s.eventAt && !boss) {
    s.eventAt = s.t + 34 + rnd(s) * 8; const k = floor(rnd(s) * 3); ev.push({ type: "event", k });
    if (k === 0) { const n = min(26, 14 + floor(s.t / 30)), R = len(s.vw, s.vh) * 0.82, gap = rnd(s) * 2 * PI; for (let i = 0; i < n; i++) { const a = gap + 0.5 + (i / n) * (2 * PI - 1); const f = add(s, MITE, s.x + cos(a) * R, s.y + sin(a) * R); f.v *= 0.8; } }
    else if (k === 1) { const e = rnd(s) < 0.5 ? 1 : -1, y = s.y + (rnd(s) - 0.5) * 3; for (let i = 0; i < min(24, 12 + floor(s.t / 25)); i++) { const f = add(s, SKITTER, s.x - e * (s.vw + 1 + floor(i / 4) * 0.8), y + ((i % 4) - 1.5) * 0.8); f.n = 9; f.ax = e; f.ay = 0; f.v = 4.6; } }
    else for (const e of [-1, 1]) for (let i = 0; i < min(9, 5 + floor(s.t / 60)); i++) add(s, s.t > 90 && i % 3 === 1 ? BEETLE : MITE, s.x + (i - 3.5) * 0.95, s.y + e * (s.vh + 1));
  }
  if (s.t >= s.dropAt) { s.dropAt = s.t + 17 + rnd(s) * 8; if (s.drops.length < 4) { const a = rnd(s) * 2 * PI; s.drops.push({ x: s.x + cos(a) * (3.5 + rnd(s) * 2), y: s.y + sin(a) * (4 + rnd(s) * 4), k: s.hp < most(s) * 0.5 && rnd(s) < 0.75 ? 0 : floor(rnd(s) * 3), t: 0 }); } }
  // A moon pool: stay in it long enough and it gives a level, but the swarm does not wait.
  if (s.t >= s.poolAt) { s.poolAt = s.t + 44; const a = rnd(s) * 2 * PI; s.pool = { x: s.x + cos(a) * 5, y: s.y + sin(a) * 6.5, full: 0, t: 24 }; ev.push({ type: "pool" }); }
}

// ---- cards ---------------------------------------------------------------------------------------------

export const ready = (s: State, w: number) => s.weapons[w] === TOP && !s.finals[w] && s.charms[w] > 0;
/** Three different cards. A final form always shows as soon as it can be had. */
export function deal(s: State): number[] {
  const own = s.weapons.filter((v) => v).length, held = s.charms.filter((v) => v).length, pool: [card: number, weight: number][] = [], out: number[] = [];
  for (let i = 0; i < 8; i++) {
    if (ready(s, i)) out.push(FINAL + i);
    if (s.weapons[i] ? s.weapons[i] < TOP : own < SLOTS) pool.push([i, s.weapons[i] ? 3 : own < 2 ? 3 : 1.6]);
    // A charm that would complete a weapon already held comes up more often.
    if (s.charms[i] ? s.charms[i] < CHARM_TOP : held < SLOTS) pool.push([CHARM + i, s.level < 3 ? 0 : (s.charms[i] ? 1.5 : 1) * (s.weapons[i] >= 3 && !s.charms[i] ? 2.6 : 1)]);
  }
  out.length = min(out.length, 2);
  while (out.length < 3) { const l = pool.filter(([c, w]) => w > 0 && !out.includes(c)); if (!l.length) break; let q = rnd(s) * l.reduce((a, b) => a + b[1], 0), c = l[l.length - 1][0]; for (const [card, w] of l) if ((q -= w) <= 0) { c = card; break; } out.push(c); }
  if (out.length < 3) out.push(BERRY);
  return out;
}
function give(s: State, c: number) {
  if (c >= BERRY) s.hp = min(most(s), s.hp + 40); else if (c >= FINAL) { s.finals[c - FINAL] = true; s.cool[c - FINAL] = 0; } else if (c >= CHARM) { s.charms[c - CHARM]++; if (c - CHARM === HEART) s.hp = min(most(s), s.hp + 35); } else { s.weapons[c]++; s.cool[c] = min(s.cool[c], 0.2); }
}
/** The world stands still until a card is taken. */
export function choose(s: State, i: number, ev: Event[]) { const c = s.cards[i]; if (c === undefined) return; give(s, c); s.cards = []; s.safe = max(s.safe, 0.6); ev.push({ type: "take", card: c }); next(s, ev); }
function next(s: State, ev: Event[]) { if (s.due > 0 && !s.cards.length && !s.dead) { s.due--; s.cards = deal(s); ev.push({ type: "level" }); } }
/** Elites and bosses leave a gift: upgrades of what is already held, or a final form. */
function gift(s: State, n: number, x: number, y: number, ev: Event[]) {
  const got: number[] = []; s.gifts++;
  for (let i = 0; i < n; i++) { const l: number[] = []; for (let w = 0; w < 8; w++) { if (ready(s, w)) { l.length = 0; l.push(FINAL + w); break; } if (s.weapons[w] && s.weapons[w] < TOP) l.push(w, w); if (s.charms[w] && s.charms[w] < CHARM_TOP) l.push(CHARM + w); } const c = l.length ? l[floor(rnd(s) * l.length)] : BERRY; give(s, c); got.push(c); }
  ev.push({ type: "gift", cards: got, x, y });
}

// ---- a grid, so that each power only looks at what is near --------------------------------------------

const CELL = 1.5, WIDE = 32, head = new Int32Array(WIDE * WIDE), chain = new Int32Array(MOST + 60); let gx = 0, gy = 0;
function sort(s: State) { head.fill(-1); gx = s.x - (WIDE * CELL) / 2; gy = s.y - (WIDE * CELL) / 2; const l = s.foes; for (let i = 0; i < l.length; i++) { const f = l[i]; if (f.hp <= 0) continue; const cx = min(WIDE - 1, max(0, floor((f.x - gx) / CELL))), cy = min(WIDE - 1, max(0, floor((f.y - gy) / CELL))), c = cy * WIDE + cx; chain[i] = head[c]; head[c] = i; } }
const found: Foe[] = [];
/** Everything alive that touches a circle. The list is used again by the next call. */
function near(s: State, x: number, y: number, r: number) {
  found.length = 0; const R = r + 1.5, x0 = max(0, floor((x - R - gx) / CELL)), x1 = min(WIDE - 1, floor((x + R - gx) / CELL)), y0 = max(0, floor((y - R - gy) / CELL)), y1 = min(WIDE - 1, floor((y + R - gy) / CELL));
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let i = head[cy * WIDE + cx]; i >= 0; i = chain[i]) { const f = s.foes[i]; if (!f || f.hp <= 0) continue; const dx = f.x - x, dy = f.y - y, q = r + f.r; if (dx * dx + dy * dy < q * q) found.push(f); }
  return found;
}
const seen = (s: State, f: Foe, m = 0) => abs(f.x - s.x) < s.vw + m && abs(f.y - s.y) < s.vh + m;

function wound(s: State, f: Foe, d: number, ev: Event[], push = 0, fx = s.x, fy = s.y) {
  if (f.hp <= 0) return; f.hp -= d; f.hurt = 0.1; if (push && f.k < ELITE) { const dx = f.x - fx, dy = f.y - fy, l = len(dx, dy) || 1, q = push / (f.k === BEETLE ? 2.2 : 1); f.px += (dx / l) * q; f.py += (dy / l) * q; }
  if (ev.length < 60) ev.push({ type: "hurt", x: f.x, y: f.y, d });
  if (f.hp <= 0) fell(s, f, ev);
}
function shed(s: State, x: number, y: number, n: number) {
  // Many small shards grow into fewer big ones, so the meadow never fills up.
  if (s.bits.length > 90) { const b = s.bits[floor(rnd(s) * s.bits.length)]; b.n += n; return; }
  s.bits.push({ x: x + (rnd(s) - 0.5) * 0.4, y: y + (rnd(s) - 0.5) * 0.4, n, home: 0 });
}
function fell(s: State, f: Foe, ev: Event[]) {
  s.kills++; s.score += f.k === BOSS ? 1500 * (f.n + 1) : f.k === ELITE ? 250 : 5; ev.push({ type: "kill", f });
  if (f.k === CLUSTER) for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * PI + f.t, c = add(s, MITE, f.x + cos(a) * 0.5, f.y + sin(a) * 0.5); c.hp = c.max = c.max * 0.5; c.r = 0.28; c.v *= 1.25; c.px = cos(a) * 4; c.py = sin(a) * 4; }
  if (f.k < ELITE) { if (rnd(s) < 0.9) shed(s, f.x, f.y, WORTH[f.k]); } else { for (let i = 0; i < 8; i++) shed(s, f.x + cos(i) * 0.9, f.y + sin(i) * 0.9, WORTH[f.k] / 4); gift(s, f.k === BOSS ? 3 : rnd(s) < 0.25 ? 2 : 1, f.x, f.y, ev); }
  if (f.k === BOSS) { s.spits = []; s.hp = min(most(s), s.hp + 30); if (f.n === 2) ev.push({ type: "dawn" }); }
}
function blast(s: State, x: number, y: number, r: number, d: number, ev: Event[], k: number, push = 3) { const l = [...near(s, x, y, r)]; ev.push({ type: "blast", x, y, r, k }); for (const f of l) wound(s, f, d, ev, push, x, y); }

// ---- powers --------------------------------------------------------------------------------------------

const at = (lv: number, l: number[]) => l[min(l.length, lv) - 1];
/** Nearest in sight; the pick-th nearest if asked, roughly. */
function nearest(s: State, x: number, y: number, skip: number[] = []) { let best: Foe | null = null, q = 1e9; for (const f of s.foes) { if (f.hp <= 0 || !seen(s, f, 0.2)) continue; const e = (f.x - x) ** 2 + (f.y - y) ** 2; if (e < q && !skip.includes(f.id)) { q = e; best = f; } } return best; }
export const petals = (s: State): [n: number, r: number][] => { const lv = s.weapons[PETALS]; if (!lv) return []; const R = reach(s); return s.finals[PETALS] ? [[6 + echo(s), 1.7 * R], [9 + echo(s), 2.9 * R]] : [[at(lv, [2, 3, 3, 4, 5]) + echo(s), at(lv, [1.45, 1.5, 1.75, 1.85, 2]) * R]]; };
function powers(s: State, dt: number, ev: Event[]) {
  const M = might(s), C = haste(s), R = reach(s), E = echo(s), w = s.weapons, up = s.finals, due = (i: number, every: number) => { if (!w[i]) return false; s.cool[i] -= dt; if (s.cool[i] > 0) return false; s.cool[i] = every * C; return true; };
  if (due(SPARK, up[SPARK] ? 0.1 : at(w[0], [0.75, 0.7, 0.62, 0.56, 0.5]))) {
    const n = up[SPARK] ? 1 : at(w[0], [1, 2, 2, 3, 3]) + E, skip: number[] = []; let any = false;
    for (let i = 0; i < n; i++) { let f = nearest(s, s.x, s.y, skip); if (!f && any) f = nearest(s, s.x, s.y); if (!f) { s.cool[SPARK] = 0.1; break; } skip.push(f.id); any = true; const a = atan2(f.y - s.y, f.x - s.x) + (up[SPARK] ? (rnd(s) - 0.5) * 0.35 : i * 0.04); if (s.darts.length < 70) s.darts.push({ x: s.x, y: s.y, vx: cos(a) * 11, vy: sin(a) * 11, d: (up[SPARK] ? 17 : at(w[0], [9, 10, 13, 15, 18])) * M, r: up[SPARK] ? 0.3 : 0.22, go: up[SPARK] ? 3 + E : at(w[0], [0, 0, 1, 1, 2]), t: 1.1, last: 0, big: up[SPARK] }); }
    if (any) ev.push({ type: "dart" });
  }
  if (w[PETALS]) {
    s.spin += dt * (up[PETALS] ? 2.6 : 2.9) / C ** 0.6; const d = (up[PETALS] ? 24 : at(w[1], [8, 9, 12, 14, 17])) * M;
    petals(s).forEach(([n, r], ring) => { for (let i = 0; i < n; i++) { const a = (ring ? -0.7 : 1) * s.spin + (i / n) * 2 * PI, x = s.x + cos(a) * r, y = s.y + sin(a) * r; for (const f of near(s, x, y, 0.28)) if (f.cut <= 0) { f.cut = 0.38; wound(s, f, d, ev, 3.4); } } });
  }
  if (w[EMBER]) {
    const gone = len(s.x - s.lx, s.y - s.ly); s.trail -= dt;
    if ((gone > 0.55 || s.trail <= 0) && s.patches.length < 34) { s.trail = 0.9; s.lx = s.x; s.ly = s.y; s.patches.push({ x: s.x, y: s.y, r: (up[EMBER] ? 1.05 : at(w[2], [0.5, 0.58, 0.64, 0.72, 0.8])) * R, d: (up[EMBER] ? 16 : at(w[2], [5, 6, 8, 10, 12])) * M, t: 0, life: up[EMBER] ? 1.9 : at(w[2], [1.7, 2, 2.3, 2.6, 3]), big: up[EMBER] }); }
  }
  if (due(THUNDER, up[THUNDER] ? 1 : at(w[3], [1.7, 1.55, 1.4, 1.25, 1.1]))) {
    const n = (up[THUNDER] ? 4 : at(w[3], [1, 2, 2, 3, 4])) + E, l = s.foes.filter((f) => f.hp > 0 && seen(s, f, -0.2)); if (!l.length) s.cool[THUNDER] = 0.15;
    for (let i = 0; i < n && l.length; i++) {
      let f = l.splice(floor(rnd(s) * l.length), 1)[0]; const d = (up[THUNDER] ? 44 : at(w[3], [20, 22, 27, 31, 36])) * M; ev.push({ type: "bolt", x: f.x + 0.8, y: f.y - 8, x2: f.x, y2: f.y, chain: false }); blast(s, f.x, f.y, 0.7 * R, d, ev, 3, 1.5);
      if (up[THUNDER]) { const been = [f.id]; for (let j = 0; j < 6; j++) { let best: Foe | null = null, q = 9; for (const o of near(s, f.x, f.y, 2.6)) { if (been.includes(o.id)) continue; const e = len(o.x - f.x, o.y - f.y); if (e < q) { q = e; best = o; } } if (!best) break; been.push(best.id); ev.push({ type: "bolt", x: f.x, y: f.y, x2: best.x, y2: best.y, chain: true }); wound(s, best, d * 0.7, ev); f = best; } }
    }
  }
  if (due(FROST, up[FROST] ? 2.3 : at(w[4], [2.9, 2.7, 2.5, 2.3, 2.1]))) {
    const r = (up[FROST] ? 5.2 : at(w[4], [2.1, 2.3, 2.6, 2.9, 3.2])) * R, d = (up[FROST] ? 42 : at(w[4], [9, 12, 15, 19, 24])) * M; ev.push({ type: "frost", r, big: up[FROST] });
    for (const f of [...near(s, s.x, s.y, r)]) { f.cold = f.k >= ELITE ? 0.8 : up[FROST] ? 2.6 : at(w[4], [1.3, 1.5, 1.7, 2, 2.3]); wound(s, f, d, ev, 2.2); }
  }
  if (due(CRESCENT, up[CRESCENT] ? 1.5 : at(w[5], [1.6, 1.5, 1.4, 1.25, 1.1]))) {
    const n = (up[CRESCENT] ? 2 : at(w[5], [1, 1, 2, 2, 3])) + E, f = nearest(s, s.x, s.y), a = f ? atan2(f.y - s.y, f.x - s.x) : s.face;
    for (let i = 0; i < n; i++) { const b = a + (up[CRESCENT] ? (i / n) * 2 * PI : (i - (n - 1) / 2) * 0.5); s.moons.push({ x: s.x, y: s.y, vx: cos(b) * 9, vy: sin(b) * 9, d: (up[CRESCENT] ? 38 : at(w[5], [15, 18, 21, 25, 30])) * M, r: (up[CRESCENT] ? 0.92 : at(w[5], [0.45, 0.5, 0.5, 0.58, 0.64])) * R, t: 0, big: up[CRESCENT], a: b }); } ev.push({ type: "throw" });
  }
  if (due(SEEDS, up[SEEDS] ? 2.1 : at(w[6], [2, 1.9, 1.75, 1.6, 1.45]))) {
    const n = (up[SEEDS] ? 2 : at(w[6], [1, 1, 2, 2, 3])) + E;
    for (let i = 0; i < n; i++) { let best: Foe | null = null, q = -1; for (let j = 0; j < 7; j++) { const f = s.foes[floor(rnd(s) * s.foes.length)]; if (!f || f.hp <= 0 || !seen(s, f, -0.3)) continue; const c = near(s, f.x, f.y, 1.4).length + (f.k >= ELITE ? 4 : 0); if (c > q) { q = c; best = f; } } if (!best) { s.cool[SEEDS] = 0.2; break; } s.seeds.push({ x: best.x, y: best.y, fx: s.x, fy: s.y, r: (up[SEEDS] ? 2.5 : at(w[6], [1.2, 1.35, 1.45, 1.65, 1.85])) * R, d: (up[SEEDS] ? 95 : at(w[6], [24, 30, 34, 40, 48])) * M, t: 0, big: up[SEEDS] }); }
  }
  if (w[WISPS]) {
    const n = (up[WISPS] ? 7 : at(w[7], [1, 2, 3, 3, 4])) + E; while (s.wisps.length < n) s.wisps.push({ x: s.x, y: s.y, vx: 0, vy: 0, cool: s.wisps.length * 0.1 });
    s.wisps.forEach((q, i) => {
      q.cool -= dt; let tx = s.x + cos(s.t * 1.4 + (i / n) * 2 * PI) * 1.3, ty = s.y + sin(s.t * 1.4 + (i / n) * 2 * PI) * 1.3, hunt: Foe | null = null;
      if (q.cool <= 0.15) { let e = 99; for (const f of near(s, s.x + (tx - s.x) * 2, s.y + (ty - s.y) * 2, 3.4)) { const v = len(f.x - q.x, f.y - q.y) + ((f.id + i) % 5) * 0.4; if (v < e) { e = v; hunt = f; } } if (hunt) { tx = hunt.x; ty = hunt.y; } }
      const dx = tx - q.x, dy = ty - q.y, l = len(dx, dy) || 1, v = min(13, l * 8); q.vx += ((dx / l) * v - q.vx) * min(1, dt * 9); q.vy += ((dy / l) * v - q.vy) * min(1, dt * 9); q.x += q.vx * dt; q.y += q.vy * dt;
      if (hunt && q.cool <= 0 && l < hunt.r + 0.35) { q.cool = (up[WISPS] ? 0.34 : at(w[7], [0.5, 0.48, 0.44, 0.4, 0.36])) * C; const d = (up[WISPS] ? 24 : at(w[7], [11, 12, 14, 17, 20])) * M; if (up[WISPS]) blast(s, hunt.x, hunt.y, 0.8 * R, d, ev, 7, 1); else wound(s, hunt, d, ev, 1.5, q.x, q.y); }
    });
  }
}
function flying(s: State, dt: number, ev: Event[]) {
  let cut = false;
  for (const q of s.darts) { q.x += q.vx * dt; q.y += q.vy * dt; q.t -= dt; if (q.t <= 0) { cut = true; continue; } for (const f of near(s, q.x, q.y, q.r)) if (f.id !== q.last && q.go >= 0) { q.last = f.id; wound(s, f, q.d, ev, 2, q.x - q.vx, q.y - q.vy); if (--q.go < 0) { q.t = 0; cut = true; } break; } }
  if (cut) s.darts = s.darts.filter((q) => q.t > 0); cut = false;
  for (const q of s.moons) {
    q.t += dt;
    if (q.big) { const R = min(1, q.t / 1.4) * 3.6; q.a += dt * 3.2; q.x = s.x + cos(q.a) * R; q.y = s.y + sin(q.a) * R; if (q.t > 2.8) { q.t = 99; cut = true; } }
    else { const dx = s.x - q.x, dy = s.y - q.y, l = len(dx, dy) || 1; if (q.t > 0.35) { const k = min(1, dt * 4.5); q.vx += ((dx / l) * 11 - q.vx) * k; q.vy += ((dy / l) * 11 - q.vy) * k; } q.x += q.vx * dt; q.y += q.vy * dt; if ((q.t > 0.5 && l < 0.6) || q.t > 3) { q.t = 99; cut = true; } }
    for (const f of near(s, q.x, q.y, q.r)) if (f.cut <= 0) { f.cut = 0.3; wound(s, f, q.d, ev, 2, q.x, q.y); }
  }
  if (cut) s.moons = s.moons.filter((q) => q.t < 90); cut = false;
  for (const q of s.patches) { q.t += dt; for (const f of near(s, q.x, q.y, q.r)) if (f.burn <= 0) { f.burn = 0.3; wound(s, f, q.d, ev); } if (q.t >= q.life) { cut = true; if (q.big) blast(s, q.x, q.y, q.r * 1.5, q.d * 2.2, ev, 2, 2); } }
  if (cut) s.patches = s.patches.filter((q) => q.t < q.life); cut = false;
  for (const q of s.seeds) { q.t += dt; if (q.big && q.t > 0.5) for (const f of near(s, q.x, q.y, q.r * 1.5)) if (f.k < ELITE) { const dx = q.x - f.x, dy = q.y - f.y, l = len(dx, dy) || 1; f.px += (dx / l) * 34 * dt; f.py += (dy / l) * 34 * dt; } if (q.t > (q.big ? 1.5 : 0.85)) { q.t = 99; cut = true; blast(s, q.x, q.y, q.r, q.d, ev, 6, 4); } }
  if (cut) s.seeds = s.seeds.filter((q) => q.t < 90);
}

// ---- creatures -----------------------------------------------------------------------------------------

function struck(s: State, d: number, ev: Event[]) { if (s.safe > 0 || s.dead) return; s.hp -= d * (1 - s.charms[SHELL] * 0.14); s.safe = 0.5; ev.push({ type: "hit" }); if (s.hp <= 0) { s.hp = 0; s.dead = true; ev.push({ type: "dead" }); } }
const spit = (s: State, x: number, y: number, a: number, v: number, d: number) => { if (s.spits.length < 60) s.spits.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, d, t: 0 }); };
function move(s: State, f: Foe, dt: number, ev: Event[]) {
  const dx = s.x - f.x, dy = s.y - f.y, l = len(dx, dy) || 1, slow = f.cold > 0 ? (s.finals[FROST] && f.k < ELITE ? 0 : 0.45) : 1; let v = f.v * slow, ux = dx / l, uy = dy / l; f.cool -= dt * slow;
  if (f.k === SKITTER && f.n === 9) { ux = f.ax; uy = f.ay; if (f.t > 6) f.n = 0; }
  else if (f.k === SKITTER) { const w = sin(f.t * 5 + f.id) * 0.7; [ux, uy] = [ux - uy * w, uy + ux * w]; }
  else if (f.k === SPITTER) { if (l < 4.2) v *= l < 3 ? -0.6 : 0; if (f.cool <= 0 && l < 7 && seen(s, f)) { f.cool = 2.8; spit(s, f.x, f.y, atan2(dy, dx), 3.1, f.d); } }
  else if (f.k === WASP || (f.k === BOSS && f.n !== 1)) {
    const far = f.k === BOSS ? 9 : 4.5, hold = f.k === BOSS ? 0.8 : 0.6, dash = f.k === BOSS ? 0.75 : 0.5, speed = f.k === BOSS ? 9 : 8;
    // Stops, shows the line, then rushes along it.
    if (f.cool < -hold - dash) { f.cool = f.k === BOSS ? (f.hp < f.max / 2 ? 1.6 : 2.4) : 2.2 + (f.id % 5) * 0.2; f.ax = f.ay = 0; } else if (f.cool < -hold) { v = speed * slow; ux = f.ax; uy = f.ay; } else if (f.cool < 0) { if (!f.ax && !f.ay) { if (l < far) { f.ax = ux; f.ay = uy; ev.push({ type: "lock", f }); } else f.cool = 0.3; } if (f.ax || f.ay) v = 0; }
  }
  if (f.k === BOSS && f.n > 0) { if (f.burn <= -2.4) { f.burn = 0; const n = f.n === 1 ? 12 : 14; f.t += 0.13; for (let i = 0; i < n; i++) spit(s, f.x, f.y, (i / n) * 2 * PI + f.t, 2.7, f.d * 0.6); if (s.foes.length < MOST - 20) for (let i = 0; i < 4; i++) add(s, f.n === 1 ? SKITTER : WASP, f.x + cos(i * 1.6), f.y + sin(i * 1.6)); } f.burn -= dt; if (f.n === 1 && l < 3) v *= 0.4; }
  f.x += (ux * v + f.px) * dt; f.y += (uy * v + f.py) * dt; const drag = 1 - min(1, dt * 7); f.px *= drag; f.py *= drag;
  if (l < f.r + 0.2) struck(s, f.d, ev);
  // Whoever is left behind turns up again ahead.
  if (f.k !== BOSS && l > len(s.vw, s.vh) + 4) { const [x, y] = edge(s); f.x = x; f.y = y; f.px = f.py = 0; if (f.n === 9) f.n = 0; }
}

// ---- one step ------------------------------------------------------------------------------------------

/** Moves the world on. mx, my say where to: a vector no longer than 1. Nothing moves while cards are on the table. */
export function step(s: State, dt: number, mx: number, my: number, ev: Event[]) {
  if (s.dead || s.cards.length) return;
  const sec = floor(s.t); s.t += dt; if (floor(s.t) > sec) s.score += 10; s.safe = max(0, s.safe - dt); const l = len(mx, my); if (l > 1) { mx /= l; my /= l; } if (l > 0.05) s.face = atan2(my, mx); s.x += mx * pace(s) * dt; s.y += my * pace(s) * dt;
  s.hp = min(most(s), s.hp + s.charms[HEART] * 0.5 * dt);
  if (s.t > FADE) { if (s.t - dt <= FADE) ev.push({ type: "fade" }); s.hp -= (s.t - FADE) * 0.14 * dt; if (s.hp <= 0) { s.hp = 0; s.dead = true; ev.push({ type: "dead" }); return; } }
  director(s, dt, ev); sort(s);
  // They push each other apart, so a swarm is a crowd and not a point.
  const odd = floor(s.t / dt) % 2;
  for (let i = 0, n = s.foes.length; i < n; i++) {
    const f = s.foes[i]; if (f.hp <= 0) continue; f.t += dt; f.cold = max(0, f.cold - dt); f.hurt = max(0, f.hurt - dt); f.cut -= dt; if (f.k !== BOSS) f.burn -= dt;
    if (i % 2 === odd) { const cx = floor((f.x - gx) / CELL), cy = floor((f.y - gy) / CELL); if (cx > 0 && cy > 0 && cx < WIDE - 1 && cy < WIDE - 1) for (let j = head[cy * WIDE + cx], c = 0; j >= 0 && c < 8; j = chain[j], c++) { const o = s.foes[j]; if (o === f || !o || o.hp <= 0) continue; const dx = f.x - o.x, dy = f.y - o.y, q = (f.r + o.r) * 0.92, e = dx * dx + dy * dy; if (e < q * q && e > 0.0001) { const d = sqrt(e), k = ((q - d) / d) * 0.3, m = o.k >= ELITE ? 1 : f.k >= ELITE ? 0 : 0.5; f.x += dx * k * m * 2; f.y += dy * k * m * 2; } } }
    move(s, f, dt, ev); if (s.dead) return;
  }
  powers(s, dt, ev); flying(s, dt, ev);
  if (ev.some((e) => e.type === "kill")) s.foes = s.foes.filter((f) => f.hp > 0);
  let cut = false;
  for (const q of s.spits) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (len(q.x - s.x, q.y - s.y) < 0.36) { q.t = 99; struck(s, q.d, ev); if (s.dead) return; } if (q.t > 6) cut = true; } if (cut) s.spits = s.spits.filter((q) => q.t <= 6); cut = false;
  const P = pull(s);
  for (const b of s.bits) { const dx = s.x - b.x, dy = s.y - b.y, e = len(dx, dy); if (b.home || e < P) { b.home += dt; const v = 4 + b.home * 22; if (e < v * dt + 0.3) { s.xp += b.n; ev.push({ type: "shard", n: b.n }); b.n = 0; cut = true; } else { b.x += (dx / e) * v * dt; b.y += (dy / e) * v * dt; } } }
  if (cut) s.bits = s.bits.filter((b) => b.n > 0); cut = false;
  for (const d of s.drops) { d.t += dt; if (len(d.x - s.x, d.y - s.y) < 0.85) { d.t = 999; cut = true; ev.push({ type: "drop", k: d.k }); if (d.k === 0) s.hp = min(most(s), s.hp + 30); else if (d.k === 1) for (const b of s.bits) b.home = max(b.home, 0.01); else { const big = [...s.foes]; for (const f of big) if (seen(s, f, 0.5)) wound(s, f, f.k >= ELITE ? 60 * tough(s) : 45 * tough(s), ev, 7); } } else if (d.t > 45 || len(d.x - s.x, d.y - s.y) > 24) { d.t = 999; cut = true; } }
  if (cut) s.drops = s.drops.filter((d) => d.t < 900);
  if (s.pool) { const p = s.pool, inside = len(p.x - s.x, p.y - s.y) < 1.5; p.t -= inside ? 0 : dt; if (inside) { p.full += dt / 4; if (p.full >= 1) { s.pool = null; s.due++; s.score += 100; ev.push({ type: "poolDone" }); } } if (s.pool && p.t <= 0) s.pool = null; }
  while (s.xp >= need(s.level)) { s.xp -= need(s.level); s.level++; s.due++; }
  next(s, ev);
}
/** Back on its feet, with the near ones swept away. */
export function rescue(s: State) { s.dead = false; s.hp = most(s); s.safe = 3; s.spits = []; s.foes = s.foes.filter((f) => f.k >= ELITE || len(f.x - s.x, f.y - s.y) > 5.5); for (const f of s.foes) if (f.k >= ELITE && len(f.x - s.x, f.y - s.y) < 5) { f.y = s.y - 7; f.cool = 3; f.ax = f.ay = 0; } }

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), all = (l: unknown, keys: string, most = 400) => Array.isArray(l) && l.length <= most && l.every((q) => q && typeof q === "object" && keys.split(" ").every((k) => num((q as any)[k]))), list = (l: unknown, top: number) => Array.isArray(l) && l.length === 8 && l.every((v) => num(v) && (v as number) >= 0 && (v as number) <= top);
export const ok = (s: any): s is State => !!s && typeof s === "object" && "seed t ids x y hp safe face vw vh xp level due spawn bosses eliteAt poolAt dropAt eventAt spin trail lx ly kills score gifts".split(" ").every((k) => num(s[k])) && s.hp > 0 && s.level >= 1 && s.dead === false && list(s.weapons, TOP) && list(s.charms, CHARM_TOP) && Array.isArray(s.cool) && s.cool.length === 8 && s.cool.every(num) && Array.isArray(s.finals) && s.finals.length === 8 && s.finals.every((v: unknown) => typeof v === "boolean")
  && Array.isArray(s.cards) && s.cards.length <= 3 && s.cards.every((c: any) => Number.isInteger(c) && c >= 0 && c <= BERRY && (c === BERRY || c % 10 < 8)) && all(s.foes, "id k x y hp max r v d t cold hurt px py cut burn n cool ax ay", MOST + 60) && s.foes.every((f: Foe) => f.k >= 0 && f.k <= BOSS) && all(s.darts, "x y vx vy d r go t last") && all(s.moons, "x y vx vy d r t a") && all(s.patches, "x y r d t life") && all(s.seeds, "x y fx fy r d t") && all(s.wisps, "x y vx vy cool") && all(s.spits, "x y vx vy d t") && all(s.bits, "x y n home") && all(s.drops, "x y k t") && (s.pool === null || all([s.pool], "x y full t"));

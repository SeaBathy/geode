// Rules of Quartz Gate. No imports, so check.mjs and make.mjs can play it in Node as it is. One unit is one cell of a field 9 wide and 12 high.

export const W = 9, H = 12, LIVES = 5;
/** pebble, runner, shell, moth, cluster, mender, slick, giant, crumb. */
export const PEBBLE = 0, RUNNER = 1, SHELL = 2, MOTH = 3, CLUSTER = 4, MENDER = 5, SLICK = 6, GIANT = 7, CRUMB = 8;
export interface Kind { hp: number; v: number; r: number; armour: number; coin: number; from: number }
export const KINDS: Kind[] = [
  { hp: 24, v: 1.05, r: 0.3, armour: 0, coin: 8, from: 1 }, { hp: 15, v: 1.85, r: 0.25, armour: 0, coin: 6, from: 2 }, { hp: 46, v: 0.82, r: 0.36, armour: 5, coin: 17, from: 4 }, { hp: 26, v: 1.2, r: 0.32, armour: 0, coin: 12, from: 8 },
  { hp: 44, v: 0.92, r: 0.4, armour: 0, coin: 11, from: 6 }, { hp: 40, v: 0.95, r: 0.33, armour: 0, coin: 16, from: 12 }, { hp: 38, v: 1.4, r: 0.3, armour: 1, coin: 14, from: 16 }, { hp: 520, v: 0.62, r: 0.62, armour: 3, coin: 60, from: 10 }, { hp: 9, v: 1.35, r: 0.2, armour: 0, coin: 2, from: 6 },
];
/** dart, burst, frost, arc, lance, bloom. */
export const DART = 0, BURST = 1, FROST = 2, ARC = 3, LANCE = 4, BLOOM = 5;
export interface Tower { cost: number; from: number; /** By level; the last two are the two final forms. */ range: number[]; damage: number[]; every: number[] }
export const TOWERS: Tower[] = [
  { cost: 50, from: 1, range: [2.1, 2.2, 2.4, 2.6, 3.1], damage: [7.5, 11, 16.5, 15, 36], every: [0.55, 0.5, 0.45, 0.22, 0.62] },
  { cost: 80, from: 1, range: [2.3, 2.4, 2.6, 2.8, 2.8], damage: [19, 30, 46, 42, 74], every: [1.7, 1.6, 1.5, 1.3, 1.7] },
  { cost: 70, from: 2, range: [1.7, 1.85, 2, 2.5, 2.1], damage: [3.5, 6, 10, 18, 20], every: [1.1, 1, 0.95, 0.9, 1.3] },
  { cost: 100, from: 4, range: [2, 2.1, 2.25, 2.5, 2.4], damage: [13, 20, 30, 36, 40], every: [0.95, 0.9, 0.85, 0.75, 0.8] },
  { cost: 120, from: 7, range: [2.7, 2.9, 3.1, 3.3, 3.7], damage: [19, 30, 46, 50, 90], every: [1, 1, 1, 1, 1] },
  { cost: 60, from: 10, range: [1.95, 2.05, 2.15, 2.25, 2.75], damage: [0.25, 0.36, 0.5, 0.5, 0.85], every: [1, 1, 1, 1, 1] },
];
export const TOP = 3;
/** What the next step costs, from level 1 to 2, 2 to 3 and 3 to a final form. */
export const price = (k: number, lv: number) => Math.round((TOWERS[k].cost * [1, 0.85, 1.5, 2.7][lv]) / 5) * 5;

export interface Foe { id: number; k: number; way: number; d: number; hp: number; max: number; cold: number; chill: number; stun: number; mark: number; hurt: number; x: number; y: number; a: number; t: number }
export interface Built { pad: number; k: number; lv: number; /** Final form, 1 or 2. */ form: number; cool: number; a: number; /** The creature a lance holds, and for how long. */ on: number; heat: number; age: number; spent: number }
export interface Flying { k: number; x: number; y: number; to: number; tx: number; ty: number; t: number; long: number; d: number; form: number }
export interface Wave { list: [k: number, n: number, gap: number, way: number, late: number][] }
export interface Level { n: number; ways: [x: number, y: number][][]; pads: [x: number, y: number][]; waves: Wave[]; coins: number; strength: number; family: number; towers: number[] }
export interface State { level: number; t: number; ids: number; coins: number; lives: number; wave: number; /** Seconds to the next wave; below nought before the first. */ wait: number; queue: [at: number, k: number, way: number][]; foes: Foe[]; built: Built[]; flying: Flying[]; kills: number; leaked: number; done: boolean; lost: boolean; early: number }
export type Event = { type: "kill"; f: Foe } | { type: "leak"; f: Foe } | { type: "shot"; b: Built; x: number; y: number } | { type: "blast"; x: number; y: number; r: number; form: number } | { type: "frost"; b: Built } | { type: "arc"; p: [number, number][] } | { type: "wave"; n: number } | { type: "won" } | { type: "lost" } | { type: "heal"; x: number; y: number } | { type: "early"; coins: number };

const { abs, atan2, floor, max, min, sqrt } = Math, len = (x: number, y: number) => sqrt(x * x + y * y);
export const dice = (seed: number) => { let a = (seed * 2654435761) >>> 0; return () => { let t = (a = (a + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---- maps ----------------------------------------------------------------------------------------------

type P = [x: number, y: number];
const GATE: P = [4, 11];
/** Corners of a way from the top edge to the gate. Six families, each with its own numbers every time. */
const families: ((r: () => number) => P[][])[] = [
  // Broad bends from side to side.
  (r) => { const l = 1 + floor(r() * 2), q = 7 - floor(r() * 2), a = 2 + floor(r() * 2), b = a + 3, c = 9; return [[[l, -1], [l, a], [q, a], [q, b], [l, b], [l, c], [4, c], [4, 11]]]; },
  // Long climbs up and down.
  (r) => { const top = 1 + floor(r() * 2), low = 8 + floor(r() * 2); return [[[1, -1], [1, low], [4, low], [4, top], [7, top], [7, low + (r() < 0.5 ? 1 : 0)], [7, 10], [4, 10], [4, 11]]].map((w) => w.filter((p, i) => !i || p[0] !== w[i - 1][0] || p[1] !== w[i - 1][1])) as P[][]; },
  // Two ways that meet.
  (r) => { const a = 2 + floor(r() * 2), b = a + 3 + floor(r() * 2); return [[[1, -1], [1, a], [3, a], [3, b], [1, b], [1, 9], [4, 9], [4, 11]], [[7, -1], [7, a + 1], [5, a + 1], [5, b], [7, b], [7, 9], [4, 9], [4, 11]]]; },
  // A loop that crosses itself.
  (r) => { const a = 3 + floor(r() * 2), b = 8; return [[[4, -1], [4, b], [1, b], [1, a], [7, a], [7, b + 1], [4, b + 1], [4, 11]]].map((w) => w.map(([x, y]): P => [x, y])); },
  // Round the outside, then in.
  (r) => { const a = 1 + floor(r() * 2), c = 5 + floor(r() * 2); return [[[0, -1], [0, 9], [8, 9], [8, a], [3, a], [3, c], [5, c], [5, 7], [4, 7], [4, 11]].map(([x, y]): P => [x, y])]; },
  // Steps.
  (r) => { const a = 1 + floor(r() * 2); return [[[7, -1], [7, a], [4, a], [4, a + 2], [1, a + 2], [1, a + 5], [4, a + 5], [4, a + 6], [7, a + 6], [7, 10], [4, 10], [4, 11]]]; },
];
/** A short straight way for the first level. */
const FIRST: P[][] = [[[4, -1], [4, 3], [1, 3], [1, 7], [4, 7], [4, 11]]];
function cells(w: P[]) { const out: P[] = [w[0]]; for (let i = 1; i < w.length; i++) { const [x, y] = w[i - 1], [a, b] = w[i], n = abs(a - x) + abs(b - y); for (let j = 1; j <= n; j++) out.push([x + ((a - x) * j) / n, y + ((b - y) * j) / n]); } return out; }
/** Pads beside the way, spread out, with the good corners among them. */
function pads(ways: P[][], n: number, r: () => number): P[] {
  const on = new Set(ways.flatMap(cells).map(([x, y]) => `${x},${y}`)), all = ways.flatMap(cells).filter(([, y]) => y >= 0), spots: [P, number][] = [], out: P[] = [];
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) { if (on.has(`${x},${y}`) || (abs(x - 4) < 2 && y > 9)) continue; const near = min(...all.map(([a, b]) => len(a - x, b - y))); if (near > 1.01) continue; spots.push([[x, y], all.filter(([a, b]) => len(a - x, b - y) < 2.2).length + r() * 4]); }
  for (const gap of [1.9, 1.4]) while (out.length < n) { let best = -1, v = -1; spots.forEach(([p, q], i) => { const m = out.length ? min(...out.map((o) => len(o[0] - p[0], o[1] - p[1]))) : 9; if (m < gap) return; const s = q + min(4, m) * 1.6; if (s > v) { v = s; best = i; } }); if (best < 0) break; out.push(spots[best][0]); }
  return out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

// ---- levels --------------------------------------------------------------------------------------------

const count = (n: number) => (n === 1 ? 3 : n < 4 ? 4 : n < 10 ? 5 : n < 25 ? 6 : 7);
/** The same level number is the same level everywhere. strength comes from data.ts, where each was played and won. */
export function make(n: number, strength: number): Level {
  const r = dice(n * 7 + 3), family = n === 1 ? 0 : (n + floor(n / 6) + floor(r() * 2)) % families.length, flip = r() < 0.5; let ways = n === 1 ? FIRST : families[family](r);
  if (flip && n > 1) ways = ways.map((w) => w.map(([x, y]): P => [8 - x, y])); ways = ways.map((w) => { const l = w[w.length - 1]; return l[0] === GATE[0] && l[1] === GATE[1] ? w : [...w, GATE]; });
  const known = KINDS.map((k, i) => ({ k, i })).filter(({ k, i }) => k.from <= n && i !== GIANT && i !== CRUMB).map((q) => q.i), many = count(n), list: Wave[] = [], fresh = known.filter((k) => KINDS[k].from === n), boss = n >= 10 && n % 5 === 0;
  for (let w = 0; w < many; w++) {
    const size = (56 + w * 34 + (w * w * 7)) * (n === 1 ? 0.75 : 1), groups: Wave["list"] = [], kinds = w === 0 ? [PEBBLE] : [known[floor(r() * known.length)], w > 1 ? known[floor(r() * known.length)] : PEBBLE].filter((k, i, l) => l.indexOf(k) === i); if (fresh.length && w >= 1 && !kinds.includes(fresh[0]) && w % 2) kinds[0] = fresh[0];
    // Every group brings its share of the wave: many weak ones or a few strong ones.
    let late = 0; kinds.forEach((k, i) => { const q = KINDS[k], worth = q.hp * (1 + q.armour * 0.09) * (0.6 + q.v * 0.4) * (k === CLUSTER ? 1.5 : k === MENDER ? 1.35 : k === MOTH ? 1.25 : 1), m = max(k === MENDER ? 1 : 2, Math.round(((size * 2.4) / kinds.length / worth) * (0.9 + r() * 0.25))), gap = k === RUNNER ? 0.45 : k === SHELL || k === CLUSTER ? 1.15 : 0.8; if (ways.length > 1) { const h = Math.ceil(m / 2); groups.push([k, h, gap * 1.3, 0, late], [k, m - h, gap * 1.3, 1, late + gap * 0.6]); } else groups.push([k, m, gap, 0, late]); late += i === 0 ? 2.5 + m * gap * 0.5 : 0; });
    if (boss && w === many - 1) groups.push([GIANT, 1, 1, 0, 3]);
    list.push({ list: groups.filter((g) => g[1] > 0) });
  }
  return { n, ways, pads: pads(ways, min(12, 7 + floor(n / 3) + (ways.length > 1 ? 2 : 0)), r), waves: list, coins: n === 1 ? 130 : 190 + min(60, n * 4), strength, family, towers: TOWERS.map((_, i) => i).filter((i) => TOWERS[i].from <= n) };
}
/** Length of each way, and where a creature is after walking d. Moths fly straight. */
const ends = new WeakMap<P[], number[]>();
function marks(w: P[]) { let m = ends.get(w); if (!m) { m = [0]; for (let i = 1; i < w.length; i++) m.push(m[i - 1] + len(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1])); ends.set(w, m); } return m; }
export function long(l: Level, way: number, k: number) { const w = l.ways[way]; return k === MOTH ? len(w[w.length - 1][0] - w[0][0], w[w.length - 1][1] - w[0][1]) : marks(w)[w.length - 1]; }
export function spot(l: Level, way: number, k: number, d: number, o: [number, number, number]) {
  const w = l.ways[way], z = w[w.length - 1]; if (k === MOTH) { const L = long(l, way, k), q = min(1, d / L); o[0] = w[0][0] + (z[0] - w[0][0]) * q; o[1] = w[0][1] + (z[1] - w[0][1]) * q; o[2] = atan2(z[1] - w[0][1], z[0] - w[0][0]); return; }
  const m = marks(w); let i = 1; while (i < w.length - 1 && m[i] < d) i++; const q = min(1, max(0, (d - m[i - 1]) / (m[i] - m[i - 1]))), a = w[i - 1], b = w[i]; o[0] = a[0] + (b[0] - a[0]) * q; o[1] = a[1] + (b[1] - a[1]) * q; o[2] = atan2(b[1] - a[1], b[0] - a[0]);
}

// ---- building ------------------------------------------------------------------------------------------

export const begin = (l: Level): State => ({ level: l.n, t: 0, ids: 1, coins: l.coins, lives: LIVES, wave: 0, wait: -1, queue: [], foes: [], built: [], flying: [], kills: 0, leaked: 0, done: false, lost: false, early: 0 });
export const index = (b: { lv: number; form: number }) => (b.form ? 2 + b.form : b.lv - 1);
export function build(s: State, pad: number, k: number) { const c = price(k, 0); if (s.coins < c || s.built.some((b) => b.pad === pad)) return false; s.coins -= c; s.built.push({ pad, k, lv: 1, form: 0, cool: 0.2, a: -1.57, on: 0, heat: 0, age: 0, spent: c }); return true; }
export const next = (b: Built) => (b.form ? 0 : price(b.k, b.lv));
export function raise(s: State, b: Built, form = 0) { const c = next(b); if (!c || s.coins < c || (b.lv === TOP) !== form > 0) return false; s.coins -= c; b.spent += c; if (form) b.form = form; else b.lv++; b.age = 99; return true; }
/** Everything back for a few seconds, seven tenths after that. */
export const refund = (b: Built) => (b.age < 6 ? b.spent : Math.round((b.spent * 0.7) / 5) * 5);
export function sell(s: State, b: Built) { s.coins += refund(b); s.built = s.built.filter((q) => q !== b); }
/** Blooms near a tower make it stronger: the best one counts in full, a second one by half. */
export function boost(s: State, l: Level, b: Built) { let a = 0, c = 0; const [x, y] = l.pads[b.pad]; for (const q of s.built) { if (q.k !== BLOOM || q === b) continue; const [u, v] = l.pads[q.pad]; if (len(u - x, v - y) > TOWERS[BLOOM].range[index(q)]) continue; const d = TOWERS[BLOOM].damage[index(q)]; if (d > a) { c = a; a = d; } else if (d > c) c = d; } return 1 + a + c / 2; }
export const bonus = (s: State) => (s.wave > 0 ? Math.round(max(0, s.wait) * 2) : 0);
/** Sends the next wave now. Calling it early pays. */
export function call(s: State, l: Level, ev: Event[]) { if (s.wave >= l.waves.length || s.done || s.lost) return false; const b = bonus(s); if (b > 0) { s.coins += b; s.early += b; ev.push({ type: "early", coins: b }); } send(s, l, ev); return true; }
/** Coins that come with every wave after the first. */
export const pay = (wave: number) => 55 + wave * 13;
/** What a bloom brings with every wave, by level and final form. */
export const HARVEST = [12, 18, 25, 60, 28];
function send(s: State, l: Level, ev: Event[]) { for (const [k, n, gap, way, late] of l.waves[s.wave].list) for (let i = 0; i < n; i++) s.queue.push([s.t + late + i * gap, k, way]); s.queue.sort((a, b) => a[0] - b[0]); s.wave++; if (s.wave > 1) s.coins += pay(s.wave) + s.built.reduce((n, b) => n + (b.k === BLOOM ? HARVEST[index(b)] : 0), 0); s.wait = s.wave < l.waves.length ? (l.n === 1 ? 12 : 17) : 0; ev.push({ type: "wave", n: s.wave }); }

// ---- one step ------------------------------------------------------------------------------------------

const at: [number, number, number] = [0, 0, 0];
function add(s: State, l: Level, k: number, way: number, d = 0) { const hp = KINDS[k].hp * l.strength * (1 + (s.wave - 1) * 0.1); spot(l, way, k, d, at); s.foes.push({ id: s.ids++, k, way, d, hp, max: hp, cold: 0, chill: 1, stun: 0, mark: 0, hurt: 0, x: at[0], y: at[1], a: at[2], t: 0 }); }
/** Armour takes the same off every hit, so many small hits do little against it. */
function wound(s: State, l: Level, f: Foe, d: number, ev: Event[], sharp = false) {
  if (f.hp <= 0) return; const a = sharp ? 0 : KINDS[f.k].armour * (0.6 + l.strength * 0.4); f.hp -= max(d * 0.25, d - a) * (f.mark > 0 ? 1.3 : 1); f.hurt = 0.1;
  if (f.hp <= 0) { s.kills++; s.coins += KINDS[f.k].coin; ev.push({ type: "kill", f }); if (f.k === CLUSTER) for (let i = 0; i < 3; i++) add(s, l, CRUMB, f.way, max(0, f.d - 0.35 + i * 0.35)); }
}
const inside = (f: Foe, x: number, y: number, r: number) => f.hp > 0 && f.y > -0.6 && (f.x - x) ** 2 + (f.y - y) ** 2 < (r + KINDS[f.k].r * 0.5) ** 2;
function blast(s: State, l: Level, x: number, y: number, r: number, d: number, form: number, ev: Event[]) { ev.push({ type: "blast", x, y, r, form }); for (let i = 0, n = s.foes.length; i < n; i++) { const f = s.foes[i]; if (f.k === MOTH || !inside(f, x, y, r)) continue; if (form === 2 && f.k !== GIANT) f.stun = max(f.stun, 0.55); wound(s, l, f, d, ev); } }
function tower(s: State, l: Level, b: Built, dt: number, ev: Event[]) {
  const T = TOWERS[b.k], i = index(b), [x, y] = l.pads[b.pad], R = T.range[i]; b.age += dt; if (b.k === BLOOM) return; b.cool -= dt; const power = boost(s, l, b);
  if (b.k === LANCE) {
    // Holds one creature, and burns hotter the longer it does.
    let f = s.foes.find((q) => q.id === b.on); if (!f || !inside(f, x, y, R)) { f = undefined; let best = -1; for (const q of s.foes) if (inside(q, x, y, R) && q.hp + (q.k === GIANT ? 1e6 : 0) > best) { best = q.hp + (q.k === GIANT ? 1e6 : 0); f = q; } b.on = f ? f.id : 0; b.heat = 0; }
    if (f) { b.heat = min(b.form === 2 ? 4 : 2.5, b.heat + dt); b.a = atan2(f.y - y, f.x - x); const d = T.damage[i] * power * (0.5 + b.heat * 0.6) * dt; wound(s, l, f, d, ev, true); if (b.form === 1) { let n = 2; for (let j = 0; j < s.foes.length && n; j++) { const q = s.foes[j]; if (q !== f && inside(q, f.x, f.y, 1.5)) { wound(s, l, q, d * 0.6, ev, true); n--; } } } }
    return;
  }
  if (b.cool > 0) return;
  let f: Foe | null = null; for (const q of s.foes) if (inside(q, x, y, R) && (b.k !== BURST || q.k !== MOTH) && (!f || long(l, q.way, q.k) - q.d < long(l, f.way, f.k) - f.d)) f = q; if (!f) { b.cool = 0; return; }
  b.cool = T.every[i]; const d = T.damage[i] * power; b.a = atan2(f.y - y, f.x - x);
  if (b.k === DART) { s.flying.push({ k: DART, x, y, to: f.id, tx: f.x, ty: f.y, t: 0, long: 0.06 + len(f.x - x, f.y - y) * 0.07, d, form: b.form }); ev.push({ type: "shot", b, x, y }); }
  else if (b.k === BURST) { const t = 0.5, v = f.stun > 0 ? 0 : KINDS[f.k].v * (f.cold > 0 ? f.chill : 1), o: [number, number, number] = [0, 0, 0]; spot(l, f.way, f.k, f.d + v * t, o); s.flying.push({ k: BURST, x, y, to: 0, tx: o[0], ty: o[1], t: 0, long: t, d, form: b.form }); ev.push({ type: "shot", b, x, y }); }
  else if (b.k === FROST) { const slow = b.form === 1 ? 0.42 : [0.68, 0.6, 0.52][min(2, b.lv - 1)]; for (let j = 0, n = s.foes.length; j < n; j++) { const q = s.foes[j]; if (!inside(q, x, y, R)) continue; if (q.k !== SLICK) { q.chill = q.cold > 0 ? min(q.chill, slow) : slow; q.cold = 1.6; if (b.form === 2) q.stun = max(q.stun, q.k === GIANT ? 0.15 : 0.5); } wound(s, l, q, d, ev); } ev.push({ type: "frost", b }); }
  else { const p: [number, number][] = [[x, y]], been = [f.id]; let q: Foe | null = f, n = b.form === 1 ? 7 : b.form ? 4 : 2 + b.lv, e = d; while (q && n--) { p.push([q.x, q.y]); const from = q; if (b.form === 2) q.mark = 2.5; wound(s, l, q, e, ev); e *= 0.85; q = null; let near = 1.7; for (const o of s.foes) if (o.hp > 0 && !been.includes(o.id)) { const g = len(o.x - from.x, o.y - from.y); if (g < near) { near = g; q = o; } } if (q) been.push(q.id); } ev.push({ type: "arc", p }); }
}
export function step(s: State, l: Level, dt: number, ev: Event[]) {
  if (s.done || s.lost) return; s.t += dt;
  if (s.wave > 0 && s.wave < l.waves.length) { s.wait -= dt; if (s.wait <= 0 || (!s.foes.length && !s.queue.length && s.wait > 4)) { if (s.wait > 4) s.wait = 4; if (s.wait <= 0) send(s, l, ev); } }
  while (s.queue.length && s.queue[0][0] <= s.t) { const [, k, way] = s.queue.shift()!; add(s, l, k, way); }
  let cut = false;
  for (const f of s.foes) {
    if (f.hp <= 0) { cut = true; continue; } f.t += dt; f.hurt = max(0, f.hurt - dt); f.cold = max(0, f.cold - dt); f.mark = max(0, f.mark - dt);
    if (f.stun > 0) f.stun -= dt; else f.d += KINDS[f.k].v * (f.cold > 0 ? f.chill : 1) * dt;
    if (f.k === MENDER && floor(f.t / 1.6) > floor((f.t - dt) / 1.6)) { for (const q of s.foes) if (q !== f && q.hp > 0 && len(q.x - f.x, q.y - f.y) < 1.7) q.hp = min(q.max, q.hp + q.max * 0.09); ev.push({ type: "heal", x: f.x, y: f.y }); }
    spot(l, f.way, f.k, f.d, at); f.x = at[0]; f.y = at[1]; f.a = at[2];
    if (f.d >= long(l, f.way, f.k) - 0.3) { f.hp = 0; cut = true; s.leaked++; s.lives -= f.k === GIANT ? 3 : 1; ev.push({ type: "leak", f }); if (s.lives <= 0) { s.lives = 0; s.lost = true; ev.push({ type: "lost" }); return; } }
  }
  for (const b of s.built) tower(s, l, b, dt, ev);
  for (const q of s.flying) { q.t += dt; if (q.k === DART) { const f = s.foes.find((o) => o.id === q.to); if (f && f.hp > 0) { q.tx = f.x; q.ty = f.y; } } if (q.t < q.long) continue; q.long = -1; if (q.k === DART) { const f = s.foes.find((o) => o.id === q.to); if (f) wound(s, l, f, q.d, ev, q.form === 2); } else { const r = q.form === 1 ? 0.75 : 0.95; blast(s, l, q.tx, q.ty, r, q.d, q.form, ev); if (q.form === 1) for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; blast(s, l, q.tx + Math.cos(a) * 0.8, q.ty + Math.sin(a) * 0.8, 0.65, q.d * 0.6, 1, ev); } } }
  if (s.flying.some((q) => q.long < 0)) s.flying = s.flying.filter((q) => q.long >= 0); if (cut || ev.length) s.foes = s.foes.filter((f) => f.hp > 0);
  if (s.wave >= l.waves.length && !s.queue.length && !s.foes.some((f) => f.hp > 0)) { s.done = true; ev.push({ type: "won" }); }
}
/** The gate is mended, everything is thrown back along the way, and there are coins to build with. */
export function rescue(s: State) { s.lost = false; s.lives = 3; s.coins += 80 + s.wave * 15; for (const f of s.foes) { f.d = max(0, f.d - 9); f.stun = 2.5; } }

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), all = (l: unknown, keys: string) => Array.isArray(l) && l.length < 400 && l.every((q) => q && typeof q === "object" && keys.split(" ").every((k) => num((q as any)[k])));
export const ok = (s: any, l: Level): s is State => !!s && typeof s === "object" && s.level === l.n && "t ids coins lives wave wait kills leaked early".split(" ").every((k) => num(s[k])) && s.done === false && s.lost === false && s.lives > 0 && Number.isInteger(s.wave) && s.wave >= 0 && s.wave <= l.waves.length
  && Array.isArray(s.queue) && s.queue.every((q: any) => Array.isArray(q) && q.length === 3 && q.every(num) && KINDS[q[1]] && l.ways[q[2]]) && all(s.foes, "id k way d hp max cold chill stun mark hurt x y a t") && s.foes.every((f: Foe) => KINDS[f.k] && l.ways[f.way]) && all(s.built, "pad k lv form cool a on heat age spent") && s.built.every((b: Built) => l.pads[b.pad] && TOWERS[b.k] && b.lv >= 1 && b.lv <= TOP && b.form >= 0 && b.form <= 2) && all(s.flying, "k x y to tx ty t long d form");

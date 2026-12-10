// Rules of Prism Wing. No imports, so check.mjs can play it in Node as it is. Lengths are in world units, 10 across and 18 down.

export const W = 10, H = 18, HULL = 3, TOP = 5;
export const FULL_GRAZE = 26, MOST_MULT = 9;
/** How close a shot passes to count as a graze, and the part of the ship that can be hit. */
export const NEAR = 0.72, CORE = 0.15;

/** mote, prong, dart, splitter, bloom, lancer, spinner, weaver, rock, chip, comet, boss. */
export const MOTE = 0, PRONG = 1, DART = 2, SPLIT = 3, BLOOM = 4, LANCER = 5, SPINNER = 6, WEAVER = 7, ROCK = 8, CHIP = 9, COMET = 10, BOSS = 11;
const RADIUS = [0.46, 0.55, 0.5, 0.68, 0.78, 0.66, 0.68, 0.56, 0.62, 0.32, 0.6, 1.5], LIFE = [2.4, 7, 5, 11, 26, 18, 22, 12, 9, 1, 12, 1], POINTS = [10, 30, 30, 40, 100, 90, 100, 60, 20, 5, 300, 1500], SPILL = [1, 2, 2, 2, 6, 5, 6, 4, 2, 0, 12, 40];

export interface Foe {
  id: number; k: number; hp: number; max: number; r: number;
  /** Age; below nought it has yet to come. */
  t: number; x: number; y: number;
  /** Path (fall, cross, hold, swoop, free) and its numbers. Place in a turning formation: ox, oy, w. */
  p: number; a: number; b: number; c: number; v: number; ox: number; oy: number; w: number;
  vx: number; vy: number; cool: number; n: number; hurt: number; wave: number;
}
export interface Shot { x: number; y: number; vx: number; vy: number; d: number; r: number; /** Enemies it can still go through, turning speed, blast, arcs, and the last one it hit. */ go: number; seek: number; blast: number; arc: number; last: number; g: number }
export interface Bullet { id: number; x: number; y: number; vx: number; vy: number; r: number; t: number; near: boolean; k: number }
export interface Beam { x: number; t: number; from: number; w: number }
export interface Bit { x: number; y: number; vx: number; vy: number; home: boolean; t: number }
/** A prize to choose: 0 to 5 are weapon gems, then wings, mending and a full graze meter. */
export interface Offer { x: number; y: number; k: number }
export interface Slot { g: number; lv: number }
export interface State {
  seed: number; t: number; ids: number; sector: number; wave: number; /** Until the next wave may come. */ wait: number; waveNo: number; last: number[]; left: Record<string, [left: number, all: number]>;
  foes: Foe[]; shots: Shot[]; bullets: Bullet[]; beams: Beam[]; bits: Bit[]; offers: Offer[];
  x: number; y: number; hull: number; safe: number; cool: number; volley: number; lance: number; slots: Slot[]; wings: number; blades: number[]; spin: number;
  meter: number; burst: number; chain: number; bestMult: number; score: number; kills: number; grazes: number; bosses: number; dead: boolean;
}
export type Event =
  | { type: "shot" } | { type: "lance" } | { type: "hurt"; x: number; y: number } | { type: "kill"; f: Foe } | { type: "graze"; x: number; y: number } | { type: "burst"; n: number } | { type: "hit" } | { type: "dead" }
  | { type: "shard" } | { type: "mult"; n: number } | { type: "take"; o: Offer; swapped: number } | { type: "offer" } | { type: "sweep"; n: number } | { type: "boss"; k: number } | { type: "bossGone" } | { type: "sector"; n: number } | { type: "arc"; x: number; y: number; x2: number; y2: number }
  | { type: "blast"; x: number; y: number; r: number } | { type: "block"; x: number; y: number } | { type: "lock"; f: Foe } | { type: "fire"; x: number; y: number };

export const begin = (seed: number): State => ({
  seed: (seed * 0xffffffff) >>> 0, t: 0, ids: 1, sector: 1, wave: 0, wait: 0.5, waveNo: 0, last: [], left: {}, foes: [], shots: [], bullets: [], beams: [], bits: [], offers: [],
  x: W / 2, y: 14.6, hull: HULL, safe: 0, cool: 0, volley: 0, lance: 0, slots: [], wings: 0, blades: [], spin: 0, meter: 0, burst: 0, chain: 0, bestMult: 1, score: 0, kills: 0, grazes: 0, bosses: 0, dead: false,
});
function rnd(s: State) { let t = (s.seed = (s.seed + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const { PI, cos, sin, min, max, floor, atan2, abs } = Math, hypot = (x: number, y: number) => Math.sqrt(x * x + y * y);
/** Shards needed for each multiplier: 12 for the second, then ever more. */
export const shardsFor = (m: number) => (m - 1) * 12 + (m - 1) * (m - 2) * 5;
export function mult(s: State) { let m = 1; while (m < MOST_MULT && s.chain >= shardsFor(m + 1)) m++; return m; }
export const level = (s: State, g: number) => s.slots.find((q) => q.g === g)?.lv ?? 0;
/** How hard it is now. The very first waves are gentle. */
export const heat = (s: State) => (s.sector === 1 && s.wave < 2 ? 1.3 : 0.4 + s.sector * 1.3 + min(1, s.wave / 5) * 1.2);
const pace = (s: State) => min(9, 3.1 + heat(s) * 0.62), often = (s: State) => 1 / (0.8 + min(3.4, heat(s) * 0.48)), tough = (s: State) => 0.55 + heat(s) * 0.32 + heat(s) ** 2 * 0.1;

// ---- where enemies go ------------------------------------------------------------------------------

/** Place of an enemy at age t, for paths that are known in advance. */
export function where(f: Foe, t: number, o: [number, number]) {
  const u = max(0, t); let x = f.x, y = f.y;
  if (f.k === BOSS) { bossAt(f, u, o); return; }
  if (f.p === 0) { x = f.a + f.b * sin(f.c * u); y = -1.6 + f.v * u; }
  else if (f.p === 1) { x = W / 2 - f.a * (7.2 - f.v * u); y = f.b + f.c * sin(u * 1.9); }
  else if (f.p === 2) { const k = min(1, u / 1.1), e = 1 - (1 - k) ** 3, out = max(0, u - f.v); x = f.a + f.b * sin(u * 0.9); y = -1.6 + (f.c + 1.6) * e - out * out * 5; }
  else if (f.p === 3) { const k = min(PI, u * f.v); x = W / 2 - f.a * cos(k); y = -1.6 + (f.b + 1.6) * sin(k); }
  else { o[0] = f.x + f.vx * (u - f.t); o[1] = f.y + f.vy * (u - f.t); return; }
  if (f.ox || f.oy) { const c = cos(f.w * u), q = sin(f.w * u); x += f.ox * c - f.oy * q; y += f.ox * q + f.oy * c; }
  o[0] = x; o[1] = y;
}
function gone(f: Foe) {
  if (f.t < 0) return false;
  if (f.p === 0) return f.y > H + 1.2 && f.v * f.t > H + 1; if (f.p === 1) return f.v * f.t > 14.6; if (f.p === 2) return f.t > f.v && f.y < -1.5; if (f.p === 3) return f.t * f.v >= PI;
  return f.y > H + 1 || f.y < -3 || f.x < -1.5 || f.x > W + 1.5;
}
/** 0 urchin, 1 moth, 2 serpent, 3 crown, 4 twins. */
function bossAt(f: Foe, u: number, o: [number, number]) {
  const k = min(1, u / 1.8), e = 1 - (1 - k) ** 3, t = max(0, u - 1.8), leave = max(0, u - f.v); let x = W / 2, y = 4.5;
  if (f.a === 0) x += 2.4 * sin(t * 0.55); else if (f.a === 1) { x += 2.8 * sin(t * 0.8); y += 0.9 * sin(t * 1.6); } else if (f.a === 2) { x += 3.5 * sin(t * 0.9); y += 1.5 * sin(t * 0.63); } else if (f.a === 3) { x += 1.2 * sin(t * 0.4); y -= 0.1; }
  o[0] = x; o[1] = -2.6 + (y + 2.6) * e - leave * leave * 3;
}
/** The round parts of a boss that can be hit: x, y and radius, one after another. */
export function parts(f: Foe, out: number[]) {
  out.length = 0; const o: [number, number] = [0, 0];
  if (f.a === 2) for (let i = 0; i < 8; i++) { bossAt(f, max(0, f.t - i * 0.23), o); out.push(o[0], o[1] - (f.t < 1.8 ? i * 0.4 : 0), i ? 0.72 - i * 0.035 : 0.95); }
  else if (f.a === 4) for (let i = 0; i < 2; i++) { const q = f.t * 1.1 + i * PI; out.push(f.x + cos(q) * 2.5, f.y + sin(q) * 1.1, 0.95); }
  else if (f.a === 1) out.push(f.x, f.y, 0.95, f.x - 1.35, f.y - 0.25, 0.85, f.x + 1.35, f.y - 0.25, 0.85);
  else out.push(f.x, f.y, f.r);
}

// ---- what comes --------------------------------------------------------------------------------------

function foe(s: State, k: number, late: number, p: number, a: number, b: number, c: number, v: number, ox = 0, oy = 0, w = 0): Foe {
  const hp = LIFE[k] * (k === MOTE || k === CHIP ? 0.8 + 0.2 * tough(s) : tough(s));
  const f: Foe = { id: s.ids++, k, hp, max: hp, r: RADIUS[k], t: -late, x: -9, y: -9, p, a, b, c, v, ox, oy, w, vx: 0, vy: 0, cool: 0.6 + rnd(s) * 0.6, n: 0, hurt: 0, wave: s.waveNo };
  s.foes.push(f); return f;
}
/** Each formation: the sector it first comes in, and what it sends. Returns how long it keeps the field to itself. */
const forms: [from: number, f: (s: State, d: number, flip: number) => number][] = [
  // A snake of motes.
  [1, (s, d, q) => { const n = min(15, 7 + floor(d)); for (let i = 0; i < n; i++) foe(s, MOTE, i * 0.2, 0, 5, 3.3 * q, 1.5, 3.1 + min(1.4, d * 0.12)); return 5; }],
  // A flying wedge with something sharper at the tip.
  [1, (s, d, q) => { const n = min(4, 2 + floor(d / 2)), x = 5 + q * 1.4; foe(s, PRONG, 0, 0, x, 0.8, 1.2, 2.2); for (let i = 1; i <= n; i++) for (const e of [-1, 1]) foe(s, i === n && d > 3 ? PRONG : MOTE, 0, 0, x, 0.8, 1.2, 2.2, e * i * 0.95, -i * 0.85); return 4.6; }],
  // Two files sweep in from both sides.
  [1, (s, d) => { const n = min(8, 4 + floor(d / 2)); for (let i = 0; i < n; i++) for (const e of [-1, 1]) foe(s, MOTE, i * 0.24, 3, e * 4.1, 8.5, 0, 0.85); return 4.6; }],
  // A wheel turning about its hub.
  [1, (s, d, q) => { const n = min(10, 6 + floor(d / 2)), x = 5 + q * 0.8, big = d > 3.5; foe(s, big ? BLOOM : PRONG, 0, 0, x, 1.4, 0.8, 1.75); for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; foe(s, MOTE, 0, 0, x, 1.4, 0.8, 1.75, cos(a) * 1.9, sin(a) * 1.9, q * 1.5); } return 6; }],
  // Watchers above, motes down the lanes between them.
  [2, (s, d, q) => { const n = min(4, 2 + floor(d / 3)); for (let i = 0; i < n; i++) foe(s, PRONG, i * 0.5, 2, 5 + q * (i - (n - 1) / 2) * (7 / n), 0.5, 2 + (i % 2) * 1.2, 6.5); for (let i = 0; i < 8; i++) foe(s, MOTE, 0.8 + i * 0.42, 0, 5 + q * (i % 2 ? 1 : -1) * (1.2 + (i % 4) * 0.8), 0, 0, 3.6); return 6; }],
  // Darts take aim, then dive.
  [2, (s, d, q) => { const n = min(8, 3 + floor(d * 0.7)); for (let i = 0; i < n; i++) foe(s, DART, i * 0.5, 2, 5 + q * (((i * 2) % n) - (n - 1) / 2) * (7.6 / n), 0.3, 2.2 + (i % 2) * 0.9, 99); return 4.8; }],
  // A star that turns as it falls.
  [2, (s, d, q) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI, r = i % 2 ? 1.25 : 2.5; foe(s, i % 2 ? MOTE : d > 3 ? PRONG : MOTE, 0, 0, 5 + q, 1, 0.9, 1.9, cos(a) * r, sin(a) * r, q * 0.9); } return 5.6; }],
  // Splitters in a lattice.
  [2, (s, d, q) => { const n = min(6, 3 + floor(d / 3)); for (let i = 0; i < n; i++) foe(s, SPLIT, i * 0.55, 0, 5 + q * (i % 2 ? 2.1 : -2.1), 0.7, 1, 2); return 5.4; }],
  // A fall of rock: no shots, plenty of shards.
  [2, (s, d) => { const n = min(22, 11 + floor(d)); for (let i = 0; i < n; i++) { const f = foe(s, ROCK, i * 0.26 + rnd(s) * 0.1, 0, 0.9 + ((i * 3.7 + rnd(s)) % 8.2), 0, 0, 3.6 + rnd(s) * 1.4 + min(2, d * 0.15)), z = 0.75 + rnd(s) * 0.6; f.r *= z; f.hp = f.max = f.hp * z * z; } return 6; }],
  // Blooms throw rings.
  [3, (s, d, q) => { const n = d > 6 ? 2 : 1; for (let i = 0; i < n; i++) foe(s, BLOOM, i * 1.2, 2, n > 1 ? 5 + q * (i ? 2.2 : -2.2) : 5 + q * 1.2, 0.8, 2.8, 7.5); for (let i = 0; i < 6; i++) foe(s, MOTE, 1 + i * 0.5, 0, 5 + (i % 2 ? 3.4 : -3.4) * q, 0.6, 2, 3.2); return 6.4; }],
  // Lancers light a column before they fire down it.
  [3, (s, d, q) => { const n = min(3, 2 + floor(d / 4)); for (let i = 0; i < n; i++) foe(s, LANCER, i * 0.8, 2, 5 + q * (i - (n - 1) / 2) * 2.3, 1.5, 1.6 + (i % 2) * 0.5, 7.5); for (let i = 0; i < 6; i++) foe(s, MOTE, 1.2 + i * 0.3, 3, q * 4, 7, 0, 0.8); return 6.6; }],
  // Weavers cross and leave a curtain behind.
  [3, (s, d, q) => { const n = min(5, 2 + floor(d / 3)); for (let i = 0; i < n; i++) foe(s, WEAVER, i * 1.1, 1, (i % 2 ? -1 : 1) * q, 2 + (i % 3) * 1.1, 0.4, 2.9); return 5.2; }],
  // A spinner guarded by darts.
  [4, (s, d, q) => { foe(s, SPINNER, 0, 2, 5, 1.6, 3.2, 8); const n = min(6, 2 + floor(d / 3)); for (let i = 0; i < n; i++) foe(s, DART, 1.5 + i * 0.9, 2, 5 + q * (i % 2 ? 3.6 : -3.6), 0.2, 2, 99); return 7; }],
  // A gate of rock with a way through that moves.
  [4, (s, _d, q) => { for (let j = 0; j < 4; j++) { const hole = 5 + q * 2.6 * sin(j * 1.35); for (let x = 0.6; x < W; x += 1.1) if (abs(x - hole) > 1.35) { const f = foe(s, ROCK, j * 1.35, 0, x, 0, 0, 3); f.hp = f.max = f.hp * 1.6; } else if (abs(x - hole) < 0.56) foe(s, MOTE, j * 1.35, 0, hole, 0, 0, 3); } return 7; }],
  // Splitters riding a wheel round a spinner.
  [5, (s, _d, q) => { foe(s, SPINNER, 0, 0, 5, 1.8, 0.8, 1.35); for (let i = 0; i < 4; i++) { const a = (i / 4) * 2 * PI; foe(s, SPLIT, 0, 0, 5, 1.8, 0.8, 1.35, cos(a) * 2.1, sin(a) * 2.1, q * 1.1); } return 8; }],
];
export const waves = (sector: number) => (sector === 1 ? 4 : 5);
const BOSS_ORDER = [0, 1, 2, 3, 4];
/** Every sector opens its new formations first, then mixes. */
function send(s: State, ev: Event[]) {
  s.waveNo++; const d = heat(s), q = rnd(s) < 0.5 ? -1 : 1, first = s.foes.length; let long = 0;
  if (s.wave >= waves(s.sector)) {
    // A boss ends the sector. The first five come in an order of their own, after that anything goes.
    const k = s.sector <= 5 ? BOSS_ORDER[s.sector - 1] : floor(rnd(s) * 5), f = foe(s, BOSS, 0, 2, k, 0, 0, 44); f.hp = f.max = (190 + 150 * (s.sector - 1) + 45 * (s.sector - 1) ** 2) * (k === 2 ? 1.15 : 1); f.x = W / 2; f.y = -2.6; f.cool = 2.4; f.r = k === 3 ? 1.6 : 1.45;
    ev.push({ type: "boss", k }); s.wait = 999; return;
  }
  const fresh = forms.map((_, i) => i).filter((i) => forms[i][0] === s.sector && !s.last.includes(i)), any = forms.map((_, i) => i).filter((i) => forms[i][0] <= s.sector && !s.last.slice(-4).includes(i));
  const pick = s.sector === 1 && s.wave === 0 ? 0 : s.wave < 3 && fresh.length ? fresh[floor(rnd(s) * fresh.length)] : any[floor(rnd(s) * any.length)];
  long = forms[pick][1](s, d, q); s.last.push(pick); if (s.last.length > 8) s.last.shift();
  // Later on a second, lighter formation rides along, but never with rocks: together they could close every gap.
  if (pick !== 13 && pick !== 8 && (s.sector > 3 || (s.sector > 1 && s.wave % 2))) { const at = s.foes.length, more = [0, 2, 5, 11][floor(rnd(s) * 4)]; forms[more][1](s, d * 0.6, -q); for (let i = at; i < s.foes.length; i++) s.foes[i].t -= 2.4; long += 1.6; }
  if (s.sector > 1 && rnd(s) < 0.16) { foe(s, COMET, 1.5, 1, q, 3 + rnd(s) * 3, 1.2, 4.2).wave = 0; }
  let n = 0; for (let i = first; i < s.foes.length; i++) if (s.foes[i].wave === s.waveNo) n++;
  s.left[s.waveNo] = [n, n]; s.wait = long * max(0.55, 1.02 - d * 0.06);
}
/** Two or three prizes side by side: at least one that builds on what the ship has. */
export function offer(s: State) {
  const own = s.slots.filter((q) => q.lv < TOP).map((q) => q.g), fresh = [0, 1, 2, 3, 4, 5].filter((g) => !s.slots.some((q) => q.g === g)), out: number[] = [];
  const draw = (from: number[]) => { const l = from.filter((g) => !out.includes(g)); if (l.length) out.push(l[floor(rnd(s) * l.length)]); };
  const n = s.sector > 2 ? 3 : 2;
  if (s.slots.length < 2) { draw(fresh); if (s.slots.length && rnd(s) < 0.5) draw(own); else draw(fresh); } else if (own.length) draw(own);
  if (s.hull < HULL && rnd(s) < (s.hull === 1 ? 0.6 : 0.25)) out[out.length < 2 ? out.length : 1] = 7;
  while (out.length < n) { const r = rnd(s), was = out.length; if (r < 0.4) draw(own); else if (r < 0.62) draw(fresh); else if (r < 0.85 && s.wings < 3) draw([6]); else draw([8]); if (out.length === was) draw([...own, 6, 8]); if (out.length === was) break; }
  for (let i = out.length - 1; i > 0; i--) { const j = floor(rnd(s) * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
/** What taking a gem does to the ship. Swapping keeps the level of what it replaces, so it never sets a player back. */
export function swap(s: State, g: number): { lv: number; out: number } {
  const own = s.slots.find((q) => q.g === g); if (own) return { lv: min(TOP, own.lv + 1), out: -1 };
  if (s.slots.length < 2) return { lv: 1, out: -1 };
  const i = s.slots[0].lv <= s.slots[1].lv ? 0 : 1; return { lv: s.slots[i].lv, out: i };
}
function take(s: State, o: Offer, ev: Event[]) {
  let swapped = -1;
  if (o.k < 6) { const c = swap(s, o.k); if (c.out >= 0) { swapped = s.slots[c.out].g; s.slots[c.out] = { g: o.k, lv: c.lv }; } else { const own = s.slots.find((q) => q.g === o.k); if (own) own.lv = c.lv; else s.slots.push({ g: o.k, lv: 1 }); } s.blades = Array(level(s, 5) ? min(6, 1 + level(s, 5)) : 0).fill(0); }
  else if (o.k === 6) s.wings = min(3, s.wings + 1); else if (o.k === 7) s.hull = min(HULL, s.hull + 1); else s.meter = 1;
  ev.push({ type: "take", o, swapped });
}

// ---- shooting ----------------------------------------------------------------------------------------

const bullet = (s: State, x: number, y: number, a: number, v: number, r = 0.17, k = 0) => { if (s.bullets.length < 170) s.bullets.push({ id: s.ids++, x, y, vx: cos(a) * v, vy: sin(a) * v, r, t: 0, near: false, k }); };
/** Nothing fires from below, from off the field or from right beside the ship, nor into a sky that is full already: there must be a way through. */
const clear = (s: State, x: number, y: number) => s.bullets.length < 70 && y > 0.2 && y < 10.5 && x > 0 && x < W && hypot(x - s.x, y - s.y) > 3;
const aim = (s: State, x: number, y: number) => atan2(s.y - y, s.x - x);
function ring(s: State, x: number, y: number, n: number, v: number, turn: number, r = 0.17, k = 0) { for (let i = 0; i < n; i++) bullet(s, x, y, turn + (i / n) * 2 * PI, v, r, k); }
function act(s: State, f: Foe, dt: number, ev: Event[]) {
  const v = pace(s), d = heat(s), ready = (f.cool -= dt) <= 0;
  if (f.k === DART && f.p === 2) {
    if (f.n === 0 && f.t > 1.5) { f.n = 1; f.vx = s.x; f.vy = s.y; ev.push({ type: "lock", f }); }
    if (f.n === 1 && f.t > 2.1) { const a = atan2(f.vy - f.y, f.vx - f.x), q = min(13, 8.5 + d * 0.4); f.p = 4; f.vx = cos(a) * q; f.vy = sin(a) * q; }
    return;
  }
  if (!ready) return;
  if (f.k === PRONG) { f.cool = (1.9 + rnd(s) * 0.4) * often(s); if (clear(s, f.x, f.y)) { const a = aim(s, f.x, f.y), n = min(4, 1 + floor(d / 1.8)); for (let i = 0; i < n; i++) bullet(s, f.x, f.y, a + (i - (n - 1) / 2) * 0.2, v); ev.push({ type: "fire", x: f.x, y: f.y }); } }
  // From the second sector on some motes spit as well.
  else if (f.k === MOTE) { f.cool = 3.4 * often(s); if (d >= 2 && f.id % (d > 3 ? 2 : 3) === 0 && clear(s, f.x, f.y)) { bullet(s, f.x, f.y, aim(s, f.x, f.y), v * 0.85); ev.push({ type: "fire", x: f.x, y: f.y }); } }
  else if (f.k === BLOOM) { f.cool = 2 * often(s); if (clear(s, f.x, f.y)) { ring(s, f.x, f.y, min(24, 10 + floor(d * 1.6)), v * 0.72, (f.n++ % 2) * 0.17 + f.t, 0.2, 1); ev.push({ type: "fire", x: f.x, y: f.y }); } }
  else if (f.k === LANCER) { f.cool = max(1.7, 2.7 * often(s)); if (f.y > 0.2 && f.y < 8) s.beams.push({ x: f.x, t: 0, from: f.y, w: 0.42 }); }
  else if (f.k === SPINNER) { f.cool = 0.17; if (f.t % 3.4 < 2.3 && clear(s, f.x, f.y)) { const arms = d > 5 ? 3 : 2; for (let i = 0; i < arms; i++) bullet(s, f.x, f.y, f.n * 0.21 + (i / arms) * 2 * PI, v * 0.7, 0.17, 2); f.n++; } }
  else if (f.k === WEAVER) { f.cool = 0.34; if (f.x > 0.4 && f.x < W - 0.4 && f.n++ % 4 !== 3) bullet(s, f.x, f.y, PI / 2, v * 0.62, 0.19, 1); }
  else if (f.k === BOSS) boss(s, f, v, d, ev);
}
/** Three moods, by how much is left of it. */
export const mood = (f: Foe) => (f.hp > f.max * 0.66 ? 0 : f.hp > f.max * 0.33 ? 1 : 2);
function boss(s: State, f: Foe, v: number, d: number, ev: Event[]) {
  if (f.t < 2 || f.t > f.v) { f.cool = 0.1; return; }
  const m = mood(f), q = 1 / (0.8 + min(1.8, d * 0.16)), n = f.n++, fire = (x: number, y: number) => ev.push({ type: "fire", x, y });
  if (f.a === 0) {
    if (m === 1) { f.cool = 0.15; const k = min(6, 3 + floor(d / 2)); if (n % 20 < 15) for (let i = 0; i < k; i++) bullet(s, f.x, f.y, n * 0.17 + (i * 2 * PI) / k, v * 0.72, 0.17, 2); }
    else { f.cool = (m ? 1 : 1.25) * q; ring(s, f.x, f.y, min(26, 12 + floor(d * 1.5) + m), v * 0.75, n * 0.31, 0.2, 1); if (m && n % 2) { const a = aim(s, f.x, f.y); for (let i = -1; i < 2; i++) bullet(s, f.x, f.y, a + i * 0.16, v * 1.05); } fire(f.x, f.y); }
  } else if (f.a === 1) {
    const w = n % 2 ? 1.5 : -1.5; f.cool = (m === 0 ? 1.25 : 1) * q;
    if (m < 2 || n % 3 === 0) { const a = aim(s, f.x + w, f.y), k = 3 + min(2, floor(d / 4)); for (let i = 0; i < k; i++) bullet(s, f.x + w, f.y, a + (i - (k - 1) / 2) * 0.3, v * 0.85); }
    if (m > 0) for (let i = 0; i < 4; i++) bullet(s, f.x + w, f.y, PI / 2 + (i - 1.5) * 0.5 + sin(n) * 0.2, v * 0.6, 0.2, 1);
    fire(f.x + w, f.y);
  } else if (f.a === 2) {
    f.cool = (m === 0 ? 0.5 : 0.42) * q; const p: number[] = []; parts(f, p); const i = (n % 8) * 3, x = p[i], y = p[i + 1];
    if (y > 0.2 && hypot(x - s.x, y - s.y) > 3) { if (m === 2 && n % 8 === 0) ring(s, x, y, min(16, 10 + floor(d / 2)), v * 0.7, n, 0.2, 1); else bullet(s, x, y, m === 1 ? PI / 2 + sin(n * 0.9) * 0.7 : aim(s, x, y), v * 0.85); fire(x, y); }
  } else if (f.a === 3) {
    f.cool = (m === 2 ? 0.9 : 1.05) * q; if (n % 3 === 0) { const hole = floor(rnd(s) * 4); for (let i = 0; i < 4; i++) if (i !== hole) s.beams.push({ x: 1.25 + i * 2.5, t: 0, from: -3, w: 0.5 }); }
    else if (m === 1) { const a = aim(s, f.x, f.y); for (let i = -3; i < 4; i++) bullet(s, f.x, f.y, a + i * 0.24, v * 0.85); } else ring(s, f.x, f.y, min(26, 13 + floor(d) + m), v * 0.7, n * 0.4, 0.2, 1);
    fire(f.x, f.y);
  } else {
    f.cool = 0.2; const p: number[] = []; parts(f, p);
    if (n % 18 < 12) { const k = min(5, 2 + floor(m / 2) + floor(d / 5)); for (let i = 0; i < k; i++) bullet(s, p[0], p[1], n * 0.19 + (i * 2 * PI) / k, v * 0.7, 0.17, 2); }
    if (n % (m ? 5 : 8) === 0) { const a = aim(s, p[3], p[4]); for (let i = -1; i < 2; i++) bullet(s, p[3], p[4], a + i * 0.2, v); fire(p[3], p[4]); }
  }
}
/** The weapon is whatever the gems in its two sockets add up to. */
export function arms(s: State) {
  const [ruby, fan, seek, pierce, arc] = [0, 1, 2, 3, 4].map((g) => level(s, g)), sum = s.slots.reduce((n, q) => n + q.lv, 0);
  return { ruby, fan, seek, pierce, arc, sum, damage: (1 + 0.22 * ruby + 0.08 * sum) * (seek && !ruby ? 0.92 : 1), blast: ruby ? 0.75 + ruby * 0.13 : 0, side: fan ? 1 + fan : 0, fused: s.slots.length === 2 && s.slots.every((q) => q.lv >= 4) };
}
function volley(s: State) {
  const a = arms(s), g = s.slots[s.volley % max(1, s.slots.length)]?.g ?? -1, r = 0.16 + (a.ruby ? 0.07 + a.ruby * 0.015 : 0);
  const shot = (x: number, y: number, ang: number, d: number, v = 21) => { if (s.shots.length < 90) s.shots.push({ x, y, vx: sin(ang) * v, vy: -cos(ang) * v, d, r, go: a.pierce, seek: a.seek ? 2.4 + a.seek * 1.1 : 0, blast: a.blast, arc: a.arc, last: 0, g }); };
  const lean = a.seek ? 0.35 : 0; shot(s.x - 0.2, s.y - 0.5, -lean, a.damage); shot(s.x + 0.2, s.y - 0.5, lean, a.damage);
  if (a.side && s.volley % 2 === 0) for (let i = 0; i < a.side; i++) { const k = a.side > 1 ? (i / (a.side - 1)) * 2 - 1 : 0; shot(s.x, s.y - 0.3, k * (0.28 + a.fan * 0.07), a.damage * 1.15); }
  if (a.seek && s.volley % 3 === 0) for (const e of [-1, 1]) shot(s.x + e * 0.4, s.y, e * 1.1, a.damage * (0.5 + a.seek * 0.16), 16);
  if (s.wings && s.volley % 2) for (const e of [-1, 1]) shot(s.x + e * 0.95, s.y + 0.1, 0, a.damage * (0.35 + s.wings * 0.22));
  s.volley++;
}
const hits = (f: Foe, x: number, y: number, r: number, p: number[]) => { if (f.k !== BOSS) return hypot(f.x - x, f.y - y) < f.r + r; parts(f, p); for (let i = 0; i < p.length; i += 3) if (hypot(p[i] - x, p[i + 1] - y) < p[i + 2] + r) return true; return false; };
const spread: number[] = [];
function wound(s: State, f: Foe, d: number, ev: Event[]) { if (f.hp <= 0 || f.t < 0 || (f.k === BOSS && f.t < 1.6)) return; f.hp -= d; f.hurt = 0.08; if (f.hp <= 0) fell(s, f, ev); }
function strike(s: State, f: Foe, x: number, y: number, d: number, blast: number, arc: number, ev: Event[]) {
  wound(s, f, d, ev); ev.push({ type: "hurt", x, y });
  if (blast) { for (const o of s.foes) if (o !== f && o.hp > 0 && o.t > 0 && hits(o, x, y, blast, spread)) wound(s, o, d * 0.45, ev); ev.push({ type: "blast", x, y, r: blast }); }
  if (arc) { let n = 1 + floor(arc / 2); for (const o of s.foes) { if (o === f || o.hp <= 0 || o.t < 0 || o.y < 0 || o.y > H) continue; if (hypot(o.x - x, o.y - y) < 2.4 + arc * 0.25) { ev.push({ type: "arc", x, y, x2: o.x, y2: o.y }); wound(s, o, d * (0.3 + arc * 0.07), ev); if (!--n) break; } } if (n && f.hp > 0) wound(s, f, d * (0.12 + arc * 0.05), ev); }
}
function spill(s: State, x: number, y: number, n: number) { for (let i = 0; i < n && s.bits.length < 120; i++) { const a = rnd(s) * 2 * PI, v = 1 + rnd(s) * 2.4; s.bits.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 1.5, home: false, t: 0 }); } }
function fell(s: State, f: Foe, ev: Event[]) {
  s.kills++; s.score += POINTS[f.k] * mult(s) * (f.k === BOSS ? 1 + (s.sector - 1) * 0.5 : 1); spill(s, f.x, f.y, SPILL[f.k]); ev.push({ type: "kill", f });
  if (f.k === SPLIT) for (let i = 0; i < 3; i++) { const c = foe(s, CHIP, 0, 4, 0, 0, 0, 0), a = PI / 2 + (i - 1) * 0.75; c.x = f.x; c.y = f.y; c.vx = cos(a) * 3.4; c.vy = sin(a) * 3.4; c.wave = 0; }
  if (f.k === BOSS) { s.bosses++; calm(s); s.beams = []; for (const o of s.foes) if (o.k !== BOSS && o.hp > 0) o.hp = 0; after(s); }
  const w = s.left[f.wave]; if (w && --w[0] === 0) { const n = w[1]; s.score += n * 5 * mult(s); if (n > 4) ev.push({ type: "sweep", n }); delete s.left[f.wave]; if (s.wait < 900) s.wait = min(s.wait, 0.7); }
}
/** Turns every shot on the field into shards that fly to the ship. */
function calm(s: State) { for (const b of s.bullets) if (s.bits.length < 150) s.bits.push({ x: b.x, y: b.y, vx: 0, vy: 0, home: true, t: 0 }); const n = s.bullets.length; s.bullets = []; return n; }
/** The boss is done: next sector, with a prize in between. */
function after(s: State) { s.sector++; s.wave = 0; s.wait = 1.6; s.waveNo++; prizes(s); }
function prizes(s: State) { const l = offer(s), gap = l.length > 2 ? 2.9 : 3.8; l.forEach((k, i) => s.offers.push({ x: W / 2 + (i - (l.length - 1) / 2) * gap, y: -1.4, k })); }
function struck(s: State, ev: Event[]) {
  if (s.safe > 0 || s.dead) return;
  s.hull--; s.safe = 2.2; s.chain = floor(s.chain / 2); s.bullets = s.bullets.filter((b) => hypot(b.x - s.x, b.y - s.y) > 4.5); ev.push({ type: "hit" });
  if (s.hull <= 0) { s.dead = true; ev.push({ type: "dead" }); }
}

// ---- one step ----------------------------------------------------------------------------------------

const at: [number, number] = [0, 0], box: number[] = [];
/** Moves the world on. The ship heads for tx, ty, fast enough to feel tied to the finger. */
export function step(s: State, dt: number, tx: number, ty: number, ev: Event[]) {
  if (s.dead) return;
  s.t += dt; s.safe = max(0, s.safe - dt); s.burst = max(0, s.burst - dt); s.spin += dt * 2.6;
  tx = min(W - 0.4, max(0.4, tx)); ty = min(H - 0.9, max(2.5, ty)); const dx = tx - s.x, dy = ty - s.y, far = hypot(dx, dy), most = 34 * dt; if (far > most) { s.x += (dx / far) * most; s.y += (dy / far) * most; } else { s.x = tx; s.y = ty; }

  // Waves.
  if (!s.offers.length) s.wait -= dt;
  if (s.wait <= 0) { send(s, ev); s.wave++; if (s.wait < 900 && (s.wave === 2 || s.wave === 4)) s.offers.push({ x: 0, y: -99, k: -1 }); }
  // A marker in the list stands for prizes that wait until the wave has thinned out.
  if (s.offers[0]?.k === -1) { s.offers[0].y += dt; const thin = s.foes.reduce((n, f) => n + (f.k !== CHIP ? 1 : 0), 0); if (thin <= 1 || s.offers[0].y > -99 + 7) { s.offers = []; prizes(s); ev.push({ type: "offer" }); } }
  else if (s.offers.length) { for (const o of s.offers) o.y += dt * (o.y < 2.5 ? 4 : 2.5); const o = s.offers.find((q) => hypot(q.x - s.x, q.y - s.y) < 1.15); if (o) { take(s, o, ev); s.offers = []; s.wait = min(s.wait, 0.8); } else if (s.offers[0].y > H + 1) { s.offers = []; s.wait = min(s.wait, 0.5); } }

  // Enemies.
  let cut = false;
  for (let i = 0, n = s.foes.length; i < n; i++) {
    const f = s.foes[i]; if (f.hp <= 0) { cut = true; continue; }
    f.t += dt; if (f.t < 0) continue; f.hurt = max(0, f.hurt - dt);
    if (f.p === 4) { f.x += f.vx * dt; f.y += f.vy * dt; } else { where(f, f.t, at); f.x = at[0]; f.y = at[1]; }
    act(s, f, dt, ev);
    if (f.k === BOSS ? f.t > f.v + 2 : gone(f)) { f.hp = 0; cut = true; delete s.left[f.wave]; if (f.k === BOSS) { after(s); ev.push({ type: "bossGone" }); } continue; }
    if (s.safe <= 0 && hits(f, s.x, s.y, CORE - f.r * (f.k === BOSS ? 0.1 : 0.22), box)) { struck(s, ev); if (f.k !== BOSS) wound(s, f, 20, ev); if (s.dead) return; }
  }
  if (cut) s.foes = s.foes.filter((f) => f.hp > 0);

  // The ship's fire.
  const weapon = arms(s); s.cool -= dt; if (s.cool <= 0) { s.cool += s.burst > 0 ? 0.075 : 0.135; volley(s); ev.push({ type: "shot" }); }
  if (weapon.fused && (s.lance -= dt) <= 0) { s.lance = 2.6; for (let i = -2; i < 3; i++) s.shots.push({ x: s.x + i * 0.55, y: s.y - 1 + abs(i) * 0.35, vx: i * 0.5, vy: -17, d: weapon.damage * 4, r: 0.42, go: 99, seek: 0, blast: 0, arc: 0, last: 0, g: 9 }); ev.push({ type: "lance" }); }
  cut = false;
  for (const q of s.shots) {
    if (q.seek) { let best: Foe | null = null, near = 49; for (const f of s.foes) { if (f.t < 0 || f.hp <= 0 || f.y < 0 || f.y > q.y + 1.5 || f.id === q.last) continue; const e = (f.x - q.x) ** 2 + (f.y - q.y) ** 2; if (e < near) { near = e; best = f; } } if (best) { const v = hypot(q.vx, q.vy), now = atan2(q.vy, q.vx); let turn = atan2(best.y - q.y, best.x - q.x) - now; turn = atan2(sin(turn), cos(turn)); const a = now + max(-q.seek * dt, min(q.seek * dt, turn)); q.vx = cos(a) * v; q.vy = sin(a) * v; } }
    q.x += q.vx * dt; q.y += q.vy * dt;
    // Emerald shots come back off the walls.
    if (weapon.pierce && q.go > 0 && q.g !== 9 && (q.x < 0 || q.x > W)) { q.vx = -q.vx; q.x = q.x < 0 ? -q.x : 2 * W - q.x; q.go--; q.last = 0; }
    if (q.y < -0.6 || q.y > H + 0.5 || q.x < -0.6 || q.x > W + 0.6) { q.d = 0; cut = true; continue; }
    if (q.g === 9) for (const b of s.bullets) if (b.r > 0 && hypot(b.x - q.x, b.y - q.y) < 0.6) { b.r = 0; if (s.bits.length < 120) s.bits.push({ x: b.x, y: b.y, vx: 0, vy: 0, home: true, t: 0 }); }
    for (let i = 0, n = s.foes.length; i < n; i++) { const f = s.foes[i]; if (f.hp <= 0 || f.t < 0 || f.id === q.last || f.y < -0.9) continue; if (f.k !== BOSS && abs(f.y - q.y) > f.r + q.r + 0.1) continue; if (hits(f, q.x, q.y, q.r + 0.1, box)) { strike(s, f, q.x, q.y, q.d, q.blast, q.arc, ev); q.last = f.id; if (--q.go < 0) { q.d = 0; cut = true; } break; } }
  }
  if (cut) s.shots = s.shots.filter((q) => q.d > 0);

  // Aquamarine blades circle the ship, cut what they touch and stop shots.
  for (let i = 0; i < s.blades.length; i++) {
    if (s.blades[i] > 0) { s.blades[i] -= dt; continue; }
    const a = s.spin + (i / s.blades.length) * 2 * PI, bx = s.x + cos(a) * 1.25, by = s.y + sin(a) * 1.25;
    for (const f of s.foes) if (f.hp > 0 && f.t > 0 && hits(f, bx, by, 0.3, box)) { strike(s, f, bx, by, weapon.damage * 3.2, weapon.blast, weapon.arc, ev); s.blades[i] = 0.16; break; }
    for (const b of s.bullets) if (b.r > 0 && hypot(b.x - bx, b.y - by) < b.r + 0.3) { b.r = 0; s.blades[i] = 3.4 - level(s, 5) * 0.25; ev.push({ type: "block", x: bx, y: by }); break; }
  }

  // Enemy fire.
  cut = false;
  for (const b of s.bullets) {
    if (b.r <= 0) { cut = true; continue; }
    b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < -0.5 || b.x > W + 0.5 || b.y > H + 0.8 || b.y < -1.5) { b.r = 0; cut = true; continue; }
    const e = hypot(b.x - s.x, b.y - s.y);
    if (e < b.r + CORE && s.safe <= 0) { b.r = 0; cut = true; struck(s, ev); if (s.dead) return; break; }
    if (!b.near && e < b.r + NEAR && s.safe <= 0) { b.near = true; s.grazes++; s.score += 5 * mult(s); if (s.burst <= 0) s.meter = min(1, s.meter + 1 / FULL_GRAZE); ev.push({ type: "graze", x: (b.x + s.x) / 2, y: (b.y + s.y) / 2 }); }
  }
  if (cut) s.bullets = s.bullets.filter((b) => b.r > 0);
  for (const b of s.beams) { b.t += dt; if (b.t > 1 && b.t < 1.4 && s.y > b.from && abs(s.x - b.x) < b.w + CORE * 0.6) { struck(s, ev); if (s.dead) return; } }
  if (s.beams.length && s.beams[0].t > 1.55) s.beams = s.beams.filter((b) => b.t < 1.55);
  if (s.meter >= 1) { s.meter = 0; s.burst = 5; s.safe = max(s.safe, 0.7); const n = calm(s); s.score += 50 * mult(s); ev.push({ type: "burst", n }); }

  // Shards.
  cut = false;
  for (const b of s.bits) {
    b.t += dt; const ex = s.x - b.x, ey = s.y - b.y, e = hypot(ex, ey);
    if (!b.home && e < 1.9 && b.t > 0.15) b.home = true;
    if (b.home) { const v = 9 + b.t * 9; b.vx = (ex / (e || 1)) * v; b.vy = (ey / (e || 1)) * v; } else { b.vx *= 1 - dt * 1.6; b.vy += (2.9 - b.vy) * dt * 1.8; b.x = min(W - 0.2, max(0.2, b.x)); }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (e < 0.45) { b.t = 99; cut = true; const was = mult(s); s.chain++; s.score += 2 * was; ev.push({ type: "shard" }); const m = mult(s); if (m > was) { s.bestMult = max(s.bestMult, m); ev.push({ type: "mult", n: m }); } } else if (b.y > H + 0.6) { b.t = 99; cut = true; }
  }
  if (cut) s.bits = s.bits.filter((b) => b.t < 90);
}
/** Mended, with an empty sky and time to breathe. */
export function rescue(s: State) { s.dead = false; s.hull = HULL; s.safe = 3.5; s.bullets = []; s.beams = []; s.foes = s.foes.filter((f) => f.k === BOSS || f.t < 0); if (s.wait < 900) s.wait = max(s.wait, 1.5); s.left = {}; }

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), all = (l: unknown, keys: string[]) => Array.isArray(l) && l.length < 400 && l.every((q) => q && typeof q === "object" && keys.every((k) => num((q as any)[k])));
export const ok = (s: any): s is State => !!s && typeof s === "object" && ["seed", "t", "ids", "sector", "wave", "wait", "waveNo", "x", "y", "hull", "safe", "cool", "volley", "lance", "wings", "spin", "meter", "burst", "chain", "bestMult", "score", "kills", "grazes", "bosses"].every((k) => num(s[k])) && s.sector >= 1 && s.hull >= 1 && s.hull <= HULL && s.dead === false
  && all(s.foes, ["id", "k", "hp", "max", "r", "t", "x", "y", "p", "a", "b", "c", "v", "ox", "oy", "w", "vx", "vy", "cool", "n", "hurt", "wave"]) && s.foes.every((f: Foe) => f.k >= 0 && f.k <= BOSS) && all(s.shots, ["x", "y", "vx", "vy", "d", "r", "go", "seek", "blast", "arc", "last", "g"]) && all(s.bullets, ["id", "x", "y", "vx", "vy", "r", "t", "k"]) && all(s.beams, ["x", "t", "from", "w"]) && all(s.bits, ["x", "y", "vx", "vy", "t"]) && all(s.offers, ["x", "y", "k"]) && s.offers.every((o: Offer) => o.k >= -1 && o.k <= 8)
  && all(s.slots, ["g", "lv"]) && s.slots.length <= 2 && s.slots.every((q: Slot) => q.g >= 0 && q.g < 6 && q.lv >= 1 && q.lv <= TOP) && Array.isArray(s.blades) && s.blades.every(num) && Array.isArray(s.last) && s.last.every(num) && !!s.left && typeof s.left === "object" && Object.values(s.left).every((v) => Array.isArray(v) && v.length === 2 && v.every(num));

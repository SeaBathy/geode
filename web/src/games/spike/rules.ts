// Rules of Shard Throw. No imports, so check.mjs can play it in Node as it is.
// The wheel hangs in the middle and shards fly up into its lowest point. Angles are in radians, clockwise on the screen.

export type Trick = "twist" | "mirror" | "plates" | "thorns" | "veil";
export type Prize = "gem" | "frost" | "sweep" | "ward";
export type Charm = "ward" | "slim" | "light" | "calm" | "greed" | "ember" | "dare" | "gold";
/** How a wheel turns: evenly, in waves, two steps forward and one back, in ticks like a clock, or winding up and letting go. */
export type Turn = "even" | "wave" | "sway" | "tick" | "surge";
export interface Wheel {
  turn: Turn; dir: 1 | -1; v: number; /** Seconds in one round of the pattern. */ beat: number;
  tricks: Trick[]; gold: boolean;
  /** Seconds this wheel has turned, and its angle. */ t: number; a: number;
  /** Shards still to land. */ need: number; /** All of them, for the picture. */ all: number;
  /** Where shards stand. set ones were there from the start. */ stuck: { a: number; set: boolean }[];
  prizes: { a: number; kind: Prize }[];
  /** Plates: the angle of the first one. Thorns: where the next one will grow, and landings until it does. */ plate: number; bud: number; wait: number;
  look: number;
}
export interface State {
  seed: number; n: number; score: number; heat: number; hits: number; close: number; broken: number; wards: number;
  phase: "play" | "break" | "pick" | "over"; /** Seconds in this phase. */ t: number;
  frost: number; w: Wheel; /** Seconds until each flying shard arrives. */ fly: number[]; cool: number;
  charms: Charm[]; offer: Charm[]; tricks: Trick[]; golds: number;
}
export type Event = { k: "land"; a: number; close: boolean; prize: Prize | null; points: number; crushed: boolean } | { k: "grow"; a: number } | { k: "clash"; a: number; what: "shard" | "plate" } | { k: "save" } | { k: "clink" } | { k: "break"; boss: boolean; gold: boolean; points: number } | { k: "enter" } | { k: "pick" };

export const TAU = Math.PI * 2, LOW = Math.PI / 2, FLIGHT = 0.085, COOL = 0.11, GAP = 0.185, GOLD = 7, ENTER = 0.45, BREAK = 0.85, HOT = 4, PLATE = 0.5;
/** At most this many shards on a wheel. Each shuts off twice GAP at the very worst, so more than a fifth of the rim is always open. */
export const MOST = 13;

const rnd = (s: State) => { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = <T>(s: State, l: T[]) => l[Math.floor(rnd(s) * l.length)];
const has = (s: State, c: Charm) => s.charms.reduce((n, x) => n + (x === c ? 1 : 0), 0);
export const wrap = (a: number) => a - TAU * Math.floor(a / TAU);
export const apart = (a: number, b: number) => Math.abs(wrap(a - b + Math.PI) - Math.PI);
export const gap = (s: State) => GAP * 0.88 ** has(s, "slim");
export const boss = (n: number) => n % 5 === 4;
export const times = (s: State) => 1 + Math.floor(s.heat + 1e-6);
/** A free place on the rim, at least `room` from everything on it. */
function free(s: State, w: Wheel, room: number) { for (let i = 0; i < 60; i++) { const a = rnd(s) * TAU; if (w.stuck.every((q) => apart(q.a, a) > room) && w.prizes.every((q) => apart(q.a, a) > room)) return a; } return -1; }

/** Turning speed at a moment of the pattern, without frost. Every pattern moves on over time, so each part of the rim keeps coming round. */
export function spin(w: Wheel, t = w.t) {
  const p = (t / w.beat) % 1, v = w.v * w.dir;
  switch (w.turn) {
    case "even": return v;
    case "wave": return v * (1 + 0.55 * Math.sin(p * TAU));
    case "sway": { const s = p < 0.66 ? Math.sin((p / 0.66) * Math.PI) : -Math.sin(((p - 0.66) / 0.34) * Math.PI); return v * 1.35 * Math.sign(s) * Math.min(1, Math.abs(s) * 2.2); }
    case "tick": return p < 0.45 ? v * 2.1 * Math.sin((p / 0.45) * Math.PI) * 1.15 : 0;
    case "surge": return v * (p < 0.4 ? 0.45 : p < 0.5 ? 0.45 + (p - 0.4) * 12.5 : p < 0.85 ? 1.7 : 1.7 - (p - 0.85) * 8.33);
  }
}
/** How much of the pattern is left before it changes, 1 to 0, for the fuse on the hub. Even wheels have none. */
export function fuse(w: Wheel) {
  const p = (w.t / w.beat) % 1;
  switch (w.turn) { case "even": case "wave": return 0; case "sway": return p < 0.66 ? 1 - p / 0.66 : 1 - (p - 0.66) / 0.34; case "tick": return p < 0.45 ? 0 : 1 - (p - 0.45) / 0.55; case "surge": return p < 0.45 ? 1 - p / 0.45 : 1 - (p - 0.45) / 0.55; }
}

const pace = (n: number) => (1.6 + 2.5 * (1 - Math.exp(-n / 15)) + Math.min(4, Math.max(n * 0.022, (n - 25) * 0.06))) * (n > 4 && n % 5 === 0 ? 0.82 : 1);
function wheel(s: State): Wheel {
  const { n } = s, big = boss(n), set = Math.floor(n / 5), gold = !big && n >= 2 && n % 5 !== 0 && s.golds <= set * 1 && rnd(s) < 0.2 + 0.15 * has(s, "gold") + (n % 5 === 3 ? 0.15 : 0);
  const known: Turn[] = n < 1 ? ["even"] : n < 3 ? ["wave", "even"] : n < 5 ? ["sway", "wave"] : n < 10 ? ["sway", "wave", "tick", "tick"] : ["sway", "wave", "tick", "surge", "even"];
  const w: Wheel = { turn: gold ? "even" : pick(s, known), dir: rnd(s) < 0.5 ? 1 : -1, v: pace(n) * 0.9 ** has(s, "calm") * (big ? 0.9 : 1), beat: 2.6 + rnd(s) * 1.2, tricks: [], gold, t: 0, a: rnd(s) * TAU, need: 0, all: 0, stuck: [], prizes: [], plate: 0, bud: -1, wait: 0, look: Math.floor(rnd(s) * 1e6) };
  if (w.turn === "tick") w.beat = Math.max(0.85, 1.35 - n * 0.006) + rnd(s) * 0.2;
  if (w.turn === "even") w.v *= 1.12;
  if (gold) { s.golds++; w.v = 2.6; w.need = w.all = 99; return w; }
  let need = Math.min(9, 5 + Math.floor((n % 5) / 2) + Math.floor(n / 8)), ready = n < 2 ? 0 : Math.min(4, Math.floor(rnd(s) * (1.5 + n / 6)));
  if (big) {
    if (!s.tricks.length) { const l: Trick[] = ["mirror", "plates", "thorns", "veil"]; for (let i = 3; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } s.tricks = set ? [...l, "twist"] : ["twist", ...l]; }
    w.tricks = [s.tricks.shift()!];
    // From the sixth boss on they have two tricks.
    if (set >= 5) { const more = (["twist", "plates", "veil"] as Trick[]).filter((x) => !w.tricks.includes(x)); w.tricks.push(pick(s, more)); }
    const is = (t: Trick) => w.tricks.includes(t);
    need = 7 + Math.min(2, Math.floor(set / 2)); ready = Math.min(2, set);
    if (is("twist")) { w.turn = "even"; w.v *= 0.95; }
    if (is("mirror")) { need = 5; ready = set > 2 ? 2 : 0; w.turn = "wave"; }
    if (is("plates")) { w.turn = "even"; w.v *= 0.8; need = 6; w.plate = rnd(s) * TAU; }
    if (is("thorns")) { need = 7; ready = 1; w.wait = 2; w.turn = w.turn === "tick" || w.turn === "surge" ? "wave" : w.turn; }
    if (is("veil")) { w.turn = is("twist") ? "even" : "wave"; ready = 2 + Math.min(1, set); w.v *= 0.9; need = 6; }
  }
  need = Math.max(3, need - has(s, "light")); w.need = w.all = need;
  for (let i = 0; i < ready; i++) { const a = free(s, w, 0.45); if (a >= 0) { w.stuck.push({ a, set: true }); if (w.tricks.includes("mirror")) { w.stuck.push({ a: wrap(a + Math.PI), set: true }); i++; } } }
  // Prizes sit on the rim. Now and then one lies in a tight place, for the brave.
  const n2 = n === 0 ? 1 : big ? 1 : Math.floor(rnd(s) * 2.6);
  for (let i = 0; i < n2; i++) { const near = w.stuck.length && rnd(s) < 0.4 ? wrap(pick(s, w.stuck).a + (rnd(s) < 0.5 ? 1 : -1) * 0.34) : -1, a = near >= 0 && w.stuck.every((q) => apart(q.a, near) > 0.3) && w.prizes.every((q) => apart(q.a, near) > 0.4) ? near : free(s, w, 0.4), r = rnd(s); if (a >= 0) w.prizes.push({ a, kind: n < 3 || r < 0.72 ? "gem" : r < 0.84 ? "frost" : r < 0.95 ? "sweep" : "ward" }); }
  if (w.tricks.includes("thorns")) w.bud = free(s, w, 0.4);
  return w;
}
export function begin(seed: number): State { const s: State = { seed: seed | 0, n: 0, score: 0, heat: 0, hits: 0, close: 0, broken: 0, wards: 0, phase: "play", t: 0, frost: 0, w: null!, fly: [], cool: 0, charms: [], offer: [], tricks: [], golds: 0 }; s.w = wheel(s); return s; }

/** Is a plate in the way at the lowest point? Two plates go round against the wheel. */
export const plateAt = (w: Wheel, at = LOW) => w.tricks.includes("plates") && (apart(w.plate, at) < PLATE / 2 + 0.05 || apart(w.plate + Math.PI, at) < PLATE / 2 + 0.05);
const platePace = 1.5;
/** Room to the nearest thing for a shard that arrives in `t` seconds. Below 0 it clashes. `known` is false for someone who only sees the speed of now. */
export function room(s: State, t: number, known = true) {
  const { w } = s; let a = w.a, at = w.t, p = w.plate, near = 9;
  for (let u = 0; u < t; u += 1 / 120) { const k = (s.frost > u ? 0.45 : 1) / 120; a += spin(w, known ? at : w.t) * k; at += k; p -= w.dir * platePace * k; }
  const b = LOW - a, g = gap(s); for (const q of w.stuck) near = Math.min(near, apart(q.a, b));
  if (w.tricks.includes("plates")) near = Math.min(near, apart(p, LOW) - PLATE / 2 - 0.05 + g, apart(p + Math.PI, LOW) - PLATE / 2 - 0.05 + g);
  return near - g;
}
export const CHARMS: Charm[] = ["ward", "slim", "light", "calm", "greed", "ember", "dare", "gold"];
/** One that makes it safer, one that pays more, one of either. */
function offers(s: State): Charm[] {
  const can = (l: Charm[]) => l.filter((c) => c === "ward" || has(s, c) < (c === "light" || c === "slim" || c === "calm" ? 3 : 2)), one = pick(s, can(["ward", "slim", "light", "calm"])), two = pick(s, can(["greed", "ember", "dare", "gold", "ward"]).filter((c) => c !== one)), three = pick(s, can(CHARMS).filter((c) => c !== one && c !== two));
  return [one, two, three];
}
export function choose(s: State, i: number) { const c = s.offer[i]; if (s.phase !== "pick" || !c) return; if (c === "ward") s.wards++; else s.charms.push(c); s.offer = []; next(s); }
function next(s: State) {
  // After a golden wheel fingers are still drumming: wait for them to stop.
  s.cool = s.w.gold ? 0.9 : ENTER * 0.6; s.n++; s.w = wheel(s); s.phase = "play"; s.t = 0; s.fly = []; s.frost = 0;
}

/** Throws one. False if none was ready. */
export function toss(s: State) { if (s.phase !== "play" || s.cool > 0 || s.fly.length >= s.w.need) return false; s.fly.push(FLIGHT); s.cool = COOL; return true; }
const out: Event[] = [];
/** Moves on by dt. The list is used again on the next call. */
export function step(s: State, dt: number): Event[] {
  out.length = 0; s.t += dt; s.cool = Math.max(0, s.cool - dt);
  if (s.phase === "break") { if (s.t >= BREAK + (boss(s.n) ? 0.35 : 0)) { if (boss(s.n)) { s.offer = offers(s); s.phase = "pick"; s.t = 0; out.push({ k: "pick" }); } else { next(s); out.push({ k: "enter" }); } } return out; }
  if (s.phase !== "play") return out;
  const { w } = s, slow = s.frost > 0 ? 0.45 : 1; s.frost = Math.max(0, s.frost - dt);
  w.a = wrap(w.a + spin(w) * slow * dt); w.t += dt * slow; w.plate = wrap(w.plate - w.dir * platePace * slow * dt);
  s.heat = Math.max(0, s.heat - dt * (0.3 + s.heat * 0.07) * 0.62 ** has(s, "ember"));
  for (let i = 0; i < s.fly.length; i++) s.fly[i] -= dt;
  while (s.phase === "play" && s.fly.length && s.fly[0] <= 0) { s.fly.shift(); land(s); }
  if (w.gold && s.phase === "play" && w.t >= GOLD) shatter(s);
  return out;
}
function land(s: State) {
  const { w } = s, a = wrap(LOW - w.a), g = gap(s); let near = 9;
  for (const q of w.stuck) near = Math.min(near, apart(q.a, a));
  const plate = plateAt(w);
  if (near < g || plate) {
    if (w.gold) { out.push({ k: "clink" }); return; }
    if (s.wards > 0) { s.wards--; s.fly = []; s.cool = 0.5; out.push({ k: "save" }); return; }
    s.phase = "over"; s.t = 0; s.fly = []; out.push({ k: "clash", a, what: plate ? "plate" : "shard" }); return;
  }
  const close = near < g * 1.6, x = times(s); let points = w.gold ? 2 : 1, prize: Prize | null = null, crushed = false;
  if (close) { s.close++; points += 2 * (1 + has(s, "dare")); }
  w.stuck.push({ a, set: false }); s.hits++; if (!w.gold) w.need--;
  const i = w.prizes.findIndex((q) => apart(q.a, a) < 0.21);
  if (i >= 0) { prize = w.prizes[i].kind; w.prizes.splice(i, 1); points += 5 * (1 + has(s, "greed")); if (prize === "frost") s.frost = 3.5; if (prize === "ward") s.wards++; if (prize === "sweep") w.stuck = []; }
  if (w.bud >= 0 && apart(w.bud, a) < 0.26) { crushed = true; points += 4; w.bud = free(s, w, 0.4); w.wait = 2; }
  points *= x; s.score += points; s.heat = Math.min(HOT, s.heat + (close ? 0.62 : 0.4));
  out.push({ k: "land", a, close, prize, points, crushed });
  if (w.tricks.includes("mirror")) { const b = wrap(a + Math.PI); if (w.stuck.every((q) => apart(q.a, b) > g)) { w.stuck.push({ a: b, set: true }); out.push({ k: "grow", a: b }); } }
  if (w.tricks.includes("twist")) w.dir = -w.dir as 1 | -1;
  if (w.need > 0 && w.bud >= 0 && !crushed && --w.wait <= 0) { if (w.stuck.length < MOST - w.need && w.stuck.every((q) => apart(q.a, w.bud) > g)) { w.stuck.push({ a: w.bud, set: true }); out.push({ k: "grow", a: w.bud }); } w.bud = free(s, w, 0.4); w.wait = 2; }
  if (w.need <= 0 || (w.gold && w.stuck.length >= 24)) shatter(s);
}
function shatter(s: State) { const b = boss(s.n), points = s.w.gold ? 10 : b ? 20 + s.n * 2 : 4 + Math.floor(s.n / 2); s.score += points; s.broken++; s.phase = "break"; s.t = 0; s.fly = []; out.push({ k: "break", boss: b, gold: s.w.gold, points }); }
/** Carries on with the wheel swept clean of what was thrown. */
export function rescue(s: State) { s.phase = "play"; s.t = 0; s.fly = []; s.w.stuck = s.w.stuck.filter((q) => q.set).slice(0, 2); s.frost = 3; s.w.plate = wrap(LOW + Math.PI / 2); s.cool = 0; s.heat = 0; }

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), whole = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;
const TRICKS = ["twist", "mirror", "plates", "thorns", "veil"], list = (l: any, f: (x: any) => boolean, most = 40) => Array.isArray(l) && l.length <= most && l.every(f);
export function ok(s: any): s is State {
  const w = s?.w;
  return !!w && Number.isInteger(s.seed) && [s.n, s.score, s.hits, s.close, s.broken, s.wards, s.golds].every(whole) && [s.heat, s.t, s.frost, s.cool].every((v) => num(v) && v >= 0) && s.heat <= HOT && ["play", "break", "pick"].includes(s.phase) && list(s.fly, num) && list(s.charms, (c) => CHARMS.includes(c), 99) && list(s.offer, (c) => CHARMS.includes(c), 3) && (s.phase !== "pick" || s.offer.length === 3)
    && list(s.tricks, (c) => TRICKS.includes(c)) && list(w.tricks, (c) => TRICKS.includes(c)) && ["even", "wave", "sway", "tick", "surge"].includes(w.turn) && Math.abs(w.dir) === 1 && [w.v, w.beat, w.t, w.a, w.plate, w.bud, w.wait, w.look].every(num) && w.beat > 0 && typeof w.gold === "boolean" && whole(w.need) && whole(w.all) && list(w.stuck, (q) => num(q?.a)) && list(w.prizes, (q) => num(q?.a) && ["gem", "frost", "sweep", "ward"].includes(q.kind));
}

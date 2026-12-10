// Rules of Glow Moth. No imports, so check.mjs can play it in Node as it is.
// Everything that moves in the cave moves with the distance flown, not with time, so a way through can be proved ahead.

export const H = 15, R = 0.42, AHEAD = 46, BEHIND = 16;
const FALL = 10.5, LIFT = 12, KICK = 1.1, VMAX = 6;
export const BLAZE = 4.2, SAFE = 1.3;

/** What a zone is made of. */
export const PILLARS = 0, TWIST = 1, LIFTS = 2, LAMPS = 3, ISLES = 4, DROPS = 5, VENTS = 6, KINDS = 7;
/** Gifts behind the gates. The first two keep you alive, the rest make you richer. */
export const SHELL = 0, SMALL = 1, LURE = 2, BRIGHT = 3, GREED = 4;

/** Two crystals with a gap between them. */
export interface Pillar { x: number; y: number; half: number; amp: number; wave: number; at: number; done?: 1; broken?: 1 }
/** A stone in the way: 0 stands still, 1 swings on a thread from (x, top), 2 drops as you come near. */
export interface Rock { x: number; y: number; a: number; b: number; kind: 0 | 1 | 2; amp: number; wave: number; at: number; done?: 1; broken?: 1 }
/** free: missing it does not break the chain. */
export interface Mote { x: number; y: number; gold: 0 | 1; free: 0 | 1 }
export interface Vent { x: number; w: number }
export interface Gate { x: number; y: number; half: number; gift: number; pair: number }
export interface Zone { x: number; kind: number; hue: number; dark: 0 | 1 }
export interface State {
  seed: number; x: number; y: number; v: number; held: boolean; score: number;
  /** Rock edges and a safe line, one for each whole x from `from`. */
  from: number; top: number[]; low: number[]; way: number[];
  pillars: Pillar[]; rocks: Rock[]; motes: Mote[]; vents: Vent[]; gates: Gate[]; zones: Zone[];
  zone: number; end: number; order: number[]; pairs: number;
  chain: number; best: number; light: number; blazes: number; blaze: number; safe: number; near: number; got: number;
  /** How many of each gift. */
  gifts: number[];
}
export type Event = { type: "mote"; x: number; y: number; gold: boolean; worth: number } | { type: "near"; n: number; worth: number } | { type: "gate"; gift: number; y: number } | { type: "zone"; n: number } | { type: "blaze" } | { type: "dim" } | { type: "smash"; x: number; y: number } | { type: "shell" } | { type: "missed"; chain: number } | { type: "hit" };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const between = (s: State, a: number, b: number) => a + (b - a) * rnd(s);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** 0 at the start, 1 about four minutes in, and slowly on from there to 1.5. */
export const hard = (x: number) => { const d = Math.max(0, x - 30); return Math.min(1.5, 1 - Math.exp(-d / 620) + d / 9000); };
/** Units a second. */
export const speed = (x: number) => 4 + 3.5 * hard(x);
export const size = (s: State) => R * 0.88 ** s.gifts[SMALL];
export const need = (s: State) => Math.max(20, 36 + 5 * Math.min(8, s.blazes) - 8 * s.gifts[BRIGHT]);
export const times = (s: State) => Math.min(5, 1 + Math.floor(s.chain / 15));

export function begin(seed: number): State {
  const s: State = { seed: seed | 0, x: 0, y: 7.2, v: 0, held: false, score: 0, from: -BEHIND, top: [], low: [], way: [], pillars: [], rocks: [], motes: [], vents: [], gates: [], zones: [{ x: -99, kind: PILLARS, hue: 0, dark: 0 }], zone: 0, end: 74, order: [], pairs: 0, chain: 0, best: 0, light: 0, blazes: 0, blaze: 0, safe: 4, near: 0, got: 0, gifts: [0, 0, 0, 0, 0] };
  for (let i = -BEHIND; i <= 18; i++) node(s, 3.1, 11.9, 7.5);
  grow(s); return s;
}

// ---- the cave --------------------------------------------------------------------------------

const made = (s: State) => s.from + s.way.length - 1;
function node(s: State, top: number, low: number, way: number) { s.top.push(clamp(top - rnd(s) * 0.5, 0.5, H - 4)); s.low.push(clamp(low + rnd(s) * 0.5, 4, H - 0.5)); s.way.push(way); }
/** Leads the cave over n units to a new middle, in a smooth curve. */
function lead(s: State, n: number, mid: number, half: number) {
  const i = s.way.length - 1, a = s.way[i], t = s.top[i] + 0.25, b = s.low[i] - 0.25;
  for (let k = 1; k <= n; k++) { const q = k / n, e = q * q * (3 - 2 * q); node(s, t + (mid - half - t) * e, b + (mid + half - b) * e, a + (mid - a) * e); }
}
const at = (s: State, list: number[], x: number) => { const k = clamp(x - s.from, 0, list.length - 1.001), i = Math.floor(k); return list[i] + (list[i + 1] - list[i]) * (k - i); };
export const topAt = (s: State, x: number) => at(s, s.top, x), lowAt = (s: State, x: number) => at(s, s.low, x), wayAt = (s: State, x: number) => at(s, s.way, x);

/** A line of light along the safe way, or bowed towards a wall for gold. */
function trail(s: State, x: number, n: number, bow = 0, gap = 1) { for (let i = 0; i < n; i++) { const q = x + i * gap; s.motes.push({ x: q, y: wayAt(s, q) + bow * Math.sin((Math.PI * (i + 0.5)) / n), gold: bow ? 1 : 0, free: bow ? 1 : 0 }); } }
const order = [PILLARS, ISLES, TWIST, LIFTS, LAMPS, DROPS, VENTS];
/** The next mix: easy kinds first, then all of them shuffled, never the same twice running. */
function pick(s: State) {
  if (!s.order.length) {
    const deck = s.zone < 5 ? [ISLES, TWIST, LIFTS, LAMPS] : order.slice();
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const now = s.zones[s.zones.length - 1].kind; if (deck[0] === now) deck.push(deck.shift()!);
    s.order = deck;
  }
  return s.order.shift()!;
}

/** Adds to the cave until there is enough ahead. */
function grow(s: State) {
  while (made(s) < s.x + AHEAD) {
    const x = made(s), k = hard(x), z = s.zones[s.zones.length - 1], mid = s.way[s.way.length - 1];
    if (x >= s.end) { fork(s); continue; }
    const big = 5.3 - 1.5 * k, half = Math.min(5.6, big), run = Math.round(7.4 + 1.2 * k + rnd(s) * 1.6), far = 2.2 + 1.7 * k;
    const aim = clamp(mid + between(s, -1, 1) * far * (x < 40 ? 0.7 : 1.25), 3.9, H - 3.9), gap = 2.6 - 0.8 * k + 0.8 * Math.max(0, 1 - x / 80);
    if (z.kind === TWIST) {
      const narrow = 3.3 - 1.15 * k, steep = (4.4 * (run - 1)) / (1.5 * speed(x));
      // Never steeper than the moth can climb.
      const to = clamp(mid + (mid > H / 2 ? -1 : 1) * Math.min(steep, between(s, 1.6, far * 1.35)), 3.2, H - 3.2);
      lead(s, run - 1, to, narrow); trail(s, x + 2, 5); if (rnd(s) < 0.5) trail(s, x + 2, 4, (narrow - 0.85) * (rnd(s) < 0.5 ? 1 : -1));
      lead(s, 2, to, narrow + 0.2);
    } else if (z.kind === ISLES) {
      // One wide lane, one narrow with gold.
      const up = rnd(s) < 0.5 ? -1 : 1, c = clamp(mid, 6.9, H - 6.9), thick = 0.9 + 0.2 * k, wide = 2.45 - 0.45 * k, slim = 1.55 - 0.3 * k;
      lead(s, 6, c + up * 1.7, 5);
      const from = made(s), y = c + up * (thick + wide), poor = thick * 2 + slim * 2 + wide * 2, len = 8;
      const t = up < 0 ? y - wide : c - thick - slim * 2, b = t + poor;
      for (let i = 1; i <= len; i++) { const e = Math.min(1, i / 3, (len + 1 - i) / 3); s.top.push(t - (1 - e) * 0.9); s.low.push(b + (1 - e) * 0.9); s.way.push(c + (y - c) * Math.min(1, 0.6 + i / 6, 0.6 + (len + 1 - i) / 6)); }
      s.rocks.push({ x: from + 4.5, y: c, a: 2.9, b: thick, kind: 0, amp: 0, wave: 1, at: 0 });
      const rich = c - up * (thick + slim); for (let i = 0; i < 5; i++) { s.motes.push({ x: from + 2.5 + i, y: rich, gold: 1, free: 1 }); s.motes.push({ x: from + 2.5 + i, y, gold: 0, free: 1 }); }
      lead(s, 4, c, 5);
    } else if (z.kind === LAMPS) {
      lead(s, run - 1, aim, Math.max(4.1, half)); const q = made(s) - 1, side = rnd(s) < 0.5 ? -1 : 1, y = wayAt(s, q);
      // The safe way passes below or above the whole swing.
      s.rocks.push({ x: q, y: y + side * (1.55 + 1.2 * (1 - k) + 0.35), a: 0.72, b: 0.95, kind: 1, amp: 0.7 + 0.9 * k, wave: between(s, 7, 10), at: rnd(s) * 6.3 }); trail(s, x + 1, 5); if (rnd(s) < 0.4) trail(s, q - 2, 4, -side * 1.5);
    } else if (z.kind === DROPS) {
      lead(s, run - 2, aim, Math.max(3.8, half)); const q = made(s) - 1, y = wayAt(s, q);
      // Falls early and comes to rest just below the safe way.
      s.rocks.push({ x: q, y: y + 2 + 0.8 * (1 - k), a: 0.8, b: 1.1, kind: 2, amp: y + 2 + 0.8 * (1 - k) - topAt(s, q) + 0.6, wave: 9.5 - 2.2 * k, at: 0 }); trail(s, x + 1, 5);
    } else {
      lead(s, run, aim, half); const q = made(s) - 1, m = wayAt(s, q), lift = z.kind === LIFTS;
      if (z.kind === VENTS && rnd(s) < 0.75) s.vents.push({ x: x + 2, w: 2.6 });
      // A moving gap always reaches the safe way just as the moth does.
      const p: Pillar = { x: q, y: m, half: gap + (lift ? 0.15 : 0), amp: lift ? 0.8 + 1.3 * k : 0, wave: between(s, 12, 17), at: rnd(s) * 6.3 }; p.y -= gapAt(p, q) - m; s.pillars.push(p);
      const r = rnd(s); if (r < 0.75) trail(s, x + 1, 5); if (r > 0.6 && !lift) trail(s, q - 2, 4, (gap - 0.75) * (rnd(s) < 0.5 ? 1 : -1));
    }
  }
}
/** The end of a zone: a long island with a gift on either side. */
function fork(s: State) {
  const c = H / 2, up = rnd(s) < 0.5 ? -1 : 1; lead(s, 7, c + up * 2, 6.4); const from = made(s); for (let i = 0; i < 11; i++) { s.top.push(1.1 + rnd(s) * 0.3); s.low.push(H - 1.1 - rnd(s) * 0.3); s.way.push(c + up * 3.5 * Math.min(1, 0.6 + i / 7, 0.6 + (10 - i) / 7)); }
  s.rocks.push({ x: from + 5.5, y: c, a: 4.6, b: 1.15, kind: 0, amp: 0, wave: 1, at: 0 });
  const pair = ++s.pairs, kind = rnd(s) < 0.5 && s.gifts[SMALL] < 3 ? SMALL : SHELL, rich = LURE + Math.floor(rnd(s) * 3), flip = rnd(s) < 0.5 ? -1 : 1;
  s.gates.push({ x: from + 5.5, y: c - flip * 3.7, half: 1.9, gift: kind, pair }, { x: from + 5.5, y: c + flip * 3.7, half: 1.9, gift: rich, pair });
  s.zone++; const last = s.zones[s.zones.length - 1].hue;
  s.zones.push({ x: from + 9, kind: pick(s), hue: (last + 1 + Math.floor(rnd(s) * 6)) % 7, dark: s.zone >= 4 && s.zone % 3 === 1 ? 1 : 0 });
  lead(s, 9, H / 2 + between(s, -1, 1), 5.4); trail(s, from + 13, 6); s.end = made(s) + 88 + Math.min(40, s.zone * 5);
}
function forget(s: State) {
  while (s.from < s.x - BEHIND - 8) { const n = 8; s.top.splice(0, n); s.low.splice(0, n); s.way.splice(0, n); s.from += n; }
  const keep = (a: { x: number }) => a.x > s.x - BEHIND;
  s.pillars = s.pillars.filter(keep); s.rocks = s.rocks.filter(keep); s.vents = s.vents.filter(keep); s.gates = s.gates.filter(keep);
  while (s.zones.length > 1 && s.zones[1].x < s.x - BEHIND) s.zones.shift();
}

// ---- what is in the way -----------------------------------------------------------------------

/** Where a thing is once the moth has flown to d. */
export const gapAt = (p: Pillar, d: number) => p.y + p.amp * Math.sin((d / p.wave) * 6.283 + p.at);
export const rockX = (q: Rock, d: number) => (q.kind === 1 ? q.x + q.amp * Math.sin((d / q.wave) * 6.283 + q.at) : q.x);
export const rockY = (q: Rock, d: number) => { if (q.kind !== 2) return q.y; const t = clamp((d - (q.x - q.wave)) / (q.wave * 0.55), 0, 1); return q.y - q.amp * (1 - t * t); };
/** Half the width of a crystal, this far from its tip. */
export const thick = (far: number) => (far < 0 ? 0 : Math.min(0.75, 0.16 + far * 0.42));
/** 0 free, 1 the cave itself, 2 a thing that can break. */
function solid(s: State, x: number, y: number, d: number): 0 | 1 | 2 {
  if (y < topAt(s, x) || y > lowAt(s, x)) return 1;
  for (const p of s.pillars) if (!p.broken && Math.abs(x - p.x) < 0.8) { const g = gapAt(p, d); if (Math.abs(x - p.x) < Math.max(thick(g - p.half - y), thick(y - g - p.half))) return 2; }
  for (const q of s.rocks) if (!q.broken && Math.abs(x - q.x) < 6 && Math.abs(x - rockX(q, d)) / q.a + Math.abs(y - rockY(q, d)) / q.b < 1) return 2;
  return 0;
}
const around = Array.from({ length: 10 }, (_, i) => [Math.cos((i * Math.PI) / 5), Math.sin((i * Math.PI) / 5)]);
export function touches(s: State, x: number, y: number, d: number, r: number): 0 | 1 | 2 { let t: 0 | 1 | 2 = 0; for (const [a, b] of around) { const q = solid(s, x + a * r, y + b * r, d); if (q > t) t = q; } return t; }
export const draught = (s: State, x: number) => { for (const v of s.vents) if (x > v.x && x < v.x + v.w) return -8; return 0; };
/** One step of flight, shared with the look ahead and the proof. */
export const lift = (v: number, held: boolean, push: number, dt: number) => clamp(v + ((held ? -LIFT : FALL) + push) * dt, -VMAX, VMAX);
/** A fresh press gives a little kick, so every tap is felt at once. */
export const kick = (v: number) => Math.max(-VMAX, Math.min(v * 0.75, v) - KICK);

// ---- playing ----------------------------------------------------------------------------------

export function press(s: State, held: boolean) { if (held && !s.held) s.v = kick(s.v); s.held = held; }

export function step(s: State, dt: number, out: Event[]) {
  const r = size(s), go = speed(s.x) * (s.blaze > 0 ? 1.35 : 1) * dt;
  s.x += go; s.score += go; s.v = lift(s.v, s.held, draught(s, s.x), dt); s.y += s.v * dt;
  if (s.blaze > 0 && (s.blaze -= dt) <= 0) { s.blaze = 0; s.safe = Math.max(s.safe, SAFE); out.push({ type: "dim" }); }
  if (s.safe > 0) s.safe = Math.max(0, s.safe - dt);

  const t = topAt(s, s.x) + r, b = lowAt(s, s.x) - r, guarded = s.blaze > 0 || s.safe > 0;
  if (guarded) {
    if (s.y < t) { s.y = t; s.v = Math.max(s.v, 1.5); } if (s.y > b) { s.y = b; s.v = Math.min(s.v, -3); }
    if (touches(s, s.x, s.y, s.x, r) === 2) smash(s, out, s.blaze > 0);
  } else {
    const hit = touches(s, s.x, s.y, s.x, r * 0.86);
    if (hit) {
      if (s.gifts[SHELL] > 0) { s.gifts[SHELL]--; s.safe = SAFE + 0.4; if (hit === 2) smash(s, out, false); out.push({ type: "shell" }); }
      else { out.push({ type: "hit" }); return; }
    }
  }
  for (const p of s.pillars) if (!p.done && s.x > p.x) { p.done = 1; if (!p.broken) skim(s, p.half - Math.abs(s.y - gapAt(p, s.x)) - r, out); }
  for (const q of s.rocks) if (!q.done && s.x > rockX(q, s.x)) { q.done = 1; if (!q.broken && q.kind) skim(s, Math.abs(s.y - rockY(q, s.x)) - q.b - r, out); }
  for (const g of s.gates) if (g.gift >= 0 && s.x > g.x && Math.abs(s.y - g.y) < g.half + 0.6) {
    s.gifts[g.gift]++; out.push({ type: "gate", gift: g.gift, y: g.y }); const pair = g.pair; for (const o of s.gates) if (o.pair === pair) o.gift = -1 - o.gift;
  }
  for (const z of s.zones) if (s.x > z.x && s.x - go <= z.x) { s.score += 25; out.push({ type: "zone", n: s.zone }); }

  const pull = (s.gifts[LURE] ? 1.2 + s.gifts[LURE] * 0.7 : 0) + (s.blaze > 0 ? 1.6 : 0), reach = r + 0.42;
  for (let i = s.motes.length - 1; i >= 0; i--) {
    const m = s.motes[i], dx = s.x - m.x, dy = s.y - m.y, far = Math.hypot(dx, dy);
    if (far < reach) {
      s.motes.splice(i, 1); if (!m.free || m.gold) s.chain++; s.got++; s.best = Math.max(s.best, s.chain);
      const worth = (m.gold ? 3 : 1) * times(s) + Math.min(3, s.gifts[GREED]); s.score += worth; out.push({ type: "mote", x: m.x, y: m.y, gold: !!m.gold, worth });
      if (!s.blaze) { s.light += m.gold ? 2 : 1; if (s.light >= need(s)) { s.light = 0; s.blazes++; s.blaze = BLAZE + 0.5 * s.gifts[BRIGHT]; out.push({ type: "blaze" }); } }
    } else if (pull && far < pull) { const k = (dt * 11) / far; m.x += dx * k + go; m.y += dy * k; }
    else if (dx > 1.2) { s.motes.splice(i, 1); if (!m.free && s.chain) { if (s.chain > 5) out.push({ type: "missed", chain: s.chain }); s.chain = 0; } }
  }
  extend(s);
}
export function extend(s: State) { if (made(s) < s.x + AHEAD) { grow(s); forget(s); } }
function skim(s: State, room: number, out: Event[]) {
  if (s.blaze > 0 || s.safe > 0) return;
  if (room < 0.45) { s.near++; const worth = Math.min(40, 5 * s.near); s.score += worth; out.push({ type: "near", n: s.near, worth }); } else s.near = 0;
}
function smash(s: State, out: Event[], pays: boolean) {
  const near = (x: number) => Math.abs(x - s.x) < 1.9;
  for (const p of s.pillars) if (!p.broken && near(p.x)) { p.broken = 1; if (pays) s.score += 10; out.push({ type: "smash", x: p.x, y: s.y }); }
  for (const q of s.rocks) if (!q.broken && touches(s, s.x, s.y, s.x, size(s)) === 2 && Math.abs(s.x - rockX(q, s.x)) < q.a + 0.6) { q.broken = 1; if (pays) s.score += 10; out.push({ type: "smash", x: rockX(q, s.x), y: rockY(q, s.x) }); }
}
/** Back to the middle, with the way ahead cleared. */
export function rescue(s: State) {
  for (const p of s.pillars) if (p.x < s.x + 13) p.broken = 1;
  for (const q of s.rocks) if (q.x - q.a < s.x + 11) q.broken = 1;
  s.y = wayAt(s, s.x + 0.5); s.v = 0; s.held = false; s.safe = 2.4; s.light = Math.max(s.light, Math.floor(need(s) / 2)); s.chain = 0; s.near = 0;
}

/** Should the button be down? Aims for `line` a little ahead, knowing how the moth moves. */
export function steer(s: State, line: (x: number) => number, v = s.v, y = s.y, x = s.x): boolean {
  const go = speed(x), t = 0.2, goal = line(x + go * 0.3), slope = (line(x + go * 0.42) - line(x + go * 0.18)) / 0.24;
  // Positive: too low, or on the way to being so.
  return y + v * t - goal + (v - slope) * 0.12 + draught(s, x + 0.5) * 0.02 > 0;
}

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), all = (a: any, ...k: string[]) => Array.isArray(a) && a.length < 400 && a.every((o: any) => o && k.every((q) => num(o[q])));
export const ok = (s: any): s is State => !!s && ["seed", "x", "y", "v", "score", "from", "zone", "end", "pairs", "chain", "best", "light", "blazes", "blaze", "safe", "near", "got"].every((k) => num(s[k])) && [s.top, s.low, s.way, s.gifts, s.order].every((a) => Array.isArray(a) && a.every(num)) && s.gifts.length === 5 && s.way.length > AHEAD && s.way.length < 400 && s.top.length === s.way.length && s.low.length === s.way.length && s.x >= s.from && s.x <= s.from + s.way.length
  && all(s.pillars, "x", "y", "half", "amp", "wave", "at") && all(s.rocks, "x", "y", "a", "b", "kind", "amp", "wave", "at") && all(s.motes, "x", "y") && all(s.vents, "x", "w") && all(s.gates, "x", "y", "half", "gift", "pair") && all(s.zones, "x", "kind", "hue") && s.zones.length > 0 && s.order.every((k: number) => k >= 0 && k < KINDS) && s.zones.every((z: any) => z.hue >= 0 && z.hue < 8);

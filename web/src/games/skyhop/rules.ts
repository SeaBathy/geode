// Rules of Moon Hare. No imports, so check.mjs can play it in Node as it is. Up is positive; the sides of the world are joined.

export const W = 10, AHEAD = 26, BELOW = 9.5, BODY = 0.45;
/** Ledges: PLAIN, one that slides, one that breaks after a hop, one that comes and goes, one that rises and sinks, and thorns that hurt from above. */
export const PLAIN = 0, SLIDE = 1, BRITTLE = 2, BLINK = 3, RISE = 4, THORN = 5;
export const LEGS = 0, EARS = 1, BUBBLE = 2, SWEET = 3, COMET = 4, CALM = 5, GIFTS = 6;
export const MEADOW = 0, TREES = 1, CLOUDS = 2, STORM = 3, AURORA = 4, STARS = 5, BELT = 6, KINDS = 7;
export const RIDE = 2.5;

export interface Ledge { x: number; y: number; w: number; kind: number; amp: number; wave: number; at: number; spring: 0 | 1; gone: number; hit: number }
/** A thorny creature: hop on it from above, keep away otherwise. */
export interface Foe { x: number; y: number; amp: number; wave: number; at: number; gone: 0 | 1 }
export interface Seed { x: number; y: number; big: 0 | 1 }
export interface State {
  seed: number; t: number; x: number; y: number; v: number; vx: number; score: number; top: number; mist: number;
  ledges: Ledge[]; foes: Foe[]; seeds: Seed[]; comets: { x: number; y: number }[]; /** Three lanterns side by side: the one you rise past is yours. */ lamps: { y: number; gifts: number[] }[];
  /** Zones by the height where each begins. */
  zones: { y: number; kind: number }[]; zone: number; end: number; made: number; lastX: number; lastKind: number; order: number[]; nextComet: number;
  crisp: number; best: number; chain: number; eaten: number; stomps: number; ride: number; safe: number; gifts: number[];
}
export type Event = { type: "hop"; crisp: number; x: number; y: number; kind: number } | { type: "spring"; x: number; y: number } | { type: "break"; x: number; y: number; w: number } | { type: "stomp"; n: number; x: number; y: number; worth: number } | { type: "seed"; x: number; y: number; big: boolean; worth: number } | { type: "gift"; gift: number; x: number; y: number } | { type: "zone"; kind: number; n: number } | { type: "ride" } | { type: "rideEnd" } | { type: "bubble" } | { type: "pop"; fell: boolean } | { type: "lost"; how: "mist" | "fell" | "thorn" | "foe" };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const between = (s: State, a: number, b: number) => a + (b - a) * rnd(s), clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const wrap = (x: number) => ((x % W) + W) % W;
/** The short way round from b to a. */
export const gap = (a: number, b: number) => wrap(a - b + W / 2) - W / 2;

/** 0 at the ground, 1 about 900 up, slowly on to 1.6. */
export const hard = (y: number) => Math.min(1.6, 1 - Math.exp(-Math.max(0, y - 20) / 420) + y / 5500);
export const zoneAt = (s: State, y: number) => { let k = s.zones[0].kind; for (const z of s.zones) if (z.y <= y) k = z.kind; return k; };
/** Among the stars everything falls slowly. */
export const pull = (s: State) => (zoneAt(s, s.y) === STARS ? 16 : 26);
export const jump = (s: State) => Math.sqrt(2 * pull(s) * 4.1) * (1 + 0.035 * Math.min(4, s.gifts[LEGS]));
/** How fast the mist climbs. */
export const creep = (s: State) => (0.5 + 2.7 * hard(s.top)) * 0.9 ** Math.min(3, s.gifts[CALM]);
/** Sideways push of the storm, coming and going. */
export const wind = (s: State, t = s.t) => (zoneAt(s, s.y) === STORM ? 5.5 * Math.sin(t * 0.9) * Math.max(0, Math.sin(t * 0.37 + 1)) : 0);

export const ledgeX = (l: Ledge, t: number) => (l.kind === SLIDE ? l.x + l.amp * Math.sin(t * l.wave + l.at) : l.x);
export const ledgeY = (l: Ledge, t: number) => (l.kind === RISE ? l.y + l.amp * Math.sin(t * l.wave + l.at) : l.y);
/** 1 there, 0 away. It shows for 1.7 seconds of every 2.5. */
export const shown = (l: Ledge, t: number) => { if (l.kind !== BLINK) return 1; const p = (t + l.at) % 2.5; return p < 1.7 ? Math.min(1, p * 5, (1.7 - p) * 4 + 0.35) : 0; };
export const foeX = (f: Foe, t: number) => f.x + f.amp * Math.sin(t * f.wave + f.at);

export function begin(seed: number): State {
  const s: State = { seed: seed | 0, t: 0, x: W / 2, y: 0.01, v: 0, vx: 0, score: 0, top: 0, mist: -7, ledges: [], foes: [], seeds: [], comets: [], lamps: [], zones: [{ y: -99, kind: MEADOW }], zone: 0, end: 85, made: 0, lastX: W / 2, lastKind: PLAIN, order: [], nextComet: 48, crisp: 0, best: 0, chain: 0, eaten: 0, stomps: 0, ride: 0, safe: 0, gifts: Array(GIFTS).fill(0) };
  s.ledges.push(ledge(W / 2, 0, W + 2)); grow(s); return s;
}
const ledge = (x: number, y: number, w: number, kind = PLAIN): Ledge => ({ x, y, w, kind, amp: 0, wave: 1, at: 0, spring: 0, gone: 0, hit: 0 });

// ---- the way up ---------------------------------------------------------------------------------

/** Every ledge on the way is at most four fifths of a plain hop above the one before, and a hop crosses the whole world. */
function grow(s: State) {
  while (s.made < s.y + AHEAD) {
    if (s.made > s.end) { rest(s); continue; }
    const k = hard(s.made), z = zoneAt(s, s.made), tough = s.lastKind === BRITTLE || s.lastKind === BLINK || s.lastKind === RISE;
    let kind = PLAIN; const r = rnd(s), room = 1.75 + 1.35 * Math.min(1, k);
    if (!tough || rnd(s) < 0.25) kind = ({ [MEADOW]: r < 0.1 * k ? SLIDE : PLAIN, [TREES]: r < 0.35 ? SLIDE : r < 0.6 ? BRITTLE : PLAIN, [CLOUDS]: r < 0.35 ? BRITTLE : r < 0.5 ? SLIDE : PLAIN, [STORM]: r < 0.2 ? SLIDE : PLAIN, [AURORA]: r < 0.5 ? BLINK : PLAIN, [STARS]: r < 0.35 ? RISE : r < 0.55 ? SLIDE : PLAIN, [BELT]: r < 0.3 ? RISE : r < 0.5 ? BRITTLE : r < 0.65 ? SLIDE : PLAIN } as Record<number, number>)[z];
    const up = clamp(room * between(s, 0.82, 1.06), 1.5, tough || kind === RISE || kind === BLINK ? 2.5 : 3.2), y = s.made + up, reach = 2 + 2.6 * Math.min(1, k);
    const x = wrap(s.lastX + (rnd(s) < 0.5 ? -1 : 1) * between(s, 0.9, reach)), l = ledge(x, y, 2.35 - 0.75 * Math.min(1, k) + rnd(s) * 0.3, kind);
    if (kind === SLIDE) { l.amp = between(s, 1, 1.7 + 0.6 * k); l.wave = between(s, 0.9, 1.1 + 0.8 * k); l.at = rnd(s) * 6.3; }
    if (kind === RISE) { l.amp = 0.45; l.wave = between(s, 1.2, 2); l.at = rnd(s) * 6.3; }
    if (kind === BLINK) l.at = rnd(s) * 2.5;
    if (kind === PLAIN && rnd(s) < 0.075) l.spring = 1;
    s.ledges.push(l);

    // Others to choose from: many low down, few higher up, and some with thorns. Never close enough to the way to block it.
    if (rnd(s) < 0.75 - 0.4 * Math.min(1, k)) {
      const ox = wrap(x + between(s, 3.2, 6.8)), oy = y + between(s, -0.6, 0.9), thorn = s.made > 60 && rnd(s) < 0.2 + 0.35 * k;
      const o = ledge(ox, oy, thorn ? 1.7 : 1.9, thorn ? THORN : rnd(s) < 0.3 ? BRITTLE : PLAIN); if (o.kind === PLAIN && rnd(s) < 0.1) o.spring = 1; s.ledges.push(o);
    }
    if (s.made > 70 && rnd(s) < ([0.05, 0.05, 0.13, 0.12, 0.1, 0.16, 0.22][z] * (0.5 + k))) s.foes.push({ x: wrap(x + W / 2 + between(s, -1.2, 1.2)), y: y + 1.1, amp: rnd(s) < 0.5 ? 0 : 0.9, wave: between(s, 0.8, 1.6), at: rnd(s) * 6.3, gone: 0 });
    // Seeds on the way, or a big one off it.
    const q = rnd(s);
    if (q < 0.3) { const d = gap(x, s.lastX); for (let i = 1; i <= 3; i++) s.seeds.push({ x: wrap(s.lastX + (d * i) / 4), y: s.made + up * (i / 4) + 1.5 + Math.sin((i * Math.PI) / 4) * 0.7, big: 0 }); }
    else if (q < 0.42) s.seeds.push({ x: wrap(x + (rnd(s) < 0.5 ? -1 : 1) * between(s, 2.6, 4)), y: y + 1.7, big: 1 });
    if (s.made > s.nextComet) { s.comets.push({ x: wrap(x + between(s, -2.6, 2.6)), y: y + 2 }); s.nextComet = s.made + between(s, 95, 135) * 0.8 ** Math.min(4, s.gifts[COMET]); }
    s.made = y; s.lastX = x; s.lastKind = kind;
  }
}
/** Between zones: three broad ledges side by side, and a lantern with a gift above each. */
function rest(s: State) {
  const y = s.made + 2.4, deck = [LEGS, EARS, BUBBLE, SWEET, COMET, CALM];
  s.lamps.push({ y: y + 2.2, gifts: [0, 0, 0].map(() => deck.splice(Math.floor(rnd(s) * deck.length), 1)[0]) }); for (let i = 0; i < 3; i++) s.ledges.push(ledge(W * (1 + 2 * i) / 6, y, 2.4));
  s.zone++;
  if (!s.order.length) { s.order = [TREES, CLOUDS, STORM, AURORA, STARS, BELT]; if (s.zone > 1) { s.order.push(MEADOW); for (let i = 6; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [s.order[i], s.order[j]] = [s.order[j], s.order[i]]; } if (s.order[0] === BELT) s.order.reverse(); } }
  s.zones.push({ y: y + 1.5, kind: s.order.shift()! }); s.made = y; s.lastX = W / 2; s.lastKind = PLAIN; s.end = y + 115;
  // A little of everything to begin with, close together.
  for (let i = 0; i < 3; i++) { const l = ledge(wrap(W / 2 + (i % 2 ? 1 : -1) * 1.6), s.made + 2, 2.3); s.ledges.push(l); s.made = l.y; s.lastX = l.x; }
}
function forget(s: State) {
  const low = s.top - BELOW - 4; s.ledges = s.ledges.filter((l) => l.y > low && l.gone < 1); s.foes = s.foes.filter((f) => f.y > low && !f.gone); s.seeds = s.seeds.filter((q) => q.y > low); s.comets = s.comets.filter((q) => q.y > low); s.lamps = s.lamps.filter((q) => q.y > low);
  while (s.zones.length > 1 && s.zones[1].y < low) s.zones.shift();
}

// ---- playing --------------------------------------------------------------------------------------

export const floor = (s: State) => Math.max(s.mist, s.top - BELOW);
const VX = 15;
/** to: where the player wants the hare, on an endless line; the side it leaves by does not matter. */
export function step(s: State, to: number, dt: number, out: Event[]) {
  s.t += dt; if (s.safe > 0) s.safe = Math.max(0, s.safe - dt);
  const want = clamp((to - s.x) * 13, -VX, VX), push = wind(s); s.vx += (want - s.vx) * Math.min(1, dt * 26); s.x += (s.vx + push) * dt;
  const before = s.y, g = pull(s);
  if (s.ride > 0) { s.v = 17; if ((s.ride -= dt) <= 0) { s.ride = 0; s.v = jump(s); s.safe = Math.max(s.safe, 0.8); out.push({ type: "rideEnd" }); } } else s.v = Math.max(-19, s.v - g * dt);
  s.y += s.v * dt;

  for (const l of s.ledges) if (l.gone > 0) l.gone += dt * 3;
  if (s.v < 0) for (const l of s.ledges) {
    if (l.gone || s.v >= 0) continue;
    const y = ledgeY(l, s.t), last = ledgeY(l, s.t - dt); if (before < last - 0.12 || s.y > y) continue;
    const off = Math.abs(gap(s.x, ledgeX(l, s.t))); if (off > l.w / 2 + 0.28 || shown(l, s.t) < 0.3) continue;
    if (l.kind === THORN) { if (s.safe > 0) continue; hurt(s, "thorn", out); if (s.v < 0 && !s.gifts[BUBBLE]) return; continue; }
    s.y = y; s.stomps = 0; l.hit = s.t;
    const crisp = off < 0.36; s.crisp = crisp ? s.crisp + 1 : 0; s.best = Math.max(s.best, s.crisp);
    if (crisp) s.score += Math.min(10, s.crisp);
    if (l.spring) { s.v = jump(s) * 1.62; out.push({ type: "spring", x: s.x, y }); } else { s.v = jump(s) * (1 + 0.045 * Math.min(5, s.crisp)); out.push({ type: "hop", crisp: s.crisp, x: s.x, y, kind: l.kind }); }
    if (l.kind === BRITTLE) { l.gone = 0.01; out.push({ type: "break", x: ledgeX(l, s.t), y, w: l.w }); }
  }
  if (s.ride <= 0) for (const f of s.foes) {
    if (f.gone) continue;
    const dx = gap(s.x, foeX(f, s.t)), dy = s.y + BODY - f.y; if (dx * dx + dy * dy > 0.92) continue;
    if (s.v < 0 && s.y > f.y - 0.2) { f.gone = 1; s.stomps++; const worth = 10 * Math.min(6, s.stomps); s.score += worth; s.v = jump(s) * 1.22; out.push({ type: "stomp", n: s.stomps, x: foeX(f, s.t), y: f.y, worth }); }
    else if (s.safe <= 0) { f.gone = 1; hurt(s, "foe", out); if (s.v < -30) return; }
  }
  const reach = 0.95 + 0.6 * Math.min(4, s.gifts[EARS]) + (s.ride > 0 ? 1.4 : 0);
  for (let i = s.seeds.length - 1; i >= 0; i--) {
    const q = s.seeds[i], dx = gap(s.x, q.x), dy = s.y + BODY - q.y, d = Math.hypot(dx, dy);
    if (d < 0.95) {
      s.seeds.splice(i, 1); s.eaten++; s.chain++; const worth = (q.big ? 10 : 3) * (1 + Math.min(4, s.gifts[SWEET])); s.score += worth; out.push({ type: "seed", x: q.x, y: q.y, big: !!q.big, worth });
      if (s.eaten % 60 === 0 && s.gifts[BUBBLE] < 2) { s.gifts[BUBBLE]++; out.push({ type: "bubble" }); }
    } else if (d < reach + 0.4) { q.x += (dx / d) * dt * 16; q.y += (dy / d) * dt * 16 + Math.max(0, s.v) * dt; }
  }
  for (let i = s.comets.length - 1; i >= 0; i--) { const q = s.comets[i]; if (s.ride <= 0 && Math.hypot(gap(s.x, q.x), s.y + BODY - q.y) < 1.15) { s.comets.splice(i, 1); s.ride = RIDE; s.crisp = 0; out.push({ type: "ride" }); } }

  if (s.y > s.top) {
    for (const z of s.zones) if (z.y > s.top && z.y <= s.y) { s.score += 25; out.push({ type: "zone", kind: z.kind, n: s.zone }); }
    for (const q of s.lamps) if (q.gifts.length && q.y <= s.y) { const i = Math.floor((wrap(s.x) / W) * 3), gift = q.gifts[i]; q.gifts = []; s.gifts[gift]++; out.push({ type: "gift", gift, x: (W * (1 + 2 * i)) / 6, y: q.y }); }
    s.score += (s.y - s.top) * 2; s.top = s.y;
  }
  s.mist = Math.max(s.mist + creep(s) * dt, s.top - BELOW - 2.5);
  if (s.y < floor(s) - 0.3 && s.v < 0) {
    if (s.gifts[BUBBLE] > 0) { s.gifts[BUBBLE]--; lift(s); out.push({ type: "pop", fell: true }); } else out.push({ type: "lost", how: s.mist > s.top - BELOW ? "mist" : "fell" });
  }
  if (s.made < s.y + AHEAD) { grow(s); forget(s); }
}
/** Blown well up, past trouble. */
function lift(s: State) { s.ride = 0; s.v = Math.sqrt(2 * pull(s) * (s.top + 2.5 - s.y)); s.safe = 1.8; s.crisp = 0; s.mist -= 2.5; }
function hurt(s: State, how: "thorn" | "foe", out: Event[]) { if (s.gifts[BUBBLE] > 0) { s.gifts[BUBBLE]--; s.v = jump(s); s.safe = 1.4; s.crisp = 0; out.push({ type: "pop", fell: false }); } else { s.v = -31; out.push({ type: "lost", how }); } }
/** Carries on from a broad ledge, with the mist far below and nothing nasty near. */
export function rescue(s: State) {
  const y = s.top - 3; s.foes = s.foes.filter((f) => f.y > s.top + 14); s.ledges = s.ledges.filter((l) => l.kind !== THORN || l.y > s.top + 10);
  s.ledges.push(ledge(W / 2, y, 5)); s.x = W / 2; s.vx = 0; s.y = y + 0.01; s.v = 0; s.safe = 2; s.crisp = 0; s.ride = 0; s.mist = Math.min(s.mist, s.top - BELOW - 2);
}

/** Seconds until the feet come down to this height, or -1. */
export function until(s: State, y: number, v = s.v, from = s.y) { const g = pull(s), d = v * v + 2 * g * (from - y); return d < 0 ? -1 : (v + Math.sqrt(d)) / g; }
/** The ledge a sensible player would come down on next: as high as can safely be reached. */
export function aim(s: State, bold = 0.75): { l: Ledge; x: number; t: number } | null {
  let best: { l: Ledge; x: number; t: number } | null = null, good = -1e9; const low = floor(s) + 0.8;
  for (const l of s.ledges) {
    if (l.gone || l.kind === THORN || l.y < low) continue;
    const y = ledgeY(l, s.t), t = until(s, y); if (t < 0.02) continue;
    const x = ledgeX(l, s.t + t), far = Math.abs(gap(x, s.x)), need = far / (VX * 0.72); if (need > t || shown(l, s.t + t) < 0.35) continue;
    let v = l.y * bold - far * 0.12 + (l.spring ? 2 : 0) - (l.kind === BRITTLE ? 0.4 : 0);
    for (const f of s.foes) if (Math.abs(f.y - y) < 2.4 && Math.abs(gap(foeX(f, s.t + t), x)) < 1.5) v -= 5;
    if (v > good) { good = v; best = { l, x, t }; }
  }
  return best;
}
/** Where to hold the hare now, going round foes and thorns. */
export function guide(s: State, target: { x: number } | null): number {
  let to = target ? s.x + gap(target.x, s.x) : s.x;
  for (const f of s.foes) { if (f.gone) continue; const dy = f.y - (s.y + BODY); if (dy < -0.6 || dy > (s.v > 0 ? 3.4 : 0.8)) continue; const d = gap(s.x, foeX(f, s.t + 0.1)); if (Math.abs(d) < 1.55) to = s.x + (d >= 0 ? 1 : -1) * 1.7; }
  return to;
}

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), all = (a: any, ...k: string[]) => Array.isArray(a) && a.length < 300 && a.every((o: any) => o && k.every((q) => num(o[q])));
export const ok = (s: any): s is State => !!s && ["seed", "t", "x", "y", "v", "vx", "score", "top", "mist", "zone", "end", "made", "lastX", "lastKind", "nextComet", "crisp", "best", "chain", "eaten", "stomps", "ride", "safe"].every((k) => num(s[k])) && all(s.ledges, "x", "y", "w", "kind", "amp", "wave", "at", "spring", "gone", "hit") && all(s.foes, "x", "y", "amp", "wave", "at") && all(s.seeds, "x", "y") && all(s.comets, "x", "y") && all(s.lamps, "y") && s.lamps.every((q: any) => Array.isArray(q.gifts) && q.gifts.every(num)) && all(s.zones, "y", "kind") && s.zones.length > 0 && s.zones.every((z: any) => z.kind >= 0 && z.kind < KINDS) && Array.isArray(s.order) && s.order.every(num) && Array.isArray(s.gifts) && s.gifts.length === GIFTS && s.gifts.every(num);

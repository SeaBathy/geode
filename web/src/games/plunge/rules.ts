// Rules of Plunge. No imports, so check.mjs can play it in Node as it is.
// Depth counts downwards. The ball stays at the front of the tower; what turns is the tower.

export const GAP = 0, SOLID = 1, BAD = 2, GLASS = 3, DRILL = 4;
/** A stretch of floor: its middle and half its width, in radians. spin: moves by itself round the floor. */
export interface Arc { k: number; a: number; w: number; spin: number; up?: number }
export interface Floor { n: number; arcs: Arc[]; /** The whole floor turns by itself. */ spin: number; /** The opening breathes. */ iris: number; hits: number; gem: number; got?: 1; hall: 0 | 1 }
export const EMBER = 0, WARD = 1, FORTUNE = 2, BLAST = 3, MAGNET = 4, WIDE = 5, FEATHER = 6;
export const gifts = [
  { name: "Ember", text: "Blaze one floor sooner", most: 1 }, { name: "Ward", text: "Survive one red floor", most: 3 }, { name: "Fortune", text: "Everything counts for more", most: 4 }, { name: "Blast", text: "Blazing smashes one more floor", most: 3 },
  { name: "Magnet", text: "Gems come to you", most: 1 }, { name: "Wide", text: "Wider openings", most: 3 }, { name: "Feather", text: "Fall more gently", most: 2 },
];
export type Event = { e: "bounce"; n: number; hard: number } | { e: "pass"; n: number; streak: number; points: number } | { e: "smash"; n: number; bad: boolean; points: number } | { e: "blaze" } | { e: "gem"; n: number } | { e: "gift"; k: number } | { e: "crack"; n: number } | { e: "broke"; n: number } | { e: "ward"; n: number } | { e: "drill"; n: number } | { e: "over"; n: number } | { e: "close" };

export interface State {
  seed: number; t: number; /** How far the tower has been turned. */ turn: number;
  /** Depth of the ball's middle, its speed downwards, and the next floor it will meet. */
  d: number; v: number; n: number;
  floors: Floor[]; streak: number; /** Floors a blast may still go through. */ rush: number;
  points: number; best: number; gems: number; smashed: number; has: number[];
  /** Middle of the last opening, and how many floors a chute still goes on. */ way: number; chute: number; drift: number;
  over: 0 | 1;
}
export const STEPS = 3, BALL = 0.33, HOP = 1.55, HALL = 18, CRACK = 6, SECTOR = Math.PI / 12, TAU = Math.PI * 2;
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) >>> 0; let t = s.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export function begin(seed: number): State {
  const s: State = { seed: seed >>> 0 || 1, t: 0, turn: 0, d: -2, v: 0, n: 0, floors: [], streak: 0, rush: 0, points: 0, best: 0, gems: 0, smashed: 0, has: [0, 0, 0, 0, 0, 0, 0], way: 0.9, chute: 0, drift: 0, over: 0 };
  grow(s); return s;
}
export const gravity = (s: State) => 29 * (1 + deep(s.n) * 0.4) * (1 - s.has[FEATHER] * 0.14), top = (s: State) => Math.min(21, 15.5 + s.n * 0.02) * (1 - s.has[FEATHER] * 0.1), need = (s: State) => 3 - s.has[EMBER];
export const blazing = (s: State) => s.streak >= need(s) || s.rush > 0;
/** 0 at the top, 0.5 after some 60 floors, near 1 after 200. */
export const hard = (n: number) => 1 - Math.exp(-n / 85);
/** Starts after floor 90 and goes on for 260 more. */
export const deep = (n: number) => Math.min(1.6, Math.max(0, n - 90) / 260);
/** The smallest way round from b to a. */
export const diff = (a: number, b: number) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const floorAt = (s: State, n: number) => s.floors[n - s.floors[0].n] as Floor | undefined;
/** Middle of an arc as the tower stands at time t, before the player's turning. */
export const middle = (f: Floor, a: Arc, t: number) => a.a + (f.spin + a.spin) * t;
export const half = (s: State, f: Floor, a: Arc, t: number) => (a.k !== GAP ? a.w : a.w * (1 + s.has[WIDE] * 0.14) * (f.iris ? 0.72 + 0.34 * Math.sin(t * f.iris + f.n) : 1));
/** What is under the ball. Near an edge the kinder side counts. */
export function under(s: State, f: Floor, turn = s.turn, t = s.t): { k: number; arc: Arc | null; edge: number } {
  const order = [GAP, DRILL, GLASS, BAD]; let k = SOLID, arc: Arc | null = null, edge = 9;
  for (const want of order) for (const a of f.arcs) { if (a.k !== want) continue; const q = Math.abs(diff(-turn, middle(f, a, t))) - half(s, f, a, t); edge = Math.min(edge, Math.abs(q)); if (q < (want === GAP ? 0.05 : want === BAD ? -0.07 : 0) && k === SOLID) { k = want; arc = a; } }
  return { k, arc, edge };
}

// ---- making floors ----

function grow(s: State) { while (!s.floors.length || s.floors[s.floors.length - 1].n < s.n + 9) s.floors.push(make(s, s.floors.length ? s.floors[s.floors.length - 1].n + 1 : 0)); while (s.floors[0].n < s.n - 2) s.floors.shift(); }
function make(s: State, n: number): Floor {
  const f: Floor = { n, arcs: [], spin: 0, iris: 0, hits: 0, gem: 99, hall: 0 }, d = hard(n), e = deep(n), r = () => rnd(s);
  if (n && n % HALL === 0) {
    // A hall: three openings, each with a gift that lasts for the whole run.
    f.hall = 1; const all = gifts.map((_, i) => i).filter((i) => s.has[i] < gifts[i].most), from = s.way + (r() < 0.5 ? 1 : -1) * 0.2; for (let i = 0; i < 3; i++) { const k = all.splice(Math.floor(r() * all.length), 1)[0] ?? FORTUNE; f.arcs.push({ k: GAP, a: from + Math.PI / 3 + (i * TAU) / 3, w: SECTOR * 1.35, spin: 0, up: k }); } s.chute = 0; return f;
  }
  const after = (n - 1) % HALL === 0 && n > 1;
  // Now and then the openings almost line up: a chute to plunge through.
  if (s.chute > 0) { s.chute--; s.way += s.drift * (0.5 + r() * 0.7); } else if (n > 3 && !after && r() < 0.24) { s.chute = 2 + Math.floor(r() * (3 + d * 3)); s.drift = (r() < 0.5 ? -1 : 1) * (0.12 + d * 0.3 * r()); s.way += s.drift; } else s.way += (r() < 0.5 ? -1 : 1) * (0.7 + r() * 1.9);
  const chute = s.chute > 0, w = SECTOR * (2.25 - d * 0.85 - e * 0.4 + r() * 0.5) * (n < 4 ? 1.25 : 1); f.arcs.push({ k: GAP, a: s.way, w, spin: 0 }); if (n > 6 && r() < 0.28 - d * 0.14) f.arcs.push({ k: GAP, a: s.way + Math.PI * (0.7 + r() * 0.6), w: w * 0.8, spin: 0 });
  if (after) return f;
  const last = s.floors[s.floors.length - 1], clear = (a: number, half: number, gap = 0.16) => f.arcs.every((q) => Math.abs(diff(a, q.a)) > q.w + half + gap);
  if (n > 2) {
    const many = Math.floor(0.6 + d * 3.6 + e * 3.5 + r() * 1.6); for (let i = 0; i < many; i++) for (let tries = 0; tries < 8; tries++) {
      const h = SECTOR * (0.7 + r() * (0.7 + d * 0.9)), a = r() * TAU;
      // Below the last opening there is always firm ground to land on, and never two dangers without a place between them.
      if (!clear(a, h, 0.3 - e * 0.06) || (last && last.arcs.some((q) => q.k === GAP && Math.abs(diff(a, q.a)) < h + (chute ? 0.24 : 0.52 - e * 0.1)))) continue; f.arcs.push({ k: BAD, a, w: h, spin: 0 }); break;
    }
  }
  if (n > 11 && r() < 0.3) { const a = r() * TAU, h = SECTOR * 1.6; if (clear(a, h, 0.06)) f.arcs.push({ k: GLASS, a, w: h, spin: 0 }); }
  if (n > 8 && r() < 0.13) { const a = r() * TAU, h = SECTOR * 0.8; if (clear(a, h, 0.06)) f.arcs.push({ k: DRILL, a, w: h, spin: 0 }); }
  if (n > 26 && !chute && r() < 0.16 + d * 0.2 + e * 0.2) f.spin = (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.5 + d * 0.5 + e * 0.7);
  // What lies under an opening changes on a turning floor, so it has fewer dangers.
  if (f.spin) { let left = 2 + Math.round(e); f.arcs = f.arcs.filter((a) => a.k !== BAD || left-- > 0); return gemOn(f); }
  if (n > 48 && r() < 0.1 + d * 0.14) f.arcs.push({ k: BAD, a: s.way + Math.PI, w: SECTOR * 0.75, spin: (r() < 0.5 ? -1 : 1) * (0.7 + d * 0.8) });
  else if (n > 74 && r() < 0.3) f.iris = 1.6 + r() * 1.4;
  return gemOn(f);
  function gemOn(q: Floor) { if (r() < (chute ? 0.75 : 0.2)) q.gem = q.arcs[0].a; return q; }
}

// ---- the clock ----

export function rotate(s: State, by: number) { s.turn += by; }
/** Everything earned is multiplied by this. */
export const times = (s: State) => 1 + s.has[FORTUNE];
export function step(s: State, dt: number, out: Event[]) {
  if (s.over) return;
  s.t += dt; s.v = Math.min(top(s), s.v + gravity(s) * dt); const was = s.d; s.d += s.v * dt;
  // Gems hang a little above their opening.
  for (let n = s.n; n < s.n + 2; n++) { const f = floorAt(s, n); if (!f || f.gem > 90 || f.got) continue; const y = n * STEPS - 0.75; if (Math.abs(s.d - y) < 0.7 && Math.abs(diff(-s.turn, f.gem + f.spin * s.t)) < (s.has[MAGNET] ? 1.3 : 0.3)) { f.got = 1; s.gems++; s.points += 3 * times(s); out.push({ e: "gem", n }); } }
  while (s.v > 0 && !s.over) {
    const y = s.n * STEPS - BALL; if (s.d < y || was > y + 0.6) break; const f = floorAt(s, s.n)!, q = under(s, f);
    if (q.k === GAP) { pass(s, f, out); if (q.arc?.up !== undefined) { const k = q.arc.up; s.has[k] = Math.min(gifts[k].most, s.has[k] + 1); out.push({ e: "gift", k }); s.points += 10 * times(s); } continue; }
    if (blazing(s) && !f.hall) {
      // Through anything, even what would have been the end.
      const p = (5 + s.streak) * times(s); s.points += p; s.smashed++; if (s.rush === 0) s.rush = 1 + s.has[BLAST]; s.rush--; out.push({ e: "smash", n: f.n, bad: q.k === BAD, points: p }); s.n++; grow(s);
      if (s.rush > 0) continue; s.streak = 0; s.v = -Math.sqrt(2 * gravity(s) * HOP) * 0.8; s.d = y; break;
    }
    if (q.k === DRILL) { s.streak = Math.max(s.streak, need(s) - 1); s.n++; s.v = Math.max(s.v, 9); out.push({ e: "drill", n: f.n }); grow(s); continue; }
    if (q.k === BAD) { if (s.has[WARD] > 0) { s.has[WARD]--; s.streak = 0; s.n++; out.push({ e: "ward", n: f.n }); grow(s); s.v = 2; continue; } s.over = 1; s.d = y; out.push({ e: "over", n: f.n }); return; }
    // A bounce. Glass goes at once, stone after a few.
    const fast = s.v; s.d = y; s.v = -Math.sqrt(2 * gravity(s) * HOP); s.streak = 0; s.rush = 0; f.hits++; out.push({ e: "bounce", n: f.n, hard: fast / 20 });
    if (f.arcs.some((a) => a.k === BAD && Math.abs(Math.abs(diff(-s.turn, middle(f, a, s.t))) - a.w) < 0.1)) { s.points += 2 * times(s); out.push({ e: "close" }); }
    if (q.k === GLASS) { q.arc!.k = GAP; out.push({ e: "crack", n: f.n }); } else if (!f.hall && f.hits === CRACK - 2) out.push({ e: "crack", n: f.n }); else if (!f.hall && f.hits >= CRACK) { s.n++; out.push({ e: "broke", n: f.n }); grow(s); s.v = -4; } break;
  }
}
function pass(s: State, f: Floor, out: Event[]) { const was = blazing(s); s.streak++; s.best = Math.max(s.best, s.streak); const p = s.streak * times(s); s.points += p; s.n++; out.push({ e: "pass", n: f.n, streak: s.streak, points: p }); if (!was && blazing(s)) out.push({ e: "blaze" }); grow(s); }

/** Nothing red for a few floors, and a ward for the one that was hit. */
export function rescue(s: State) { s.over = 0; for (const f of s.floors) if (f.n < s.n + 4) { f.arcs = f.arcs.filter((a) => a.k !== BAD); f.hits = 0; } s.has[WARD] = Math.min(3, s.has[WARD] + 1); s.v = -Math.sqrt(2 * gravity(s) * HOP); s.streak = 0; s.rush = 0; }

/** Seconds until the ball meets its next floor. */
export function due(s: State) { const g = gravity(s), y = s.n * STEPS - BALL - s.d, m = top(s); if (y <= 0) return s.v > 0 ? 0 : (-2 * s.v) / g; const t = (-s.v + Math.sqrt(s.v * s.v + 2 * g * y)) / g; return s.v + g * t > m ? (m - s.v) / g + (y - (m * m - s.v * s.v) / (2 * g)) / m : t; }
/** The turn to aim for now: over the opening if there is time, otherwise on firm ground on the way there. reach: radians that can be turned in a second. */
export function plan(s: State, reach = 7, late = 0, bold = 1, margin = 0.1): number {
  const f = floorAt(s, s.n)!, t = due(s), at = s.t + t, span = Math.max(0, t - late) * reach; let to = s.turn, best = -1e9;
  // Blazing, anything will do; then it is better to land where the floor after that opens.
  for (let i = -36; i <= 36; i++) {
    const by = (i / 36) * Math.PI; const turn = s.turn + by, q = under(s, f, turn, at); if (Math.abs(by) > span + 0.02 && i) continue; let v = -Math.abs(by) * 0.25; const free = q.edge > margin;
    if (q.k === GAP) v += 4 * bold + Math.min(q.edge, 0.3) * 8 + (free ? 1 : -1.5) + (q.arc?.up !== undefined ? [3, 2.5, 3.2, 2.2, 1, 1.5, 0.5][q.arc.up] : 0); else if (q.k === BAD) v -= blazing(s) ? -1 : 60; else if (q.k === DRILL) v += 1.2; else if (q.k === GLASS) v += 0.6;
    if (q.k !== BAD && !free && !blazing(s)) { const k = under(s, f, turn + margin, at).k === BAD || under(s, f, turn - margin, at).k === BAD; if (k) v -= 14; }
    // Nearer to the opening is better.
    if (q.k !== GAP) { let d = 9; for (const a of f.arcs) if (a.k === GAP) d = Math.min(d, Math.abs(diff(-turn, middle(f, a, at)))); v += Math.min(q.edge, 0.4) * 5 - d * 0.9; }
    if (v > best) { best = v; to = turn; }
  }
  return to;
}

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export function ok(s: any): s is State {
  if (!s || typeof s !== "object") return false; const b: any = begin(1); for (const k of Object.keys(b)) if (typeof b[k] === "number" && !num(s[k])) return false;
  if (Math.abs(s.d - s.n * STEPS) > 12 || Math.abs(s.v) > 60 || s.t < 0 || s.t > 1e5 || s.seed < 0 || Math.abs(s.turn) > 1e5) return false;
  return s.over === 0 && Array.isArray(s.has) && s.has.length === 7 && s.has.every((n: any) => Number.isInteger(n) && n >= 0 && n < 9) && Array.isArray(s.floors) && s.floors.length > 5 && s.floors.length < 40 && s.floors.every((f: any, i: number) => f && f.n === s.floors[0].n + i && [f.spin, f.iris, f.hits, f.gem].every(num) && Array.isArray(f.arcs) && f.arcs.length < 12 && f.arcs.every((a: any) => a && a.k >= 0 && a.k <= DRILL && [a.a, a.w, a.spin].every(num) && (a.up === undefined || !!gifts[a.up]))) && !!floorAt(s, s.n) && !!floorAt(s, s.n + 5);
}

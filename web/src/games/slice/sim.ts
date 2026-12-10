// The scene and its physics, shared by the game, the level maker and the solver. World units, y down.
// Everything moves in fixed steps from a fixed start, and a cut only ever lands on a scene at rest, so the same cuts always give the same result.
import { Box, Circle, type Body, Polygon, RevoluteJoint, RopeJoint, Vec2, World } from "planck";

export const W = 10, H = 12, STEP = 1 / 60, PATIENCE = 420;

export type P = [x: number, y: number];
export type Cut = [x1: number, y1: number, x2: number, y2: number];
/** Convex, with a mark for each edge (corner i to i + 1) that a cut made. */
export interface Part { p: P[]; raw: boolean[] }

export interface Level {
  /** basket: every crystal in. stones: every stone off. share: equal parts. */
  goal: "basket" | "stones" | "share";
  cuts: number;
  /** Slabs of geode that can be cut, as convex parts. pin holds one to the wall at a point it can turn about. */
  slabs: { parts: P[][]; hue: number; pin?: P }[];
  /** From a hook on the wall to a point on slab s. */
  ropes?: [hx: number, hy: number, s: number, x: number, y: number][];
  gems?: [x: number, y: number, r: number][];
  stones?: [x: number, y: number, w: number, h: number][];
  /** kind 0 plain, 1 slippery, 2 bouncy. */
  walls?: [kind: number, x: number, y: number, w: number, h: number, turn: number][];
  /** See-saws: middle and length. */
  saws?: [x: number, y: number, len: number][];
  basket?: [x: number, y: number, w: number];
  share?: number; tol?: number;
  solution: Cut[];
}

// ---- shapes -------------------------------------------------------------------------------------

export const area = (p: P[]) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x, y] = p[i], [u, v] = p[(i + 1) % p.length]; a += x * v - u * y; } return a / 2; };
export const size = (parts: Part[]) => parts.reduce((n, q) => n + Math.abs(area(q.p)), 0);
export function centre(parts: P[][]): P { let a = 0, x = 0, y = 0; for (const p of parts) for (let i = 1; i < p.length - 1; i++) { const t = area([p[0], p[i], p[i + 1]]); a += t; x += (t * (p[0][0] + p[i][0] + p[i + 1][0])) / 3; y += (t * (p[0][1] + p[i][1] + p[i + 1][1])) / 3; } return [x / a, y / a]; }
/** Keeps the side of a convex part where a x + b y >= d. */
function side(q: Part, a: number, b: number, d: number): Part | null {
  const p: P[] = [], raw: boolean[] = [], n = q.p.length, at = q.p.map(([x, y]) => { const v = a * x + b * y - d; return Math.abs(v) < 0.004 ? 0 : v; });
  if (at.every((v) => v >= 0)) return q;
  if (at.every((v) => v <= 0)) return null;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [x, y] = q.p[i], [u, v] = q.p[j];
    if (at[i] >= 0) { p.push([x, y]); raw.push(at[i] === 0 && at[j] < 0 ? true : q.raw[i]); }
    if ((at[i] > 0 && at[j] < 0) || (at[i] < 0 && at[j] > 0)) { const t = at[i] / (at[i] - at[j]); p.push([x + (u - x) * t, y + (v - y) * t]); raw.push(at[i] > 0 ? true : q.raw[i]); }
  }
  return p.length > 2 && Math.abs(area(p)) > 1e-4 ? { p, raw } : null;
}
/** Where edge a-b lies along edge c-d of another part, as a stretch of 0 to 1. */
function along(a: P, b: P, c: P, d: P): [number, number] | null {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-6) return null;
  const off = (q: P) => Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / l, t = (q: P) => ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (l * l);
  if (off(c) > 2e-3 || off(d) > 2e-3) return null;
  const lo = Math.max(0, Math.min(t(c), t(d))), hi = Math.min(1, Math.max(t(c), t(d)));
  return hi - lo > 1e-4 ? [lo, hi] : null;
}
const joined = (a: Part, b: Part) => a.p.some((p, i) => { const q = a.p[(i + 1) % a.p.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return b.p.some((r, j) => { const s = along(p, q, r, b.p[(j + 1) % b.p.length]); return s !== null && (s[1] - s[0]) * l > 0.03; }); });
/** Groups parts that hang together. */
function groups(parts: Part[]): Part[][] {
  const left = [...parts], out: Part[][] = [];
  while (left.length) { const g = [left.shift()!]; for (let i = 0; i < g.length; i++) for (let j = left.length - 1; j >= 0; j--) if (joined(g[i], left[j])) g.push(...left.splice(j, 1)); out.push(g); }
  return out;
}
/** The outside edges of a piece: those, or stretches of them, that no other part covers. */
export function outline(parts: Part[]): { a: P; b: P; raw: boolean }[] {
  const out: { a: P; b: P; raw: boolean }[] = [];
  parts.forEach((q, n) => q.p.forEach((a, i) => {
    const b = q.p[(i + 1) % q.p.length]; let free: [number, number][] = [[0, 1]];
    parts.forEach((o, m) => { if (m !== n) o.p.forEach((c, j) => { const s = along(a, b, c, o.p[(j + 1) % o.p.length]); if (s) free = free.flatMap(([x, y]): [number, number][] => (s[1] <= x || s[0] >= y ? [[x, y]] : [[x, s[0]], [s[1], y]].filter(([u, v]) => v - u > 1e-3) as [number, number][])); }); });
    const at = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (const [x, y] of free) out.push({ a: at(x), b: at(y), raw: q.raw[i] });
  }));
  return out;
}
/** Length of segment c inside a convex part. */
function inside(q: P[], [x1, y1, x2, y2]: Cut) {
  let lo = 0, hi = 1; const s = Math.sign(area(q));
  for (let i = 0; i < q.length; i++) { const [x, y] = q[i], [u, v] = q[(i + 1) % q.length], nx = -(v - y) * s, ny = (u - x) * s, a = (x1 - x) * nx + (y1 - y) * ny, b = (x2 - x) * nx + (y2 - y) * ny; if (a < 0 && b < 0) return 0; if (a < 0) lo = Math.max(lo, a / (a - b)); else if (b < 0) hi = Math.min(hi, a / (a - b)); }
  return hi > lo ? (hi - lo) * Math.hypot(x2 - x1, y2 - y1) : 0;
}
const REACH = 0.3;
const longer = ([a, b, c, d]: Cut): Cut => { const l = Math.hypot(c - a, d - b) || 1, x = ((c - a) / l) * REACH, y = ((d - b) / l) * REACH; return [a - x, b - y, c + x, d + y]; };
export const touches = (parts: Part[], c: Cut) => parts.reduce((n, q) => n + inside(q.p, longer(c)), 0) > 0.12;
const normal = ([x1, y1, x2, y2]: Cut): [number, number, number] => { const l = Math.hypot(x2 - x1, y2 - y1), a = (y1 - y2) / l, b = (x2 - x1) / l; return [a, b, a * x1 + b * y1]; };
/** The pieces left after a cut, with a hair's breadth lost to the blade. */
export function split(parts: Part[], c: Cut, kerf = 0.012): Part[][] {
  const [a, b, d] = normal(c), up = parts.flatMap((q) => side(q, a, b, d + kerf) ?? []), down = parts.flatMap((q) => side(q, -a, -b, -d + kerf) ?? []);
  return [...groups(up), ...groups(down)];
}
export const whole = (parts: P[][]): Part[] => parts.map((p) => ({ p: area(p) < 0 ? [...p].reverse() : p, raw: p.map(() => false) }));
/** Cuts every piece the swipe crosses. For levels about equal parts, where nothing falls. */
export const carve = (pieces: Part[][], c: Cut) => pieces.flatMap((q) => (touches(q, c) ? split(q, c, 0).filter((x) => size(x) > 0.004) : [q]));
export const shares = (pieces: Part[][]) => { const all = pieces.map(size), sum = all.reduce((a, b) => a + b, 0); return all.map((x) => (x / sum) * 100); };
export const even = (pieces: Part[][], n: number, tol: number) => pieces.length === n && shares(pieces).every((s) => Math.abs(s - 100 / n) <= tol);

// ---- the scene ----------------------------------------------------------------------------------

export interface Thing { kind: "slab" | "gem" | "stone" | "saw"; body: Body; parts: Part[]; slab: number; r: number; w: number; h: number; px: number; py: number; pa: number; gone: boolean; home: boolean; hit: number }
export interface Rope { hook: P; thing: Thing; local: P; length: number; joint: RopeJoint | null; cut: P | null }
const V = (x: number, y: number) => new Vec2(x, y);

export class Scene {
  readonly level: Level; readonly world = new World({ gravity: V(0, 18), allowSleep: true });
  things: Thing[] = []; ropes: Rope[] = []; pins: { at: P; thing: Thing; joint: RevoluteJoint }[] = [];
  private still = 0; private ground: Body; private safe = 0;
  /** Steps since the last cut. */
  age = 0; resting = false;
  /** What the last steps did, for sounds: speed and place of each hard knock. */
  knocks: { x: number; y: number; v: number }[] = [];

  constructor(level: Level) {
    this.level = level; const g = (this.ground = this.world.createBody());
    for (const [kind, x, y, w, h, turn] of level.walls ?? []) g.createFixture({ shape: new Box(w / 2, h / 2, V(x, y), turn), friction: [0.6, 0.004, 0.5][kind], restitution: [0.05, 0, 0.92][kind] });
    if (level.basket) {
      const [x, y, w] = level.basket, t = 0.09;
      g.createFixture({ shape: new Box(w / 2, t, V(x, y)), friction: 0.9, restitution: 0 });
      for (const s of [-1, 1]) g.createFixture({ shape: new Box(t, 0.62, V(x + s * (w / 2 + 0.1), y - 0.56), s * 0.16), friction: 0.3, restitution: 0 });
    }
    level.slabs.forEach((s, i) => { const t = this.slab(whole(s.parts), i, 0, 0, 0); if (s.pin) this.pin(t, s.pin); });
    for (const [x, y, r] of level.gems ?? []) { const b = this.world.createBody({ type: "dynamic", position: V(x, y), angularDamping: 1.6, linearDamping: 0.02, bullet: true }); b.createFixture({ shape: new Circle(r), density: 1.2, friction: 0.5, restitution: 0.12 }); this.add("gem", b, [], -1, r, r * 2, r * 2); }
    for (const [x, y, w, h] of level.stones ?? []) { const b = this.world.createBody({ type: "dynamic", position: V(x, y), angularDamping: 0.3, linearDamping: 0.02 }); b.createFixture({ shape: new Box(w / 2, h / 2), density: 0.9, friction: 0.4, restitution: 0.05 }); this.add("stone", b, [], -1, 0, w, h); }
    for (const [x, y, len] of level.saws ?? []) { const b = this.world.createBody({ type: "dynamic", position: V(x, y), angularDamping: 0.8 }); b.createFixture({ shape: new Box(len / 2, 0.11), density: 0.8, friction: 0.7, restitution: 0.02 }); for (const s of [-1, 1]) b.createFixture({ shape: new Box(0.09, 0.14, V(s * (len / 2 - 0.09), -0.2)), density: 0.3, friction: 0.3 }); this.world.createJoint(new RevoluteJoint({ enableLimit: true, lowerAngle: -0.5, upperAngle: 0.5 }, g, b, V(x, y))); this.add("saw", b, [], -1, 0, len, 0.22); }
    for (const [hx, hy, s, x, y] of level.ropes ?? []) this.tie([hx, hy], this.things[s], [x, y], Math.hypot(x - hx, y - hy));
    this.world.on("post-solve", (c, imp) => { const n = imp.normalImpulses[0]; if (n > 0.9 && this.knocks.length < 6) { const m = c.getWorldManifold(null); if (m) this.knocks.push({ x: m.points[0].x, y: m.points[0].y, v: n }); } });
    // Let everything find its feet before the first cut, without swinging about.
    for (const t of this.things) { t.body.setLinearDamping(5); t.body.setAngularDamping(8); }
    this.run();
    for (const t of this.things) { t.body.setLinearDamping(0.03); t.body.setAngularDamping(t.kind === "gem" ? 1.6 : 0.5); }
  }
  private add(kind: Thing["kind"], body: Body, parts: Part[], slab: number, r: number, w: number, h: number) { const p = body.getPosition(), t: Thing = { kind, body, parts, slab, r, w, h, px: p.x, py: p.y, pa: body.getAngle(), gone: false, home: false, hit: 0 }; this.things.push(t); return t; }
  private slab(parts: Part[], slab: number, x: number, y: number, a: number) {
    const b = this.world.createBody({ type: "dynamic", position: V(x, y), angle: a, angularDamping: 0.5, linearDamping: 0.03 });
    for (const q of parts) {
      // The engine wants few corners, and none too close together.
      const p = q.p.filter((v, i) => { const w = q.p[(i + 1) % q.p.length]; return Math.hypot(v[0] - w[0], v[1] - w[1]) > 0.012; });
      for (let i = 0; i < p.length - 2; i += 8) { const s = [p[0], ...p.slice(i + 1, i + 10)]; if (s.length > 2 && Math.abs(area(s)) > 0.002) b.createFixture({ shape: new Polygon(s.map((v) => V(v[0], v[1]))), density: 1, friction: 0.35, restitution: 0.04 }); }
    }
    return this.add("slab", b, parts, slab, 0, 0, 0);
  }
  private pin(t: Thing, at: P) { const joint = new RevoluteJoint({}, this.ground, t.body, V(at[0], at[1])); this.world.createJoint(joint); this.pins.push({ at, thing: t, joint }); }
  private tie(hook: P, thing: Thing, at: P, length: number) {
    const l = thing.body.getLocalPoint(V(at[0], at[1])), joint = new RopeJoint({ bodyA: this.ground, bodyB: thing.body, maxLength: length, localAnchorA: V(hook[0], hook[1]), localAnchorB: V(l.x, l.y), collideConnected: true });
    this.world.createJoint(joint); this.ropes.push({ hook, thing, local: [l.x, l.y], length, joint, cut: null });
  }
  private local(t: Thing, c: Cut): Cut { const a = t.body.getLocalPoint(V(c[0], c[1])), b = t.body.getLocalPoint(V(c[2], c[3])); return [a.x, a.y, b.x, b.y]; }
  end(r: Rope): P { const p = r.thing.body.getWorldPoint(V(r.local[0], r.local[1])); return [p.x, p.y]; }

  /** What a swipe would go through. */
  reach(c: Cut) { return { slabs: this.things.filter((t) => t.kind === "slab" && !t.gone && touches(t.parts, this.local(t, c))), ropes: this.ropes.filter((r) => r.joint && crosses(longer(c), [...r.hook, ...this.end(r)] as Cut)) }; }
  /** Cuts slabs and ropes. Returns the length and middle of each cut, or nothing if the swipe met only air. */
  cut(c: Cut): { x: number; y: number; hue: number; rope: boolean }[] {
    const { slabs, ropes } = this.reach(c), out: { x: number; y: number; hue: number; rope: boolean }[] = [];
    for (const r of ropes) { const [x, y] = this.end(r); this.world.destroyJoint(r.joint!); r.joint = null; const t = cross(longer(c), [...r.hook, x, y]); r.cut = [r.hook[0] + (x - r.hook[0]) * t, r.hook[1] + (y - r.hook[1]) * t]; r.thing.body.setAwake(true); out.push({ x: r.cut[0], y: r.cut[1], hue: 4, rope: true }); }
    for (const t of slabs) {
      const l = this.local(t, c), pieces = split(t.parts, l).filter((q) => size(q) > 0.02);
      if (pieces.length < 2) continue;
      const p = t.body.getPosition(), a = t.body.getAngle(), v = t.body.getLinearVelocity(), w = t.body.getAngularVelocity(), made = pieces.map((q) => { const n = this.slab(q, t.slab, p.x, p.y, a); n.body.setLinearVelocity(V(v.x, v.y)); n.body.setAngularVelocity(w); return n; });
      const owner = (at: P) => { let best = made[0], d = 1e9; for (const m of made) for (const q of m.parts) { const e = gap(q.p, at); if (e < d) { d = e; best = m; } } return best; };
      for (const r of this.ropes) if (r.thing === t) { const n = owner(r.local); r.thing = n; if (r.joint) { this.world.destroyJoint(r.joint); r.joint = null; const at = this.end(r); this.ropes = this.ropes.filter((q) => q !== r); this.tie(r.hook, n, at, r.length); } }
      for (const q of this.pins.filter((q) => q.thing === t)) { const at = t.body.getLocalPoint(V(q.at[0], q.at[1])), n = owner([at.x, at.y]); this.world.destroyJoint(q.joint); this.pins = this.pins.filter((x) => x !== q); this.pin(n, q.at); }
      this.world.destroyBody(t.body); this.things = this.things.filter((x) => x !== t);
      const m = t.body.getPosition(); out.push({ x: (c[0] + c[2]) / 2 || m.x, y: (c[1] + c[3]) / 2, hue: this.level.slabs[t.slab].hue, rope: false });
    }
    if (out.length) { for (const t of this.things) t.body.setAwake(true); this.age = this.still = this.safe = 0; this.resting = false; }
    return out;
  }

  step() {
    for (const t of this.things) { const p = t.body.getPosition(); t.px = p.x; t.py = p.y; t.pa = t.body.getAngle(); }
    this.world.step(STEP, 10, 6); this.age++;
    let quiet = true;
    for (const t of this.things) {
      if (t.gone) continue;
      const p = t.body.getWorldCenter(), v = t.body.getLinearVelocity();
      if (p.y > H + 3 || p.x < -5 || p.x > W + 5) { t.gone = true; t.body.setActive(false); continue; }
      if (t.body.isAwake() && (v.length() > 0.07 || Math.abs(t.body.getAngularVelocity()) > 0.09)) quiet = false;
      t.home = t.kind === "gem" && this.held(p.x, p.y);
    }
    this.still = quiet ? this.still + 1 : 0; this.safe = this.won ? this.safe + 1 : 0;
    if (this.still > 20 || this.age >= PATIENCE) { this.resting = true; for (const t of this.things) if (!t.gone) { t.body.setLinearVelocity(V(0, 0)); t.body.setAngularVelocity(0); t.body.setAwake(false); const p = t.body.getPosition(); t.px = p.x; t.py = p.y; t.pa = t.body.getAngle(); } }
  }
  private held(x: number, y: number) { const b = this.level.basket; return !!b && Math.abs(x - b[0]) < b[2] / 2 + 0.1 && y < b[1] && y > b[1] - 1.3; }
  run() { this.age = this.still = this.safe = 0; this.resting = false; while (!this.resting && !this.done) this.step(); return this; }
  get won() { return this.level.goal === "basket" ? this.things.every((t) => t.kind !== "gem" || (t.home && !t.gone)) : this.level.goal === "stones" ? this.things.every((t) => t.kind !== "stone" || t.gone) : false; }
  /** Won, and it has stayed that way for a moment. */
  get done() { return this.won && this.safe > (this.level.goal === "stones" ? 2 : 24); }
  /** A crystal has fallen past the basket, or away. */
  get spilt() { return this.things.some((t) => t.kind === "gem" && t.gone); }
}

const gap = (p: P[], [x, y]: P) => { const s = Math.sign(area(p)); let d = -1e9; p.forEach(([a, b], i) => { const [u, v] = p[(i + 1) % p.length], l = Math.hypot(u - a, v - b) || 1; d = Math.max(d, (-s * ((u - a) * (y - b) - (v - b) * (x - a))) / l); }); return d; };
/** Where along b the line a meets it, 0 to 1, or -1. */
function cross(a: Cut, b: Cut) { const dx = a[2] - a[0], dy = a[3] - a[1], ex = b[2] - b[0], ey = b[3] - b[1], k = dx * ey - dy * ex; if (Math.abs(k) < 1e-9) return -1; const t = ((b[0] - a[0]) * ey - (b[1] - a[1]) * ex) / k, u = ((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? u : -1; }
const crosses = (a: Cut, b: Cut) => cross(a, b) >= 0;
/** Swipes are rounded, so a replay from a save is the very same cut. */
export const round = (c: Cut) => c.map((v) => Math.round(v * 100) / 100) as Cut;
export const mirror = (l: Level): Level => ({
  ...l, slabs: l.slabs.map((s) => ({ ...s, parts: s.parts.map((p) => p.map(([x, y]): P => [W - x, y]).reverse()), ...(s.pin ? { pin: [W - s.pin[0], s.pin[1]] as P } : {}) })),
  ropes: l.ropes?.map(([a, b, s, x, y]) => [W - a, b, s, W - x, y]), gems: l.gems?.map(([x, y, r]) => [W - x, y, r]), stones: l.stones?.map(([x, y, w, h]) => [W - x, y, w, h]),
  walls: l.walls?.map(([k, x, y, w, h, t]) => [k, W - x, y, w, h, -t]), saws: l.saws?.map(([x, y, n]) => [W - x, y, n]), basket: l.basket && [W - l.basket[0], l.basket[1], l.basket[2]],
  solution: l.solution.map(([a, b, c, d]) => [W - a, b, W - c, d]),
});

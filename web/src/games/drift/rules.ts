// Rules of Rock Drift. No imports, so check.mjs can play it in Node as it is. The field wraps round at every edge.

export const W = 12, H = 20, SIZE = [0.42, 0.78, 1.25], WORTH = [100, 50, 20];
export interface Rock { x: number; y: number; vx: number; vy: number; size: number; spin: number; a: number; gem: number }
export interface Shot { x: number; y: number; vx: number; vy: number; life: number }
export interface Drop { x: number; y: number; kind: "spread" | "shield"; life: number }
export interface State { seed: number; x: number; y: number; vx: number; vy: number; a: number; rocks: Rock[]; shots: Shot[]; drops: Drop[]; score: number; wave: number; cool: number; safe: number; spread: number; shield: boolean; chain: number; chainT: number; t: number }
export type Event = { type: "split"; x: number; y: number; size: number; gem: number; points: number } | { type: "shot" } | { type: "wave"; n: number } | { type: "drop"; kind: Drop["kind"] } | { type: "saved" } | { type: "lost" };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const wrap = (v: number, m: number) => ((v % m) + m) % m;
/** The shorter way from a to b across a wrapping field. */
export const gap = (a: number, b: number, m: number) => { let d = b - a; if (d > m / 2) d -= m; if (d < -m / 2) d += m; return d; };
export function begin(seed: number): State { const s: State = { seed: seed | 0, x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, rocks: [], shots: [], drops: [], score: 0, wave: 0, cool: 0, safe: 0, spread: 0, shield: false, chain: 0, chainT: 0, t: 0 }; next(s); return s; }
/** Big rocks drift in from the edges, more and faster each wave. */
function next(s: State) {
  s.wave++; s.safe = 2;
  const n = Math.min(9, 1 + s.wave), v = 0.9 + Math.min(2.4, s.wave * 0.17);
  for (let i = 0; i < n; i++) { const side = rnd(s) < 0.5, x = side ? 0 : rnd(s) * W, y = side ? rnd(s) * H : 0, a = rnd(s) * Math.PI * 2; s.rocks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 2, spin: (rnd(s) - 0.5) * 2, a: 0, gem: Math.floor(rnd(s) * 7) }); }
}
/** finger: where the player is holding, or null. Near the ship it only turns; further off it also pushes. */
export function step(s: State, dt: number, finger: [number, number] | null, ev: Event[]) {
  s.t += dt; s.safe = Math.max(0, s.safe - dt); s.spread = Math.max(0, s.spread - dt); s.chainT = Math.max(0, s.chainT - dt); if (!s.chainT) s.chain = 0;
  if (finger) {
    const dx = gap(s.x, finger[0], W), dy = gap(s.y, finger[1], H), d = Math.hypot(dx, dy);
    if (d > 0.2) s.a = Math.atan2(dy, dx);
    if (d > 1.6) { const k = Math.min(1, (d - 1.6) / 3) * 15; s.vx += (dx / d) * k * dt; s.vy += (dy / d) * k * dt; }
  }
  const drag = Math.pow(0.55, dt); s.vx *= drag; s.vy *= drag;
  const sp = Math.hypot(s.vx, s.vy); if (sp > 9) { s.vx *= 9 / sp; s.vy *= 9 / sp; }
  s.x = wrap(s.x + s.vx * dt, W); s.y = wrap(s.y + s.vy * dt, H);
  // The guns never stop.
  s.cool -= dt;
  if (s.cool <= 0) { s.cool = 0.2; for (const off of s.spread ? [-0.18, 0, 0.18] : [0]) s.shots.push({ x: s.x, y: s.y, vx: Math.cos(s.a + off) * 17 + s.vx, vy: Math.sin(s.a + off) * 17 + s.vy, life: 0.62 }); ev.push({ type: "shot" }); }
  for (const b of s.shots) { b.x = wrap(b.x + b.vx * dt, W); b.y = wrap(b.y + b.vy * dt, H); b.life -= dt; }
  for (const r of s.rocks) { r.x = wrap(r.x + r.vx * dt, W); r.y = wrap(r.y + r.vy * dt, H); r.a += r.spin * dt; }
  for (const d of s.drops) d.life -= dt;
  const born: Rock[] = [];
  for (const b of s.shots) {
    if (b.life <= 0) continue;
    const r = s.rocks.find((q) => q.size >= 0 && Math.hypot(gap(q.x, b.x, W), gap(q.y, b.y, H)) < SIZE[q.size]);
    if (!r) continue;
    b.life = 0; s.chain++; s.chainT = 1.2;
    const points = WORTH[r.size] * Math.min(4, 1 + Math.floor(s.chain / 5)); s.score += points; ev.push({ type: "split", x: r.x, y: r.y, size: r.size, gem: r.gem, points });
    if (r.size > 0) for (const k of [-1, 1]) { const a = Math.atan2(r.vy, r.vx) + k * (0.5 + rnd(s) * 0.5), v = Math.hypot(r.vx, r.vy) * (1.25 + rnd(s) * 0.3); born.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: r.size - 1, spin: r.spin * 1.5, a: r.a, gem: r.gem }); }
    else if (rnd(s) < 0.08) s.drops.push({ x: r.x, y: r.y, kind: rnd(s) < 0.5 ? "spread" : "shield", life: 7 });
    r.size = -1;
  }
  s.rocks = [...s.rocks.filter((r) => r.size >= 0), ...born]; s.shots = s.shots.filter((b) => b.life > 0);
  for (const d of s.drops) if (d.life > 0 && Math.hypot(gap(s.x, d.x, W), gap(s.y, d.y, H)) < 0.8) { d.life = 0; if (d.kind === "spread") s.spread = 9; else s.shield = true; ev.push({ type: "drop", kind: d.kind }); }
  s.drops = s.drops.filter((d) => d.life > 0);
  if (!s.safe) for (const r of s.rocks) if (Math.hypot(gap(r.x, s.x, W), gap(r.y, s.y, H)) < SIZE[r.size] + 0.2) {
    if (s.shield) { s.shield = false; s.safe = 1.5; r.vx = -r.vx; r.vy = -r.vy; ev.push({ type: "saved" }); break; }
    ev.push({ type: "lost" }); return;
  }
  if (!s.rocks.length) { s.score += 250 * s.wave; ev.push({ type: "wave", n: s.wave }); next(s); }
}
/** A careful pilot: turns to the nearest rock and shoots; pushes away from anything close. */
export function pilot(s: State): [number, number] {
  let near: Rock | null = null, nd = 1e9;
  for (const r of s.rocks) { const d = Math.hypot(gap(s.x, r.x, W), gap(s.y, r.y, H)) - SIZE[r.size]; if (d < nd) { nd = d; near = r; } }
  if (!near) return [s.x, s.y - 1];
  const dx = gap(s.x, near.x, W), dy = gap(s.y, near.y, H), d = Math.hypot(dx, dy) || 1;
  if (nd < 2.2) return [s.x - (dx / d) * 4, s.y - (dy / d) * 4];
  return [s.x + (dx / d) * 1.2, s.y + (dy / d) * 1.2];
}
/** Clear space round the ship and a moment of safety. */
export function rescue(s: State) { s.rocks = s.rocks.filter((r) => Math.hypot(gap(r.x, s.x, W), gap(r.y, s.y, H)) > 4); if (!s.rocks.length) next(s); s.safe = 2.5; s.vx = s.vy = 0; }
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.seed, s.x, s.y, s.vx, s.vy, s.a, s.score, s.wave].every(n) && Array.isArray(s.rocks) && s.rocks.length < 300 && Array.isArray(s.shots) && Array.isArray(s.drops);

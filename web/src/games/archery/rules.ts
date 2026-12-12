// Rules of Gem Archery. No imports, so check.mjs can play it in Node as it is. y grows downwards.

export const W = 12, H = 20, G = 9.8, BOW: [number, number] = [1.6, 16.5], MAXPULL = 2.6, SPEED = 14, RINGS = 5;
export interface Target { x: number; y: number; r: number; move: number; phase: number }
export interface Arrow { x: number; y: number; vx: number; vy: number; flying: boolean; ring: number }
export interface State { seed: number; target: Target; wind: number; score: number; hearts: number; streak: number; shots: number; arrows: Arrow[]; t: number }
export type Event = { type: "hit"; ring: number; points: number; x: number; y: number; streak: number } | { type: "miss" } | { type: "lost" };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** Further, smaller, moving targets and stronger wind as the score climbs. */
function place(s: State) {
  const k = Math.min(1, s.shots / 40);
  s.target = { x: 6 + rnd(s) * (2.5 + 2.5 * k), y: 8 + rnd(s) * (4 + 3 * k), r: 1.25 - 0.45 * k, move: s.shots > 6 && rnd(s) < 0.3 + 0.5 * k ? 0.6 + rnd(s) * 1.6 * k : 0, phase: rnd(s) * 6.3 };
  s.wind = s.shots > 10 ? (rnd(s) - 0.5) * 3 * k : 0;
}
export function begin(seed: number): State { const s: State = { seed: seed | 0, target: { x: 8, y: 10, r: 1.2, move: 0, phase: 0 }, wind: 0, score: 0, hearts: 3, streak: 0, shots: 0, arrows: [], t: 0 }; place(s); return s; }
export const targetY = (s: State) => s.target.y + Math.sin(s.t * 1.6 + s.target.phase) * s.target.move;
/** Pulling back by (dx, dy) from the bow shoots the other way; the further the pull, the faster. */
export function loose(s: State, dx: number, dy: number) {
  const d = Math.min(MAXPULL, Math.hypot(dx, dy)); if (d < 0.3) return false;
  const a = Math.atan2(-dy, -dx), v = SPEED * (d / MAXPULL) + 2;
  s.arrows.push({ x: BOW[0], y: BOW[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, flying: true, ring: -1 }); s.shots++; return true;
}
export function step(s: State, dt: number, ev: Event[]) {
  s.t += dt;
  for (const a of s.arrows) {
    if (!a.flying) continue;
    a.vy += G * dt; a.vx += s.wind * dt; const px = a.x; a.x += a.vx * dt; a.y += a.vy * dt;
    const tx = s.target.x;
    if (px < tx && a.x >= tx) {
      const off = Math.abs(a.y - targetY(s)) / s.target.r;
      if (off <= 1) {
        a.flying = false; a.x = tx; a.ring = Math.min(RINGS - 1, Math.floor(off * RINGS)); a.y -= 0;
        const points = [10, 8, 6, 4, 2][a.ring] * (1 + Math.floor(s.streak / 3));
        s.streak = a.ring === 0 ? s.streak + 1 : 0; s.score += points;
        ev.push({ type: "hit", ring: a.ring, points, x: a.x, y: a.y, streak: s.streak });
        place(s); s.arrows = s.arrows.filter((q) => q === a);
        continue;
      }
    }
    if (a.y > H + 1 || a.x > W + 1 || a.x < -1) { a.flying = false; a.ring = -2; s.hearts--; s.streak = 0; ev.push({ type: "miss" }); if (s.hearts <= 0) ev.push({ type: "lost" }); }
  }
  s.arrows = s.arrows.filter((a) => a.flying || a.ring >= 0 || false).slice(-4);
}
/** The pull a careful archer would use: tries angles at full draw until the arrow would cross the target's middle. */
export function aim(s: State): [number, number] {
  let best: [number, number] = [-MAXPULL, MAXPULL * 0.4], err = 1e9;
  for (let k = 0; k < 600; k++) {
    const a = -1.45 + (Math.floor(k / 5) / 120) * 1.4, pull = MAXPULL * (0.7 + (k % 5) * 0.075), v = SPEED * (pull / MAXPULL) + 2;
    let x = BOW[0], y = BOW[1], vx = Math.cos(a) * v, vy = Math.sin(a) * v, t = 0;
    while (x < s.target.x && t < 4 && y < H + 1) { vy += G / 120; vx += s.wind / 120; x += vx / 120; y += vy / 120; t += 1 / 120; }
    const e = Math.abs(y - (s.target.y + Math.sin((s.t + t) * 1.6 + s.target.phase) * s.target.move));
    if (x >= s.target.x && e < err) { err = e; best = [-Math.cos(a) * pull, -Math.sin(a) * pull]; }
  }
  return best;
}
export const rescue = (s: State) => { s.hearts = 2; s.arrows = []; };
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.seed, s.wind, s.score, s.hearts, s.streak, s.shots, s.t].every(n) && s.hearts > 0 && s.target && [s.target.x, s.target.y, s.target.r].every(n) && Array.isArray(s.arrows);

// Duel Pack: rules for the sumo round, the only one with physics, and the computer's timing. No imports.
// The ring is a circle of radius RING around (0, 0); each player is a disc that chases a target point.

export const RING = 3, DISC = 0.55;
export interface Body { x: number; y: number; vx: number; vy: number }
export interface Sumo { a: Body; b: Body; t: number }
/** The ring shrinks after six seconds, so every bout ends. */
export const ringAt = (t: number) => Math.max(0.4, RING - Math.max(0, t - 6) * 0.18);
export const sumoBegin = (): Sumo => ({ a: { x: 0, y: 1.4, vx: 0, vy: 0 }, b: { x: 0, y: -1.4, vx: 0, vy: 0 }, t: 0 });
/** Each disc is pulled toward its player's finger; they bump; whoever leaves the ring first loses. Returns 0 or 1 for the loser, or -1. */
export function sumoStep(s: Sumo, dt: number, ta: [number, number] | null, tb: [number, number] | null, fa = 1, fb = 1): number {
  s.t += dt;
  for (const [d, t, k] of [[s.a, ta, fa], [s.b, tb, fb]] as const) {
    if (t) { const dx = t[0] - d.x, dy = t[1] - d.y, len = Math.hypot(dx, dy) || 1, f = Math.min(1, len) * 14 * k; d.vx += (dx / len) * f * dt; d.vy += (dy / len) * f * dt; }
    d.vx *= 1 - 1.6 * dt; d.vy *= 1 - 1.6 * dt; const sp = Math.hypot(d.vx, d.vy); if (sp > 5) { d.vx *= 5 / sp; d.vy *= 5 / sp; }
    d.x += d.vx * dt; d.y += d.vy * dt;
  }
  const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, d = Math.hypot(dx, dy);
  if (d < DISC * 2 && d > 0) {
    const nx = dx / d, ny = dy / d, rel = (s.a.vx - s.b.vx) * nx + (s.a.vy - s.b.vy) * ny;
    if (rel > 0) { const k = rel * 1.05; s.a.vx -= nx * k; s.a.vy -= ny * k; s.b.vx += nx * k; s.b.vy += ny * k; }
    const push = (DISC * 2 - d) / 2; s.a.x -= nx * push; s.a.y -= ny * push; s.b.x += nx * push; s.b.y += ny * push;
  }
  const R = ringAt(s.t), outA = Math.hypot(s.a.x, s.a.y) > R, outB = Math.hypot(s.b.x, s.b.y) > R;
  return outA && !outB ? 0 : outB && !outA ? 1 : outA && outB ? (Math.hypot(s.a.x, s.a.y) > Math.hypot(s.b.x, s.b.y) ? 0 : 1) : -1;
}
/** Where a computer sumo aims: straight through the other disc. Strength comes from the force passed to sumoStep. */
export function sumoAim(_s: Sumo, me: Body, them: Body): [number, number] {
    const dx = them.x - me.x, dy = them.y - me.y, d = Math.hypot(dx, dy) || 1;
  return [them.x + (dx / d) * 1.2, them.y + (dy / d) * 1.2];
}
export const GAMES = ["draw", "race", "snap", "sumo", "count"] as const;
export type Game = (typeof GAMES)[number];
/** The computer's reaction time and tapping speed. */
export const cpu = (hard: boolean) => ({ react: hard ? 0.3 : 0.48, jitter: hard ? 0.06 : 0.14, taps: hard ? 8.2 : 6.2, count: hard ? 1.8 : 2.8, right: hard ? 0.92 : 0.8, force: hard ? 1 : 0.85 });

// Darts: score at least the target with nine darts. The aim drifts; it steadies for a moment after you touch, then tires. No imports.
// The board has radius 1, with the usual numbers, doubles, trebles and bull.

export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5], DARTS = 9;
export function score(x: number, y: number): { points: number; label: string } {
  const d = Math.hypot(x, y);
  if (d <= 0.037) return { points: 50, label: "Bull!" };
  if (d <= 0.094) return { points: 25, label: "25" };
  if (d > 1) return { points: 0, label: "Miss" };
  const a = (Math.atan2(x, -y) * 180) / Math.PI, seg = ORDER[Math.floor((((a + 9) % 360) + 360) % 360 / 18)];
  if (d >= 0.582 && d <= 0.629) return { points: seg * 3, label: `Treble ${seg}` };
  if (d >= 0.953) return { points: seg * 2, label: `Double ${seg}` };
  return { points: seg, label: `${seg}` };
}
/** How far the aim wanders at this level, and the score needed from nine darts. */
export function plan(n: number) { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return { sway: Math.min(0.26, 0.12 + e * 0.0028), target: Math.min(235, 95 + Math.round(e * 4.2)) }; }
/** The drift: a smooth wander, wider when tired. held is seconds since the touch began. */
export function wobble(t: number, held: number, sway: number, seed: number): [number, number] {
  const k = held < 0.7 ? 1 - 0.65 * (held / 0.7) : 0.35 + (held - 0.7) * 0.9, a = sway * Math.min(2.2, k);
  const p = seed % 1000;
  return [a * (Math.sin(t * 1.9 + p) * 0.6 + Math.sin(t * 3.7 + p * 2) * 0.4), a * (Math.sin(t * 2.3 + p * 3) * 0.6 + Math.sin(t * 4.1 + p) * 0.4)];
}
export interface Dart { x: number; y: number; points: number }
export interface State { seed: number; darts: Dart[]; total: number }
export const begin = (seed: number): State => ({ seed: seed | 0, darts: [], total: 0 });
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** A dart lands near the aim, with a little scatter. */
export function throwAt(s: State, x: number, y: number): Dart {
  const a = rnd(s) * Math.PI * 2, d = Math.sqrt(rnd(s)) * 0.025, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, { points } = score(px, py);
  const dart = { x: px, y: py, points }; s.darts.push(dart); s.total += points; return dart;
}
export const ok = (s: any): s is State => !!s && Number.isFinite(s.seed) && Number.isFinite(s.total) && Array.isArray(s.darts) && s.darts.length < DARTS + (Number.isInteger(s.extra) ? s.extra : 0) && s.darts.every((d: any) => [d.x, d.y, d.points].every(Number.isFinite));
/** Where a sensible player aims: treble 20 when they need a lot, the bull when steady. */
export const T20: [number, number] = [0, -0.605];

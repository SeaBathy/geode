// Balloon Rise: the balloon floats up on its own; drag the shield to push the crystals out of its way. No imports. y grows downwards.

export const W = 9, H = 16, BX = W / 2, BY = 11.5, BR = 0.55, SR = 0.62;
export interface Orb { x: number; y: number; vx: number; vy: number; r: number; g: number; fall: boolean }
export interface State { seed: number; t: number; h: number; sx: number; sy: number; svx: number; svy: number; orbs: Orb[]; next: number; popped: boolean; gems: number; lives: number; safe: number }
export type Event = { type: "push"; x: number; y: number; hard: number } | { type: "pop" } | { type: "wave"; n: number } | { type: "lost" };
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const begin = (seed: number): State => ({ seed: seed | 0, t: 0, h: 0, sx: BX, sy: BY - 2.2, svx: 0, svy: 0, orbs: [], next: 6, popped: false, gems: 0, lives: 1, safe: 0 });
/** How fast the world slides down: the balloon climbs faster as it goes. */
export const climb = (s: State) => Math.min(3.2, 1.2 + s.h / 300);
/** Patterns of crystals waiting above the screen. */
function pattern(s: State) {
  const k = Math.min(1, s.h / 500), q = rnd(s), top = -1.5, add = (x: number, y: number, r: number, fall = false) => s.orbs.push({ x, y, vx: 0, vy: 0, r, g: Math.floor(rnd(s) * 6), fall });
  if (q < 0.2) { const n = 3 + Math.floor(k * 4); for (let i = 0; i < n; i++) add(0.8 + (i / (n - 1)) * (W - 1.6), top, 0.4); }
  else if (q < 0.4) { const m = k < 0.3 ? 2 : 3; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) add(BX - 1 + i * (3 / m), top - j, 0.42); }
  else if (q < 0.55) { const n = 3 + Math.floor(k * 8); for (let i = 0; i < n; i++) add(0.6 + rnd(s) * (W - 1.2), top - rnd(s) * 3, 0.25 + rnd(s) * 0.2, true); }
  else if (q < 0.72) { add(BX + (rnd(s) - 0.5) * 2, top, 0.9 + k * 0.4); }
  else if (q < 0.86) { for (let i = 0; i < 6; i++) add(BX + Math.cos(i) * 1.6, top - 1.6 + Math.sin(i) * 1.6, 0.35); }
  else { const side = rnd(s) < 0.5 ? 1 : W - 1; for (let i = 0; i < 6; i++) add(side + (side < BX ? i * 0.75 : -i * 0.75), top - i * 0.6, 0.35); }
  s.next = 4.5 + rnd(s) * 1.5 - k * 2.2;
}
export function step(s: State, dt: number, ev: Event[], fx?: number, fy?: number) {
  if (s.popped) return;
  s.t += dt; s.safe = Math.max(0, s.safe - dt); const v = climb(s); s.h += v * dt;
  s.next -= v * dt; if (s.next <= 0) pattern(s);
  // The shield chases the finger quickly, and carries its speed into whatever it hits.
  if (fx !== undefined && fy !== undefined) { const nx = Math.max(SR, Math.min(W - SR, fx)), ny = Math.max(2, Math.min(H - SR, fy)), sp = 40 * dt, dx = nx - s.sx, dy = ny - s.sy, d = Math.hypot(dx, dy); const mx = d > sp ? (dx / d) * sp : dx, my = d > sp ? (dy / d) * sp : dy; s.svx = mx / dt; s.svy = my / dt; s.sx += mx; s.sy += my; } else { s.svx = 0; s.svy = 0; }
  for (const o of s.orbs) {
    o.y += v * dt; if (o.fall) o.vy += 4 * dt;
    o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= 1 - 1.2 * dt; o.vy *= 1 - 1.2 * dt;
    if (o.x < o.r) { o.x = o.r; o.vx = Math.abs(o.vx) * 0.6; } if (o.x > W - o.r) { o.x = W - o.r; o.vx = -Math.abs(o.vx) * 0.6; }
    // Shield.
    const dx = o.x - s.sx, dy = o.y - s.sy, d = Math.hypot(dx, dy), min = o.r + SR;
    if (d < min && d > 0) { const nx = dx / d, ny = dy / d; o.x = s.sx + nx * min; o.y = s.sy + ny * min; const rel = (s.svx - o.vx) * nx + (s.svy - o.vy) * ny; const push = Math.max(rel, 2) * 1.2; o.vx += nx * push; o.vy += ny * push; if (push > 3) ev.push({ type: "push", x: o.x, y: o.y, hard: push }); }
  }
  for (let i = 0; i < s.orbs.length; i++) for (let j = i + 1; j < s.orbs.length; j++) {
    const a = s.orbs[i], b = s.orbs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
    if (d >= min || d === 0) continue; const nx = dx / d, ny = dy / d, ma = a.r * a.r, mb = b.r * b.r, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (rel > 0) { const imp = (1.6 * rel) / (1 / ma + 1 / mb); a.vx -= (imp / ma) * nx; a.vy -= (imp / ma) * ny; b.vx += (imp / mb) * nx; b.vy += (imp / mb) * ny; }
    const p = (min - d) / 2; a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p;
  }
  if (s.safe <= 0) for (const o of s.orbs) if (Math.hypot(o.x - BX, o.y - BY) < o.r + BR * 0.85) { s.lives--; ev.push({ type: "pop" }); if (s.lives <= 0) { s.popped = true; ev.push({ type: "lost" }); } else { s.safe = 2; s.orbs = s.orbs.filter((q) => q.y < BY - 4); } break; }
  s.orbs = s.orbs.filter((o) => o.y < H + 2 && o.y > -12);
}
/** A careful guard: puts the shield between the balloon and the closest crystal coming for it. */
export function pilot(s: State): [number, number] {
  let best: Orb | null = null, when = 1e9;
  for (const o of s.orbs) { if (o.y > BY + 0.5) continue; const lateral = Math.abs(o.x - BX) - o.r - BR - 0.3; if (lateral > 1.2 && Math.abs(o.vx) < 1) continue; const dist = BY - o.y; if (dist < when) { when = dist; best = o; } }
  if (!best) return [BX, BY - 3];
  // Get to the side of it nearest the balloon's centre line and push it away.
  const side = best.x < BX ? -1 : 1, tx = best.x - side * 0.1 + (Math.abs(best.x - BX) < 0.3 ? 0.4 : 0), ty = best.y + best.r + SR * 0.9;
  return [tx - side * 0.2, Math.min(ty, BY - BR - SR - 0.1)];
}
export const rescue = (s: State) => { s.popped = false; s.lives = 1; s.safe = 2.5; s.orbs = s.orbs.filter((o) => o.y < BY - 5); };
export const score = (s: State) => Math.floor(s.h) + s.gems * 10;
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.seed, s.t, s.h, s.sx, s.sy, s.next, s.gems, s.lives, s.safe].every(n) && !s.popped && Array.isArray(s.orbs) && s.orbs.every((o: any) => [o.x, o.y, o.vx, o.vy, o.r].every(n));

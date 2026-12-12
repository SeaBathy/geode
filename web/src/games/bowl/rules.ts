// Crystal Bowl: ten-pin bowling, seen from above. Swipe up to roll; curve the swipe to hook the ball. No imports.
// The lane is 1 wide (x from -0.5 to 0.5) and the pins stand near y = 0; the ball starts at y = LANE and rolls toward 0.

export const LANE = 6, BALL = 0.105, PIN = 0.06, GUTTER = 0.5, SPOTS: [number, number][] = [];
for (let row = 0; row < 4; row++) for (let k = 0; k <= row; k++) SPOTS.push([(k - row / 2) * 0.305, -row * 0.264]);
export interface Body { x: number; y: number; vx: number; vy: number; down: boolean; gone: boolean }
export interface Roll { ball: Body; spin: number; pins: Body[]; t: number; gutter: boolean }
/** Frames: each a list of pins knocked down per ball. */
export interface State { seed: number; frames: number[][]; standing: boolean[]; }
export const begin = (seed: number): State => ({ seed: seed | 0, frames: [[]], standing: Array(10).fill(true) });
export function launch(s: State, x: number, angle: number, speed: number, spin: number): Roll {
  return { ball: { x: Math.max(-0.45, Math.min(0.45, x)), y: LANE, vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed, down: false, gone: false }, spin, pins: SPOTS.map(([px, py], i) => ({ x: px, y: py, vx: 0, vy: 0, down: !s.standing[i], gone: !s.standing[i] })), t: 0, gutter: false };
}
/** One small step of the roll. Returns true while anything is still moving. */
export function step(R: Roll, dt: number): boolean {
  R.t += dt; const b = R.ball;
  if (!b.gone) {
    if (!R.gutter) { b.vx += R.spin * dt * (b.y > 1.5 ? 1 : 0.3); }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (!R.gutter && Math.abs(b.x) > GUTTER - BALL * 0.3) { R.gutter = true; b.vx = 0; b.x = Math.sign(b.x) * (GUTTER + 0.04); }
    if (b.y < -1.4) b.gone = true;
  }
  const all = [b, ...R.pins], mass = (i: number) => (i === 0 ? 7 : 1.5), rad = (i: number) => (i === 0 ? BALL : PIN);
  for (let i = 1; i < all.length; i++) { const p = all[i]; if (p.gone) continue; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt; if (Math.abs(p.x) > GUTTER + 0.02 || p.y < -1.3) { p.gone = true; p.down = true; } }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], c = all[j]; if (a.gone || c.gone || (i === 0 && R.gutter)) continue;
    const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), min = rad(i) + rad(j);
    if (d >= min || d === 0) continue;
    const nx = dx / d, ny = dy / d, rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
    if (rel > 0) { const imp = (1.85 * rel) / (1 / mass(i) + 1 / mass(j)); a.vx -= (imp / mass(i)) * nx; a.vy -= (imp / mass(i)) * ny; c.vx += (imp / mass(j)) * nx; c.vy += (imp / mass(j)) * ny; }
    const push = (min - d) / 2; a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
    if (i > 0) a.down = true; c.down = true;
  }
  const moving = !b.gone || R.pins.some((p) => !p.gone && Math.hypot(p.vx, p.vy) > 0.05);
  return moving && R.t < 6;
}
/** Plays a roll to the end and records it. Returns the pins knocked down by this ball. */
export function finish(s: State, R: Roll): number {
  const before = s.standing.filter(Boolean).length;
  s.standing = R.pins.map((p, i) => s.standing[i] && !p.down);
  const n = before - s.standing.filter(Boolean).length, f = s.frames[s.frames.length - 1], tenth = s.frames.length === 10;
  f.push(n);
  const full = !s.standing.some(Boolean);
  if (!tenth) { if (full || f.length === 2) { if (s.frames.length < 10 || !over(s)) s.frames.push([]); s.standing = Array(10).fill(true); } }
  else if (full && f.length < 3) s.standing = Array(10).fill(true);
  return n;
}
export function over(s: State) { if (s.frames.length < 10) return false; const f = s.frames[9]; return f.length === 3 || (f.length === 2 && f[0] + f[1] < 10); }
/** Running totals for each frame, with strike and spare bonuses where the next balls are known. */
export function totals(s: State): (number | null)[] {
  const balls = s.frames.flat(), out: (number | null)[] = []; let i = 0, sum = 0;
  for (let k = 0; k < s.frames.length && k < 10; k++) {
    const f = s.frames[k]; if (!f.length) { out.push(null); continue; }
    if (k === 9) { sum += f.reduce((a, b) => a + b, 0); out.push(over(s) ? sum : null); break; }
    if (f[0] === 10) { const nx = balls.slice(i + 1, i + 3); if (nx.length < 2) { out.push(null); i += 1; continue; } sum += 10 + nx[0] + nx[1]; i += 1; }
    else if (f.length === 2 && f[0] + f[1] === 10) { const nx = balls[i + 2]; if (nx === undefined) { out.push(null); i += 2; continue; } sum += 10 + nx; i += 2; }
    else if (f.length === 2) { sum += f[0] + f[1]; i += 2; } else { out.push(null); i += f.length; continue; }
    out.push(sum);
  }
  return out;
}
export const total = (s: State) => { const t = totals(s).filter((v) => v !== null) as number[]; return t.length ? t[t.length - 1] : 0; };
export const mark = (n: number, f: number[], i: number) => (i > 0 && f[i - 1] + n === 10 && f[i - 1] !== 10 ? "/" : n === 10 ? "X" : n === 0 ? "–" : `${n}`);
/** A good roll at the standing pins: from the right, angled into the pocket, with a little hook. */
export function aim(s: State): [number, number, number, number] {
  const up = SPOTS.map((p, i) => (s.standing[i] ? p : null)).filter(Boolean) as [number, number][];
  if (!up.length) return [0.15, -0.02, 7.5, -0.18];
  const cx = up.reduce((a, p) => a + p[0], 0) / up.length + (s.standing[0] ? 0.07 : 0);
  const x0 = Math.max(-0.35, Math.min(0.35, cx + 0.15)), angle = Math.atan2(x0 - cx - 0.07, LANE) * 0.6;
  return [x0, -angle, 7.5, -0.18];
}
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && num(s.seed) && Array.isArray(s.frames) && s.frames.length >= 1 && s.frames.length <= 10 && s.frames.every((f: any) => Array.isArray(f) && f.every((n: any) => Number.isInteger(n) && n >= 0 && n <= 10)) && Array.isArray(s.standing) && s.standing.length === 10 && !over(s);

// Rules of Air Puck. No imports. y grows downwards: the computer defends the top goal, you the bottom one.

export const W = 12, H = 20, PUCK = 0.42, MALLET = 0.74, GOAL = 5.4, WIN = 5, TOP_SPEED = 24;
export interface Body { x: number; y: number; vx: number; vy: number }
export interface State { puck: Body; me: Body; it: Body; mine: number; theirs: number; serve: number; wait: number }
export type Event = { type: "hit"; who: number; speed: number } | { type: "wall"; speed: number } | { type: "goal"; mine: boolean } | { type: "over"; won: boolean };
export type Skill = "easy" | "medium" | "hard";

export function begin(serve = 1): State { const s: State = { puck: { x: W / 2, y: H / 2, vx: 0, vy: 0 }, me: { x: W / 2, y: H - 2.5, vx: 0, vy: 0 }, it: { x: W / 2, y: 2.5, vx: 0, vy: 0 }, mine: 0, theirs: 0, serve, wait: 1 }; place(s); return s; }
/** The puck waits in the half of whoever was scored on. */
export function place(s: State) { s.puck = { x: W / 2, y: s.serve > 0 ? H * 0.62 : H * 0.38, vx: 0, vy: 0 }; s.wait = 0.8; }
/** Moves a mallet towards a point, no faster than `most`, and keeps it in its own half. */
export function steer(m: Body, x: number, y: number, top: boolean, most: number, dt: number) {
  const lo = top ? MALLET : H / 2 + MALLET * 0.6, hi = top ? H / 2 - MALLET * 0.6 : H - MALLET;
  x = Math.min(W - MALLET, Math.max(MALLET, x)); y = Math.min(hi, Math.max(lo, y));
  let dx = x - m.x, dy = y - m.y; const d = Math.hypot(dx, dy), step = most * dt;
  if (d > step) { dx = (dx / d) * step; dy = (dy / d) * step; }
  m.vx = dx / dt; m.vy = dy / dt; m.x += dx; m.y += dy;
}
/** Where the computer wants its mallet: in front of its goal, or at the puck when it can strike it downwards. */
export function brain(s: State, skill: Skill): [number, number, number] {
  const p = s.puck, speed = skill === "easy" ? 4.5 : skill === "medium" ? 7 : 10.5, guard: [number, number] = [W / 2 + (p.x - W / 2) * (skill === "hard" ? 0.45 : skill === "medium" ? 0.25 : 0.1), skill === "hard" ? 1.9 : 2.6];
  if (p.y < H / 2 + 0.5 && (p.vy < 3 || skill === "hard")) {
    // Come at it from above, so the hit sends it towards your goal.
    const aim = W / 2 + (skill === "easy" ? 0 : Math.sign(W / 2 - p.x) * 1.2), dx = aim - p.x, dy = H - p.y, d = Math.hypot(dx, dy);
    // Behind it first, then straight through it.
    const behind = Math.hypot(s.it.x - (p.x - (dx / d) * (MALLET + PUCK)), s.it.y - (p.y - (dy / d) * (MALLET + PUCK))) < 0.5 || s.it.y < p.y - MALLET * 0.6;
    return behind ? [p.x + (dx / d) * 1.2, p.y + (dy / d) * 1.2, speed] : [p.x - (dx / d) * (MALLET + PUCK) * 1.1, p.y - (dy / d) * (MALLET + PUCK) * 1.1, speed];
  }
  return [guard[0], guard[1], speed * 0.8];
}
function bounce(p: Body, m: Body, ev: Event[], who: number) {
  const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), need = PUCK + MALLET;
  if (d >= need || d === 0) return;
  const nx = dx / d, ny = dy / d; p.x = m.x + nx * need; p.y = m.y + ny * need;
  const rel = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny;
  if (rel < 0) { p.vx -= 1.9 * rel * nx; p.vy -= 1.9 * rel * ny; }
  // A hit is never perfectly square: a little spin keeps rallies from repeating.
  p.vx += m.vx * 0.5 + (Math.random() - 0.5) * 2.6; p.vy += m.vy * 0.5;
  const sp = Math.hypot(p.vx, p.vy); if (sp > TOP_SPEED) { p.vx *= TOP_SPEED / sp; p.vy *= TOP_SPEED / sp; }
  ev.push({ type: "hit", who, speed: Math.hypot(p.vx, p.vy) });
}
/** them: a second player's finger in the top half, or undefined to let the computer play. */
export function step(s: State, dt: number, me: [number, number] | null, skill: Skill, ev: Event[], them?: [number, number] | null) {
  if (s.wait > 0) s.wait -= dt;
  if (them !== undefined) { if (them) steer(s.it, them[0], them[1], true, 40, dt); else { s.it.vx = 0; s.it.vy = 0; } }
  else { const [tx, ty, sp] = brain(s, skill); steer(s.it, tx, ty, true, s.wait > 0 ? 4 : sp, dt); }
  if (me) steer(s.me, me[0], me[1], false, 40, dt); else { s.me.vx = 0; s.me.vy = 0; }
  const p = s.puck;
  for (let k = 0; k < 4; k++) {
    const h = dt / 4; p.x += p.vx * h; p.y += p.vy * h;
    if (p.x < PUCK) { p.x = PUCK; p.vx = Math.abs(p.vx) * 0.9; ev.push({ type: "wall", speed: Math.abs(p.vx) }); }
    if (p.x > W - PUCK) { p.x = W - PUCK; p.vx = -Math.abs(p.vx) * 0.9; ev.push({ type: "wall", speed: Math.abs(p.vx) }); }
    const inGoal = Math.abs(p.x - W / 2) < GOAL / 2;
    if (p.y < PUCK && !inGoal) { p.y = PUCK; p.vy = Math.abs(p.vy) * 0.9; ev.push({ type: "wall", speed: Math.abs(p.vy) }); }
    if (p.y > H - PUCK && !inGoal) { p.y = H - PUCK; p.vy = -Math.abs(p.vy) * 0.9; ev.push({ type: "wall", speed: Math.abs(p.vy) }); }
    if (p.y < -PUCK || p.y > H + PUCK) {
      const mine = p.y < 0; if (mine) s.mine++; else s.theirs++; s.serve = mine ? -1 : 1;
      ev.push({ type: "goal", mine }); if (s.mine >= WIN || s.theirs >= WIN) ev.push({ type: "over", won: s.mine >= WIN }); else place(s); return;
    }
    bounce(p, s.me, ev, 1); bounce(p, s.it, ev, -1);
  }
  const f = Math.pow(0.993, dt * 60); p.vx *= f; p.vy *= f;
  // A puck that sits still in the computer's half is pushed along, so a game never stalls.
  if (Math.hypot(p.vx, p.vy) < 0.4 && s.wait <= 0) p.vy += (p.y < H / 2 ? 0.6 : -0.6) * dt * (Math.abs(p.y - H / 2) < 1 ? 3 : 1);
}
/** Where a careful player keeps a finger: behind the puck when it is close, else guarding the goal. */
export function guide(s: State): [number, number] {
  const p = s.puck;
  if (p.y > H / 2 - 1 && (p.vy > -4 || p.y > H * 0.75)) {
    const dx = W / 2 + (p.x < W / 2 ? 1.6 : -1.6) - p.x, dy = -p.y, d = Math.hypot(dx, dy) || 1, bx = p.x - (dx / d) * (MALLET + PUCK) * 1.1, by = p.y - (dy / d) * (MALLET + PUCK) * 1.1;
    // Get below the puck, then drive through it towards their goal.
    return s.me.y > p.y + MALLET * 0.6 || Math.hypot(s.me.x - bx, s.me.y - by) < 0.5 ? [p.x + (dx / d) * 1.5, p.y + (dy / d) * 1.5] : [bx, by];
  }
  return [W / 2 + (p.x - W / 2) * 0.35, H - 2];
}
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.mine, s.theirs].every((v) => Number.isInteger(v) && v >= 0 && v < WIN) && (s.serve === 1 || s.serve === -1) && n(s.wait) && ["puck", "me", "it"].every((k) => s[k] && [s[k].x, s[k].y, s[k].vx, s[k].vy].every(n));

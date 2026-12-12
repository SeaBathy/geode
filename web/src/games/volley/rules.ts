// Gem Volley: each phone is a court. Knock gems off the top of yours and they fall into a friend's; let one past your
// paddle and you lose a heart. Where a gem leaves the top decides whose court it lands in. No imports. y grows downwards.

export const CW = 9, CH = 16, PADDLE_Y = 14.2, PADDLE_W = 2.6, BALL = 0.38, HEARTS = 3;
export interface Ball { x: number; y: number; vx: number; vy: number; gold: boolean; age: number }
export interface Court { balls: Ball[]; paddle: number; hearts: number; out: boolean; hurt: number }
export interface State { seed: number; t: number; courts: Court[]; serve: number; rally: number }
export interface Input { x: number }
export type Event = { t: "hit"; who: number; gold: boolean } | { t: "send"; from: number; to: number } | { t: "miss"; who: number } | { t: "out"; who: number } | { t: "serve"; who: number };
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export function begin(players: number, seed: number): State {
  return { seed: seed | 0, t: 0, courts: Array.from({ length: players }, () => ({ balls: [], paddle: CW / 2, hearts: HEARTS, out: false, hurt: 0 })), serve: 1.2, rally: 0 };
}
export const alive = (s: State) => s.courts.map((c, i) => (c.out ? -1 : i)).filter((i) => i >= 0);
export const winner = (s: State) => { const a = alive(s); return a.length === 1 ? a[0] : a.length === 0 ? -2 : -1; };
/** The other courts still playing, in seat order: the top edge of court i is split between them, left to right. */
export const targets = (s: State, i: number) => alive(s).filter((j) => j !== i);
/** How fast gems go: quicker as the match goes on. */
const pace = (s: State) => Math.min(2.8, 1 + s.t / 60);
function serve(s: State, ev: Event[]) {
  const a = alive(s); if (!a.length) return;
  const who = a[Math.floor(rnd(s) * a.length)], c = s.courts[who];
  c.balls.push({ x: 1.5 + rnd(s) * (CW - 3), y: -0.5, vx: (rnd(s) - 0.5) * 3, vy: 4.5 * pace(s), gold: rnd(s) < 0.18, age: 0 });
  ev.push({ t: "serve", who });
}
export function step(s: State, dt: number, inputs: (Input | null)[], ev: Event[]) {
  if (winner(s) !== -1) return;
  s.t += dt;
  const inPlay = s.courts.reduce((n, c) => n + c.balls.length, 0), want = 1 + Math.floor(alive(s).length / 2) + Math.floor(s.t / 60);
  s.serve -= dt; if (inPlay < want && s.serve <= 0) { serve(s, ev); s.serve = 2.2; }
  const moves: { from: number; b: Ball }[] = [];
  s.courts.forEach((c, i) => {
    c.hurt = Math.max(0, c.hurt - dt);
    const inp = inputs[i]; if (inp && Number.isFinite(inp.x)) c.paddle = Math.max(PADDLE_W / 2, Math.min(CW - PADDLE_W / 2, inp.x));
    if (c.out) { c.balls = []; return; }
    for (const b of c.balls) {
      b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < BALL) { b.x = BALL; b.vx = Math.abs(b.vx); } if (b.x > CW - BALL) { b.x = CW - BALL; b.vx = -Math.abs(b.vx); }
      // The paddle: where it hits sets the angle, like a bat.
      if (b.vy > 0 && b.y + BALL >= PADDLE_Y && b.y - b.vy * dt + BALL < PADDLE_Y + 0.3 && Math.abs(b.x - c.paddle) < PADDLE_W / 2 + BALL) {
        const off = (b.x - c.paddle) / (PADDLE_W / 2), sp = Math.min(17, Math.hypot(b.vx, b.vy) * 1.05 + 0.4) * Math.min(1.15, pace(s));
        b.vx = off * sp * 0.65; b.vy = -Math.sqrt(Math.max(1, sp * sp - b.vx * b.vx)); b.y = PADDLE_Y - BALL; s.rally++;
        ev.push({ t: "hit", who: i, gold: b.gold });
        if (b.gold) { b.gold = false; c.balls.push({ x: b.x, y: b.y, vx: -b.vx * 0.8 + (b.vx >= 0 ? -1.5 : 1.5), vy: b.vy * 0.95, gold: false, age: 0 }); }
      }
      if (b.y > CH + 1) { b.age = -1; c.hearts--; c.hurt = 0.6; ev.push({ t: "miss", who: i }); if (c.hearts <= 0) { c.out = true; ev.push({ t: "out", who: i }); } }
      else if (b.y < -BALL && b.vy < 0) { b.age = -2; moves.push({ from: i, b }); }
    }
    c.balls = c.balls.filter((b) => b.age >= 0);
  });
  // Gems that left the top of a court fall into the court whose part of the edge they crossed.
  for (const { from, b } of moves) {
    const to = targets(s, from); if (!to.length) continue;
    const k = Math.min(to.length - 1, Math.floor((b.x / CW) * to.length)), dest = to[k];
    // It arrives near the same spot across, falling at the speed it left.
    const sp = Math.hypot(b.vx, b.vy);
    s.courts[dest].balls.push({ x: Math.max(BALL, Math.min(CW - BALL, b.x)), y: -0.4, vx: b.vx * 0.6, vy: Math.max(4, Math.min(16, sp * 0.95)), gold: b.gold, age: 0 });
    ev.push({ t: "send", from, to: dest });
  }
}
/** A computer player: moves under the gem that will land soonest, aiming a little off centre to steer its return. */
export function bot(s: State, i: number, skill = 1, dt = 1 / 60): Input {
  const c = s.courts[i]; let best: Ball | null = null, soon = 1e9;
  for (const b of c.balls) { if (b.vy <= 0) continue; const t = (PADDLE_Y - b.y) / b.vy; if (t >= 0 && t < soon) { soon = t; best = b; } }
  // A paddle a computer moves has a top speed, so very fast gems get past.
  const reach = (9 + 7 * skill) * dt, toward = (x: number) => ({ x: c.paddle + Math.max(-reach, Math.min(reach, x - c.paddle)) });
  if (!best) return toward(CW / 2);
  // Where it will be, with the walls folded in.
  let x = best.x + best.vx * soon; const span = CW - 2 * BALL; x -= BALL; x = ((x % (2 * span)) + 2 * span) % (2 * span); if (x > span) x = 2 * span - x; x += BALL;
  const err = (1 - skill) * 1.6 * Math.sin(s.t * 3.1 + i);
  return toward(x - 0.45 + err);
}
export function view(s: State) {
  const r1 = (v: number) => Math.round(v * 100) / 100;
  return { c: s.courts.map((c) => ({ p: r1(c.paddle), h: c.hearts, o: c.out ? 1 : 0, u: c.hurt > 0 ? 1 : 0, b: c.balls.map((b) => [r1(b.x), r1(b.y), b.gold ? 1 : 0]) })), r: s.rally };
}
export type View = ReturnType<typeof view>;

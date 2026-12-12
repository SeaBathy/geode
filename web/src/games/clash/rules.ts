// Crystal Clash: bump everyone else off the shrinking platform. Last one on wins the round; three rounds wins. No imports.

export const R0 = 10, RMIN = 3.6, DISC = 0.9, WINS = 3, DASH = 13, COOL = 1.3;
export interface Disc { x: number; y: number; vx: number; vy: number; on: boolean; cool: number; heavy: number; fall: number }
export interface State { seed: number; t: number; round: number; wins: number[]; discs: Disc[]; pause: number; gem: [number, number] | null; gemAt: number; last: number }
export interface Input { dx: number; dy: number; dash?: boolean }
export type Event = { t: "bump"; x: number; y: number; hard: number } | { t: "fall"; who: number } | { t: "round"; winner: number } | { t: "dash"; who: number } | { t: "heavy"; who: number };
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** The platform's radius: it starts shrinking after fifteen seconds. */
export const edge = (s: State) => Math.max(RMIN, R0 - Math.max(0, s.t - 15) * 0.22);
function place(s: State) {
  const n = s.discs.length, turn = rnd(s) * Math.PI * 2;
  s.discs.forEach((d, i) => { const a = turn + (i / n) * Math.PI * 2; Object.assign(d, { x: Math.cos(a) * R0 * 0.6, y: Math.sin(a) * R0 * 0.6, vx: 0, vy: 0, on: true, cool: 0.5, heavy: 0, fall: 0 }); });
  s.t = 0; s.pause = 2; s.gem = null; s.gemAt = 6 + rnd(s) * 5;
}
export function begin(players: number, seed: number): State {
  const s: State = { seed: seed | 0, t: 0, round: 1, wins: Array(players).fill(0), discs: Array.from({ length: players }, () => ({ x: 0, y: 0, vx: 0, vy: 0, on: true, cool: 0, heavy: 0, fall: 0 })), pause: 0, gem: null, gemAt: 0, last: -1 };
  place(s); return s;
}
export const winner = (s: State) => s.wins.findIndex((w) => w >= WINS);
const mass = (d: Disc) => (d.heavy > 0 ? 3 : 1);
export function step(s: State, dt: number, inputs: (Input | null)[], ev: Event[]) {
  if (winner(s) >= 0) return;
  if (s.pause > 0) { s.pause -= dt; if (s.pause <= 0 && s.discs.filter((d) => d.on).length <= 1) { s.round++; place(s); } return; }
  s.t += dt; const R = edge(s);
  s.discs.forEach((d, i) => {
    if (!d.on) { d.fall += dt; return; }
    const inp = inputs[i]; let ax = 0, ay = 0;
    if (inp && Number.isFinite(inp.dx) && Number.isFinite(inp.dy)) { const l = Math.hypot(inp.dx, inp.dy); if (l > 1e-3) { const k = Math.min(1, l) / l; ax = inp.dx * k; ay = inp.dy * k; } }
    d.cool = Math.max(0, d.cool - dt); d.heavy = Math.max(0, d.heavy - dt);
    if (inp?.dash && d.cool <= 0 && Math.hypot(ax, ay) > 0.2) { const l = Math.hypot(ax, ay); d.vx += (ax / l) * DASH; d.vy += (ay / l) * DASH; d.cool = COOL; ev.push({ t: "dash", who: i }); }
    d.vx += ax * 24 * dt; d.vy += ay * 24 * dt;
    const sp = Math.hypot(d.vx, d.vy), cap = d.cool > COOL - 0.3 ? 22 : 9; if (sp > cap) { d.vx *= cap / sp; d.vy *= cap / sp; }
    d.vx *= 1 - 1.6 * dt; d.vy *= 1 - 1.6 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
    if (s.gem && Math.hypot(d.x - s.gem[0], d.y - s.gem[1]) < DISC + 0.4) { d.heavy = 5; s.gem = null; s.gemAt = s.t + 8 + rnd(s) * 6; ev.push({ t: "heavy", who: i }); }
  });
  // Bumps: a little springier than real, which is the fun of it.
  for (let i = 0; i < s.discs.length; i++) for (let j = i + 1; j < s.discs.length; j++) {
    const a = s.discs[i], b = s.discs[j]; if (!a.on || !b.on) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= DISC * 2 || d === 0) continue;
    const nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, ma = mass(a), mb = mass(b);
    if (rel > 0) { const imp = (2.3 * rel) / (1 / ma + 1 / mb); a.vx -= (imp / ma) * nx; a.vy -= (imp / ma) * ny; b.vx += (imp / mb) * nx; b.vy += (imp / mb) * ny; if (rel > 2) ev.push({ t: "bump", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, hard: rel }); }
    const push = (DISC * 2 - d) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
  }
  s.discs.forEach((d, i) => { if (d.on && Math.hypot(d.x, d.y) > R) { d.on = false; d.fall = 0; ev.push({ t: "fall", who: i }); } });
  if (!s.gem && s.t >= s.gemAt) { const a = rnd(s) * Math.PI * 2, r = rnd(s) * R * 0.6; s.gem = [Math.cos(a) * r, Math.sin(a) * r]; }
  const left = s.discs.map((d, i) => (d.on ? i : -1)).filter((i) => i >= 0);
  if (left.length <= 1) { const w = left.length ? left[0] : -1; if (w >= 0) s.wins[w]++; s.last = w; ev.push({ t: "round", winner: w }); s.pause = 2.4; }
}
/** A computer player: lines up behind someone so the push sends them outward, keeps away from the edge, dashes when lined up. */
export function bot(s: State, i: number, skill = 1): Input {
  const me = s.discs[i]; if (!me.on || s.pause > 0) return { dx: 0, dy: 0 };
  const R = edge(s), r = Math.hypot(me.x, me.y);
  if (r > R - 1.6) return { dx: -me.x, dy: -me.y, dash: r > R - 0.9 && skill > 0.5 };
  if (s.gem && Math.hypot(s.gem[0] - me.x, s.gem[1] - me.y) < 4) return { dx: s.gem[0] - me.x, dy: s.gem[1] - me.y };
  let target = -1, best = 1e9; s.discs.forEach((o, j) => { if (j !== i && o.on) { const d = Math.hypot(o.x - me.x, o.y - me.y) - Math.hypot(o.x, o.y) * 0.6; if (d < best) { best = d; target = j; } } });
  if (target < 0) return { dx: -me.x, dy: -me.y };
  const o = s.discs[target], or = Math.hypot(o.x, o.y) || 1, ux = o.x / or, uy = o.y / or;
  // Stand on the inside of them, then charge outward through them.
  const sx = o.x - ux * 2.2, sy = o.y - uy * 2.2, lined = Math.hypot(me.x - sx, me.y - sy) < 1.2;
  if (lined) return { dx: o.x - me.x, dy: o.y - me.y, dash: Math.hypot(o.x - me.x, o.y - me.y) < 3.5 };
  return { dx: sx - me.x, dy: sy - me.y };
}
export function view(s: State) {
  const r1 = (v: number) => Math.round(v * 100) / 100;
  return { r: r1(edge(s)), w: s.wins.slice(), n: s.round, p: s.pause > 0 ? 1 : 0, last: s.last, g: s.gem ? [r1(s.gem[0]), r1(s.gem[1])] : null, d: s.discs.map((d) => [r1(d.x), r1(d.y), d.on ? 1 : 0, d.heavy > 0 ? 1 : 0, r1(Math.min(1.5, d.fall))]) };
}
export type View = ReturnType<typeof view>;

// Gem Gulp: eat gems to grow, swallow anyone smaller, run from anyone bigger. Biggest when time runs out wins. No imports.

export const ARENA = 36, PELLETS = 170, START = 10, TIME = 150, EAT_RATIO = 1.15;
export interface Blob { x: number; y: number; m: number; vx: number; vy: number; dead: number; dash: number; cool: number; eaten: number; best: number }
export interface Pellet { x: number; y: number; g: number; v: number }
export interface State { seed: number; t: number; blobs: Blob[]; pellets: Pellet[] }
export interface Input { dx: number; dy: number; dash?: boolean }
export type Event = { t: "gulp"; by: number; who: number; x: number; y: number } | { t: "back"; who: number } | { t: "dash"; who: number };
export const radius = (m: number) => 0.55 * Math.sqrt(m);
/** Bigger is slower. */
export const speed = (m: number) => 11 / Math.pow(m, 0.22);
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function spot(s: State, margin = 2): [number, number] { const a = rnd(s) * Math.PI * 2, d = Math.sqrt(rnd(s)) * (ARENA - margin); return [Math.cos(a) * d, Math.sin(a) * d]; }
function pellet(s: State, x?: number, y?: number, v = 1): Pellet { const [px, py] = x === undefined ? spot(s) : [x, y!]; return { x: px, y: py, g: Math.floor(rnd(s) * 6), v }; }
export function begin(players: number, seed: number): State {
  const s: State = { seed: seed | 0, t: 0, blobs: [], pellets: [] };
  for (let i = 0; i < players; i++) { const a = (i / players) * Math.PI * 2; s.blobs.push({ x: Math.cos(a) * ARENA * 0.55, y: Math.sin(a) * ARENA * 0.55, m: START, vx: 0, vy: 0, dead: 0, dash: 0, cool: 0, eaten: 0, best: START }); }
  for (let i = 0; i < PELLETS; i++) s.pellets.push(pellet(s));
  return s;
}
export const over = (s: State) => s.t >= TIME;
export function winner(s: State) { if (!over(s)) return -1; let w = 0; s.blobs.forEach((b, i) => { if (b.m > s.blobs[w].m) w = i; }); return w; }
export function step(s: State, dt: number, inputs: (Input | null)[], ev: Event[]) {
  if (over(s)) return;
  s.t += dt;
  s.blobs.forEach((b, i) => {
    if (b.dead > 0) { b.dead -= dt; if (b.dead <= 0) { const [x, y] = spot(s, 6); Object.assign(b, { x, y, m: START, vx: 0, vy: 0, dash: 0 }); ev.push({ t: "back", who: i }); } return; }
    const inp = inputs[i]; let dx = 0, dy = 0;
    if (inp && Number.isFinite(inp.dx) && Number.isFinite(inp.dy)) { const l = Math.hypot(inp.dx, inp.dy); if (l > 1e-3) { const k = Math.min(1, l) / l; dx = inp.dx * k; dy = inp.dy * k; } }
    b.cool = Math.max(0, b.cool - dt);
    // A dash costs a little mass, dropped behind as gems for others.
    if (inp?.dash && b.cool <= 0 && b.m >= START + 4) { const l = Math.hypot(dx, dy) || 1; b.dash = 0.35; b.cool = 1.6; const cost = Math.max(2, b.m * 0.08); b.m -= cost; for (let k = 0; k < Math.min(6, Math.round(cost)); k++) s.pellets.push(pellet(s, b.x - (dx / l) * radius(b.m) * 1.6 + (rnd(s) - 0.5), b.y - (dy / l) * radius(b.m) * 1.6 + (rnd(s) - 0.5), cost / Math.min(6, Math.round(cost)))); ev.push({ t: "dash", who: i }); }
    b.dash = Math.max(0, b.dash - dt);
    const v = speed(b.m) * (b.dash > 0 ? 2.6 : 1), ease = Math.min(1, dt * 8);
    b.vx += (dx * v - b.vx) * ease; b.vy += (dy * v - b.vy) * ease;
    b.x += b.vx * dt; b.y += b.vy * dt;
    const d = Math.hypot(b.x, b.y), lim = ARENA - radius(b.m) * 0.5; if (d > lim) { b.x *= lim / d; b.y *= lim / d; }
    // Big blobs slowly lose mass, so nobody runs away with it.
    if (b.m > 60) b.m -= (b.m - 60) * 0.004 * dt * 10;
    const r = radius(b.m);
    for (let k = s.pellets.length - 1; k >= 0; k--) { const p = s.pellets[k]; if ((p.x - b.x) ** 2 + (p.y - b.y) ** 2 < r * r) { b.m += p.v; s.pellets.splice(k, 1); } }
    b.best = Math.max(b.best, b.m);
  });
  // Swallowing: clearly bigger, and mostly covering the other.
  for (let i = 0; i < s.blobs.length; i++) for (let j = 0; j < s.blobs.length; j++) {
    const a = s.blobs[i], b = s.blobs[j]; if (i === j || a.dead > 0 || b.dead > 0 || a.m < b.m * EAT_RATIO) continue;
    if (Math.hypot(a.x - b.x, a.y - b.y) < radius(a.m) - radius(b.m) * 0.4) { a.m += b.m * 0.8; a.eaten++; a.best = Math.max(a.best, a.m); b.dead = 3; ev.push({ t: "gulp", by: i, who: j, x: b.x, y: b.y }); }
  }
  while (s.pellets.length < PELLETS) s.pellets.push(pellet(s));
}
/** A computer player: runs from bigger blobs nearby, chases smaller ones, and otherwise grazes on gems. */
export function bot(s: State, i: number): Input {
  const me = s.blobs[i]; if (me.dead > 0) return { dx: 0, dy: 0 };
  const r = radius(me.m); let fx = 0, fy = 0, prey = -1, preyD = 1e9;
  s.blobs.forEach((o, j) => {
    if (j === i || o.dead > 0) return; const dx = o.x - me.x, dy = o.y - me.y, d = Math.hypot(dx, dy) || 1;
    if (o.m >= me.m * EAT_RATIO && d < 10 + radius(o.m) * 2) { fx -= (dx / d) * (14 / d); fy -= (dy / d) * (14 / d); }
    else if (me.m >= o.m * EAT_RATIO && d < 14 && d < preyD) { prey = j; preyD = d; }
  });
  if (Math.hypot(fx, fy) > 0.15) return { dx: fx - me.x * 0.01, dy: fy - me.y * 0.01, dash: Math.hypot(fx, fy) > 1.5 };
  if (prey >= 0) { const o = s.blobs[prey]; return { dx: o.x - me.x, dy: o.y - me.y, dash: preyD < r * 2.5 }; }
  // The richest nearby gem: value over distance.
  let best = -1, bv = 0; s.pellets.forEach((p, k) => { const d = Math.hypot(p.x - me.x, p.y - me.y) + 0.5; const v = p.v / d; if (v > bv) { bv = v; best = k; } });
  if (best < 0) return { dx: -me.x, dy: -me.y };
  return { dx: s.pellets[best].x - me.x, dy: s.pellets[best].y - me.y };
}
/** What everyone draws: blobs as [x, y, mass, alive 1/0], gems as [x, y, gem], and the time left. */
export function view(s: State) {
  const r1 = (v: number) => Math.round(v * 100) / 100;
  return { t: Math.max(0, Math.ceil(TIME - s.t)), b: s.blobs.map((b) => [r1(b.x), r1(b.y), r1(b.m), b.dead > 0 ? 0 : 1, b.eaten]), p: s.pellets.map((p) => [r1(p.x), r1(p.y), p.g]) };
}
export type View = ReturnType<typeof view>;

// Light Trails: four riders leave walls of light behind them. Turn left or right; the last one still riding wins the round. No imports.
// The arena is a grid; directions 0 up, 1 right, 2 down, 3 left. y grows downwards.

export const GW = 30, GH = 46, DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]], WIN = 3;
export interface Rider { x: number; y: number; dir: number; alive: boolean; turns: number[] }
export interface State { grid: number[]; riders: Rider[]; t: number; step: number; wins: number[]; round: number; pause: number; seed: number }
export type Event = { type: "crash"; p: number; x: number; y: number } | { type: "round"; winner: number } | { type: "match"; winner: number };
const START: [number, number, number][] = [[GW / 2, GH - 4, 0], [GW / 2 - 1, 3, 2], [3, GH / 2, 1], [GW - 4, GH / 2 - 1, 3]];
export function newRound(s: State) {
  s.grid = Array(GW * GH).fill(0); s.t = 0; s.step = 0; s.pause = 1.5;
  s.riders = START.map(([x, y, dir], p) => ({ x, y, dir, alive: true, turns: [] })); s.riders.forEach((r, p) => (s.grid[r.y * GW + r.x] = p + 1));
}
export function begin(seed: number): State { const s: State = { grid: [], riders: [], t: 0, step: 0, wins: [0, 0, 0, 0], round: 1, pause: 0, seed: seed | 0 }; newRound(s); return s; }
/** Cells per second: a little quicker as the round goes on. */
export const speed = (s: State) => Math.min(22, 9 + s.t * 0.3);
export function turn(s: State, p: number, way: -1 | 1) { const r = s.riders[p]; if (r.alive && r.turns.length < 2) r.turns.push(way); }
const free = (s: State, x: number, y: number) => x >= 0 && y >= 0 && x < GW && y < GH && !s.grid[y * GW + x];
/** Open cells reachable from (x, y), counted up to a limit. */
function room(s: State, x: number, y: number, block: Set<number>, limit = 300) {
  if (!free(s, x, y) || block.has(y * GW + x)) return 0;
  const seen = new Set([y * GW + x]), todo = [y * GW + x];
  for (let i = 0; i < todo.length && seen.size < limit; i++) { const c = todo[i], cx = c % GW, cy = Math.floor(c / GW); for (const [dx, dy] of DIRS) { const nx = cx + dx, ny = cy + dy, k = ny * GW + nx; if (free(s, nx, ny) && !seen.has(k) && !block.has(k)) { seen.add(k); todo.push(k); } } }
  return seen.size;
}
export type Skill = "easy" | "hard";
/** Picks a way to go: the most open space, straight on when it's a tie; hard riders also cut in front of others. */
export function think(s: State, p: number, skill: Skill, r: () => number): -1 | 0 | 1 {
  const me = s.riders[p]; if (!me.alive) return 0;
  const block = new Set<number>(); s.riders.forEach((o, q) => { if (q !== p && o.alive) { const [dx, dy] = DIRS[o.dir]; block.add((o.y + dy) * GW + o.x + dx); } });
  let best: -1 | 0 | 1 = 0, bv = -1;
  for (const way of [0, -1, 1] as const) {
    const d = (me.dir + way + 4) % 4, [dx, dy] = DIRS[d], nx = me.x + dx, ny = me.y + dy;
    let v = room(s, nx, ny, block) + (way === 0 ? 0.5 : 0);
    if (skill === "easy") v += r() * 40; else { v += r() * 4; } if (skill === "hard" && v > 30) { let near = 1e9; s.riders.forEach((o, q) => { if (q !== p && o.alive) near = Math.min(near, Math.abs(o.x - nx) + Math.abs(o.y - ny)); }); v += Math.max(0, 12 - near) * 0.8; }
    if (v > bv) { bv = v; best = way; }
  }
  return best;
}
/** Advances one grid step for every rider still going. */
export function tick(s: State, ev: Event[]) {
  for (const r of s.riders) if (r.alive && r.turns.length) r.dir = (r.dir + r.turns.shift()! + 4) % 4;
  const heads = s.riders.map((r) => (r.alive ? [r.x + DIRS[r.dir][0], r.y + DIRS[r.dir][1]] : null));
  const dead = s.riders.map((r, p) => { if (!r.alive) return false; const [x, y] = heads[p]!; if (!free(s, x, y)) return true; return heads.some((h, q) => q !== p && h && h[0] === x && h[1] === y); });
  s.riders.forEach((r, p) => { if (!r.alive) return; if (dead[p]) { r.alive = false; ev.push({ type: "crash", p, x: heads[p]![0], y: heads[p]![1] }); return; } r.x = heads[p]![0]; r.y = heads[p]![1]; s.grid[r.y * GW + r.x] = p + 1; });
  const left = s.riders.map((r, p) => (r.alive ? p : -1)).filter((p) => p >= 0);
  if (left.length <= 1) {
    const w = left.length ? left[0] : -1; if (w >= 0) s.wins[w]++; ev.push({ type: "round", winner: w });
    const champ = s.wins.findIndex((x) => x >= WIN); if (champ >= 0) ev.push({ type: "match", winner: champ }); else { s.round++; newRound(s); }
  }
}
/** Real time: steps at the current speed. Computer riders decide just before each step. */
export function step(s: State, dt: number, bots: { p: number; skill: Skill }[], r: () => number, ev: Event[]) {
  if (s.wins.some((x) => x >= WIN)) return;
  if (s.pause > 0) { s.pause -= dt; return; }
  s.t += dt; s.step += dt * speed(s);
  while (s.step >= 1) { s.step -= 1; for (const b of bots) { const w = think(s, b.p, b.skill, r); if (w) turn(s, b.p, w); } const n = ev.length; tick(s, ev); if (ev.slice(n).some((e) => e.type === "round" || e.type === "match")) break; }
}
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && Array.isArray(s.grid) && s.grid.length === GW * GH && Array.isArray(s.riders) && s.riders.length === 4 && s.riders.every((r: any) => [r.x, r.y, r.dir].every(n) && Array.isArray(r.turns)) && Array.isArray(s.wins) && s.wins.length === 4 && !s.wins.some((x: number) => x >= WIN) && [s.t, s.step, s.round, s.pause, s.seed].every(n);

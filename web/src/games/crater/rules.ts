// Crater Duel: take turns lobbing shells over the hills. Every blast digs a crater; the last tank standing wins. No imports. y grows downwards.

export const W = 14, H = 20, COLS = 280, G = 9.8, PMAX = 15;
export const WEAPONS = [{ id: "shell", name: "Shell", r: 1.1, dmg: 38, uses: 99 }, { id: "big", name: "Big one", r: 1.9, dmg: 55, uses: 1 }, { id: "split", name: "Triple", r: 0.9, dmg: 26, uses: 2 }] as const;
export interface Tank { x: number; hp: number; uses: number[] }
export interface Shot { x: number; y: number; vx: number; vy: number; w: number; alive: boolean }
export interface State { ground: number[]; tanks: Tank[]; turn: number; wind: number; seed: number; shots: Shot[]; moves: number }
export type Event = { type: "boom"; x: number; y: number; r: number; hurt: { p: number; dmg: number }[] } | { type: "out"; p: number } | { type: "done" };
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const groundAt = (s: State, x: number) => s.ground[Math.max(0, Math.min(COLS - 1, Math.floor((x / W) * COLS)))];
export function begin(players: number, seed: number, first: number): State {
  const s: State = { ground: [], tanks: [], turn: first % players, wind: 0, seed: seed | 0, shots: [], moves: 0 };
  const a = rnd(s) * 6, b = rnd(s) * 6, hill = 0.6 + rnd(s) * 1.6;
  s.ground = Array.from({ length: COLS }, (_, i) => { const x = i / COLS; return H * 0.68 - Math.sin(x * Math.PI) * hill * 2 - Math.sin(x * 9 + a) * 1.1 - Math.sin(x * 17 + b) * 0.45; });
  const spots = players === 2 ? [0.15, 0.85] : players === 3 ? [0.12, 0.5, 0.88] : [0.1, 0.37, 0.63, 0.9];
  s.tanks = spots.map((f) => ({ x: f * W, hp: 100, uses: WEAPONS.map((w) => w.uses) }));
  // Flatten a little pad under each tank.
  for (const t of s.tanks) { const c = Math.floor((t.x / W) * COLS), h = s.ground[c]; for (let i = c - 6; i <= c + 6; i++) if (i >= 0 && i < COLS) s.ground[i] = h; }
  s.wind = (rnd(s) - 0.5) * 4; return s;
}
export const tankY = (s: State, p: number) => groundAt(s, s.tanks[p].x);
export const alive = (s: State) => s.tanks.map((t, p) => (t.hp > 0 ? p : -1)).filter((p) => p >= 0);
export const winner = (s: State) => { const a = alive(s); return a.length === 1 ? a[0] : a.length === 0 ? -2 : -1; };
/** Fires from the current tank: angle in radians (0 right, -π/2 straight up), power 0-1, weapon index. */
export function fire(s: State, angle: number, power: number, w: number) {
  const t = s.tanks[s.turn], v = 4 + power * PMAX, x = t.x, y = tankY(s, s.turn) - 0.45;
  if (!t.uses[w]) w = 0; t.uses[w]--;
  const angles = WEAPONS[w].id === "split" ? [angle - 0.09, angle, angle + 0.09] : [angle];
  s.shots = angles.map((a) => ({ x: x + Math.cos(a) * 0.5, y: y + Math.sin(a) * 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w, alive: true })); s.moves++;
}
function blast(s: State, x: number, y: number, w: number, ev: Event[]) {
  const R = WEAPONS[w].r, hurt: { p: number; dmg: number }[] = [];
  for (let i = 0; i < COLS; i++) { const cx = ((i + 0.5) / COLS) * W, dx = cx - x; if (Math.abs(dx) < R) { const dy = Math.sqrt(R * R - dx * dx); if (s.ground[i] < y + dy) s.ground[i] = Math.min(H - 0.3, Math.max(s.ground[i], y + dy)); } }
  s.tanks.forEach((t, p) => { if (t.hp <= 0) return; const d = Math.hypot(t.x - x, tankY(s, p) - 0.3 - y); if (d < R + 0.5) { const dmg = Math.round(WEAPONS[w].dmg * Math.max(0.25, 1 - d / (R + 0.5))); t.hp = Math.max(0, t.hp - dmg); hurt.push({ p, dmg }); if (!t.hp) ev.push({ type: "out", p }); } });
  ev.push({ type: "boom", x, y, r: R, hurt });
}
/** Moves shells along. When the last lands, the turn passes and the wind changes. */
export function step(s: State, dt: number, ev: Event[]) {
  if (!s.shots.length) return;
  for (const b of s.shots) {
    if (!b.alive) continue;
    b.vy += G * dt; b.vx += s.wind * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < -2 || b.x > W + 2 || b.y > H + 2) { b.alive = false; continue; }
    if (b.x >= 0 && b.x <= W && b.y >= groundAt(s, b.x)) { b.alive = false; blast(s, b.x, b.y, b.w, ev); continue; }
    for (let p = 0; p < s.tanks.length; p++) { const t = s.tanks[p]; if (t.hp > 0 && (p !== s.turn || b.vy > 0) && Math.abs(b.x - t.x) < 0.45 && Math.abs(b.y - (tankY(s, p) - 0.25)) < 0.35) { b.alive = false; blast(s, b.x, b.y, b.w, ev); break; } }
  }
  if (s.shots.every((b) => !b.alive)) {
    s.shots = []; const a = alive(s);
    if (a.length > 1) { let n = s.turn; do n = (n + 1) % s.tanks.length; while (s.tanks[n].hp <= 0); s.turn = n; s.wind = Math.max(-3, Math.min(3, s.wind + (rnd(s) - 0.5) * 2.4)); }
    ev.push({ type: "done" });
  }
}
/** Where a shot would land, flying it in a copy of the world. */
export function land(s: State, angle: number, power: number): [number, number] {
  const t = s.tanks[s.turn], v = 4 + power * PMAX; let x = t.x + Math.cos(angle) * 0.5, y = tankY(s, s.turn) - 0.45 + Math.sin(angle) * 0.5, vx = Math.cos(angle) * v, vy = Math.sin(angle) * v;
  for (let k = 0; k < 2000; k++) { vy += G / 120; vx += s.wind / 120; x += vx / 120; y += vy / 120; if (x < 0 || x > W || y > H) return [x, y]; if (y >= groundAt(s, x)) return [x, y]; }
  return [x, y];
}
export type Skill = "easy" | "hard";
/** Tries many shots and keeps the one landing nearest the weakest enemy. Easy aims worse. */
export function aim(s: State, skill: Skill, r: () => number): [number, number, number] {
  const me = s.turn, foes = alive(s).filter((p) => p !== me), target = foes.sort((a, b) => (s.tanks[a].hp - s.tanks[b].hp) * 0.2 + Math.abs(s.tanks[a].x - s.tanks[me].x) - Math.abs(s.tanks[b].x - s.tanks[me].x) + (r() - 0.5) * 3)[0], tx = s.tanks[target].x, ty = tankY(s, target);
  let best: [number, number] = [-1, 0.6], err = 1e9;
  const dir = tx > s.tanks[me].x ? 1 : -1;
  for (let k = 0; k < 400; k++) {
    const up = 0.25 + r() * 1.2, angle = dir > 0 ? -up : -Math.PI + up, power = 0.2 + r() * 0.8, [x, y] = land(s, angle, power);
    const e = Math.hypot(x - tx, y - ty) + (Math.abs(x - s.tanks[me].x) < 1.8 ? 50 : 0);
    if (e < err) { err = e; best = [angle, power]; }
  }
  const miss = skill === "easy" ? 0.12 : 0.025;
  const t = s.tanks[me], w = t.uses[1] && s.tanks[target].hp > 40 && r() < 0.5 ? 1 : t.uses[2] && r() < 0.3 ? 2 : 0;
  return [best[0] + (r() - 0.5) * miss, Math.max(0, Math.min(1, best[1] + (r() - 0.5) * miss)), w];
}
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && Array.isArray(s.ground) && s.ground.length === COLS && s.ground.every(n) && Array.isArray(s.tanks) && s.tanks.length >= 2 && s.tanks.every((t: any) => n(t.x) && n(t.hp) && Array.isArray(t.uses)) && [s.turn, s.wind, s.seed, s.moves].every(n) && winner(s) === -1;

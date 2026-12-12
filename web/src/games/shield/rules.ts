// Rules of Sky Shield. No imports, so check.mjs can play it in Node as it is. y grows downwards; the ground is at FLOOR.

export const W = 12, FLOOR = 17.6, SHOT = 11, GROW = 0.45, HOLD = 0.35, BLAST = 1.25, CHAIN = 0.75;
export const TOWNS = [1.5, 3.4, 5.2, 6.8, 8.6, 10.5], GUNS = [0.5, 6, 11.5];
/** kind 0 rock, 1 splitter (breaks in three on the way down), 2 drifter (sways), 3 heavy (needs two bursts). */
export interface Rock { id: number; x: number; y: number; vx: number; vy: number; kind: number; hp: number; split: number; sway: number; t: number }
export interface Shot { x: number; y: number; tx: number; ty: number; gun: number }
export interface Burst { x: number; y: number; r: number; most: number; t: number; chain: number }
export interface State {
  seed: number; wave: number; score: number; towns: boolean[]; ammo: number[]; rocks: Rock[]; shots: Shot[]; bursts: Burst[];
  queue: [time: number, x: number, target: number, kind: number][]; clock: number; next: number; calm: number; saved: number;
}
export type Event = { type: "pop"; x: number; y: number; chain: number; points: number; kind: number } | { type: "hit"; x: number; town: number } | { type: "fire"; gun: number } | { type: "wave"; bonus: number; wave: number } | { type: "lost" } | { type: "back"; town: number };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const mult = (s: State) => Math.min(6, 1 + Math.floor((s.wave - 1) / 3));
export function begin(seed: number): State { const s: State = { seed: seed | 0, wave: 0, score: 0, towns: TOWNS.map(() => true), ammo: [0, 0, 0], rocks: [], shots: [], bursts: [], queue: [], clock: 0, next: 1, calm: 0, saved: 0 }; nextWave(s); return s; }
/** Each wave: more rocks, faster, newer kinds, all aimed at what is still standing. */
export function nextWave(s: State) {
  s.wave++; s.ammo = [10, 10, 10]; s.clock = 0; s.calm = 0;
  const n = 6 + Math.min(40, Math.floor(s.wave * 2.2)), span = Math.max(8, 18 - s.wave * 0.45), aims = [...TOWNS, ...GUNS];
  s.queue = [];
  for (let i = 0; i < n; i++) {
    const r = rnd(s), kind = s.wave >= 3 && r < 0.2 ? 1 : s.wave >= 5 && r < 0.36 ? 2 : s.wave >= 7 && r < 0.5 ? 3 : 0;
    s.queue.push([(i / n) * span + rnd(s) * 1.2, 0.5 + rnd(s) * (W - 1), Math.floor(rnd(s) * aims.length), kind]);
  }
  s.queue.sort((a, b) => a[0] - b[0]);
}
export const speed = (s: State) => 1 + Math.min(4.5, s.wave * 0.3);
function aimAt(s: State, i: number) { const all = [...TOWNS, ...GUNS]; for (let k = 0; k < all.length; k++) { const j = (i + k) % all.length; if (j >= TOWNS.length || s.towns[j]) return all[j]; } return W / 2; }
function rock(s: State, x: number, y: number, tx: number, kind: number, v: number): Rock {
  const d = Math.hypot(tx - x, FLOOR - y) || 1;
  return { id: s.next++, x, y, vx: ((tx - x) / d) * v, vy: ((FLOOR - y) / d) * v, kind, hp: kind === 3 ? 2 : 1, split: kind === 1 ? 4 + rnd(s) * 6 : 99, sway: rnd(s) * 6, t: 0 };
}
/** The gun nearest to x that still has shots, or -1. */
export function gunFor(s: State, x: number) { let best = -1, d = 99; GUNS.forEach((g, i) => { if (s.ammo[i] > 0 && Math.abs(g - x) < d) { d = Math.abs(g - x); best = i; } }); return best; }
export function fire(s: State, x: number, y: number, ev: Event[]) {
  const g = gunFor(s, x); if (g < 0 || y > FLOOR - 1.2) return false;
  s.ammo[g]--; s.shots.push({ x: GUNS[g], y: FLOOR - 0.4, tx: x, ty: Math.max(0.5, y), gun: g }); ev.push({ type: "fire", gun: g }); return true;
}
export function step(s: State, dt: number, ev: Event[]) {
  s.clock += dt;
  while (s.queue.length && s.queue[0][0] <= s.clock) { const [, x, t, kind] = s.queue.shift()!; s.rocks.push(rock(s, x, -0.5, aimAt(s, t), kind, speed(s) * (kind === 3 ? 0.75 : 1))); }
  for (const sh of s.shots) { const dx = sh.tx - sh.x, dy = sh.ty - sh.y, d = Math.hypot(dx, dy), go = SHOT * dt; if (d <= go) { sh.x = sh.tx; sh.y = sh.ty; s.bursts.push({ x: sh.tx, y: sh.ty, r: 0, most: BLAST, t: 0, chain: 0 }); sh.gun = -1; } else { sh.x += (dx / d) * go; sh.y += (dy / d) * go; } }
  s.shots = s.shots.filter((sh) => sh.gun >= 0);
  for (const b of s.bursts) { b.t += dt; b.r = b.t < GROW ? b.most * Math.sin((b.t / GROW) * Math.PI / 2) : b.t < GROW + HOLD ? b.most : b.most * Math.max(0, 1 - (b.t - GROW - HOLD) / 0.3); }
  for (const r of s.rocks) {
    r.t += dt; r.x += (r.vx + (r.kind === 2 ? Math.sin(r.t * 2.2 + r.sway) * 1.6 : 0)) * dt; r.y += r.vy * dt;
    if (r.x < 0.2 || r.x > W - 0.2) r.vx = -r.vx;
    if (r.kind === 1 && r.y > r.split && r.hp > 0) { r.hp = 0; for (const k of [-1, 0, 1]) { const c = rock(s, r.x, r.y, Math.min(W - 0.5, Math.max(0.5, r.x + k * 3 + (FLOOR - r.y) * r.vx / r.vy)), 0, speed(s) * 1.1); s.rocks.push(c); } }
  }
  // Bursts take rocks, and each rock taken bursts a little in turn.
  for (const r of s.rocks) {
    if (r.hp <= 0) continue;
    const b = s.bursts.find((q) => q.r > 0.05 && Math.hypot(q.x - r.x, q.y - r.y) < q.r + 0.18);
    if (!b) continue;
    if (--r.hp > 0) { r.vy *= 0.6; continue; }
    const chain = b.chain + 1, points = (r.kind === 0 ? 25 : r.kind === 3 ? 60 : 40) * mult(s) * Math.min(5, chain);
    s.score += points; ev.push({ type: "pop", x: r.x, y: r.y, chain, points, kind: r.kind });
    s.bursts.push({ x: r.x, y: r.y, r: 0, most: CHAIN, t: 0, chain });
  }
  for (const r of s.rocks) {
    if (r.hp <= 0 || r.y < FLOOR - 0.2) continue;
    r.hp = 0; s.bursts.push({ x: r.x, y: FLOOR - 0.2, r: 0, most: 0.9, t: 0, chain: 99 });
    const town = TOWNS.findIndex((x, i) => s.towns[i] && Math.abs(x - r.x) < 0.75); if (town >= 0) { s.towns[town] = false; ev.push({ type: "hit", x: r.x, town }); }
    const gun = GUNS.findIndex((x) => Math.abs(x - r.x) < 0.6); if (gun >= 0) s.ammo[gun] = 0;
  }
  s.rocks = s.rocks.filter((r) => r.hp > 0 && r.y < FLOOR + 1); s.bursts = s.bursts.filter((b) => b.t < GROW + HOLD + 0.3);
  if (!s.towns.some(Boolean)) { ev.push({ type: "lost" }); return; }
  if (!s.queue.length && !s.rocks.length && !s.shots.length && !s.bursts.length) {
    const bonus = (s.ammo.reduce((a, b) => a + b, 0) * 5 + s.towns.filter(Boolean).length * 100) * mult(s); s.score += bonus;
    // A lost town comes back now and then, less often as the score grows.
    while (s.score >= 8000 * (s.saved + 1) ** 1.6) { s.saved++; const t = s.towns.indexOf(false); if (t >= 0) { s.towns[t] = true; ev.push({ type: "back", town: t }); } }
    ev.push({ type: "wave", bonus, wave: s.wave }); nextWave(s);
  }
}
/** Where a rock will be in t seconds, ignoring sways and splits. */
export const ahead = (r: Rock, t: number): [number, number] => [r.x + r.vx * t, r.y + r.vy * t];
/** A good place to burst now: the rock that lands soonest, led by the time the shot takes. */
export function aim(s: State, skip: Set<number>): [number, number, number] | null {
  const live = s.rocks.filter((r) => !skip.has(r.id) && r.y > 0.4).sort((a, b) => (FLOOR - a.y) / a.vy - (FLOOR - b.y) / b.vy);
  for (const r of live) {
    const g = gunFor(s, r.x); if (g < 0) return null;
    let t = 0.3; for (let k = 0; k < 4; k++) { const [x, y] = ahead(r, t); t = Math.hypot(x - GUNS[g], y - FLOOR) / SHOT + GROW * 0.6; }
    const [x, y] = ahead(r, t); if (y < FLOOR - 1.5 && x > 0 && x < W) return [x, y, r.id];
  }
  return null;
}
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.seed, s.wave, s.score, s.next, s.saved].every(num) && Array.isArray(s.towns) && s.towns.length === TOWNS.length && Array.isArray(s.ammo) && s.ammo.length === 3 && Array.isArray(s.queue) && Array.isArray(s.rocks) && s.towns.some(Boolean);
/** What is kept: the wave as it began, so a reload starts the wave again. */
export const fresh = (s: State): State => { const t: State = JSON.parse(JSON.stringify(s)); t.rocks = []; t.shots = []; t.bursts = []; return t; };

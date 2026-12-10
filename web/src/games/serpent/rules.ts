// Rules of Gem Serpent. No imports, so check.mjs can play it in Node as it is.
// The serpent moves freely. What it eats becomes its body, and three of a colour in a row burst out of it again.

export const AW = 10, AH = 15, GAP = 0.44, HEAD = 0.3, LINE = 0.1, NECK = 0.46;
/** A piece of body. off: how far it still has to slide to its place. */
export interface Piece { c: number; off: number }
export interface Gem { x: number; y: number; c: number; /** Seconds left, or 0 for as long as it takes. */ life: number; t: number; rich: 0 | 1 }
export interface Pillar { x: number; y: number; r: number; /** Below 0 it is still growing and harmless. */ t: number; life: number }
export interface Beetle { x: number; y: number; a: number; t: number; out: number }
export const GHOST = 0, MAGNET = 1, SURGE = 2;
export interface Gift { k: number; x: number; y: number; life: number }
/** A line that burns from wall to wall after a warning. */
export interface Beam { x: number; y: number; a: number; t: number }
export interface Rival { x: number; y: number; a: number; path: number[]; rest: number; n: number; c: number; t: number; turn: number; goal: number }
export type Event = { e: "eat"; c: number; x: number; y: number; combo: number; n: number } | { e: "burst"; c: number; n: number; chain: number; points: number; at: [number, number][] } | { e: "gift"; k: number } | { e: "pillar" | "beam" | "fire" | "rival" | "beetle" | "over" | "scrape" | "late" } | { e: "cut"; n: number; x: number; y: number } | { e: "smash"; x: number; y: number; n: number } | { e: "broke"; x: number; y: number; n: number } | { e: "phase"; n: number } | { e: "rich" } | { e: "close"; n: number };

export interface State {
  seed: number; t: number; x: number; y: number; a: number; want: number;
  /** Points 0.1 apart that the head passed, newest last, x and y in turn; rest is how far it is past the last. */
  path: number[]; rest: number; body: Piece[];
  gems: Gem[]; pillars: Pillar[]; beetles: Beetle[]; gifts: Gift[]; beams: Beam[]; rivals: Rival[];
  points: number; eaten: number; combo: number; fresh: number; bursts: number; best: number; most: number; scrape: number; graze: number; /** Above 0 while sliding along the edge. */ wall: number;
  ghost: number; magnet: number; surge: number; safe: number; phase: number;
  giftAt: number; pillarAt: number; beetleAt: number; beamAt: number; rivalAt: number; richAt: number;
  over: 0 | 1; by: string;
}
export const COLOURS = 4, PHASE = 22;
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) >>> 0; let t = s.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export function begin(seed: number): State {
  const s: State = { seed: seed >>> 0 || 1, t: 0, x: AW / 2, y: AH * 0.62, a: -Math.PI / 2, want: -Math.PI / 2, path: [], rest: 0, body: [{ c: 0, off: 0 }, { c: 1, off: 0 }, { c: 2, off: 0 }], gems: [], pillars: [], beetles: [], gifts: [], beams: [], rivals: [], points: 0, eaten: 0, combo: 0, fresh: 0, bursts: 0, best: 0, most: 3, scrape: 0, graze: 0, wall: 0, ghost: 0, magnet: 0, surge: 0, safe: 0, phase: 0, giftAt: 14, pillarAt: 20, beetleAt: 46, beamAt: 112, rivalAt: 74, richAt: 25, over: 0, by: "" };
  for (let i = 30; i >= 0; i--) s.path.push(s.x, s.y + i * LINE); for (let i = 0; i < 4; i++) addGem(s); return s;
}
export const speed = (s: State) => (3.1 + 2.5 * (1 - Math.exp(-s.t / 110))) * (s.surge > 0 ? 1.25 : 1) * Math.min(1, 0.55 + s.t * 0.6);
/** Radians a second: the faster, the tighter, so a turn always needs the same room. */
export const turning = (s: State) => speed(s) / 0.62;
export const colours = (t: number) => (t < 50 ? 3 : t < 130 ? 4 : 5);
/** Worth more the longer it is and the quicker it eats. */
export const times = (s: State) => Math.min(5, 1 + Math.floor(s.combo / 4)) + Math.floor(s.body.length / 10);
/** Place on the trail this far behind the head. */
export function trail(s: { path: number[]; rest: number; x: number; y: number }, d: number): [number, number] {
  if (d <= s.rest) { const n = s.path.length - 2, k = s.rest ? d / s.rest : 0; return [s.x + (s.path[n] - s.x) * k, s.y + (s.path[n + 1] - s.y) * k]; }
  const q = (d - s.rest) / LINE, i = Math.floor(q), k = q - i, n = s.path.length - 2 - i * 2; if (n < 2) return [s.path[0], s.path[1]];
  return [s.path[n] + (s.path[n - 2] - s.path[n]) * k, s.path[n + 1] + (s.path[n - 1] - s.path[n + 1]) * k];
}
export const behind = (s: State, i: number) => NECK + i * GAP + s.body[i].off;
const dist = (a: number, b: number, c: number, d: number) => Math.hypot(a - c, b - d);

/** A free spot: away from the head, walls, body and everything that stands there. */
function free(s: State, room: number, far: number, edge = 0.9): [number, number] | null {
  for (let n = 0; n < 40; n++) {
    const x = edge + rnd(s) * (AW - edge * 2), y = edge + rnd(s) * (AH - edge * 2); if (dist(x, y, s.x, s.y) < far) continue;
    if (s.pillars.some((p) => dist(x, y, p.x, p.y) < p.r + room) || s.gems.some((g) => dist(x, y, g.x, g.y) < 1.1) || s.gifts.some((g) => dist(x, y, g.x, g.y) < 1.2)) continue;
    let ok = true; for (let i = 0; i < s.body.length; i += 2) { const [a, b] = trail(s, behind(s, i)); if (dist(x, y, a, b) < Math.min(0.75, room)) { ok = false; break; } } if (ok) return [x, y];
  }
  return null;
}
function addGem(s: State, rich = false) {
  const p = free(s, 0.8, 2, rich ? 0.6 : 0.95); if (!p) return; const k = colours(s.t);
  // There is always one to match the front of the body, if only somewhere awkward.
  let c = Math.floor(rnd(s) * k); const first = s.body[0]?.c; if (!rich && first !== undefined && first < k && !s.gems.some((g) => g.c === first && !g.rich)) c = first;
  s.gems.push({ x: p[0], y: p[1], c, life: rich ? 6 : 0, t: 0, rich: rich ? 1 : 0 });
}

/** Three or more of a colour side by side come off, and so do those that meet through it. */
function match(s: State, out: Event[]) {
  let chain = 0;
  for (;;) {
    let from = -1, to = -1; for (let i = 0; i < s.body.length; ) { let j = i; while (j < s.body.length && s.body[j].c === s.body[i].c) j++; if (j - i >= 3) { from = i; to = j; break; } i = j; }
    if (from < 0) break; chain++; const n = to - from, at: [number, number][] = []; for (let i = from; i < to; i++) at.push(trail(s, behind(s, i))); const points = Math.round(n * n * 1.2 * chain) * times(s), c = s.body[from].c;
    s.body.splice(from, n); for (let i = from; i < s.body.length; i++) s.body[i].off += n * GAP; s.points += points; s.bursts++; s.best = Math.max(s.best, chain); out.push({ e: "burst", c, n, chain, points, at });
  }
}
function swallow(s: State, g: Gem, out: Event[]) {
  s.combo = s.fresh > 0 ? s.combo + 1 : 1; s.fresh = 3.2; s.eaten++; const n = (g.rich ? 12 : 1) * times(s); s.points += n; out.push({ e: "eat", c: g.rich ? 7 : g.c, x: g.x, y: g.y, combo: s.combo, n });
  if (!g.rich) { for (const p of s.body) p.off -= GAP; s.body.unshift({ c: g.c, off: -0.2 }); s.most = Math.max(s.most, s.body.length); match(s, out); }
}

export function steer(s: State, a: number) { s.want = a; }
const turnTo = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
/** Moves a head on and remembers the way. */
function advance(q: { x: number; y: number; a: number; path: number[]; rest: number }, d: number, keep: number) {
  const x = q.x + Math.cos(q.a) * d, y = q.y + Math.sin(q.a) * d; let left = q.rest + d;
  while (left >= LINE) { const n = q.path.length - 2, ox = q.path[n], oy = q.path[n + 1], k = LINE / Math.max(LINE, dist(x, y, ox, oy)); q.path.push(ox + (x - ox) * k, oy + (y - oy) * k); left -= LINE; }
  q.x = x; q.y = y; q.rest = Math.min(LINE, dist(x, y, q.path[q.path.length - 2], q.path[q.path.length - 1])); const most = Math.ceil(keep / LINE) * 2 + 8; if (q.path.length > most + 120) q.path.splice(0, q.path.length - most);
}

export function step(s: State, dt: number, out: Event[]) {
  if (s.over) return;
  s.t += dt; for (const k of ["fresh", "ghost", "magnet", "surge", "safe", "graze", "wall"] as const) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt);
  if (s.fresh <= 0 && s.combo) s.combo = 0;
  const d = turnTo(s.a, s.want), w = turning(s) * dt, v = speed(s); s.a += Math.abs(d) < w ? d : Math.sign(d) * w;
  advance(s, v * dt, NECK + s.body.length * GAP + 6);
  for (const p of s.body) p.off = p.off > 0 ? Math.max(0, p.off - dt * (5 + p.off * 4)) : Math.min(0, p.off + dt * v * 1.15);

  // ---- what the head touches ----
  let hit = ""; const M = HEAD;
  // The wall never hurts: it turns the head along itself, out of a corner if need be, until the player steers away.
  if (s.x < M || s.x > AW - M) { const side = s.x < M ? -1 : 1; s.x = side < 0 ? M : AW - M; if (Math.cos(s.a) * side > 0) { const up = s.y < 1 ? 1 : s.y > AH - 1 ? -1 : Math.sign(Math.sin(s.a)) || 1; s.a = s.want = (up * Math.PI) / 2; s.wall = 0.15; } }
  if (s.y < M || s.y > AH - M) { const side = s.y < M ? -1 : 1; s.y = side < 0 ? M : AH - M; if (Math.sin(s.a) * side > 0) { const on = s.x < 1 ? 1 : s.x > AW - 1 ? -1 : Math.sign(Math.cos(s.a)) || 1; s.a = s.want = on > 0 ? 0 : Math.PI; s.wall = 0.15; } }
  for (const p of s.pillars) if (p.t > 0 && dist(s.x, s.y, p.x, p.y) < p.r + M * 0.75) { if (s.surge > 0) { p.life = 0; s.points += 5 * times(s); out.push({ e: "smash", x: p.x, y: p.y, n: 5 * times(s) }); } else if (s.ghost <= 0) { hit = "rock"; const a = Math.atan2(s.y - p.y, s.x - p.x); s.x = p.x + Math.cos(a) * (p.r + M * 0.75); s.y = p.y + Math.sin(a) * (p.r + M * 0.75); } }
  let near = 9; if (s.ghost <= 0) for (let i = 3; i < s.body.length; i++) { const [x, y] = trail(s, behind(s, i)), q = dist(s.x, s.y, x, y); if (i > 5) near = Math.min(near, q); if (q < 0.4) { hit = "self"; break; } }
  for (const q of s.rivals) if (q.t > 0) for (let i = 0; i <= q.n; i++) { const [x, y] = trail(q, i * GAP); if (dist(s.x, s.y, x, y) < 0.46) { if (s.surge > 0) { fell(s, q, out); break; } if (s.ghost <= 0) hit = "rival"; } } s.rivals = s.rivals.filter((q) => q.t > -9);
  if (near < 0.62 && !hit && s.graze <= 0) { s.graze = 1.2; const n = 2 * times(s); s.points += n; out.push({ e: "close", n }); }
  for (const b of s.beams) if (b.t > 0 && b.t < 0.5 && s.ghost <= 0 && Math.abs((s.x - b.x) * Math.sin(b.a) - (s.y - b.y) * Math.cos(b.a)) < 0.34) hit = "beam";
  if (hit && s.safe <= 0) { if (s.scrape === 0) out.push({ e: "scrape" }); s.scrape += dt * (hit === "rock" ? 0.55 : hit === "beam" ? 3 : 1.15); if (s.scrape > 0.2) { s.over = 1; s.by = hit; out.push({ e: "over" }); return; } } else s.scrape = Math.max(0, s.scrape - dt * 0.8);

  // ---- food ----
  for (let i = s.gems.length - 1; i >= 0; i--) {
    const g = s.gems[i]; g.t += dt; if (s.magnet > 0) { const q = dist(s.x, s.y, g.x, g.y); if (q < 4) { const k = ((5.5 - q) * 1.9 * dt) / Math.max(0.2, q); g.x += (s.x - g.x) * k; g.y += (s.y - g.y) * k; } }
    if (dist(s.x, s.y, g.x, g.y) < 0.66) { s.gems.splice(i, 1); swallow(s, g, out); } else if (g.life && g.t > g.life) s.gems.splice(i, 1);
  }
  while (s.gems.filter((g) => !g.rich).length < (s.t < 8 ? 4 : 5)) { const n = s.gems.length; addGem(s); if (s.gems.length === n) break; }
  if (s.t > s.richAt) { s.richAt = s.t + 19 + rnd(s) * 8; addGem(s, true); out.push({ e: "rich" }); }
  for (let i = s.gifts.length - 1; i >= 0; i--) { const g = s.gifts[i]; g.life -= dt; if (dist(s.x, s.y, g.x, g.y) < 0.78) { if (g.k === GHOST) s.ghost = 6; else if (g.k === MAGNET) s.magnet = 8; else s.surge = 6; s.gifts.splice(i, 1); out.push({ e: "gift", k: g.k }); } else if (g.life <= 0) s.gifts.splice(i, 1); }
  if (s.t > s.giftAt) { s.giftAt = s.t + 15 + rnd(s) * 7; const p = free(s, 0.9, 2.5); if (p) s.gifts.push({ k: Math.floor(rnd(s) * 3), x: p[0], y: p[1], life: 9 }); }

  dangers(s, dt, out);
  const phase = Math.floor(s.t / PHASE); if (phase > s.phase) { s.phase = phase; out.push({ e: "phase", n: phase }); }
}

/** A rival comes apart into gems worth eating. */
function fell(s: State, q: Rival, out: Event[]) { const n = (10 + q.n * 2) * times(s); s.points += n; out.push({ e: "broke", x: q.x, y: q.y, n }); for (let i = 1; i <= q.n; i += 2) { const [x, y] = trail(q, i * GAP); if (s.gems.length < 12) s.gems.push({ x: Math.min(AW - 0.5, Math.max(0.5, x)), y: Math.min(AH - 0.5, Math.max(0.5, y)), c: q.c, life: 8, t: 0, rich: 0 }); } q.t = -10; s.rivalAt = s.t + Math.max(12, 26 - s.t * 0.04); }

function dangers(s: State, dt: number, out: Event[]) {
  // Pillars grow in plain sight and crumble again, never so close that nothing fits between them.
  for (const p of s.pillars) { p.t += dt; p.life -= dt; } s.pillars = s.pillars.filter((p) => p.life > 0);
  if (s.t > s.pillarAt) { const most = Math.min(5, 1 + Math.floor(s.t / 30)); s.pillarAt = s.t + (s.pillars.length < most - 1 ? 2 : 7); if (s.pillars.length < most) { const r = 0.42 + rnd(s) * 0.4; for (let n = 0; n < 12; n++) { const p = free(s, 1.9 + r, 3.4, 1.7 + r * 0.5); if (p && !s.pillars.some((q) => dist(q.x, q.y, p[0], p[1]) < q.r + r + 1.5)) { s.pillars.push({ x: p[0], y: p[1], r, t: -1.8, life: 22 + rnd(s) * 14 }); out.push({ e: "pillar" }); break; } } } }
  // Beetles wander about and bite the tail off where they meet it.
  for (const b of s.beetles) {
    b.t += dt; b.out = Math.max(0, b.out - dt); const x = b.x + Math.cos(b.a) * dt * 1.5, y = b.y + Math.sin(b.a) * dt * 1.5; if (x < 0.5 || x > AW - 0.5) b.a = Math.PI - b.a; else b.x = x; if (y < 0.5 || y > AH - 0.5) b.a = -b.a; else b.y = y; b.a += (rnd(s) - 0.5) * dt * 5; for (const p of s.pillars) if (dist(b.x, b.y, p.x, p.y) < p.r + 0.4) b.a = Math.atan2(b.y - p.y, b.x - p.x);
    b.x = Math.min(AW - 0.45, Math.max(0.45, b.x)); b.y = Math.min(AH - 0.45, Math.max(0.45, b.y)); if (b.t < 1.2 || b.out > 0) continue;
    if (dist(b.x, b.y, s.x, s.y) < 0.66) { const n = 4 * times(s); s.points += n; s.combo++; s.fresh = 3.2; b.t = -99; out.push({ e: "smash", x: b.x, y: b.y, n }); continue; }
    if (s.ghost <= 0 && s.surge <= 0 && s.safe <= 0) for (let i = 2; i < s.body.length; i++) { const [px, py] = trail(s, behind(s, i)); if (dist(px, py, b.x, b.y) < 0.46) { const n = s.body.length - i; for (let j = i; j < s.body.length && s.gems.length < 11; j += 2) { const [gx, gy] = trail(s, behind(s, j)); s.gems.push({ x: gx, y: gy, c: s.body[j].c, life: 7, t: 0, rich: 0 }); } s.body.length = i; b.out = 2; b.a += Math.PI; out.push({ e: "cut", n, x: b.x, y: b.y }); break; } }
  }
  s.beetles = s.beetles.filter((b) => b.t > -50);
  if (s.t > s.beetleAt) { s.beetleAt = s.t + 16; if (s.beetles.length < Math.min(3, 1 + Math.floor((s.t - 46) / 60))) { const p = free(s, 0.8, 4); if (p) { s.beetles.push({ x: p[0], y: p[1], a: rnd(s) * 6.28, t: 0, out: 0 }); out.push({ e: "beetle" }); } } }
  // Beams: a thin line first, then it burns for half a second.
  for (const b of s.beams) { const was = b.t; b.t += dt; if (was <= 0 && b.t > 0) out.push({ e: "fire" }); } s.beams = s.beams.filter((b) => b.t < 0.7);
  if (s.t > s.beamAt) { s.beamAt = s.t + Math.max(6, 13 - (s.t - 112) * 0.03); const n = s.t > 170 && rnd(s) < 0.5 ? 2 : 1, a = rnd(s) < 0.5 ? 0 : Math.PI / 2; for (let i = 0; i < n; i++) s.beams.push({ x: a ? 1.2 + rnd(s) * (AW - 2.4) : AW / 2, y: a ? AH / 2 : 1.2 + rnd(s) * (AH - 2.4), a: i ? (a ? 0 : Math.PI / 2) : a, t: -1.7 }); out.push({ e: "beam" }); }
  // A rival eats what it can get. Running into the player breaks it.
  for (const q of s.rivals) {
    q.t += dt; if (q.t < 0) continue; q.turn -= dt;
    if (q.turn <= 0) { q.turn = 0.12; q.goal = think(s, q); }
    const d = turnTo(q.a, q.goal), w = 4.6 * dt; q.a += Math.abs(d) < w ? d : Math.sign(d) * w; advance(q, dt * (2.7 + Math.min(1.2, s.t * 0.005)), (q.n + 2) * GAP + 2); q.x = Math.min(AW - 0.35, Math.max(0.35, q.x)); q.y = Math.min(AH - 0.35, Math.max(0.35, q.y));
    for (let i = s.gems.length - 1; i >= 0; i--) if (dist(s.gems[i].x, s.gems[i].y, q.x, q.y) < 0.6 && !s.gems[i].rich) { s.gems.splice(i, 1); q.n = Math.min(16, q.n + 1); }
    if (q.t > 1) for (let i = 1; i < s.body.length; i++) { const [x, y] = trail(s, behind(s, i)); if (dist(x, y, q.x, q.y) < 0.44) { fell(s, q, out); break; } }
  }
  s.rivals = s.rivals.filter((q) => q.t > -9);
  if (s.t > s.rivalAt && s.rivals.length < (s.t > 165 ? 2 : 1)) { s.rivalAt = s.t + 22; const left = s.x > AW / 2, y = Math.min(AH - 2, Math.max(2, AH - s.y)), x = left ? 0.4 : AW - 0.4, a = left ? 0 : Math.PI, path: number[] = []; for (let i = 60; i >= 0; i--) path.push(x - Math.cos(a) * i * LINE, y); s.rivals.push({ x, y, a, path, rest: 0, n: 6 + Math.min(5, Math.floor(s.t / 60)), c: 5 + (s.rivals.length % 2), t: -1.4, turn: 0, goal: a }); out.push({ e: "rival" }); }
}
/** Where a rival turns: to the nearest gem, unless something is in the way. It does not see the player's body too well. */
function think(s: State, q: Rival) {
  let goal = q.a, best = 99; for (const g of s.gems) { const d = dist(g.x, g.y, q.x, q.y); if (d < best) { best = d; goal = Math.atan2(g.y - q.y, g.x - q.x); } }
  let pick = q.a, score = -99; for (let i = -4; i <= 4; i++) { const a = q.a + i * 0.4; let v = Math.cos(turnTo(a, goal)) * 1.2; for (const d of [0.6, 1.1]) { const x = q.x + Math.cos(a) * d, y = q.y + Math.sin(a) * d; if (x < 0.5 || x > AW - 0.5 || y < 0.5 || y > AH - 0.5) v -= 4; for (const p of s.pillars) if (dist(x, y, p.x, p.y) < p.r + 0.45) v -= 4; if (d < 1) for (let j = 1; j < s.body.length; j += 2) { const [px, py] = trail(s, behind(s, j)); if (dist(x, y, px, py) < 0.4) v -= 2.2; } for (let j = 4; j <= q.n; j += 2) { const [px, py] = trail(q, j * GAP); if (dist(x, y, px, py) < 0.45) v -= 1; } } if (v > score) { score = v; pick = a; } }
  return pick;
}

/** A shorter body, no dangers close by and a moment in which nothing hurts. */
export function rescue(s: State) {
  s.over = 0; s.by = ""; s.scrape = 0; s.body.length = Math.min(s.body.length, Math.max(3, Math.floor(s.body.length * 0.6))); s.safe = 3; s.ghost = 5; s.beams = []; s.rivals = s.rivals.filter((q) => dist(q.x, q.y, s.x, s.y) > 4); s.pillars = s.pillars.filter((p) => dist(p.x, p.y, s.x, s.y) > p.r + 2.4); s.beetles = [];
  // Facing the open water.
  s.a = s.want = Math.atan2(AH / 2 - s.y, AW / 2 - s.x);
}

/** The angle a careful player would steer to. look: seconds ahead. Follows the tail as it moves away. */
export function plan(s: State, look = 1.7, greed = 1): number {
  const v = speed(s), w = turning(s), n = s.body.length, first = s.body[0]?.c, second = s.body[1]?.c; let best = s.want, score = -1e9;
  // Gems are worth more if they go on with a run at the front.
  const goals: [number, number, number][] = s.gems.map((g) => [g.x, g.y, g.rich ? 4 : g.c === first ? (g.c === second ? 5 : 3) : 1 - Math.min(0.9, n * 0.03)]); for (const g of s.gifts) goals.push([g.x, g.y, 3.5]);
  for (let i = -8; i <= 8; i++) {
    const to = s.a + (i / 8) * Math.PI * 0.94; let x = s.x, y = s.y, a = s.a, value = -Math.abs(i) * 0.02, dead = 0, got = 0; const dt = 0.07;
    for (let t = dt; t <= look; t += dt) {
      const d = turnTo(a, to), q = w * dt; a += Math.abs(d) < q ? d : Math.sign(d) * q; x += Math.cos(a) * v * dt; y += Math.sin(a) * v * dt;
      if (x < 0.3 || x > AW - 0.3 || y < 0.3 || y > AH - 0.3) { x = Math.min(AW - 0.3, Math.max(0.3, x)); y = Math.min(AH - 0.3, Math.max(0.3, y)); value -= 0.12; } let bad = false;
      for (const p of s.pillars) if (p.t + t > -0.1 && dist(x, y, p.x, p.y) < p.r + 0.42 && s.surge < t) { bad = true; break; }
      if (!bad && s.ghost < t) for (let j = 3; j < n; j++) { const b = behind(s, j) - v * t; if (b < 0) continue; const [px, py] = trail(s, b); if (dist(x, y, px, py) < 0.58) { bad = true; break; } }
      if (!bad && s.ghost < t) for (const b of s.beams) if (b.t + t > -0.1 && b.t + t < 0.6 && Math.abs((x - b.x) * Math.sin(b.a) - (y - b.y) * Math.cos(b.a)) < 0.5) bad = true;
      if (!bad && s.ghost < t && s.surge < t) for (const r of s.rivals) { if (r.t < -0.8) continue; for (let j = -2; j <= r.n; j++) { const [px, py] = j < 0 ? [r.x - Math.cos(r.a) * j * 0.6, r.y - Math.sin(r.a) * j * 0.6] : trail(r, j * GAP); if (dist(x, y, px, py) < 0.68) { bad = true; break; } } }
      if (bad) { dead = t; break; }
      for (const [gx, gy, worth] of goals) if (dist(x, y, gx, gy) < 0.6) got = Math.max(got, worth * (2 - t / look));
    }
    if (dead) value -= 60 * (1 - dead / look) + 25; else { let pull = 0; for (const [gx, gy, worth] of goals) { const d = dist(x, y, gx, gy); pull = Math.max(pull, (worth * (1 + 0.5 * Math.cos(turnTo(a, Math.atan2(gy - y, gx - x))))) / (1.4 + d)); } value += (pull * 2.2 + got * 2) * greed; const edge = Math.min(x, AW - x, y, AH - y); if (edge < 1.2) value -= (1.2 - edge) * 1.5; }
    if (value > score) { score = value; best = to; }
  }
  return best;
}

const num = (v: unknown) => typeof v === "number" && Number.isFinite(v), list = (v: unknown, keys: string[], most = 80) => Array.isArray(v) && v.length <= most && v.every((o: any) => o && keys.every((k) => num(o[k]))), way = (p: unknown) => Array.isArray(p) && p.length >= 8 && p.length % 2 === 0 && p.length < 9000 && p.every(num);
export function ok(s: any): s is State {
  if (!s || typeof s !== "object") return false; const b: any = begin(1);
  for (const k of Object.keys(b)) if (typeof b[k] === "number" ? !num(s[k]) : typeof b[k] === "string" && typeof s[k] !== "string") return false;
  const inside = (o: any) => Math.abs(o.x - AW / 2) < 12 && Math.abs(o.y - AH / 2) < 14, sane = (o: any) => inside(o) && o.rest >= 0 && o.rest <= LINE + 0.01 && Math.hypot(o.path[o.path.length - 2] - o.x, o.path[o.path.length - 1] - o.y) < 1 && Math.abs(o.a) < 1e4;
  if (!way(s.path) || !sane(s) || Math.abs(s.want) > 1e4 || s.t < 0 || s.t > 1e5) return false;
  return s.over === 0 && list(s.body, ["c", "off"], 400) && s.body.every((p: any) => p.c >= 0 && p.c < 8) && list(s.gems, ["x", "y", "c", "life", "t", "rich"]) && s.gems.every((p: any) => p.c >= 0 && p.c < 8) && list(s.pillars, ["x", "y", "r", "t", "life"]) && list(s.beetles, ["x", "y", "a", "t", "out"]) && list(s.gifts, ["k", "x", "y", "life"]) && s.gifts.every((g: any) => [0, 1, 2].includes(g.k)) && list(s.beams, ["x", "y", "a", "t"]) && list(s.rivals, ["x", "y", "a", "rest", "n", "c", "t", "turn", "goal"], 4) && s.rivals.every((q: any) => way(q.path) && sane(q) && q.n >= 0 && q.c >= 0 && q.c < 8 && q.n < 40);
}

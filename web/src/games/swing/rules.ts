// Rules of Starhook. No imports, so check.mjs can play it in Node as it is. Up is positive; the ground is at 0.

export const G = 22, REACH = 7.2, BODY = 0.38, SAFE_TO = 40;
/** kind 0 plain, 1 gold (a push when let go), 2 glass (breaks after a second), 3 drifting. */
export interface Hook { x: number; y: number; kind: number; held: number; gone: boolean; amp: number; phase: number }
export interface Gem { x: number; y: number; big: boolean }
export interface State {
  seed: number; t: number; x: number; y: number; vx: number; vy: number; hook: number; len: number;
  hooks: Hook[]; gems: Gem[]; made: number; score: number; far: number; chain: number; best: number; air: number; got: number; safe: number;
}
export type Event = { type: "hook"; x: number; y: number } | { type: "let"; exact: boolean; chain: number } | { type: "gem"; x: number; y: number; big: boolean; worth: number } | { type: "flight"; secs: number; worth: number } | { type: "snap"; x: number; y: number } | { type: "zone"; n: number } | { type: "bounce" } | { type: "lost" };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** 0 at the start, 1 a long way in. */
export const hard = (x: number) => Math.min(1, Math.max(0, (x - 30) / 900));
export const zoneOf = (x: number) => Math.floor(Math.max(0, x) / 250);
export const hookX = (h: Hook, t: number) => h.x + (h.kind === 3 ? h.amp * Math.sin(t * 1.1 + h.phase) : 0);
export const hookY = (h: Hook, t: number) => h.y + (h.kind === 3 ? h.amp * 0.4 * Math.cos(t * 2.2 + h.phase) : 0);
/** Points for a flight, a gem, a clean let-go: a chain multiplies them all. */
export const times = (s: State) => Math.min(5, 1 + Math.floor(s.chain / 3));

export function begin(seed: number): State {
  const s: State = { seed: seed | 0, t: 0, x: 0, y: 6, vx: 0, vy: 0, hook: -1, len: 0, hooks: [], gems: [], made: 0, score: 0, far: 0, chain: 0, best: 0, air: 0, got: 0, safe: 0 };
  s.hooks.push({ x: 2.6, y: 10, kind: 0, held: 0, gone: false, amp: 0, phase: 0 }); s.made = 2.6; grow(s);
  s.hook = 0; s.len = Math.hypot(s.x - 2.6, s.y - 10); return s;
}
/** Hooks ahead: always one within reach of a good swing, further apart and stranger as you go. */
function grow(s: State) {
  while (s.made < s.x + 40) {
    const k = hard(s.made), gap = 4.6 + rnd(s) * (1.6 + 2.6 * k), x = s.made + gap, y = 8.6 + rnd(s) * 3.6, r = rnd(s);
    const kind = s.made < 25 ? 0 : r < 0.09 ? 1 : r < 0.09 + 0.22 * k ? 2 : r < 0.09 + 0.22 * k + 0.2 * k ? 3 : 0;
    s.hooks.push({ x, y, kind, held: 0, gone: false, amp: kind === 3 ? 0.8 + rnd(s) * 0.8 : 0, phase: rnd(s) * 6.3 });
    // Gems hang where a fine flight goes, and a big one sits high now and then.
    if (rnd(s) < 0.6) for (let i = 0; i < 3; i++) s.gems.push({ x: s.made + gap * (0.3 + i * 0.16), y: Math.max(3.4, y - 4.6) + i * 0.7, big: false });
    else if (rnd(s) < 0.3) s.gems.push({ x: x - gap * 0.4, y: y + 2.2 + rnd(s), big: true });
    s.made = x;
  }
  const low = s.x - 14, held = s.hooks[s.hook];
  s.hooks = s.hooks.filter((h) => h === held || h.x > low); s.hook = held ? s.hooks.indexOf(held) : -1;
  s.gems = s.gems.filter((g) => g.x > low);
}
/** The hook a press would catch: the nearest one ahead and above, within reach. */
export function target(s: State) {
  let best = -1, near = 1e9;
  s.hooks.forEach((h, i) => { if (h.gone) return; const dx = hookX(h, s.t) - s.x, dy = hookY(h, s.t) - s.y, d = Math.hypot(dx, dy); if (d > REACH || dy < 0.5 || dx < -1) return; const v = d + (dx < 0 ? 4 : 0); if (v < near) { near = v; best = i; } });
  return best;
}
/** The best way to let go: going forward and up, fast. */
export const exact = (s: State) => { const a = Math.atan2(s.vy, s.vx); return s.vx > 3 && a > 0.35 && a < 1.0 && Math.hypot(s.vx, s.vy) > 8; };
export function press(s: State, on: boolean, out: Event[]) {
  if (on && s.hook < 0) {
    const i = target(s); if (i < 0) return;
    const h = s.hooks[i], hx = hookX(h, s.t), hy = hookY(h, s.t); s.hook = i; s.len = Math.max(1.5, Math.hypot(s.x - hx, s.y - hy)); h.held = 0;
    if (s.air > 0.9) { const worth = Math.round(s.air * 8) * times(s); s.score += worth; out.push({ type: "flight", secs: s.air, worth }); }
    s.air = 0; out.push({ type: "hook", x: hx, y: hy });
  } else if (!on && s.hook >= 0) {
    const h = s.hooks[s.hook], good = exact(s); s.hook = -1; s.air = 0;
    if (h.kind === 1) { s.vx *= 1.2; s.vy = Math.max(s.vy, 0) * 1.2 + 2; }
    s.chain = good ? s.chain + 1 : 0; s.best = Math.max(s.best, s.chain); if (good) s.score += 5 * times(s);
    out.push({ type: "let", exact: good, chain: s.chain });
  }
}
export function step(s: State, dt: number, out: Event[]) {
  s.t += dt; s.safe = Math.max(0, s.safe - dt);
  s.vy -= G * dt; s.x += s.vx * dt; s.y += s.vy * dt;
  if (s.hook >= 0) {
    const h = s.hooks[s.hook], hx = hookX(h, s.t), hy = hookY(h, s.t), dx = s.x - hx, dy = s.y - hy, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    if (d > s.len) { s.x = hx + nx * s.len; s.y = hy + ny * s.len; const along = s.vx * nx + s.vy * ny; if (along > 0) { s.vx -= along * nx; s.vy -= along * ny; } }
    // A gentle push through the bottom of the swing, so a line never dies away.
    if (ny < -0.8 && s.vx > 0) { const sp = Math.hypot(s.vx, s.vy); if (sp < 14) { s.vx *= 1 + dt * 1.2; s.vy *= 1 + dt * 1.2; } }
    // Too short a line swings round and round: it is slowly let out instead.
    s.len = Math.min(REACH, s.len + dt * 0.4);
    h.held += dt; if (h.kind === 2 && h.held > 1.1) { h.gone = true; s.hook = -1; s.chain = 0; out.push({ type: "snap", x: hx, y: hy }); }
  } else s.air += dt;
  const sp = Math.hypot(s.vx, s.vy); if (sp > 22) { s.vx *= 22 / sp; s.vy *= 22 / sp; }
  if (s.y > 20) { s.y = 20; s.vy = Math.min(0, s.vy); }
  if (s.x > s.far) { const z = zoneOf(s.far); s.score += Math.floor(s.x) - Math.floor(s.far); s.far = s.x; if (zoneOf(s.x) > z) { s.score += 50; out.push({ type: "zone", n: zoneOf(s.x) }); } }
  for (let i = s.gems.length - 1; i >= 0; i--) { const g = s.gems[i]; if (Math.hypot(s.x - g.x, s.y - g.y) < BODY + (g.big ? 0.6 : 0.42)) { s.gems.splice(i, 1); s.got++; const worth = (g.big ? 20 : 3) * times(s); s.score += worth; out.push({ type: "gem", x: g.x, y: g.y, big: g.big, worth }); } }
  if (s.y < BODY) {
    // The first stretch is soft, and so is the moment after a rescue.
    if (s.x < SAFE_TO || s.safe > 0) { s.y = BODY; s.vy = 13; s.vx = Math.max(s.vx, 5); s.hook = -1; s.chain = 0; out.push({ type: "bounce" }); }
    else { out.push({ type: "lost" }); return; }
  }
  if (s.made < s.x + 40) grow(s);
}
/** Back on a line, high up, with the way ahead clear. */
export function rescue(s: State) {
  let i = s.hooks.findIndex((h) => !h.gone && h.x > s.x); if (i < 0) { s.hooks.push({ x: s.x + 3, y: 10, kind: 0, held: 0, gone: false, amp: 0, phase: 0 }); i = s.hooks.length - 1; }
  const h = s.hooks[i]; h.kind = 0; s.hook = i; s.x = h.x - 3; s.y = h.y - 3; s.len = Math.hypot(3, 3); s.vx = 0; s.vy = 0; s.chain = 0; s.safe = 2;
}
/** What a careful player does now: lets go when flying well, and catches a hook ahead once it can swing under it. */
export function want(s: State, early = 0): boolean {
  if (s.hook >= 0) {
    const h = s.hooks[s.hook], hx = hookX(h, s.t);
    if (h.kind === 2 && h.held > 0.9) return false;
    if (s.x < hx || s.vy < 0) return true;
    return !(Math.atan2(s.vy, s.vx) > 0.5 - early && s.vx > 3);
  }
  const i = target(s); if (i < 0) return false;
  const h = s.hooks[i], hx = hookX(h, s.t), hy = hookY(h, s.t), len = Math.hypot(hx - s.x, hy - s.y);
  return hx > s.x + 0.5 && hy - len > 1 && (s.vy < 2 || hx - s.x < 3);
}
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && ["seed", "t", "x", "y", "vx", "vy", "hook", "len", "made", "score", "far", "chain", "best", "air", "got", "safe"].every((k) => num(s[k])) && Array.isArray(s.hooks) && s.hooks.length < 200 && s.hooks.every((h: any) => h && [h.x, h.y, h.kind, h.held, h.amp, h.phase].every(num)) && Array.isArray(s.gems) && s.gems.length < 400 && s.hook < s.hooks.length;

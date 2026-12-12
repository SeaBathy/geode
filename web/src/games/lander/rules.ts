// Rules of Moon Lander. No imports, so check.mjs can play it in Node as it is. y grows downwards.

export const W = 12, H = 20, POWER = 4.6, TURN = 3.2;
export interface Level { ground: number[]; pad: [number, number]; gravity: number; wind: number; fuel: number; start: [number, number] }
export interface State { x: number; y: number; vx: number; vy: number; a: number; fuel: number; t: number; done: "" | "landed" | "crashed" }
export type Event = { type: "landed"; soft: number } | { type: "crashed" };

const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Ground heights every half unit across. Later levels: rougher ground, narrower pads further away, stronger pull and wind. */
/** A level the careful pilot has landed with fuel to spare. */
export function make(n: number, seed: number): Level {
  for (let k = 0; ; k++) { const l = shape(n, seed + k * 104729); if (k > 40 || flies(l)) return l; }
}
function flies(l: Level) { const s = begin(l), ev: Event[] = []; for (let t = 0; t < 60 && !s.done; t += 1 / 60) { const [tilt, burn] = pilot(l, s); step(l, s, 1 / 60, tilt, burn, ev); } return s.done === "landed" && s.fuel > l.fuel * 0.15; }
function shape(n: number, seed: number): Level {
  const r = rng(seed), e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n, k = Math.min(1, e / 60), cols = W * 2 + 1;
  const padW = Math.max(1.4, 3.2 - 1.8 * k), side = r() < 0.5, padX = side ? 0.8 + r() * (W / 2 - padW - 1) : W / 2 + r() * (W / 2 - padW - 0.8), padY = H - 2.5 - r() * (2 + 4 * k);
  const ground: number[] = []; let y = H - 2 - r() * 3;
  for (let i = 0; i < cols; i++) { const x = i / 2; if (x >= padX - 0.25 && x <= padX + padW + 0.25) { ground.push(padY); y = padY; continue; } y = Math.min(H - 0.6, Math.max(H - 4 - 7 * k, y + (r() - 0.5) * (1 + 3.5 * k))); ground.push(y); }
  return { ground, pad: [padX, padX + padW], gravity: 1.6 + 1.4 * k, wind: e > 15 ? (r() - 0.5) * 1.2 * k : 0, fuel: 12 - 3 * k, start: [side ? W - 2 : 2, 2.5] };
}
export const begin = (l: Level): State => ({ x: l.start[0], y: l.start[1], vx: l.start[0] < W / 2 ? 0.8 : -0.8, vy: 0, a: 0, fuel: l.fuel, t: 0, done: "" });
export const groundAt = (l: Level, x: number) => { const i = Math.max(0, Math.min(l.ground.length - 2, Math.floor(x * 2))), f = x * 2 - i; return l.ground[i] + (l.ground[i + 1] - l.ground[i]) * f; };
/** tilt: wanted angle (-1 left to 1 right of straight up); burn: engine on. */
export function step(l: Level, s: State, dt: number, tilt: number, burn: boolean, ev: Event[]) {
  if (s.done) return;
  s.t += dt;
  const want = Math.max(-1, Math.min(1, tilt)) * 1.05; s.a += Math.max(-TURN * dt, Math.min(TURN * dt, want - s.a));
  const on = burn && s.fuel > 0;
  if (on) { s.fuel = Math.max(0, s.fuel - dt); s.vx += Math.sin(s.a) * POWER * dt; s.vy -= Math.cos(s.a) * POWER * dt; }
  s.vy += l.gravity * dt; s.vx += l.wind * dt;
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (s.x < 0.4) { s.x = 0.4; s.vx = Math.abs(s.vx) * 0.3; } if (s.x > W - 0.4) { s.x = W - 0.4; s.vx = -Math.abs(s.vx) * 0.3; }
  if (s.y < 0.5) { s.y = 0.5; s.vy = Math.max(0, s.vy); }
  // The feet touch down.
  const foot = s.y + 0.42, left = groundAt(l, s.x - 0.32), right = groundAt(l, s.x + 0.32);
  if (foot >= Math.min(left, right)) {
    const onPad = s.x - 0.32 >= l.pad[0] && s.x + 0.32 <= l.pad[1], soft = s.vy < 2.3 && Math.abs(s.vx) < 1.2 && Math.abs(s.a) < 0.3;
    if (onPad && soft) { s.done = "landed"; s.y = groundAt(l, s.x) - 0.42; ev.push({ type: "landed", soft: 1 - s.vy / 2.3 }); }
    else { s.done = "crashed"; ev.push({ type: "crashed" }); }
  }
}
/** A careful pilot: over the pad first, then down slowly and straight. Returns tilt and burn. */
export function pilot(l: Level, s: State): [number, boolean] {
  const mid = (l.pad[0] + l.pad[1]) / 2, dx = mid - s.x, padY = groundAt(l, mid), high = padY - s.y - 0.42;
  // Stay well above anything between here and the pad.
  let peak = padY; for (let x = Math.min(s.x, mid); x <= Math.max(s.x, mid); x += 0.25) peak = Math.min(peak, groundAt(l, x));
  const clear = s.y + 0.42 < peak - 1.2 || Math.abs(dx) < 0.6;
  const wantVx = Math.max(-2.2, Math.min(2.2, dx * 0.9)), tilt = Math.max(-0.6, Math.min(0.6, (wantVx - s.vx) * 0.55 - l.wind * 0.12));
  const wantVy = !clear ? -1 : Math.abs(dx) > 0.8 ? (high > 4 ? 0.6 : 0.2) : Math.min(2.2, 0.5 + high * 0.35);
  return [Math.abs(dx) < 0.5 && Math.abs(s.vx) < 0.4 ? -s.a * 2 : tilt, s.vy > wantVy || (!clear && s.vy > -1)];
}
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.x, s.y, s.vx, s.vy, s.a, s.fuel, s.t].every(n) && ["", "landed", "crashed"].includes(s.done);

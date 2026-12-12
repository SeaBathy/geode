// Canyon Rally: steer down a winding canyon road, pass the slow cars, pick up gems. No imports. Distance z grows up the screen.

export const W = 9, H = 16, CAR_Y = 12.8;
export interface Car { z: number; lane: number; v: number; g: number }
export interface Pick { z: number; lane: number; kind: "gem" | "boost"; taken: boolean }
export interface State { seed: number; t: number; z: number; x: number; v: number; hearts: number; hurt: number; off: number; boost: number; gems: number; score: number; cars: Car[]; picks: Pick[]; next: number; near: number }
export type Event = { type: "gem"; x: number } | { type: "boost" } | { type: "crash"; x: number } | { type: "pass"; close: boolean } | { type: "lost" };
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** Half the road's width: it narrows the further you go. */
export const half = (z: number) => Math.max(1.55, 2.7 - z / 2500);
/** The road's middle at distance z. */
export const mid = (z: number) => { const room = W / 2 - half(z) - 0.35; return W / 2 + room * (0.62 * Math.sin(z * 0.021) + 0.38 * Math.sin(z * 0.057 + 1.3)); };
export const laneX = (z: number, lane: number) => mid(z) + lane * half(z) * 0.62;
export const begin = (seed: number): State => ({ seed: seed | 0, t: 0, z: 0, x: W / 2, v: 9, hearts: 3, hurt: 0, off: 0, boost: 0, gems: 0, score: 0, cars: [], picks: [], next: 30, near: 0 });
export const top = (s: State) => Math.min(24, 10 + s.z / 220);
export function steer(s: State, tx: number, dt: number) { const sp = 11 * dt, d = Math.max(0.3, Math.min(W - 0.3, tx)) - s.x; s.x += Math.abs(d) < sp ? d : Math.sign(d) * sp; }
export function step(s: State, dt: number, ev: Event[]) {
  if (s.hearts <= 0) return;
  s.t += dt; s.hurt = Math.max(0, s.hurt - dt); s.boost = Math.max(0, s.boost - dt);
  const want = top(s) * (s.boost > 0 ? 1.35 : 1) * (s.off > 0 ? 0.55 : 1);
  s.v += Math.sign(want - s.v) * Math.min(Math.abs(want - s.v), (s.off > 0 ? 30 : 6) * dt);
  s.z += s.v * dt; s.score = Math.floor(s.z / 10) + s.gems * 25;
  // Things ahead: slow cars, gems and boost strips.
  while (s.next < s.z + 30) {
    const q = rnd(s), lane = [-1, 0, 1][Math.floor(rnd(s) * 3)];
    if (q < 0.55) s.cars.push({ z: s.next, lane, v: top(s) * (0.35 + rnd(s) * 0.2), g: Math.floor(rnd(s) * 6) });
    else if (q < 0.92) for (let k = 0; k < 4; k++) s.picks.push({ z: s.next + k * 1.4, lane, kind: "gem", taken: false });
    else s.picks.push({ z: s.next, lane, kind: "boost", taken: false });
    s.next += Math.max(4.5, 11 - s.z / 400) * (0.7 + rnd(s) * 0.6);
  }
  for (const c of s.cars) c.z += c.v * dt;
  // Off the road you slow right down, and a while off it is a crash.
  const edge = Math.abs(s.x - mid(s.z)) - half(s.z);
  if (edge > 0) { s.off += dt; if (s.off > 0.7) crash(s, ev); } else s.off = 0;
  for (const c of s.cars) {
    const dz = c.z - s.z, cx = laneX(c.z, c.lane);
    if (Math.abs(dz) < 1.25 && Math.abs(cx - s.x) < 0.78 && s.hurt <= 0) { crash(s, ev); c.z = s.z - 50; }
  }
  for (const c of s.cars) if (c.z < s.z - 1.3 && c.z > s.z - 1.3 - s.v * dt * 1.5 && c.z > s.z - 40) { const close = Math.abs(laneX(c.z, c.lane) - s.x) < 1.25; if (close) s.near++; ev.push({ type: "pass", close }); }
  s.cars = s.cars.filter((c) => c.z > s.z - 6);
  for (const p of s.picks) {
    if (p.taken || Math.abs(p.z - s.z) > 0.6 || Math.abs(laneX(p.z, p.lane) - s.x) > 0.7) continue;
    p.taken = true; if (p.kind === "gem") { s.gems++; ev.push({ type: "gem", x: laneX(p.z, p.lane) }); } else { s.boost = 2.5; ev.push({ type: "boost" }); }
  }
  s.picks = s.picks.filter((p) => p.z > s.z - 4 && !p.taken);
}
function crash(s: State, ev: Event[]) { if (s.hurt > 0) return; s.hearts--; s.hurt = 1.8; s.off = 0; s.v *= 0.35; s.x = mid(s.z); ev.push({ type: "crash", x: s.x }); if (s.hearts <= 0) ev.push({ type: "lost" }); }
/** A careful driver: keeps to a lane with no car close ahead, and goes for gems. */
export function pilot(s: State): number {
  const look = s.z + Math.max(3, s.v * 0.45);
  let best = 0, cost = 1e9;
  for (const lane of [-1, 0, 1]) {
    let c = Math.abs(laneX(look, lane) - s.x) * 0.3;
    for (const car of s.cars) { const dz = car.z - s.z; if (dz > -1.4 && dz < s.v * 1.1 + 3 && car.lane === lane) c += 100 / (1 + Math.max(0, dz)); }
    for (const p of s.picks) { const dz = p.z - s.z; if (dz > 0 && dz < 10 && p.lane === lane) c -= p.kind === "boost" ? 4 : 2; }
    if (c < cost) { cost = c; best = lane; }
  }
  return laneX(look, best);
}
export const rescue = (s: State) => { s.hearts = 2; s.hurt = 2; s.cars = s.cars.filter((c) => c.z > s.z + 20); s.x = mid(s.z); };
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.seed, s.t, s.z, s.x, s.v, s.hearts, s.hurt, s.off, s.boost, s.gems, s.score, s.next, s.near].every(n) && s.hearts > 0 && Array.isArray(s.cars) && Array.isArray(s.picks);

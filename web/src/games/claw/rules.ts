// Cave Claw: the claw swings; tap to send it down. Whatever it catches comes up slower the heavier it is. No imports. y grows downwards.

export const W = 10, H = 16, PIVOT: [number, number] = [5, 2.4], SWING = 1.25, REACH = 15;
export type Kind = "gem" | "big" | "rock" | "bag" | "moth" | "blast";
export interface Thing { kind: Kind; x: number; y: number; r: number; value: number; weight: number; g: number; vx: number; gone: boolean }
export interface State { seed: number; level: number; time: number; target: number; score: number; t: number; angle: number; len: number; mode: "swing" | "out" | "back"; held: number; things: Thing[]; strong: number; extra: number }
export type Event = { type: "caught"; kind: Kind; value: number } | { type: "grab"; i: number } | { type: "boom"; x: number; y: number } | { type: "won" } | { type: "lost" };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const plan = (n: number) => { const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n; return { target: Math.min(2300, 500 + e * 65), time: 60 }; };
export function begin(level: number, seed: number): State {
  const L = plan(level), s: State = { seed: seed | 0, level, time: L.time, target: L.target, score: 0, t: 0, angle: 0, len: 0, mode: "swing", held: -1, things: [], strong: 0, extra: 0 };
  const e = Math.min(1, level / 40), add = (kind: Kind, n: number) => {
    for (let k = 0; k < n; k++) for (let tries = 0; tries < 40; tries++) {
      const r = kind === "big" ? 0.75 : kind === "rock" ? 0.45 + rnd(s) * 0.45 : kind === "gem" ? 0.25 : kind === "moth" ? 0.3 : 0.4;
      const x = 0.8 + rnd(s) * (W - 1.6), y = (kind === "gem" || kind === "moth" ? 7 : 5.2) + rnd(s) * (H - 6.2 - (kind === "gem" || kind === "moth" ? 1.8 : 0));
      if (s.things.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 0.15)) continue;
      const value = kind === "big" ? 500 : kind === "rock" ? Math.round(r * 40) : kind === "gem" ? 150 + Math.floor(rnd(s) * 3) * 100 : kind === "moth" ? 350 : kind === "bag" ? 0 : 0;
      const weight = kind === "big" ? 7 : kind === "rock" ? 3 + r * 7 : kind === "gem" ? 0.6 : kind === "moth" ? 0.8 : kind === "bag" ? 1.5 : 1;
      s.things.push({ kind, x, y, r, value, weight, g: Math.floor(rnd(s) * 6), vx: kind === "moth" ? (rnd(s) < 0.5 ? -1 : 1) * (0.8 + e) : 0, gone: false }); break;
    }
  };
  add("big", 1 + Math.min(2, Math.floor(level / 15))); add("gem", 6 - Math.floor(e * 2)); add("rock", 4 + Math.floor(e * 5)); add("bag", 2); if (level > 4) add("moth", 1 + Math.floor(e * 2)); if (level > 8) add("blast", 1 + Math.floor(e * 2));
  return s;
}
export const tip = (s: State): [number, number] => [PIVOT[0] + Math.sin(s.angle) * (0.6 + s.len), PIVOT[1] + Math.cos(s.angle) * (0.6 + s.len)];
export function drop(s: State) { if (s.mode === "swing" && s.time > 0) s.mode = "out"; }
export function step(s: State, dt: number, ev: Event[]) {
  if (s.time <= 0 || s.score >= s.target && s.mode === "swing") return;
  s.t += dt; s.time = Math.max(0, s.time - dt);
  for (const o of s.things) if (o.kind === "moth" && !o.gone && s.held !== s.things.indexOf(o)) { o.x += o.vx * dt; if (o.x < 0.6 || o.x > W - 0.6) o.vx *= -1; }
  if (s.mode === "swing") s.angle = Math.sin(s.t * 1.7) * SWING;
  else if (s.mode === "out") {
    s.len += 10 * dt; const [x, y] = tip(s);
    const i = s.things.findIndex((o) => !o.gone && Math.hypot(o.x - x, o.y - y) < o.r + 0.18);
    if (i >= 0) {
      const o = s.things[i];
      if (o.kind === "blast") { o.gone = true; ev.push({ type: "boom", x: o.x, y: o.y }); for (const q of s.things) if (!q.gone && Math.hypot(q.x - o.x, q.y - o.y) < 2.2) q.gone = true; s.mode = "back"; }
      else { s.held = i; s.mode = "back"; ev.push({ type: "grab", i }); }
    } else if (x < 0 || x > W || y > H || s.len > REACH) s.mode = "back";
  } else {
    const heavy = s.held >= 0 ? s.things[s.held].weight : 0, speed = 11 / (1 + heavy * (s.strong > 0 ? 0.08 : 0.2));
    s.len -= speed * dt;
    if (s.held >= 0) { const [x, y] = tip(s), o = s.things[s.held]; o.x = x; o.y = y + o.r * 0.6; }
    if (s.len <= 0) {
      s.len = 0; s.mode = "swing";
      if (s.held >= 0) {
        const o = s.things[s.held]; o.gone = true; s.held = -1;
        let value = o.value;
        if (o.kind === "bag") { const q = rnd(s); if (q < 0.25) { s.strong = 1; s.extra++; value = 0; } else if (q < 0.4) { s.time += 10; value = 0; } else value = 50 + Math.floor(rnd(s) * 8) * 50; }
        s.score += value; ev.push({ type: "caught", kind: o.kind, value });
        if (s.score >= s.target) ev.push({ type: "won" });
      }
    }
  }
  if (s.time <= 0 && s.score < s.target) ev.push({ type: "lost" });
}
/** A sensible player: drops when the claw points at the best catch for the time it takes. */
export function want(s: State, any = false): boolean {
  if (s.mode !== "swing") return false;
  // Any catch will do: is something worth having the first thing on this line?
  if (any) {
    let first: Thing | null = null, near = 1e9;
    for (const o of s.things) { const dx = o.x - PIVOT[0], dy = o.y - PIVOT[1], along = dx * Math.sin(s.angle) + dy * Math.cos(s.angle), off = Math.abs(dx * Math.cos(s.angle) - dy * Math.sin(s.angle)); if (!o.gone && along > 0 && along < near && off < (o.r + 0.18) * 0.7) { first = o; near = along; } }
    return !!first && first.kind !== "blast";
  }
  let best = -1, bestAngle = 0;
  for (const o of s.things) {
    if (o.gone || o.kind === "blast") continue;
    const dx = o.x - PIVOT[0], dy = o.y - PIVOT[1], a = Math.atan2(dx, dy), d = Math.hypot(dx, dy);
    if (Math.abs(a) > SWING) continue;
    // Nothing in the way along that line.
    const blocked = s.things.some((q) => q !== o && !q.gone && Math.hypot(q.x - PIVOT[0], q.y - PIVOT[1]) < d && Math.abs(Math.atan2(q.x - PIVOT[0], q.y - PIVOT[1]) - a) < (q.r + 0.2) / Math.max(1, Math.hypot(q.x - PIVOT[0], q.y - PIVOT[1])) && q.kind !== "moth");
    if (blocked) continue;
    const value = o.kind === "bag" ? 150 : o.value, time = d / 10 + d / (11 / (1 + o.weight * 0.2)), worth = value / time;
    if (worth > best) { best = worth; bestAngle = a; }
  }
  return best > 0 && Math.abs(s.angle - bestAngle) < 0.03;
}
export const rescue = (s: State) => { s.time += 15; };
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.seed, s.level, s.time, s.target, s.score, s.t, s.angle, s.len, s.held, s.strong, s.extra].every(n) && s.time > 0 && ["swing", "out", "back"].includes(s.mode) && Array.isArray(s.things);

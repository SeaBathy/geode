// Rules of Sky Bridge. No imports, so check.mjs can play it in Node as it is.
// Pillars stand on the ground; x grows to the right. Hold to grow a bridge, let go to lay it down.

export const TOP = 13, MID = 0.32;
/** The bridge grows slowly at first, faster later. */
export const grow = (s: { score: number }) => 5.5 + Math.min(3.5, s.score * 0.06);
export interface Pillar { x: number; w: number; gem: number }
/** Phases: wait for a hold, grow while held, fall over, walk across, drop if short or long. */
export type Phase = "wait" | "grow" | "fall" | "walk" | "drop";
export interface State { seed: number; pillars: Pillar[]; at: number; len: number; angle: number; walker: number; phase: Phase; score: number; streak: number; best: number; perfects: number }
export type Event = { type: "perfect"; streak: number; x: number } | { type: "land"; x: number } | { type: "lost" } | { type: "gem"; x: number };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** Narrower pillars and wider gaps as the score climbs, with an easy one now and then. */
function next(s: State) {
  const last = s.pillars[s.pillars.length - 1], k = Math.min(1, s.score / 60), easy = s.score > 5 && rnd(s) < 0.12;
  const first = s.pillars.length < 7, gap = first ? 1.3 + rnd(s) * 1.4 : 1.4 + rnd(s) * (2.2 + 3.2 * k) * (easy ? 0.6 : 1), w = first ? 2.3 + rnd(s) * 0.7 : Math.max(0.55, (easy ? 2.4 : 2.2 - 1.3 * k) * (0.6 + rnd(s) * 0.6));
  s.pillars.push({ x: last.x + last.w + gap, w, gem: Math.floor(rnd(s) * 7) });
}
export function begin(seed: number): State { const s: State = { seed: seed | 0, pillars: [{ x: 0, w: 3, gem: 1 }], at: 0, len: 0, angle: 0, walker: 2.6, phase: "wait", score: 0, streak: 0, best: 0, perfects: 0 }; next(s); next(s); return s; }
export const here = (s: State) => s.pillars[s.at], ahead = (s: State) => s.pillars[s.at + 1];
/** Where the bridge's far end falls, measured from the edge it grows from. */
export const reach = (s: State) => here(s).x + here(s).w + s.len;
export function press(s: State, on: boolean) { if (on && s.phase === "wait") s.phase = "grow"; else if (!on && s.phase === "grow") s.phase = "fall"; }
export function step(s: State, dt: number, ev: Event[]) {
  if (s.phase === "grow") s.len = Math.min(16, s.len + grow(s) * dt);
  else if (s.phase === "fall") {
    s.angle = Math.min(Math.PI / 2, s.angle + dt * 7);
    if (s.angle >= Math.PI / 2) {
      const end = reach(s), p = ahead(s), ok = end >= p.x && end <= p.x + p.w;
      if (ok && Math.abs(end - (p.x + p.w / 2)) <= MID / 2) { s.streak++; s.perfects++; s.best = Math.max(s.best, s.streak); s.score += 1 + Math.min(4, s.streak); ev.push({ type: "perfect", streak: s.streak, x: p.x + p.w / 2 }); }
      else if (ok) { s.streak = 0; s.score += 1; ev.push({ type: "land", x: end }); }
      s.phase = "walk";
      if (!ok) s.streak = 0;
    }
  } else if (s.phase === "walk") {
    const p = ahead(s), end = reach(s), ok = end >= p.x && end <= p.x + p.w, goal = ok ? p.x + p.w - 0.4 : end + 0.2;
    s.walker = Math.min(goal, s.walker + dt * 9);
    if (s.walker >= goal) { if (ok) { s.at++; s.len = 0; s.angle = 0; s.phase = "wait"; next(s); if (s.pillars.length > 8) { s.pillars.shift(); s.at--; } } else s.phase = "drop"; }
  } else if (s.phase === "drop") { s.angle = Math.min(Math.PI, s.angle + dt * 6); if (s.angle >= Math.PI) { ev.push({ type: "lost" }); s.phase = "wait"; s.angle = -1; } }
}
/** Back on the last pillar safely, bridge cleared away. */
export function rescue(s: State) { s.len = 0; s.angle = 0; s.phase = "wait"; s.walker = here(s).x + here(s).w - 0.4; s.streak = 0; }
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.seed, s.at, s.len, s.walker, s.score, s.streak, s.best, s.perfects].every(n) && Array.isArray(s.pillars) && s.pillars.length >= 2 && s.at >= 0 && s.at < s.pillars.length - 1 && s.pillars.every((p: any) => p && [p.x, p.w, p.gem].every(n));

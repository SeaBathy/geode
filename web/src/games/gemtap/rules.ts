// Gem Tap: gems pop out of holes; tap them before they sink, and leave the spiky rocks alone. No imports.

export const W = 9, H = 16, COLS = 3, ROWS = 4;
export const holeAt = (i: number): [number, number] => [1.5 + (i % COLS) * 3, 4.6 + Math.floor(i / COLS) * 3.1];
export type Kind = "gem" | "rock" | "gold" | "heart" | "tough" | "clock";
export interface Pop { kind: Kind; g: number; t: number; up: number; hits: number; gone: boolean }
export interface State { seed: number; t: number; score: number; hearts: number; streak: number; best: number; taps: number; holes: (Pop | null)[]; next: number; rush: number; slow: number; count: number }
export type Event = { type: "got"; hole: number; points: number; kind: Kind; streak: number } | { type: "crack"; hole: number } | { type: "rock"; hole: number } | { type: "missed"; hole: number } | { type: "empty"; hole: number } | { type: "rush" } | { type: "lost" };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const begin = (seed: number): State => ({ seed: seed | 0, t: 0, score: 0, hearts: 3, streak: 0, best: 0, taps: 0, holes: Array(COLS * ROWS).fill(null), next: 0.6, rush: 0, slow: 0, count: 0 });
/** How hard it is: gems come faster and stay up for less time as the gem count climbs. */
const pace = (s: State) => Math.min(1, s.count / 220);
export const RISE = 0.14;
function spawn(s: State) {
  const free = s.holes.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0); if (!free.length) return;
  const i = free[Math.floor(rnd(s) * free.length)], k = pace(s), q = rnd(s);
  let kind: Kind = "gem";
  if (s.rush > 0) kind = q < 0.12 ? "gold" : "gem";
  else if (q < 0.08 + k * 0.22) kind = "rock";
  else if (q < 0.13 + k * 0.22) kind = "gold";
  else if (s.count > 40 && q < 0.13 + k * 0.22 + 0.12 * k) kind = "tough";
  else if (s.hearts < 3 && q > 0.985) kind = "heart";
  else if (s.count > 60 && q > 0.975) kind = "clock";
  const up = (kind === "gold" ? 0.6 : kind === "rock" ? 1.6 : kind === "tough" ? 1.9 : 1.15) * (1.55 - k * 0.75);
  s.holes[i] = { kind, g: Math.floor(rnd(s) * 5), t: 0, up, hits: kind === "tough" ? 2 : 1, gone: false };
}
export function step(s: State, dt0: number, ev: Event[]) {
  const dt = s.slow > 0 ? dt0 * 0.5 : dt0; s.slow = Math.max(0, s.slow - dt0);
  s.t += dt; s.rush = Math.max(0, s.rush - dt0);
  s.next -= dt;
  if (s.next <= 0) { spawn(s); if (s.rush > 0) spawn(s); const k = pace(s); s.next = s.rush > 0 ? 0.18 : (0.85 - k * 0.5) * (0.75 + rnd(s) * 0.5); }
  s.holes.forEach((h, i) => {
    if (!h) return;
    h.t += dt;
    if (h.gone) { if (h.t > 0.25) s.holes[i] = null; return; }
    if (h.t > h.up + RISE * 2) {
      s.holes[i] = null;
      if (h.kind === "gem" || h.kind === "tough") { s.streak = 0; if (s.rush <= 0) { s.hearts--; ev.push({ type: "missed", hole: i }); if (s.hearts <= 0) ev.push({ type: "lost" }); } }
    }
  });
}
/** Is anything worth tapping up in hole i right now? */
export const showing = (h: Pop | null) => !!h && !h.gone && h.t > 0.04 && h.t < h.up + RISE * 1.6;
export function tap(s: State, i: number, ev: Event[]) {
  if (s.hearts <= 0) return;
  const h = s.holes[i];
  if (!showing(h) || !h) { s.streak = 0; ev.push({ type: "empty", hole: i }); return; }
  s.taps++;
  if (h.kind === "rock") { h.gone = true; h.t = 0; s.streak = 0; s.hearts--; ev.push({ type: "rock", hole: i }); if (s.hearts <= 0) ev.push({ type: "lost" }); return; }
  if (--h.hits > 0) { ev.push({ type: "crack", hole: i }); return; }
  h.gone = true; h.t = 0;
  if (h.kind === "heart") { s.hearts = Math.min(3, s.hearts + 1); ev.push({ type: "got", hole: i, points: 0, kind: h.kind, streak: s.streak }); return; }
  if (h.kind === "clock") { s.slow = 4; ev.push({ type: "got", hole: i, points: 0, kind: h.kind, streak: s.streak }); return; }
  s.streak++; s.best = Math.max(s.best, s.streak); s.count++;
  const points = (h.kind === "gold" ? 5 : h.kind === "tough" ? 3 : 1) * (1 + Math.floor(s.streak / 10));
  s.score += points; ev.push({ type: "got", hole: i, points, kind: h.kind, streak: s.streak });
  if (s.count % 40 === 0) { s.rush = 4; ev.push({ type: "rush" }); }
}
/** What a player should tap next: the gem about to sink first; never a rock. */
export function want(s: State): number {
  let best = -1, left = 1e9;
  s.holes.forEach((h, i) => { if (h && showing(h) && h.kind !== "rock" && h.t > 0.12) { const l = h.up + RISE - h.t; if (l < left) { left = l; best = i; } } });
  return best;
}
export const rescue = (s: State) => { s.hearts = 2; s.holes.fill(null); s.streak = 0; s.next = 1; };
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.seed, s.t, s.score, s.hearts, s.streak, s.best, s.taps, s.next, s.rush, s.slow, s.count].every(n) && s.hearts > 0 && Array.isArray(s.holes) && s.holes.length === COLS * ROWS && s.holes.every((h: any) => h === null || (typeof h === "object" && n(h.t) && n(h.up) && n(h.hits) && n(h.g)));

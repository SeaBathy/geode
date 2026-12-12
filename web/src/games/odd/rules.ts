// Odd Gem: one gem in the grid is a little different. Tap it before time runs out. No imports.

export type Kind = "shade" | "turn" | "size";
export interface State { seed: number; score: number; time: number; N: number; odd: number; kind: Kind; amount: number; gem: number; streak: number; t: number; wrong: number }
export const MAX = 12;
function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** A fresh grid: bigger, with a smaller difference, as the score climbs. */
function deal(s: State) {
  s.N = Math.min(8, 2 + Math.floor(s.score / 3));
  s.odd = Math.floor(rnd(s) * s.N * s.N);
  const kinds: Kind[] = s.score < 5 ? ["shade"] : s.score < 12 ? ["shade", "size"] : ["shade", "size", "turn"];
  s.kind = kinds[Math.floor(rnd(s) * kinds.length)];
  const k = Math.pow(0.94, s.score);
  s.amount = s.kind === "shade" ? Math.max(0.07, 0.55 * k) : s.kind === "size" ? Math.max(0.06, 0.4 * k) : Math.max(0.12, 0.9 * k);
  s.gem = Math.floor(rnd(s) * 6);
}
export function begin(seed: number): State { const s: State = { seed: seed | 0, score: 0, time: MAX, N: 2, odd: 0, kind: "shade", amount: 0.5, gem: 0, streak: 0, t: 0, wrong: 0 }; deal(s); return s; }
export type Event = { type: "found"; bonus: number } | { type: "wrong" } | { type: "lost" };
export function step(s: State, dt: number, ev: Event[]) { if (s.time <= 0) return; s.t += dt; s.time -= dt; if (s.time <= 0) { s.time = 0; ev.push({ type: "lost" }); } }
export function tap(s: State, i: number, ev: Event[]) {
  if (s.time <= 0) return;
  if (i === s.odd) {
    s.score++; s.streak++; const bonus = Math.max(0.8, 2.4 - s.score * 0.03) + (s.streak % 5 === 0 ? 2 : 0);
    s.time = Math.min(MAX, s.time + bonus); ev.push({ type: "found", bonus }); deal(s);
  } else { s.streak = 0; s.wrong++; s.time = Math.max(0, s.time - 2); ev.push({ type: "wrong" }); if (s.time <= 0) ev.push({ type: "lost" }); }
}
export const rescue = (s: State) => { s.time = MAX * 0.6; deal(s); };
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.seed, s.score, s.time, s.N, s.odd, s.amount, s.gem, s.streak, s.t, s.wrong].every(n) && s.time > 0 && s.N >= 2 && s.N <= 8 && s.odd >= 0 && s.odd < s.N * s.N && ["shade", "turn", "size"].includes(s.kind);

// Rules of Colour Gate. No imports, so check.mjs can play it in Node as it is. y grows upwards; the ball stays in the middle across.

export const W = 12, G = 26, JUMP = 9.2, BALL = 0.34, BAND = 0.42, COLOURS = [1, 2, 4, 5];
/** ring: a circle cut in four colours, turning. cross: two rings, the inner turning the other way. bar: a row of four colours sliding across. */
export interface Gate { kind: "ring" | "pair" | "bar"; y: number; r: number; spin: number; at: number; passed: boolean }
export interface Orb { y: number; taken: boolean; star: boolean }
export interface State { seed: number; y: number; vy: number; colour: number; score: number; top: number; made: number; gates: Gate[]; orbs: Orb[]; t: number }
export type Event = { type: "star"; y: number } | { type: "swap"; colour: number; y: number } | { type: "pass"; y: number } | { type: "lost" };

function rnd(s: State) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export function begin(seed: number): State { const s: State = { seed: seed | 0, y: 2, vy: 0, colour: 0, score: 0, top: 2, made: 6, gates: [], orbs: [], t: 0 }; grow(s); return s; }
/** Gates ahead: each with a star in its middle and a colour switch after it. They turn faster and come closer as you climb. */
function grow(s: State) {
  while (s.made < s.y + 30) {
    const k = Math.min(1, s.gates.length / 40), n = s.score, kind: Gate["kind"] = n < 3 ? "ring" : rnd(s) < 0.2 + 0.2 * k ? "pair" : rnd(s) < 0.25 ? "bar" : "ring";
    const r = kind === "bar" ? 0 : 2.3 + rnd(s) * 0.6, spin = (0.9 + 1.4 * k + rnd(s) * 0.6) * (rnd(s) < 0.5 ? -1 : 1), y = s.made + (kind === "bar" ? 1.5 : r + 0.6);
    s.gates.push({ kind, y, r, spin, at: rnd(s) * Math.PI * 2, passed: false });
    s.orbs.push({ y, taken: false, star: true }, { y: y + (kind === "bar" ? 2.2 : r + 1.6), taken: false, star: false });
    s.made = y + (kind === "bar" ? 3.6 : r + 3.4) + (1 - k) * 1.2;
  }
}
/** The colour of a ring at an angle (0 to the right, counter-clockwise), after turning by `at`. */
const slice = (angle: number, at: number) => COLOURS[Math.floor((((angle - at) % (Math.PI * 2)) + Math.PI * 4) % (Math.PI * 2) / (Math.PI / 2))];
/** True if the ball touches part of the gate that is not its colour. */
export function hits(s: State, g: Gate, y = s.y): boolean {
  const c = COLOURS[s.colour];
  if (g.kind === "bar") { if (Math.abs(y - g.y) > BAND / 2 + BALL) return false; const off = ((W / 2 - g.at * 2) % W + W) % W; return COLOURS[Math.floor(off / (W / 4))] !== c; }
  for (const [r, at] of g.kind === "pair" ? [[g.r, g.at], [g.r * 0.7, -g.at]] : [[g.r, g.at]]) {
    const d = Math.abs(y - g.y); if (Math.abs(d - r) > BAND / 2 + BALL) continue;
    if (slice(y > g.y ? Math.PI / 2 : -Math.PI / 2, at) !== c) return true;
  }
  return false;
}
export function tap(s: State) { s.vy = JUMP; }
export function step(s: State, dt: number, ev: Event[]) {
  s.t += dt; s.vy = Math.max(-16, s.vy - G * dt); s.y += s.vy * dt;
  if (s.y < 0.5) { s.y = 0.5; s.vy = 0; if (s.top > 3) { ev.push({ type: "lost" }); return; } }
  s.top = Math.max(s.top, s.y);
  if (s.y < s.top - 12) { ev.push({ type: "lost" }); return; }
  for (const g of s.gates) { g.at += g.spin * dt; if (g.kind === "bar") g.at += g.spin * dt * 0.6; if (hits(s, g)) { ev.push({ type: "lost" }); return; } if (!g.passed && s.y > g.y + (g.kind === "bar" ? 0.6 : g.r + 0.5)) { g.passed = true; ev.push({ type: "pass", y: g.y }); } }
  for (const o of s.orbs) if (!o.taken && Math.abs(o.y - s.y) < 0.55) {
    o.taken = true;
    if (o.star) { s.score++; ev.push({ type: "star", y: o.y }); }
    else { let c = s.colour; while (c === s.colour) c = Math.floor(rnd(s) * 4); s.colour = c; ev.push({ type: "swap", colour: COLOURS[c], y: o.y }); }
  }
  grow(s);
  s.gates = s.gates.filter((g) => g.y > s.y - 14); s.orbs = s.orbs.filter((o) => o.y > s.y - 14);
}
/** Would the ball live through the next moment if it tapped now (or not), tapping later only to stay up? */
export function safe(s0: State, now: boolean, secs = 0.9): boolean {
  const s: State = { ...s0, gates: s0.gates.map((g) => ({ ...g })), orbs: s0.orbs.map((o) => ({ ...o })) }, ev: Event[] = [];
  if (now) tap(s);
  let high = s.y;
  for (let t = 0; t < secs; t += 1 / 60) { high = Math.max(high, s.y); if (s.vy < -2 && s.y < high - 0.9) tap(s); ev.length = 0; step(s, 1 / 60, ev); if (ev.some((e) => e.type === "lost")) return false; }
  return true;
}
/** A careful player: taps when tapping is safe and waiting is not, or to keep from sinking. */
export function want(s: State): boolean { if (s.vy > 1.5) return false; const jump = safe(s, true); if (jump) return true; return false; }
/** Back below the last gate passed, still, in a colour the next gate has. */
export function rescue(s: State) { const g = s.gates.find((q) => !q.passed); s.y = g ? g.y - (g.kind === "bar" ? 2.5 : g.r + 1.8) : s.y; s.vy = 0; s.top = s.y; }
const n = (v: unknown) => typeof v === "number" && Number.isFinite(v);
export const ok = (s: any): s is State => !!s && [s.seed, s.y, s.vy, s.colour, s.score, s.top, s.made, s.t].every(n) && Array.isArray(s.gates) && Array.isArray(s.orbs) && s.gates.every((g: any) => g && ["ring", "pair", "bar"].includes(g.kind) && [g.y, g.r, g.spin, g.at].every(n));

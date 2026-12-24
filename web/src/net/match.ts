// Runs a real-time match over a Net: the host steps the game and shares what everyone should see; other phones send
// their controls and draw what arrives, a little behind and smoothed between updates.
import { frameNow } from "../arcade/clock";
import type { Net } from "./session";

export interface NetGame<S, V> {
  begin(players: number, seed: number): S;
  /** One fixed step. inputs[seat] is that seat's latest controls (null before any). Push sounds and the like to ev. */
  step(s: S, dt: number, inputs: any[], ev: any[]): void;
  /** Controls for a computer player. */
  bot(s: S, seat: number, dt: number): any;
  /** What everyone draws: small, plain numbers and arrays. */
  view(s: S): V;
  /** The winner's seat once the match is over, else -1. -2 for a draw. */
  winner(s: S): number;
}
export interface Running<V> {
  /** The picture to draw now (the host's own, or the smoothed shared one). Null until the first arrives. */
  view(): V | null;
  /** This phone's controls; sent to the host. */
  control(d: any): void;
  stop(): void;
}
export const STEP = 1 / 60, SHARE_MS = 50, BEHIND_MS = 100;

/** Blends two pictures: numbers in matching places are mixed, anything else comes from the newer one. Two whole
 *  numbers are never mixed: those are ids, counts and flags, and halfway between card 3 and card 7 is no card at all. */
export function blend(a: any, b: any, f: number): any {
  if (typeof a === "number" && typeof b === "number") return Number.isInteger(a) && Number.isInteger(b) ? b : a + (b - a) * f;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return b.map((x, i) => blend(a[i], x, f));
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) { const o: any = {}; for (const k in b) o[k] = k in a ? blend(a[k], b[k], f) : b[k]; return o; }
  return b;
}

export function run<S, V>(net: Net, g: NetGame<S, V>, on: { event(e: any): void; done(winner: number, view: V): void }, paused: () => boolean): Running<V> {
  let stopped = false;
  if (net.host) {
    const s = g.begin(net.seats.length, net.seed), inputs: any[] = net.seats.map(() => null);
    net.onInput((seat, d) => { inputs[seat] = d; });
    net.onLeave((seat) => { inputs[seat] = null; });
    let last = performance.now(), acc = 0, shared = 0, finished = false, busy = false, before = g.view(s), after = before;
    /** Plays the match up to this moment. */
    const advance = (now: number) => {
      if (stopped || busy || now <= last) return; busy = true;
      try { play(now); } finally { busy = false; }
    };
    const play = (now: number) => {
      let dt = Math.min(0.25, (now - last) / 1000); last = now;
      if (paused() && net.solo) dt = 0;
      acc += dt; const ev: any[] = [];
      while (acc >= STEP) {
        acc -= STEP; if (acc < STEP) before = after;
        net.seats.forEach((seat, i) => { if (seat.bot) inputs[i] = g.bot(s, i, STEP); });
        g.step(s, STEP, inputs, ev); if (acc < STEP * 2) after = g.view(s);
      }
      for (const e of ev) { on.event(e); net.event(e); }
      if (now - shared >= SHARE_MS) { shared = now; net.share(g.view(s)); }
      const w = g.winner(s);
      if (w !== -1 && !finished) { finished = true; const v = g.view(s); net.share(v); net.event({ over: w }); window.setTimeout(() => on.done(w, v), 50); }
    };
    // The game runs on a timer as well as on screen frames, so it keeps going while the host's screen is busy.
    const timer = window.setInterval(() => advance(performance.now()), 1000 / 60);
    /** The host's own screen: the match a moment ago, partway between two steps, so it moves evenly on any screen. */
    const view = () => { const now = frameNow(); advance(now); return blend(before, after, Math.max(-1, Math.min(1, (acc + (now - last) / 1000) / STEP))) as V; };
    const r = { view, control: (d: any) => { inputs[net.me] = d; }, stop() { stopped = true; clearInterval(timer); net.close(); } };
    (globalThis as any).geodeMatch = { host: true, solo: net.solo, me: net.me, seats: net.seats.length, view: r.view };
    return r;
  }
  // A client: keeps the last two pictures and draws a little behind the newest.
  const got: { t: number; v: V }[] = []; let lastSent = 0, pending: any = null, sentJson = "";
  net.onShare((v) => { got.push({ t: performance.now(), v }); if (got.length > 3) got.shift(); });
  net.onEvent((e) => { if (e && typeof e === "object" && "over" in e) { const v = got.at(-1)?.v; if (v) on.done(e.over, v); return; } on.event(e); });
  const flush = window.setInterval(() => {
    if (stopped) return; const now = performance.now();
    if (pending !== null) { const j = JSON.stringify(pending); if (j !== sentJson || now - lastSent > 250) { net.input(pending); sentJson = j; lastSent = now; } }
  }, 33);
  const r = {
    view() {
      if (!got.length) return null; if (got.length === 1) return got[0].v;
      const at = frameNow() - BEHIND_MS, [a, b] = got.length >= 3 && at < got[1].t ? [got[0], got[1]] : [got.at(-2)!, got.at(-1)!];
      const f = Math.max(0, Math.min(1, (at - a.t) / Math.max(1, b.t - a.t)));
      return blend(a.v, b.v, f);
    },
    control: (d: any) => { pending = d; },
    stop() { stopped = true; clearInterval(flush); net.close(); },
  };
  // For the tests: what this phone sees of the match.
  (globalThis as any).geodeMatch = { host: false, solo: false, me: net.me, seats: net.seats.length, view: () => r.view() };
  return r;
}

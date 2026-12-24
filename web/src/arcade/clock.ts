// The time a frame belongs to. A loop that measures the time since its last frame must count from when that frame began,
// not from when its drawing was done: otherwise the drawing time is lost every frame, and on a fast screen (120 frames a
// second) a game crawls or stands still. Every loop's wake() therefore starts its clock with frameNow().
let at = -1;
const raf = window.requestAnimationFrame.bind(window), unraf = window.cancelAnimationFrame.bind(window);

// One error must never stop a game for good. A loop asks for its next frame at the end of this one, so a frame that
// fails would be its last, and the game would stand still. While a game runs, a loop that failed is given its next frame
// anyway; if it goes on failing, the shell is told and starts the game again from its last save.
let trouble: (() => void) | null = null;
const waiting = new Map<FrameRequestCallback, number>(), second = new Map<FrameRequestCallback, { was: number; id: number }>(), failed = new WeakMap<FrameRequestCallback, number>();
/** Frames that may fail one after the other before the game is started again. */
const FAILS = 12;
const drop = () => { for (const q of second.values()) unraf(q.id); second.clear(); };
/** Watches over the running game. Returns what ends the watch. */
export function guard(broken: () => void) { drop(); trouble = broken; return () => { if (trouble === broken) { trouble = null; drop(); } }; }
/** Tells the browser of an error without letting it stop what is going on. */
export const tellError = (e: unknown) => { if (typeof reportError === "function") reportError(e); else setTimeout(() => { throw e; }); };
function ask(f: FrameRequestCallback) {
  const id = raf((t) => {
    if (waiting.get(f) === id) waiting.delete(f); if (second.get(f)?.id === id) second.delete(f);
    at = t;
    try { f(t); failed.delete(f); } catch (e) {
      tellError(e); if (!trouble) return;
      const n = (failed.get(f) ?? 0) + 1; failed.set(f, n);
      if (n >= FAILS) { failed.delete(f); const tell = trouble; setTimeout(() => { if (trouble === tell) tell(); }); } else if (!waiting.has(f)) second.set(f, { was: id, id: ask(f) });
    } finally { at = -1; }
  });
  waiting.set(f, id); return id;
}
// A loop that asks again by itself gets one frame, not two; one that is cancelled gets none.
window.requestAnimationFrame = (f) => { const q = second.get(f); if (q) { second.delete(f); unraf(q.id); } return ask(f); };
window.cancelAnimationFrame = (id) => { unraf(id); for (const [f, n] of waiting) if (n === id) waiting.delete(f); for (const [f, q] of second) if (q.was === id || q.id === id) { unraf(q.id); second.delete(f); waiting.delete(f); } };
/** Inside a frame, the moment that frame began; anywhere else, now. */
export const frameNow = () => (at >= 0 ? at : performance.now());

/**
 * Time to add to a game that moves in fixed steps. Frames never last exactly one or two steps: left alone, a screen of
 * 120 frames a second shows 0 steps, then 2, then 0, which the eye sees as stutter. A frame that lasts nearly a whole
 * number of steps is therefore taken to last exactly that many.
 */
export function evenly(dt: number, step: number) { const n = Math.round(dt / step); return n > 0 && Math.abs(dt - n * step) < step * 0.13 ? n * step : dt; }

/**
 * Notices a phone that can't keep up. Tell it the length of each frame in seconds; it answers true when most of the
 * last second's frames were late, which is the moment to draw fewer pixels. Waits a while before it says so again.
 */
export class Struggle {
  private late = 0; private seen = 0;
  frame(dt: number) {
    // Longer gaps are a pause or a loading hitch, not drawing that is too slow.
    if (dt <= 0 || dt > 0.09) return false; this.seen++; this.late = this.late * 0.96 + (dt > 0.0215 ? 0.04 : 0);
    if (this.seen < 90 || this.late < 0.6) return false; this.seen = 0; this.late = 0; return true;
  }
}

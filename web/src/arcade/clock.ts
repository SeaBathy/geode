// The time a frame belongs to. A loop that measures the time since its last frame must count from when that frame began,
// not from when its drawing was done: otherwise the drawing time is lost every frame, and on a fast screen (120 frames a
// second) a game crawls or stands still. Every loop's wake() therefore starts its clock with frameNow().
let at = -1;
const raf = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = (f) => raf((t) => { at = t; try { f(t); } finally { at = -1; } });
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

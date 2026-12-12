// The ground under every action game: a canvas of fixed world size that fits any screen, a steady clock, and pausing.
import type { Api } from "./types";

export interface Stage {
  readonly canvas: HTMLCanvasElement;
  /** Screen pixels for one world unit, and where the world starts. */
  readonly scale: number; readonly left: number; readonly top: number;
  /** World to host pixels, for api.burst, say, reward and demo(), and back for touches. */
  toHost(x: number, y: number): [number, number];
  toWorld(e: { clientX: number; clientY: number }): [number, number];
  /** Starts the clock again after sleep() said nothing moves. Call it on every touch. */
  wake(): void;
  /** Slows the world for a moment: 0.05 is almost a freeze. For hits and narrow escapes; does nothing in calm mode. */
  slow(factor: number, ms: number): void;
  /** Shakes the picture, 0 to 1. Does nothing in calm mode. */
  shake(power: number): void;
  resize(): void; destroy(): void;
}
export interface StageOptions {
  /** World size that always fits inside the screen. With fill, the world grows to cover the rest; read scale, left and top in draw. */
  width: number; height: number;
  /** One fixed step of STEP seconds. All rules go here, so a game runs the same on every phone. */
  step(dt: number): void;
  /** Draw in world units. mix (0 to 1) is how far the picture is between the last two steps. dt is real seconds, for effects only. */
  draw(c: CanvasRenderingContext2D, mix: number, dt: number): void;
  /** True while nothing moves: the loop then stops. */
  sleep(): boolean;
  /** The pause menu opened or the app went to the background. Save here, and wait for a touch before going on. */
  paused(): void;
}
export const STEP = 1 / 120;

export function stage(api: Api, o: StageOptions): Stage {
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let scale = 1, left = 0, top = 0, dpr = 1, frame = 0, last = 0, rest = 0, jolt = 0, factor = 1, until = 0, was = false, alive = true;
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2.5); canvas.width = Math.round(api.width * dpr); canvas.height = Math.round(api.height * dpr);
    scale = Math.min(api.width / o.width, api.height / o.height); left = (api.width - o.width * scale) / 2; top = (api.height - o.height * scale) / 2; wake();
  }
  function run(now: number) {
    frame = 0; if (!alive) return;
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000), held = api.paused; last = now;
    if (held && !was) o.paused(); was = held;
    if (!held) { if (now > until) factor = 1; rest += dt * factor; while (rest >= STEP && alive) { rest -= STEP; o.step(STEP); } }
    if (!alive) return;
    jolt = Math.max(0, jolt - dt * 3);
    const s = scale * dpr, k = api.look.calm ? 0 : jolt * jolt * 10 * dpr;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(s, 0, 0, s, left * dpr + Math.sin(now * 0.09) * k, top * dpr + Math.cos(now * 0.113) * k);
    o.draw(c, rest / STEP, held ? 0 : dt);
    // While paused the watcher below starts it again.
    if ((!held && (jolt > 0 || !o.sleep())) && !frame) frame = requestAnimationFrame(run);
  }
  const wake = () => { if (!frame && alive) { last = performance.now(); frame = requestAnimationFrame(run); } };
  // The shell marks a covered game inert.
  const cover = api.host.closest("[inert], .stage2"), watch = new MutationObserver(wake); if (cover) watch.observe(cover, { attributes: true, attributeFilter: ["inert"] });
  const hidden = () => { if (document.hidden) { if (!was) { was = true; o.paused(); } } else wake(); };
  document.addEventListener("visibilitychange", hidden);
  resize();
  return {
    canvas, get scale() { return scale; }, get left() { return left; }, get top() { return top; },
    toHost: (x, y) => [left + x * scale, top + y * scale],
    toWorld: (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.x - left) / scale, (e.clientY - r.y - top) / scale]; },
    wake, slow(f, ms) { if (!api.look.calm) { factor = f; until = performance.now() + ms; } }, shake(p) { jolt = Math.max(jolt, p); wake(); },
    resize, destroy() { alive = false; cancelAnimationFrame(frame); watch.disconnect(); document.removeEventListener("visibilitychange", hidden); canvas.remove(); },
  };
}

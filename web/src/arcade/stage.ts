// The ground under every action game: a canvas of fixed world size that fits any screen, a steady clock, and pausing.
import { evenly, frameNow, Struggle } from "./clock";
import { scenic } from "./worlds";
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
  /** False for games that already draw to the edges of the screen, or sit on the scenery. */
  reach?: boolean | "down";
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
  /** Pixels drawn for each one of the page: fewer once the phone falls behind. */
  let most = 2.5; const struggle = new Struggle();
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, most); canvas.width = Math.round(api.width * dpr); canvas.height = Math.round(api.height * dpr);
    scale = Math.min(api.width / o.width, api.height / o.height); left = (api.width - o.width * scale) / 2; top = (api.height - o.height * scale) / 2; stripped = -1e9; wake();
  }
  /** Fills what is left around the world with its own edge, so a sky goes on to the top and the ground to the bottom. The edge is
   *  copied to four thin strips twice a second: copying the whole picture onto itself every frame would cost far too much. */
  const strips = [0, 1, 2, 3].map(() => document.createElement("canvas")); let stripped = -1e9;
  function reach(now: number) {
    const x = Math.round(left * dpr), y = Math.round(top * dpr), W = canvas.width, H = canvas.height, down = o.reach === "down" && scenic(); if (x <= 1 && y <= 1) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (now - stripped > 500) { stripped = now; for (const [i, sx, sy, sw, sh] of [[0, 0, y + 2, W, 1], [1, 0, H - y - 3, W, 1], [2, x + 2, 0, 1, H], [3, W - x - 3, 0, 1, H]] as const) { const e = strips[i]; if (i < 2 ? y <= 1 : x <= 1) continue; e.width = sw; e.height = sh; e.getContext("2d")!.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh); } }
    if (y > 1) { if (!down) c.drawImage(strips[0], 0, 0, W, y + 2); c.drawImage(strips[1], 0, H - y - 2, W, y + 2); }
    if (x > 1) { c.drawImage(strips[2], 0, 0, x + 2, H); c.drawImage(strips[3], W - x - 2, 0, x + 2, H); }
  }
  function run(now: number) {
    frame = 0; if (!alive) return;
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000), held = api.paused; if (!held && last && struggle.frame((now - last) / 1000) && most > 1.3) { most = Math.max(1.25, Math.min(most, devicePixelRatio || 1) * 0.78); resize(); } last = now;
    if (held && !was) o.paused(); was = held;
    if (!held) { if (now > until) factor = 1; rest += evenly(dt, STEP) * factor; while (rest > STEP - 1e-6 && alive) { rest -= STEP; o.step(STEP); } }
    if (!alive) return;
    jolt = Math.max(0, jolt - dt * 3);
    const s = scale * dpr, k = api.look.calm ? 0 : jolt * jolt * 10 * dpr;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(s, 0, 0, s, left * dpr + Math.sin(now * 0.09) * k, top * dpr + Math.cos(now * 0.113) * k);
    o.draw(c, rest / STEP, held ? 0 : dt);
    if (o.reach !== false) reach(now);
    // While paused the watcher below starts it again.
    if ((!held && (jolt > 0 || !o.sleep())) && !frame) frame = requestAnimationFrame(run);
  }
  const wake = () => { if (!frame && alive) { last = frameNow(); frame = requestAnimationFrame(run); } };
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

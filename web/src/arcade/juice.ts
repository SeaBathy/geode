// A drop-in effects layer for any game: a see-through canvas over the game with Gem Manor's particles (shards,
// rings, stars, confetti, smoke) and screen shake, running its own frames only while something is moving. Games call
// it at their big moments and keep drawing as they did.
import { frameNow } from "./clock";
import { ramps } from "../art";
import { Sparks } from "./sparks";

export class Juice {
  readonly fx: Sparks; private canvas = document.createElement("canvas"); private c = this.canvas.getContext("2d")!; private frame = 0; private last = 0; private dpr = 1;
  constructor(private host: HTMLElement, private calm: () => boolean, private shook: HTMLElement | null = null) {
    this.fx = new Sparks(calm);
    this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2"; host.append(this.canvas);
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
  }
  private fit() { const w = this.host.clientWidth, h = this.host.clientHeight; this.dpr = Math.min(devicePixelRatio || 1, 2); const W = Math.round(w * this.dpr), H = Math.round(h * this.dpr); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; } }
  private wake() { if (!this.frame) { this.last = frameNow(); this.frame = requestAnimationFrame((t) => this.tick(t)); } }
  private tick(now: number) {
    this.frame = 0; const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000)); this.last = now; this.fit();
    this.fx.step(dt); const c = this.c; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height); this.fx.draw(c);
    const [sx, sy] = this.fx.offset(); if (this.shook) this.shook.style.transform = sx || sy ? `translate(${sx}px,${sy}px)` : "";
    if (this.fx.busy) this.wake(); else if (this.shook) this.shook.style.transform = "";
  }
  /** A gem of colour g breaking at x, y. */
  gem(x: number, y: number, g: number, size: number, power = 1) { const q = ramps[((g % ramps.length) + ramps.length) % ramps.length]; this.fx.burst(x, y, [q[0], q[1], q[2]], size, power); this.wake(); }
  ring(x: number, y: number, r: number, col?: string) { this.fx.ring(x, y, r, col); this.wake(); }
  stars(x: number, y: number, size: number, n = 6, col?: string) { this.fx.stars(x, y, size, n, col); this.wake(); }
  smoke(x: number, y: number, size: number, n = 6) { this.fx.smoke(x, y, size, n); this.wake(); }
  flash(x: number, y: number, size: number, col = "#fff") { this.fx.add("flash", x, y, { size, life: 0.3, col }); this.wake(); }
  confetti(x: number, y: number, w: number) { this.fx.confetti(x, y, w, this.calm() ? 20 : 80); this.wake(); }
  splinters(x: number, y: number, size: number, col?: string) { this.fx.splinters(x, y, size, col); this.wake(); }
  shake(n: number) { this.fx.shake = Math.max(this.fx.shake, n); this.wake(); }
  destroy() { cancelAnimationFrame(this.frame); if (this.shook) this.shook.style.transform = ""; this.canvas.remove(); }
}

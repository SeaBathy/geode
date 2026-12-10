// Crystals, flying gems and floating words on one transparent canvas over every game, so they all feel alike.
import { gemCanvas, glowCanvas, ramps, starCanvas } from "../art";
import { bitCanvas, worn } from "./goods";

const { abs, cos, exp, max, min, PI, sin } = Math;
const f = (a: number, b: number) => a + (b - a) * Math.random();
const outBack = (t: number) => { const k = t - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };

interface Bit { img: CanvasImageSource; x: number; y: number; vx: number; vy: number; size: number; a: number; spin: number; flip: number; fs: number; life: number; g: number; star: boolean; delay: number; t: number }
interface Fly { gem: number; x: number; y: number; size: number; delay: number; bend: number; t: number }
interface Pop { x: number; y: number; gem: number; size: number; t: number }
interface Words { text: string; x: number; y: number; gem: number; t: number }

export class Fx {
  readonly canvas = document.createElement("canvas");
  effects = "FULL";
  targetX = 0; targetY = 0;
  landed = (_gem: number) => {};
  private c = this.canvas.getContext("2d")!;
  private bits: Bit[] = []; private flying: Fly[] = []; private pops: Pop[] = []; private words: Words[] = [];
  private last = 0; private on = false; private d = 1;
  private shards = new Map<number, HTMLCanvasElement[]>(); private gems = new Map<number, HTMLCanvasElement>(); private glows = new Map<number, HTMLCanvasElement>(); private stars = new Map<number, HTMLCanvasElement>();

  constructor() { this.canvas.className = "fx"; this.canvas.setAttribute("aria-hidden", "true"); }
  resize() { this.d = min(devicePixelRatio || 1, 2); this.canvas.width = innerWidth * this.d; this.canvas.height = innerHeight * this.d; }
  clear() { this.flying.forEach((x) => this.landed(x.gem)); this.bits = []; this.flying = []; this.pops = []; this.words = []; this.c.clearRect(0, 0, this.canvas.width, this.canvas.height); }
  get busy() { return this.bits.length + this.flying.length + this.pops.length + this.words.length > 0; }

  private tinted(store: Map<number, HTMLCanvasElement>, gem: number, make: () => HTMLCanvasElement, colour: string) {
    let e = store.get(gem);
    if (!e) { e = make(); const c = e.getContext("2d")!; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = colour; c.fillRect(0, 0, e.width, e.height); store.set(gem, e); }
    return e;
  }
  private gem(g: number) { let e = this.gems.get(g); if (!e) this.gems.set(g, (e = gemCanvas(g, 160))); return e; }
  private style = "";
  private shard(g: number) { const w = worn("burst"); if (w !== this.style) { this.style = w; this.shards.clear(); } let e = this.shards.get(g); if (!e) this.shards.set(g, (e = Array.from({ length: 6 }, (_, i) => bitCanvas(w, g, i)))); return e[Math.floor(Math.random() * 6)]; }
  private star(g: number) { return this.tinted(this.stars, g, () => starCanvas(64), ramps[g][2]); }

  /** Page pixels. */
  burst(x: number, y: number, gem: number, power = 1) {
    if (this.effects === "OFF") return;
    const p = min(max(power, 0.1), 2.5), w = 34 + 22 * p;
    this.pops.push({ x, y, gem, size: w * 1.6, t: 0 });
    if (this.effects === "FULL" && this.bits.length < 420) {
      for (let i = 0; i < 4 + 13 * p; i++) { const a = f(0, 2 * PI), v = w * f(3, 10); this.bits.push({ img: this.shard(gem), x, y, vx: cos(a) * v, vy: sin(a) * v - w * 3, size: w * f(0.16, 0.42), a: f(0, 6), spin: f(-6, 6), flip: f(0, 6), fs: f(5, 13), life: f(0.5, 0.95), g: w * 20, star: false, delay: 0, t: 0 }); }
      for (let i = 0; i < 2 + 6 * p; i++) { const a = f(0, 2 * PI), r = w * f(0.3, 1.6); this.bits.push({ img: this.star(gem), x: x + cos(a) * r * 0.5, y: y + sin(a) * r * 0.5, vx: cos(a) * r, vy: sin(a) * r, size: w * f(0.12, 0.34), a: f(-0.2, 0.2), spin: 0, flip: 0, fs: 0, life: f(0.3, 0.65), g: 0, star: true, delay: f(0, 0.2), t: 0 }); }
    }
    this.wake();
  }
  fly(gem: number, n: number, x: number, y: number) { for (let i = 0; i < n; i++) this.flying.push({ gem, x: x + (i - (n - 1) / 2) * 30, y, size: i ? 20 : 26, delay: i * 0.06, bend: f(-1, 1), t: 0 }); this.wake(); }
  say(text: string, x: number, y: number, gem = 4) { if (this.effects !== "OFF") { this.words.push({ text, x, y, gem, t: 0 }); this.wake(); } }
  fountain() {
    if (this.effects !== "FULL") return;
    const W = innerWidth, H = innerHeight;
    for (let i = 0; i < 44; i++) { const l = i % 2 === 0; this.bits.push({ img: this.gem(i % 8), x: l ? -20 : W + 20, y: H * f(0.55, 0.8), vx: (l ? 1 : -1) * min(W, H * 1.2) * f(0.5, 1.5), vy: -H * f(0.55, 1.15), size: f(18, 40), a: f(0, 6), spin: f(-4, 4), flip: f(0, 6), fs: f(2, 6), life: 2.5, g: H * 1.25, star: false, delay: i * 0.018, t: 0 }); }
    this.wake();
  }

  private wake() {
    if (this.on) return;
    this.on = true; this.last = 0;
    const step = (now: number) => { const dt = this.last ? min((now - this.last) / 1000, 0.05) : 1 / 60; this.last = now; this.on = false; this.frame(dt); if (this.busy) { this.on = true; requestAnimationFrame(step); } };
    requestAnimationFrame(step);
  }

  private frame(dt: number) {
    const { c, d } = this;
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight);
    this.pops = this.pops.filter((p) => {
      p.t += dt; const q = p.t / 0.5;
      if (q >= 1) return false;
      const glow = this.tinted(this.glows, p.gem, () => glowCanvas(128), ramps[p.gem][2]), r = p.size * (0.5 + 0.6 * q);
      c.globalAlpha = 0.75 * (1 - q) ** 2; c.drawImage(glow, p.x - r, p.y - r, r * 2, r * 2);
      c.globalAlpha = 0.6 * (1 - q); c.strokeStyle = ramps[p.gem][2]; c.lineWidth = 1 + 4 * (1 - q); c.beginPath(); c.arc(p.x, p.y, p.size * (0.15 + 0.8 * (1 - (1 - q) ** 3)), 0, 7); c.stroke();
      return true;
    });
    this.bits = this.bits.filter((b) => {
      b.t += dt; const t = b.t - b.delay;
      if (t < 0) return true;
      const q = t / b.life;
      if (q >= 1) return false;
      const k = exp((b.star ? -3 : -1.4) * dt); b.vx *= k; b.vy = b.vy * k + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; b.flip += b.fs * dt;
      const s = b.size * (b.star ? sin(q * PI) : 1), turn = b.fs ? max(0.12, abs(cos(b.flip))) : 1;
      c.save(); c.globalAlpha = b.star ? 1 : min(1, (1 - q) * 3); c.translate(b.x, b.y); c.rotate(b.a); c.scale(turn, 1); c.drawImage(b.img, -s, -s, s * 2, s * 2); c.restore();
      return true;
    });
    const home: number[] = [];
    this.flying = this.flying.filter((x) => {
      x.t += dt; const t = x.t - x.delay;
      if (t < 0) return true;
      const q = (t - 0.34) / 0.46;
      if (q >= 1 || this.effects === "OFF") { home.push(x.gem); return false; }
      let px = x.x, py = x.y, s = x.size * (t < 0.2 ? max(0, outBack(t / 0.2)) : 1);
      if (q > 0) { const e = q * q * (3 - 2 * q) * 0.6 + q * q * 0.4, n = 1 - e, mx = (x.x + this.targetX) / 2 + x.bend * 80, my = min(x.y, this.targetY) + abs(x.y - this.targetY) * 0.42; px = n * n * x.x + 2 * n * e * mx + e * e * this.targetX; py = n * n * x.y + 2 * n * e * my + e * e * this.targetY; s += (12 - s) * e; }
      c.globalAlpha = 0.4; const g = this.tinted(this.glows, x.gem, () => glowCanvas(128), ramps[x.gem][2]); c.drawImage(g, px - s * 1.7, py - s * 1.7, s * 3.4, s * 3.4);
      c.globalAlpha = 1; c.drawImage(this.gem(x.gem), px - s, py - s, s * 2, s * 2);
      return true;
    });
    this.words = this.words.filter((w) => {
      w.t += dt; const q = w.t / 1;
      if (q >= 1) return false;
      c.font = "700 30px Figtree";
      // Long lines shrink to fit and stay on the screen.
      const wide = c.measureText(w.text).width + 24, fit = min(1, innerWidth / wide), half = (wide * fit) / 2, k = max(0.01, outBack(min(1, q * 5))) * fit;
      c.save(); c.translate(min(max(w.x, half), innerWidth - half), w.y - q * 26); c.scale(k, k); c.globalAlpha = min(1, (1 - q) * 2.6); c.font = "700 30px Figtree"; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 7; c.strokeStyle = ramps[w.gem][0]; c.strokeText(w.text, 0, 0); c.fillStyle = ramps[w.gem][3]; c.fillText(w.text, 0, 0); c.restore();
      return true;
    });
    c.globalAlpha = 1;
    home.forEach((g) => this.landed(g));
  }
}

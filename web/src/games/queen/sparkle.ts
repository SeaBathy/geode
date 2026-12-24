// Everything small that flies: petals, china chips, juice, feathers of light, smoke and rings. One fixed pool of
// particles and ready-made sprites, so a big chain makes no garbage and no gradient is built while it runs.
import { pic, type Picture } from "./pictures";

type C = CanvasRenderingContext2D;
export type Bit = "petal" | "chip" | "drop" | "spark" | "smoke" | "ring" | "flash" | "star" | "paper";
const SOFT = new Set<Bit>(["spark", "ring", "flash"]), PICTURE: Partial<Record<Bit, Picture>> = { petal: "fx_petal", chip: "fx_shard", drop: "fx_drop", spark: "fx_spark", smoke: "fx_smoke", ring: "fx_ring", flash: "fx_flash" };
interface P { on: boolean; soft: boolean; s: HTMLCanvasElement; x: number; y: number; vx: number; vy: number; g: number; drag: number; size: number; grow: number; a: number; spin: number; flip: number; t: number; life: number; fade: number }

const PX = 72, cache = new Map<string, HTMLCanvasElement>();
/** Forget sprites drawn by hand once the real pictures have come. */
export const freshen = () => cache.clear();
const { cos, sin, PI, random } = Math, TAU = PI * 2, rnd = (a: number, b: number) => a + random() * (b - a);

/** A sprite in one colour: the rendered picture if there is one, otherwise a simple shape. */
export function sprite(k: Bit, col: string): HTMLCanvasElement {
  const key = k + col, had = cache.get(key); if (had) return had;
  const e = document.createElement("canvas"); e.width = e.height = PX; const c = e.getContext("2d")!, r = PX / 2, name = PICTURE[k], im = name ? pic(name) : null;
  if (im) {
    c.drawImage(im, 0, 0, PX, PX); c.globalCompositeOperation = "multiply"; c.fillStyle = col; c.fillRect(0, 0, PX, PX); c.globalCompositeOperation = "destination-in"; c.drawImage(im, 0, 0, PX, PX);
  } else {
    c.translate(r, r); c.fillStyle = col; c.strokeStyle = col;
    if (k === "petal") { c.beginPath(); c.moveTo(0, r * 0.85); c.bezierCurveTo(-r * 0.95, r * 0.1, -r * 0.6, -r * 0.9, 0, -r * 0.7); c.bezierCurveTo(r * 0.6, -r * 0.9, r * 0.95, r * 0.1, 0, r * 0.85); c.fill(); c.fillStyle = "rgba(255,255,255,.3)"; c.beginPath(); c.ellipse(-r * 0.2, -r * 0.2, r * 0.18, r * 0.42, 0.4, 0, 7); c.fill(); }
    else if (k === "chip") { c.beginPath(); c.moveTo(-r * 0.7, -r * 0.2); c.lineTo(-r * 0.1, -r * 0.75); c.lineTo(r * 0.75, -r * 0.1); c.lineTo(r * 0.2, r * 0.7); c.lineTo(-r * 0.45, r * 0.5); c.closePath(); c.fill(); c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.moveTo(-r * 0.7, -r * 0.2); c.lineTo(-r * 0.1, -r * 0.75); c.lineTo(r * 0.75, -r * 0.1); c.lineTo(0, -r * 0.1); c.fill(); }
    else if (k === "drop") { c.beginPath(); c.arc(0, r * 0.1, r * 0.6, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.ellipse(-r * 0.2, -r * 0.15, r * 0.14, r * 0.24, 0.6, 0, 7); c.fill(); }
    else if (k === "star") { c.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.24 : r * 0.95, a = (i / 8) * TAU; c.lineTo(cos(a) * q, sin(a) * q); } c.fill(); c.fillStyle = "rgba(255,255,255,.75)"; c.beginPath(); c.arc(0, 0, r * 0.2, 0, 7); c.fill(); }
    else if (k === "paper") { c.fillRect(-r * 0.7, -r * 0.42, r * 1.4, r * 0.84); c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(-r * 0.7, -r * 0.42, r * 1.4, r * 0.3); }
    else if (k === "ring") { for (let w = 5; w > 0; w--) { c.globalAlpha = 0.18 + (5 - w) * 0.16; c.lineWidth = w * r * 0.055; c.beginPath(); c.arc(0, 0, r * 0.82, 0, 7); c.stroke(); } }
    else { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, k === "smoke" ? "rgba(255,255,255,.5)" : "#fff"); g.addColorStop(k === "flash" ? 0.35 : 0.14, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.globalCompositeOperation = "source-over"; c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.globalCompositeOperation = "destination-in"; const f = c.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, "#000"); f.addColorStop(0.3, "rgba(0,0,0,.6)"); f.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = f; c.fillRect(-r, -r, PX, PX); }
  }
  cache.set(key, e); return e;
}

/** What each piece breaks into: petals, blue china, pear juice, gold, wings, pink shell. */
const DEBRIS: [Bit, string][][] = [
  [["petal", "#F0364C"], ["petal", "#FF7180"], ["petal", "#B3142E"]], [["chip", "#3E8BE8"], ["chip", "#FFFFFF"], ["chip", "#9CCBFF"]], [["drop", "#86D83E"], ["chip", "#5DB52B"], ["drop", "#C9F27A"]],
  [["chip", "#FFC930"], ["star", "#FFE68A"], ["chip", "#E99A12"]], [["petal", "#A45BE8"], ["petal", "#D29BFF"], ["petal", "#7430C0"]], [["chip", "#FFB3CF"], ["chip", "#FFF3F6"], ["drop", "#FFD3E2"]],
];
export const GLOW = ["#FF6A78", "#6FB4FF", "#A6EE5C", "#FFD54A", "#C78BFF", "#FFC4DC", "#FFFFFF", "#BFF4FF"];
export const PAPERS = ["#F6C042", "#EF5A5A", "#2FB5AE", "#7B6BE0", "#FFF3D8", "#F58AB0"];

export class Sparkle {
  private pool: P[] = []; private next = 0; private count = 0; shake = 0;
  constructor(private calm: () => boolean, size = 420) { const s = document.createElement("canvas"); for (let i = 0; i < size; i++) this.pool.push({ on: false, soft: false, s, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, size: 0, grow: 0, a: 0, spin: 0, flip: 0, t: 0, life: 1, fade: 1 }); }
  get busy() { return this.count > 0 || this.shake > 0.3; }
  clear() { for (const p of this.pool) p.on = false; this.count = 0; this.shake = 0; }
  put(k: Bit, col: string, x: number, y: number, vx: number, vy: number, size: number, life: number, g = 0, drag = 1, grow = 0, spin = 0, flip = 0) {
    const p = this.pool[this.next]; this.next = (this.next + 1) % this.pool.length; if (!p.on) this.count++;
    const c = this.calm() ? 0.3 : 1; p.on = true; p.soft = SOFT.has(k); p.s = sprite(k, col); p.x = x; p.y = y; p.vx = vx * c; p.vy = vy * c; p.g = g * c; p.drag = drag; p.size = size; p.grow = grow; p.a = k === "ring" || k === "flash" ? 0 : random() * TAU; p.spin = spin * c; p.flip = flip; p.t = 0; p.life = life * (c < 1 ? 0.7 : 1); p.fade = k === "chip" || k === "petal" || k === "paper" ? 2.4 : 1.2;
  }
  /** A piece of colour g breaking up. */
  piece(x: number, y: number, g: number, cell: number, power = 1) {
    const set = DEBRIS[g] ?? DEBRIS[3], n = this.calm() ? 3 : (7 * power) | 0;
    this.put("flash", GLOW[g] ?? "#fff", x, y, 0, 0, cell * 1.15 * power, 0.2, 0, 0, cell * 3);
    for (let i = 0; i < n; i++) { const [k, col] = set[i % 3], a = rnd(0, TAU), v = rnd(1.8, 5.6) * cell * power; this.put(k, col, x + cos(a) * cell * 0.15, y + sin(a) * cell * 0.15, cos(a) * v, sin(a) * v - cell * 2, cell * rnd(0.18, 0.36), rnd(0.42, 0.75), cell * (k === "petal" ? 9 : 20), k === "petal" ? 2.6 : 1.2, 0, rnd(-9, 9), k === "petal" ? rnd(6, 12) : 0); }
    for (let i = 0; i < 3 * power; i++) { const a = rnd(0, TAU), v = rnd(1, 4) * cell; this.put("spark", GLOW[g] ?? "#fff", x, y, cos(a) * v, sin(a) * v, cell * rnd(0.16, 0.34), rnd(0.25, 0.5), 0, 3); }
  }
  ring(x: number, y: number, r: number, col = "#FFE9B0", life = 0.42) { this.put("ring", col, x, y, 0, 0, r * 0.5, life, 0, 0, (r * 1.9) / life); }
  flash(x: number, y: number, r: number, col = "#FFF6DC", life = 0.24) { this.put("flash", col, x, y, 0, 0, r * 1.5, life, 0, 0, r * 2.4); }
  stars(x: number, y: number, cell: number, n = 8, col = "#FFE27A") { if (this.calm()) n >>= 1; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(-0.2, 0.2), v = rnd(2.4, 4.4) * cell; this.put(i % 3 ? "star" : "spark", col, x, y, cos(a) * v, sin(a) * v, cell * rnd(0.2, 0.36), rnd(0.4, 0.7), 0, 4, 0, rnd(-4, 4)); } }
  smoke(x: number, y: number, cell: number, n = 5, col = "#E9DCC8") { if (this.calm()) return; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(0.6, 2) * cell; this.put("smoke", col, x, y, cos(a) * v, sin(a) * v - cell * 0.4, cell * rnd(0.4, 0.8), rnd(0.45, 0.8), 0, 2.5, cell * 1.4, rnd(-1, 1)); } }
  bits(k: Bit, cols: string[], x: number, y: number, cell: number, n: number, power = 1, g = 20) { if (this.calm()) n = (n / 2) | 0; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(2, 6) * cell * power; this.put(k, cols[i % cols.length], x, y, cos(a) * v, sin(a) * v - cell * 2.4, cell * rnd(0.2, 0.42), rnd(0.45, 0.85), cell * g, 1.2, 0, rnd(-11, 11), k === "paper" || k === "petal" ? rnd(5, 12) : 0); } }
  /** A slow fall of paper and petals over the whole width. */
  confetti(w: number, h: number, n = 70) { if (this.calm()) n = 16; for (let i = 0; i < n; i++) this.put(i % 3 ? "paper" : "petal", PAPERS[i % PAPERS.length], rnd(0, w), rnd(-h * 0.35, -10), rnd(-30, 30), rnd(60, 190), rnd(9, 17), rnd(1.8, 3), 120, 0.9, 0, rnd(-5, 5), rnd(4, 11)); }
  /** A firework in the sky, of two colours. */
  firework(x: number, y: number, r: number, k: number) { const a0 = PAPERS[k % 6], b = PAPERS[(k + 2) % 6], n = this.calm() ? 8 : 26; this.flash(x, y, r * 0.8, a0); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, v = (i % 2 ? 2.7 : 1.8) * r * rnd(0.9, 1.1); this.put(i % 4 ? "spark" : "star", i % 2 ? a0 : b, x, y, cos(a) * v, sin(a) * v, r * 0.17, rnd(0.5, 0.9), r * 1.6, 2.4); } }
  trail(x: number, y: number, size: number, col: string, k: Bit = "spark") { if (this.calm()) return; this.put(k, col, x + rnd(-0.12, 0.12) * size, y + rnd(-0.12, 0.12) * size, rnd(-22, 22), rnd(-22, 22), size, rnd(0.2, 0.4), k === "spark" ? 0 : 160, 2, -size * 0.8, rnd(-6, 6)); }

  step(dt: number) {
    for (const p of this.pool) { if (!p.on) continue; p.t += dt; if (p.t >= p.life) { p.on = false; this.count--; continue; } const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy = p.vy * k + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.spin * dt; p.size = Math.max(0, p.size + p.grow * dt); }
    this.shake = this.calm() ? 0 : this.shake * Math.max(0, 1 - dt * 8); if (this.shake < 0.3) this.shake = 0;
  }
  /** d is device pixels per unit, ox and oy where the origin lies in them. Leaves the transform changed. */
  draw(c: C, d: number, ox = 0, oy = 0) {
    if (!this.count) return;
    for (let pass = 0; pass < 2; pass++) {
      c.globalCompositeOperation = pass ? "lighter" : "source-over";
      for (const p of this.pool) {
        if (!p.on || p.soft !== (pass === 1)) continue; const q = p.t / p.life, s = p.size * d; c.globalAlpha = Math.min(1, (1 - q) * p.fade) * (p.flip || p.soft ? 1 : 0.98);
        if (p.a) { const co = cos(p.a) * s / PX, si = sin(p.a) * s / PX, f = p.flip ? cos(p.t * p.flip) : 1; c.setTransform(co, si, -si * f, co * f, p.x * d + ox, p.y * d + oy); } else c.setTransform(s / PX, 0, 0, s / PX, p.x * d + ox, p.y * d + oy);
        c.drawImage(p.s, -PX / 2, -PX / 2);
      }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  }
}

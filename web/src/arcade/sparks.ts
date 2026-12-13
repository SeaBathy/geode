// Little things that fly about inside a game's own canvas: gem shards, sparks, smoke, confetti, wood splinters,
// leaves and rings. Drawn in the game's coordinates, capped so a big chain can't slow the phone down.
type C = CanvasRenderingContext2D;
export type SparkKind = "shard" | "spark" | "star" | "smoke" | "confetti" | "splinter" | "leaf" | "ring" | "flash" | "link";
interface P { k: SparkKind; x: number; y: number; vx: number; vy: number; g: number; drag: number; size: number; grow: number; spin: number; a: number; life: number; t: number; col: string }

const MAX = 420;
let glow: HTMLCanvasElement | null = null;
function glowArt() {
  if (glow) return glow; glow = document.createElement("canvas"); glow.width = glow.height = 64; const c = glow.getContext("2d")!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.7)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return glow;
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Sparks {
  list: P[] = [];
  /** Shake left to give the screen, in pixels, fading. */
  shake = 0;
  constructor(private calm: () => boolean) {}
  get busy() { return this.list.length > 0 || this.shake > 0.3; }
  add(k: SparkKind, x: number, y: number, o: Partial<P> = {}) {
    if (this.list.length >= MAX) this.list.shift();
    const p: P = { k, x, y, vx: 0, vy: 0, g: 0, drag: 0.9, size: 6, grow: 0, spin: 0, a: Math.random() * 6.3, life: 0.6, t: 0, col: "#fff", ...o };
    if (this.calm()) { p.vx *= 0.3; p.vy *= 0.3; p.life *= 0.6; }
    this.list.push(p);
  }
  /** A gem breaking: shards in its colours, a flash and a few sparks. */
  burst(x: number, y: number, cols: string[], size: number, power = 1) {
    this.add("flash", x, y, { size: size * 1.3 * power, life: 0.18, col: cols[2] ?? "#fff" });
    const n = Math.round((this.calm() ? 4 : 8) * power);
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.3), v = rnd(90, 260) * power; this.add("shard", x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 900, drag: 0.6, size: rnd(0.12, 0.24) * size, spin: rnd(-14, 14), life: rnd(0.45, 0.75), col: cols[i % cols.length] }); }
    for (let i = 0; i < n / 2; i++) { const a = rnd(0, 6.3), v = rnd(40, 160) * power; this.add("spark", x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.2, size: rnd(0.15, 0.3) * size, life: rnd(0.3, 0.6), col: cols[2] ?? "#fff" }); }
  }
  /** A ring of light that spreads. */
  ring(x: number, y: number, r: number, col = "rgba(255,230,160,1)", life = 0.45) { this.add("ring", x, y, { size: r * 0.2, grow: r * 1.8 / life, life, col }); }
  smoke(x: number, y: number, size: number, n = 6) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.3), v = rnd(20, 90); this.add("smoke", x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, drag: 0.15, size: size * rnd(0.3, 0.6), grow: size * 1.2, life: rnd(0.6, 1), col: "rgba(80,80,90,1)" }); } }
  confetti(x: number, y: number, w: number, n = 60) { const cols = ["#F2B33A", "#E0384E", "#3F7FDB", "#3FA66B", "#B85CD6", "#F284B0", "#FFFFFF"]; for (let i = 0; i < n; i++) this.add("confetti", x + rnd(-w / 2, w / 2), y + rnd(-20, 10), { vx: rnd(-80, 80), vy: rnd(-420, -150), g: 520, drag: 1.4, size: rnd(5, 9), spin: rnd(-10, 10), life: rnd(1.6, 2.6), col: cols[i % cols.length] }); }
  splinters(x: number, y: number, size: number, col = "#B9824A") { for (let i = 0; i < 9; i++) { const a = rnd(0, 6.3), v = rnd(120, 300); this.add("splinter", x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 1000, drag: 0.5, size: size * rnd(0.2, 0.4), spin: rnd(-16, 16), life: rnd(0.5, 0.8), col }); } this.smoke(x, y, size * 0.6, 3); }
  links(x: number, y: number, size: number) { for (let i = 0; i < 6; i++) { const a = rnd(0, 6.3), v = rnd(100, 240); this.add("link", x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 100, g: 1100, drag: 0.4, size: size * 0.16, spin: rnd(-12, 12), life: rnd(0.5, 0.8), col: "#C9D0DA" }); } }
  leaves(x: number, y: number, size: number) { for (let i = 0; i < 5; i++) { const a = rnd(0, 6.3), v = rnd(40, 120); this.add("leaf", x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 220, drag: 1.2, size: size * rnd(0.12, 0.2), spin: rnd(-8, 8), life: rnd(0.6, 1), col: ["#5DB75A", "#7ED36B", "#3E9443"][i % 3] }); } }
  stars(x: number, y: number, size: number, n = 6, col = "#FFE27A") { for (let i = 0; i < n; i++) { const a = (i / n) * 6.3 + rnd(-0.3, 0.3), v = rnd(60, 180); this.add("star", x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.5, size: size * rnd(0.18, 0.3), spin: rnd(-4, 4), life: rnd(0.5, 0.9), col }); } }
  /** A trail dot that hangs where it was dropped. */
  trail(x: number, y: number, size: number, col: string) { this.add("spark", x, y, { vx: rnd(-20, 20), vy: rnd(-20, 20), drag: 2, size, life: 0.3, col }); }

  step(dt: number) {
    for (const p of this.list) { p.t += dt; p.vx *= Math.max(0, 1 - p.drag * dt); p.vy *= Math.max(0, 1 - p.drag * dt); p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.spin * dt; p.size += p.grow * dt; }
    this.list = this.list.filter((p) => p.t < p.life);
    this.shake = this.calm() ? 0 : this.shake * Math.max(0, 1 - dt * 9);
  }
  /** Where the screen sits this frame, for a shake. */
  offset(): [number, number] { if (this.shake < 0.3) return [0, 0]; return [rnd(-1, 1) * this.shake, rnd(-1, 1) * this.shake]; }
  draw(c: C) {
    const gl = glowArt();
    for (const p of this.list) {
      const q = p.t / p.life, fade = 1 - q;
      c.save(); c.translate(p.x, p.y);
      switch (p.k) {
        case "flash": c.globalCompositeOperation = "lighter"; c.globalAlpha = fade; c.drawImage(gl, -p.size, -p.size, p.size * 2, p.size * 2); break;
        case "spark": c.globalCompositeOperation = "lighter"; c.globalAlpha = fade; c.drawImage(gl, -p.size, -p.size, p.size * 2, p.size * 2); c.fillStyle = p.col; c.globalAlpha = fade * 0.8; c.beginPath(); c.arc(0, 0, p.size * 0.3, 0, 7); c.fill(); break;
        case "shard": c.rotate(p.a); c.globalAlpha = Math.min(1, fade * 2); c.fillStyle = p.col; c.beginPath(); c.moveTo(0, -p.size); c.lineTo(p.size * 0.7, p.size * 0.5); c.lineTo(-p.size * 0.6, p.size * 0.6); c.closePath(); c.fill(); c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.moveTo(0, -p.size); c.lineTo(p.size * 0.2, 0); c.lineTo(-p.size * 0.3, 0.1); c.fill(); break;
        case "star": c.rotate(p.a); c.globalAlpha = fade; c.fillStyle = p.col; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? p.size * 0.35 : p.size, a = (i / 8) * 6.283; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); break;
        case "smoke": c.globalAlpha = fade * 0.35; c.fillStyle = p.col; c.beginPath(); c.arc(0, 0, p.size, 0, 7); c.fill(); break;
        case "confetti": c.rotate(p.a); c.scale(Math.cos(p.t * 9 + p.a), 1); c.globalAlpha = Math.min(1, fade * 3); c.fillStyle = p.col; c.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); break;
        case "splinter": c.rotate(p.a); c.globalAlpha = Math.min(1, fade * 2); c.fillStyle = p.col; c.fillRect(-p.size / 2, -p.size * 0.12, p.size, p.size * 0.24); break;
        case "leaf": c.rotate(p.a); c.globalAlpha = Math.min(1, fade * 2); c.fillStyle = p.col; c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, 7); c.fill(); break;
        case "link": c.rotate(p.a); c.globalAlpha = Math.min(1, fade * 2); c.strokeStyle = p.col; c.lineWidth = Math.max(1.5, p.size * 0.35); c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, 7); c.stroke(); break;
        case "ring": c.globalAlpha = fade; c.strokeStyle = p.col; c.lineWidth = Math.max(1, 6 * fade); c.beginPath(); c.arc(0, 0, p.size, 0, 7); c.stroke(); break;
      }
      c.restore();
    }
  }
}

// Pictures of fruit, special stones and stains. art/fruit.py renders the fruit; the rest is drawn once and copied.
import { ramps } from "../../art";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const dice = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return ((seed >>> 8) & 0xffff) / 65536; };
const sheet = (px: number, py = px): [HTMLCanvasElement, C] => { const e = document.createElement("canvas"); e.width = Math.max(2, Math.ceil(px)); e.height = Math.max(2, Math.ceil(py)); return [e, e.getContext("2d")!]; };

export type Mark = "frost" | "frenzy" | "double" | "life" | "blade" | "true" | "purse" | "flow" | "pad";
/** White signs on special stones, about 1 high. */
export function mark(c: C, m: Mark) {
  c.lineCap = c.lineJoin = "round"; c.lineWidth = 0.13; c.beginPath();
  const line = (...p: number[]) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
  if (m === "frost") { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5236, x = Math.cos(a), y = Math.sin(a); line(0, 0, x * 0.56, y * 0.56); line(Math.cos(a - 0.45) * 0.52, Math.sin(a - 0.45) * 0.52, x * 0.32, y * 0.32, Math.cos(a + 0.45) * 0.52, Math.sin(a + 0.45) * 0.52); } c.lineWidth = 0.09; c.stroke(); }
  else if (m === "frenzy") { line(0.12, -0.58, -0.3, 0.08, 0.02, 0.08, -0.12, 0.58, 0.32, -0.12, 0, -0.12); c.closePath(); c.fill(); }
  else if (m === "double") { c.font = "700 0.8px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("×2", 0, 0.04); }
  else if (m === "life") { c.moveTo(0, 0.5); c.bezierCurveTo(-0.85, -0.1, -0.4, -0.72, 0, -0.26); c.bezierCurveTo(0.4, -0.72, 0.85, -0.1, 0, 0.5); c.fill(); }
  else if (m === "blade") { c.moveTo(-0.5, 0.5); c.quadraticCurveTo(0.35, 0.3, 0.52, -0.52); c.quadraticCurveTo(0.05, 0.05, -0.5, 0.5); c.fill(); line(-0.5, -0.1, -0.2, -0.4); line(0.2, 0.5, 0.45, 0.25); c.lineWidth = 0.1; c.stroke(); }
  else if (m === "true") { c.arc(0, 0, 0.4, 0, TAU); line(-0.6, 0, -0.2, 0); line(0.2, 0, 0.6, 0); line(0, -0.6, 0, -0.2); line(0, 0.2, 0, 0.6); c.lineWidth = 0.1; c.stroke(); }
  else if (m === "purse") { for (const [x, y] of [[-0.3, 0.22], [0.3, 0.22], [0, -0.3]]) { c.moveTo(x, y - 0.28); c.lineTo(x + 0.26, y); c.lineTo(x, y + 0.28); c.lineTo(x - 0.26, y); c.closePath(); } c.fill(); }
  else if (m === "flow") { for (const y of [-0.28, 0.02, 0.32]) { c.moveTo(-0.5, y); c.bezierCurveTo(-0.2, y - 0.28, 0.1, y + 0.28, 0.5, y - 0.04); } c.lineWidth = 0.11; c.stroke(); }
  else { line(0, -0.56, 0.46, -0.36, 0.4, 0.2, 0, 0.56, -0.4, 0.2, -0.46, -0.36); c.closePath(); c.stroke(); }
}
/** A round stone in a gold ring with a sign on it, for everything that does something. Radius 1 in a square of 2.7. */
export function signStone(orbs: HTMLCanvasElement | undefined, g: number, m: Mark, px: number) {
  const [e, c] = sheet(px), q = ramps[g]; if (orbs) { const w = orbs.width / 8; c.imageSmoothingQuality = "high"; c.drawImage(orbs, g * w, 0, w, orbs.height, 0, 0, px, px); }
  c.translate(px / 2, px / 2); c.scale(px / 2.7, px / 2.7); if (!orbs) { c.fillStyle = q[1]; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); }
  c.shadowColor = "rgba(20,5,40,.7)"; c.shadowBlur = px * 0.02; c.shadowOffsetY = px * 0.012; c.fillStyle = c.strokeStyle = "#fff"; c.scale(1.05, 1.05); mark(c, m); return e;
}
/** Juice on the scenery: a wet blot, a few thrown arms and a spray of drops. */
const splats = new Map<number, HTMLCanvasElement>();
export function splatSprite(g: number, kind: number) {
  const had = splats.get(g * 3 + kind); if (had) return had;
  const [e, c] = sheet(256), r = dice(41 + g * 13 + kind * 101), q = ramps[g]; c.translate(128, 128); c.scale(118, 118); c.fillStyle = q[1];
  const spot = (x: number, y: number, m: number) => { c.beginPath(); c.arc(x, y, m, 0, TAU); c.fill(); };
  // Many overlapping rounds make an edge that wobbles like liquid.
  for (let i = 0; i < 15; i++) { const a = r() * TAU, d = r() * 0.24; spot(Math.cos(a) * d, Math.sin(a) * d, 0.12 + r() * 0.15); }
  const lean = r() * TAU; for (let i = 0; i < 9; i++) { const a = lean + (r() - 0.5) * (i < 5 ? 1.7 : 6), l = 0.4 + r() * 0.5, w = 0.03 + r() * 0.045; for (let k = 0; k <= 14; k++) { const t = k / 14; spot(Math.cos(a) * l * t, Math.sin(a) * l * t, w * (1.9 - 1.5 * Math.sin(t * 2.4)) * (t > 0.9 ? 1.5 : 1)); } }
  for (let i = 0; i < 34; i++) { const a = lean + (r() - 0.5) * (i < 18 ? 2.2 : 6.3), d = 0.4 + r() * 0.55; spot(Math.cos(a) * d, Math.sin(a) * d, 0.008 + r() ** 3 * 0.05); }
  // Wet: lighter towards the light, with small highlights.
  c.globalCompositeOperation = "source-atop"; const m = c.createRadialGradient(-0.2, -0.25, 0, 0, 0, 0.9); m.addColorStop(0, q[2]); m.addColorStop(0.45, q[1]); m.addColorStop(1, q[0]); c.globalAlpha = 0.75; c.fillStyle = m; c.fillRect(-1.1, -1.1, 2.2, 2.2);
  c.globalAlpha = 0.7; c.fillStyle = q[3]; for (let i = 0; i < 5; i++) { const a = r() * TAU, d = r() * 0.25; c.beginPath(); c.ellipse(Math.cos(a) * d - 0.04, Math.sin(a) * d - 0.05, 0.035 + r() * 0.04, 0.014, -0.7, 0, TAU); c.fill(); } splats.set(g * 3 + kind, e); return e;
}
/** Every rendered picture, ready to draw. w0-w7 are whole fruit in four views; u and l the halves, tumbling in `steps` pictures. */
export interface Fruit { get(name: string): HTMLCanvasElement | undefined; steps: number }
let basket: Promise<Fruit> | null = null;
export function fruit(): Promise<Fruit> {
  return (basket ??= (async () => {
    const all = new Map<string, HTMLCanvasElement>(), names = [..."01234567"].flatMap((g) => [`w${g}`, `u${g}`, `l${g}`]).concat("bomb", "rock", "rocku", "rockl", "orb");
    // Kept as canvases: a browser may throw a decoded picture away and decode it again in the middle of a throw.
    await Promise.all(names.map(async (n) => { const i = new Image(); i.src = `./fruit/${n}.webp`; try { await i.decode(); } catch { return; } const [e, c] = sheet(i.naturalWidth, i.naturalHeight); c.drawImage(i, 0, 0); all.set(n, e); }));
    // Blots too, so that the first cut of each fruit costs nothing extra.
    for (let g = 0; g < 8; g++) for (let k = 0; k < 3; k++) splatSprite(g, k);
    if (all.size < names.length) basket = null;
    return { get: (n: string) => all.get(n), steps: 24 };
  })());
}
export function haloSprite(colour: string) { const [e, c] = sheet(128), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, colour + Math.round(255 * (1 - i / 8) ** 2).toString(16).padStart(2, "0")); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return e; }

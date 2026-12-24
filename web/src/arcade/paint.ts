// Pictures a game paints once and then stamps: wood, stone, metal, glows and gems, kept as small canvases so that a
// frame is only copies. Used by the games whose pieces are drawn in code.
import { drawGem, mix } from "../art";

export type C = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const seeded = (s: number) => { let k = (s * 7919 + 11) % 2147483647 || 7; return () => ((k = (k * 16807) % 2147483647) / 2147483647); };

/** A game's store of painted pictures. Call at() with the pixels per unit at the start of a frame; a new size throws the old ones away. */
export class Prints {
  private kept = new Map<string, HTMLCanvasElement>(); private res = 0;
  constructor(private most = 220) {}
  at(res: number) { res = Math.max(0.5, Math.round(res * 50) / 50); if (res !== this.res) { this.kept.clear(); this.res = res; } return this; }
  clear() { this.kept.clear(); }
  /** The picture itself: w by h units, painted with 0,0 in the middle. */
  get(key: string, w: number, h: number, paint: (g: C) => void) {
    let e = this.kept.get(key);
    if (!e) { if (this.kept.size >= this.most) this.kept.clear(); e = document.createElement("canvas"); e.width = Math.max(1, Math.ceil(w * this.res)); e.height = Math.max(1, Math.ceil(h * this.res)); const g = e.getContext("2d")!; g.scale(e.width / w, e.height / h); g.translate(w / 2, h / 2); paint(g); this.kept.set(key, e); }
    return e;
  }
  /** Stamps a picture with its middle at x, y. */
  put(c: C, key: string, x: number, y: number, w: number, h: number, paint: (g: C) => void, turn = 0, size = 1) {
    const e = this.get(key, w, h, paint);
    if (!turn) { c.drawImage(e, x - (w * size) / 2, y - (h * size) / 2, w * size, h * size); return; }
    c.save(); c.translate(x, y); c.rotate(turn); c.drawImage(e, (-w * size) / 2, (-h * size) / 2, w * size, h * size); c.restore();
  }
  /** A soft light of one colour. */
  glow(c: C, col: string, x: number, y: number, r: number) { this.put(c, `glow${col}`, x, y, r * 2, r * 2, (g) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, col + Math.round(255 * (1 - i / 8) ** 2).toString(16).padStart(2, "0")); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); }); }
  gem(c: C, gem: number, x: number, y: number, r: number, full = r, turn = 0) { this.put(c, `gem${gem} ${full.toFixed(2)}`, x, y, full * 2.2, full * 2.2, (g) => drawGem(g, gem, 0, 0, full), turn, r / full); }
}

type Stop = [number, string];
export function linear(g: C, x0: number, y0: number, x1: number, y1: number, ...stops: Stop[]) { const q = g.createLinearGradient(x0, y0, x1, y1); for (const [p, col] of stops) q.addColorStop(p, col); return q; }
export function radial(g: C, x: number, y: number, r0: number, r1: number, ...stops: Stop[]) { const q = g.createRadialGradient(x, y, r0, x, y, r1); for (const [p, col] of stops) q.addColorStop(p, col); return q; }
export function shape(g: C, pts: [number, number][]) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }

/** Lengthwise wood in the current clip, w by h from x, y. u is the size of a grain line. */
export function wood(g: C, x: number, y: number, w: number, h: number, col: string, u = 1, seed = 3, upright = false) {
  g.save(); g.translate(x, y); if (upright) { g.translate(w, 0); g.rotate(Math.PI / 2); [w, h] = [h, w]; }
  g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = col; g.fillRect(0, 0, w, h); const r = seeded(seed);
  for (let i = 0, n = Math.min(260, h / u / 1.6); i < n; i++) { const yy = r() * h, a = 0.05 + r() * 0.13; g.strokeStyle = r() < 0.6 ? `rgba(20,8,0,${a})` : `rgba(255,214,160,${a * 0.8})`; g.lineWidth = u * (0.4 + r() * 1.5); const d = () => (r() - 0.5) * u * 7; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(w * 0.33, yy + d(), w * 0.66, yy + d(), w, yy + d()); g.stroke(); }
  g.restore();
}
/** Fine grit over an area, for leather, stone, sand and cloth. */
export function grit(g: C, x: number, y: number, w: number, h: number, u: number, seed = 5, a = 0.09, n = Math.min(3000, (w * h) / (u * u * 14))) { const r = seeded(seed); for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a * r() * 2})` : `rgba(255,255,255,${a * r() * 1.4})`; const s = u * (0.5 + r()); g.fillRect(x + r() * w, y + r() * h, s, s); } }
/** A round thing lit from the upper left. */
export function orb(g: C, x: number, y: number, r: number, col: string) { g.fillStyle = radial(g, x - r * 0.35, y - r * 0.4, r * 0.05, r * 1.15, [0, mix(col, "#ffffff", 0.65)], [0.35, mix(col, "#ffffff", 0.12)], [0.75, mix(col, "#000000", 0.25)], [1, mix(col, "#000000", 0.6)]); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
/** A lumpy stone with flat lit faces, the same for the same seed. */
export function boulder(g: C, r: number, col: string, seed = 1) {
  const q = seeded(seed), n = 9, out: [number, number][] = [], inn: [number, number][] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + q() * 0.3, d = r * (0.86 + q() * 0.2), e = r * (0.42 + q() * 0.16); out.push([Math.cos(a) * d, Math.sin(a) * d]); inn.push([Math.cos(a + 0.2) * e - r * 0.1, Math.sin(a + 0.2) * e - r * 0.12]); }
  const face = (v: number) => (v > 0 ? mix(col, "#ffffff", Math.min(0.6, v)) : mix(col, "#000000", Math.min(0.75, -v)));
  shape(g, out); g.fillStyle = face(-0.5); g.fill(); g.lineJoin = "round"; g.lineWidth = r * 0.02;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = ((i + 0.6) / n) * TAU, v = -Math.cos(a) * 0.28 - Math.sin(a) * 0.42 + (q() - 0.5) * 0.12 - 0.06; for (const tri of [[out[i], out[j], inn[i]], [out[j], inn[j], inn[i]]] as [number, number][][]) { shape(g, tri); g.fillStyle = g.strokeStyle = face(v + (tri[2] === inn[i] && tri[1] === inn[j] ? 0.08 : 0)); g.fill(); g.stroke(); } }
  shape(g, inn); g.fillStyle = g.strokeStyle = face(0.26); g.fill(); g.stroke();
  g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = r * 0.05; shape(g, out); g.stroke();
}
/** Words that read on any picture: a dark or light edge under them. */
export function words(c: C, text: string, x: number, y: number, fill: string, edge = "rgba(0,0,0,.55)", width = 0.2) { c.lineJoin = "round"; c.lineWidth = width; c.strokeStyle = edge; c.strokeText(text, x, y); c.fillStyle = fill; c.fillText(text, x, y); }
/** A five-pointed star outline. */
export function star(g: C, x: number, y: number, r: number, inner = 0.48, points = 5) { g.beginPath(); for (let k = 0; k < points * 2; k++) { const a = (k * Math.PI) / points - Math.PI / 2, d = k % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); }

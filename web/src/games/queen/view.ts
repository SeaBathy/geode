// How Queen Match looks: where everything sits on the screen, the painted scene behind the board, the bar with the
// queen, the goals and the moves, the shelf of boosters, and a sprite for each thing on the board. Every picture is used
// when it is there; until then a simple drawing stands in.
import type { Api } from "../../arcade/types";
import { type Mood, pic, type Picture, queenOf } from "./pictures";
import * as r from "./rules";
import { IN_LEVEL, type InLevel, type Kit } from "./store";

type C = CanvasRenderingContext2D;
/** One face for all lettering here, clear in numbers too. */
export const FACE = "w-lilita, Figtree, sans-serif";
export interface Rect { x: number; y: number; w: number; h: number }
const { min, max, floor, round, PI, sin, cos, abs } = Math;
export const inside = (b: Rect, x: number, y: number, pad = 0) => x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad;
/** Things that are not pieces, by name. */
export type Thing = "hat1" | "hat2" | "hat3" | "vase1" | "vase2" | "clam_open" | "clam_shut" | "pearl" | "vine" | "ribbon" | "trolley" | "ink" | "carpet0" | "carpet1" | "carpet2";
export const BOOSTER: Record<InLevel, Picture> = { hammer: "b_hammer", arrow: "b_row", cannon: "b_col", shuffle: "b_shuffle" };
export const COLOUR = ["#E5304A", "#3B82E0", "#62B52E", "#F2B01E", "#9A4FDC", "#F59DBE"];

// ---- simple drawings, used until a picture is there ---------------------------------------------

function shine(c: C, x: number, y: number, a: number, b: number, t = -0.5) { c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.ellipse(x, y, a, b, t, 0, 7); c.fill(); }
/** Piece g in a box of side w, plainly drawn. */
function simplePiece(c: C, g: number, w: number) {
  const m = w / 2, R = w * 0.4; c.save(); c.translate(m, m); c.lineWidth = w * 0.04; c.lineJoin = "round"; c.fillStyle = COLOUR[g] ?? "#888"; c.strokeStyle = ["#8C1024", "#1C4A94", "#2F6E10", "#96620A", "#571F92", "#B34E78"][g] ?? "#333"; c.beginPath();
  if (g === 0) { for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; c.moveTo(cos(a) * R * 0.55 + R * 0.45, sin(a) * R * 0.55); c.arc(cos(a) * R * 0.55, sin(a) * R * 0.55, R * 0.45, 0, 7); } }
  else if (g === 1) { c.moveTo(-R, -R * 0.45); c.lineTo(R * 0.7, -R * 0.45); c.bezierCurveTo(R * 0.7, R * 0.7, R * 0.3, R * 0.8, -R * 0.15, R * 0.8); c.bezierCurveTo(-R * 0.7, R * 0.8, -R, R * 0.5, -R, -R * 0.45); c.moveTo(R, 0); c.arc(R * 0.7, 0, R * 0.32, 0, 7); }
  else if (g === 2) { c.moveTo(0, -R * 0.8); c.bezierCurveTo(R * 0.5, -R * 0.8, R * 0.3, -R * 0.1, R * 0.7, R * 0.2); c.bezierCurveTo(R * 1.1, R * 1.1, -R * 1.1, R * 1.1, -R * 0.7, R * 0.2); c.bezierCurveTo(-R * 0.3, -R * 0.1, -R * 0.5, -R * 0.8, 0, -R * 0.8); }
  else if (g === 3) { c.moveTo(-R, R * 0.6); c.bezierCurveTo(-R * 0.4, R * 0.3, -R * 0.8, -R * 0.9, 0, -R * 0.9); c.bezierCurveTo(R * 0.8, -R * 0.9, R * 0.4, R * 0.3, R, R * 0.6); c.closePath(); c.moveTo(R * 0.25, R * 0.75); c.arc(0, R * 0.75, R * 0.25, 0, 7); }
  else if (g === 4) { for (const s of [-1, 1]) { c.moveTo(0, 0); c.bezierCurveTo(s * R * 0.3, -R * 1.2, s * R * 1.4, -R * 0.9, s * R * 0.9, 0); c.bezierCurveTo(s * R * 1.1, R * 1.1, s * R * 0.2, R * 0.9, 0, 0); } }
  else { c.moveTo(0, R * 0.8); c.lineTo(-R, -R * 0.1); for (let i = 0; i < 5; i++) { const a = PI + (i / 5) * PI, b = PI + ((i + 1) / 5) * PI; c.quadraticCurveTo(cos((a + b) / 2) * R * 1.25, sin((a + b) / 2) * R * 1.2 - R * 0.1, cos(b) * R, sin(b) * R * 0.9 - R * 0.1); } c.closePath(); }
  c.fill(); c.stroke(); shine(c, -R * 0.35, -R * 0.35, R * 0.2, R * 0.12); c.restore();
}
function simpleSpecial(c: C, k: number, w: number) {
  c.save(); c.translate(w / 2, w / 2); const R = w * 0.42; c.lineWidth = w * 0.035; c.strokeStyle = "#6B430A"; c.fillStyle = "#F6C042";
  if (k === r.ROW) { c.beginPath(); c.moveTo(R, 0); c.lineTo(R * 0.3, -R * 0.34); c.lineTo(R * 0.3, -R * 0.12); c.lineTo(-R, -R * 0.12); c.lineTo(-R, R * 0.12); c.lineTo(R * 0.3, R * 0.12); c.lineTo(R * 0.3, R * 0.34); c.closePath(); c.fill(); c.stroke(); }
  else if (k === r.BOMB) { c.fillStyle = "#D8402F"; c.beginPath(); c.roundRect(-R * 0.8, -R * 0.6, R * 1.6, R * 1.4, R * 0.2); c.fill(); c.stroke(); c.fillStyle = "#F6C042"; c.fillRect(-R * 0.14, -R * 0.6, R * 0.28, R * 1.4); c.beginPath(); c.moveTo(0, -R * 0.6); c.quadraticCurveTo(R * 0.2, -R, R * 0.5, -R); c.stroke(); }
  else if (k === r.DART) { c.fillStyle = "#FFFFFF"; c.strokeStyle = "#6E8EA8"; c.beginPath(); c.moveTo(R, -R * 0.3); c.quadraticCurveTo(R * 0.6, -R * 0.7, R * 0.3, -R * 0.2); c.lineTo(-R * 0.3, -R); c.lineTo(-R * 0.4, 0); c.lineTo(-R, R * 0.5); c.quadraticCurveTo(R * 0.5, R * 0.9, R * 0.7, -R * 0.1); c.closePath(); c.fill(); c.stroke(); }
  else { const g = c.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R * 0.9); g.addColorStop(0, "#fff"); g.addColorStop(0.5, "#9FE3EE"); g.addColorStop(1, "#6B5BC8"); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.85, 0, 7); c.fill(); c.strokeStyle = "#D79A2A"; c.stroke(); }
  c.restore();
}
function simpleThing(c: C, t: Thing, w: number) {
  c.save(); c.lineWidth = w * 0.035; c.lineJoin = "round";
  if (t.startsWith("hat")) { const n = +t[3]; for (let k = 0; k < n; k++) { const h = w * (0.78 / n), y = w * 0.9 - (k + 1) * h; c.fillStyle = ["#E8788A", "#3FA9A5", "#F0B84A"][k]; c.strokeStyle = "rgba(60,20,20,.6)"; c.beginPath(); c.roundRect(w * 0.1 + k * w * 0.05, y, w * (0.8 - k * 0.1), h, w * 0.06); c.fill(); c.stroke(); } c.fillStyle = "#FFF6E0"; c.fillRect(w * 0.46, w * 0.12, w * 0.08, w * 0.78); }
  else if (t.startsWith("vase")) { c.fillStyle = "#EFF6FA"; c.strokeStyle = "#3568A8"; c.beginPath(); c.moveTo(w * 0.36, w * 0.12); c.lineTo(w * 0.64, w * 0.12); c.bezierCurveTo(w * 0.56, w * 0.34, w * 0.9, w * 0.4, w * 0.8, w * 0.66); c.bezierCurveTo(w * 0.76, w * 0.84, w * 0.62, w * 0.88, w * 0.62, w * 0.92); c.lineTo(w * 0.38, w * 0.92); c.bezierCurveTo(w * 0.38, w * 0.88, w * 0.24, w * 0.84, w * 0.2, w * 0.66); c.bezierCurveTo(w * 0.1, w * 0.4, w * 0.44, w * 0.34, w * 0.36, w * 0.12); c.fill(); c.stroke(); if (t === "vase1") { c.strokeStyle = "#5B4B4B"; c.beginPath(); c.moveTo(w * 0.3, w * 0.4); c.lineTo(w * 0.48, w * 0.55); c.lineTo(w * 0.4, w * 0.68); c.lineTo(w * 0.6, w * 0.84); c.stroke(); } }
  else if (t.startsWith("clam")) { const o = t === "clam_open"; c.fillStyle = "#D9849A"; c.strokeStyle = "#7E3850"; c.beginPath(); c.ellipse(w / 2, w * (o ? 0.36 : 0.52), w * 0.4, w * (o ? 0.26 : 0.22), 0, PI, 0); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.ellipse(w / 2, w * 0.56, w * 0.42, w * 0.28, 0, 0, PI); c.closePath(); c.fill(); c.stroke(); }
  else if (t === "pearl") { const g = c.createRadialGradient(w * 0.42, w * 0.4, 1, w / 2, w / 2, w * 0.24); g.addColorStop(0, "#fff"); g.addColorStop(1, "#D9C6DE"); c.fillStyle = g; c.beginPath(); c.arc(w / 2, w / 2, w * 0.22, 0, 7); c.fill(); }
  else if (t === "vine") { c.strokeStyle = "#2F7D3A"; c.lineWidth = w * 0.09; c.lineCap = "round"; c.beginPath(); c.moveTo(w * 0.08, w * 0.8); c.bezierCurveTo(w * 0.4, w * 0.9, w * 0.2, w * 0.2, w * 0.55, w * 0.3); c.bezierCurveTo(w * 0.9, w * 0.4, w * 0.6, w * 0.8, w * 0.92, w * 0.7); c.stroke(); c.fillStyle = "#54B04A"; for (const [x, y] of [[0.24, 0.6], [0.5, 0.26], [0.74, 0.5], [0.82, 0.76], [0.3, 0.3]]) { c.beginPath(); c.ellipse(w * x, w * y, w * 0.12, w * 0.07, x * 6, 0, 7); c.fill(); } }
  else if (t === "ribbon") { c.strokeStyle = "#D93A5E"; c.lineWidth = w * 0.11; c.beginPath(); c.moveTo(w * 0.04, w * 0.04); c.lineTo(w * 0.96, w * 0.96); c.moveTo(w * 0.96, w * 0.04); c.lineTo(w * 0.04, w * 0.96); c.stroke(); c.fillStyle = "#F0668A"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w * (0.5 + s * 0.12), w * 0.47, w * 0.13, w * 0.08, s * 0.4, 0, 7); c.fill(); } }
  else if (t === "trolley") { c.fillStyle = "#C98B3C"; c.strokeStyle = "#5E3A10"; c.beginPath(); c.roundRect(w * 0.12, w * 0.42, w * 0.76, w * 0.14, w * 0.04); c.fill(); c.stroke(); c.beginPath(); c.roundRect(w * 0.18, w * 0.66, w * 0.64, w * 0.1, w * 0.04); c.fill(); c.stroke(); c.fillStyle = "#F2F2F2"; c.beginPath(); c.arc(w * 0.44, w * 0.32, w * 0.13, 0, 7); c.fill(); c.stroke(); c.fillStyle = "#444"; for (const x of [0.28, 0.72]) { c.beginPath(); c.arc(w * x, w * 0.85, w * 0.07, 0, 7); c.fill(); } }
  c.restore();
}
/** Ink on the floor: a dark glossy pool with a few drops round it. Our own drawing, there is no picture for it. */
function ink(c: C, w: number) {
  c.fillStyle = "rgba(30,14,58,.9)"; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * PI * 2, q = w * (0.43 + 0.035 * sin(a * 5 + 1) + 0.025 * sin(a * 3)); c.lineTo(w / 2 + cos(a) * q, w / 2 + sin(a) * q); } c.fill();
  const g = c.createRadialGradient(w * 0.38, w * 0.32, 0, w * 0.5, w * 0.5, w * 0.5); g.addColorStop(0, "rgba(140,110,220,.75)"); g.addColorStop(0.45, "rgba(84,54,150,.3)"); g.addColorStop(1, "rgba(20,8,40,0)"); c.fillStyle = g; c.beginPath(); c.arc(w / 2, w / 2, w * 0.42, 0, 7); c.fill();
  c.strokeStyle = "rgba(196,176,255,.55)"; c.lineWidth = w * 0.022; c.lineCap = "round"; c.beginPath(); c.arc(w / 2, w / 2, w * 0.38, PI * 1.05, PI * 1.55); c.stroke();
  c.fillStyle = "rgba(30,14,58,.9)"; for (const [x, y, q] of [[0.08, 0.14, 0.045], [0.92, 0.2, 0.035], [0.9, 0.9, 0.05]]) { c.beginPath(); c.arc(w * x, w * y, w * q, 0, 7); c.fill(); }
}
/** A square of marigold carpet: rows of ruffled flowers over leaves. */
function carpet(c: C, w: number, k: number) {
  c.fillStyle = "#3E7D34"; c.beginPath(); c.roundRect(w * 0.01, w * 0.01, w * 0.98, w * 0.98, w * 0.1); c.fill();
  c.fillStyle = "#5BA044"; for (let i = 0; i < 9; i++) { const a = i * 2.4 + k; c.beginPath(); c.ellipse(w / 2 + cos(a) * w * 0.4, w / 2 + sin(a) * w * 0.4, w * 0.11, w * 0.045, a, 0, 7); c.fill(); }
  const spots: [number, number, number][] = [[0.27, 0.27, 0.21], [0.74, 0.24, 0.19], [0.5, 0.52, 0.23], [0.24, 0.75, 0.19], [0.76, 0.76, 0.21]];
  spots.forEach(([x, y, q], i) => {
    const fx = w * (k === 1 ? 1 - x : x), fy = w * (k === 2 ? 1 - y : y), R = w * q, deep = (i + k) % 2;
    for (const [s, col, n] of [[1, deep ? "#D9600E" : "#E98A12", 11], [0.72, deep ? "#F2831C" : "#F9AE25", 9], [0.42, deep ? "#FFB04A" : "#FFD257", 7]] as const) { c.fillStyle = col; c.beginPath(); for (let j = 0; j < n; j++) { const a = (j / n) * PI * 2 + s * 2; c.moveTo(fx, fy); c.arc(fx + cos(a) * R * s * 0.72, fy + sin(a) * R * s * 0.72, R * s * 0.34, 0, 7); } c.fill(); }
  });
}

// ---- the view -----------------------------------------------------------------------------------

export interface Spot extends Rect { k: InLevel }
export class View {
  /** The painted scene, the bars, and the moving board on top. */
  readonly back = document.createElement("canvas"); readonly bars = document.createElement("canvas"); readonly top = document.createElement("canvas");
  readonly b = this.back.getContext("2d")!; readonly u = this.bars.getContext("2d")!; readonly c = this.top.getContext("2d")!;
  W = 1; H = 1; d = 1; wide = false; tall = false; cell = 40; ox = 0; oy = 0; rim = 10;
  queen: Rect = { x: 0, y: 0, w: 1, h: 1 }; goals: Rect = { x: 0, y: 0, w: 1, h: 1 }; moves: Rect = { x: 0, y: 0, w: 1, h: 1 }; shelf: Rect = { x: 0, y: 0, w: 1, h: 1 }; spots: Spot[] = [];
  /** The part of the canvas pieces may show in: every column from its first cell down. */
  mask = new Path2D();
  private art = new Map<string, HTMLCanvasElement>();
  constructor(private api: Api, private L: r.Level, public room: number) {
    // Edge to edge: the scene runs over the small margin the shell leaves at the sides.
    api.host.style.left = api.host.style.right = "-6px";
    for (const e of [this.back, this.bars, this.top]) { e.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none"; if (e !== this.top) e.style.pointerEvents = "none"; api.host.append(e); }
  }
  destroy() { for (const e of [this.back, this.bars, this.top]) e.remove(); this.art.clear(); this.scene?.remove(); this.scene = null; }
  /** The palace fills the whole screen, behind the shell's own bars too. */
  private scene: HTMLDivElement | null = null;
  private hang(im: HTMLImageElement) {
    if (!this.scene) { const play = this.api.host.closest(".play"), stage = this.api.host.closest(".stage2"); if (!play || !stage || stage.parentElement !== play) return false; this.scene = document.createElement("div"); this.scene.setAttribute("aria-hidden", "true"); this.scene.style.cssText = "position:absolute;inset:0;background:center 40%/cover no-repeat;pointer-events:none"; play.insertBefore(this.scene, stage); }
    // A light shade under the shell's bars keeps their lettering clear.
    this.scene.style.backgroundImage = `linear-gradient(rgba(6,40,66,.34), rgba(6,40,66,0) 15% 84%, rgba(6,40,66,.36)), url("${im.src}")`; return true;
  }

  layout() {
    const { L } = this, W = (this.W = max(1, this.api.width)), H = (this.H = max(1, this.api.height)); this.d = min(devicePixelRatio || 1, 2);
    for (const e of [this.back, this.bars, this.top]) { const w = round(W * this.d), h = round(H * this.d); if (e.width !== w || e.height !== h) { e.width = w; e.height = h; } }
    this.wide = W > H * 1.08; this.tall = false;
    const n = IN_LEVEL.length;
    if (!this.wide) {
      const head = max(68, min(136, H * 0.175)), foot = max(48, min(82, H * 0.108)), pad = max(9, min(15, W * 0.028)); this.rim = pad;
      this.cell = floor(min((W - pad * 2 - 4) / L.w, (H - head - foot - pad * 2 - 6) / L.h, 84) * 2) / 2;
      const bw = this.cell * L.w, bh = this.cell * L.h; this.ox = (W - bw) / 2; this.oy = head + pad + max(0, (H - head - foot - pad * 2 - bh) * 0.42);
      const s = min(foot * 0.98, (W - 28) / n), slack = H - bh - pad * 2 - s - 14, span = min(W - 8, max(bw + pad * 2, 330)), x = (W - span) / 2, top = this.oy - pad, qh = min(top - 1, head * 1.22), qw = qh * 0.875;
      this.queen = { x: x - qw * 0.04, y: top - qh, w: qw, h: qh };
      const mr = min(head * 0.92, span * 0.23); this.moves = { x: x + span - mr, y: top - mr - 3, w: mr, h: mr };
      const gx = this.queen.x + qw * 0.88, gh = min(head * 0.74, mr * 0.86); this.goals = { x: gx, y: top - gh - 5, w: this.moves.x - gx + mr * 0.08, h: gh };
      const sy = this.oy + bh + pad, room = H - sy; this.shelf = { x, y: sy + (room - s) / 2 - 1, w: span, h: s };
      const gap = (span - s * n) / (n + 1); this.spots = IN_LEVEL.map((k, i) => ({ k, x: x + gap + i * (s + gap), y: this.shelf.y, w: s, h: s })); this.tall = slack >= 142;
      if (this.tall) {
        // Room to spare: the goals run along the top and the queen stands under them, on the board's frame.
        const all = min(slack, 300), gh2 = min(92, max(58, all * 0.37)), rest = slack - all, y0 = 10 + rest * 0.35, m2 = gh2 * 1.32, q2 = all - gh2 - 4 + min(16, all * 0.07);
        this.oy = y0 + all + pad - 6; const edge = this.oy - pad * 0.9; this.moves = { x: x + span - m2 - 2, y: y0 - 5, w: m2, h: m2 }; this.goals = { x: x + 10, y: y0 + 3, w: this.moves.x - x - 16, h: gh2 };
        this.queen = { x: x + span * 0.06, y: edge - q2, w: q2 * 0.875, h: q2 }; const sy2 = this.oy + bh + pad; this.shelf.y = min(H - s - 3, sy2 + (H - sy2 - s) / 2); for (const q of this.spots) q.y = this.shelf.y;
      }
    } else {
      const pad = max(8, min(16, H * 0.022)), side = max(116, min(300, W * 0.23)); this.rim = pad;
      this.cell = floor(min((H - pad * 2 - 6) / L.h, (W - side * 2 - pad * 2 - 20) / L.w, 84) * 2) / 2;
      const bw = this.cell * L.w, bh = this.cell * L.h; this.ox = (W - bw) / 2; this.oy = (H - bh) / 2;
      const col = min(side, this.ox - pad - 8), left = this.ox - pad - 8 - col, right = this.ox + bw + pad + 8, tall = min(H - 8, 620), y0 = (H - tall) / 2;
      const gh = min(col * 0.62, tall * 0.34), qh = min(tall - gh + 6, col * 1.25), qw = qh * 0.875;
      this.queen = { x: left + (col - qw) / 2, y: y0 + (tall - gh - qh) / 2 + 3, w: qw, h: qh }; this.goals = { x: left, y: this.queen.y + qh - 4, w: col, h: gh };
      const mr = min(col * 0.8, tall * 0.36); this.moves = { x: right + (col - mr) / 2, y: y0, w: mr, h: mr };
      const s = min(col / 2 - 6, (tall - mr - 16) / 2, 92), gx = (col - s * 2) / 3; this.shelf = { x: right, y: y0 + mr + 8, w: col, h: s * 2 + 8 };
      this.spots = IN_LEVEL.map((k, i) => ({ k, x: right + gx + (i % 2) * (s + gx), y: this.shelf.y + floor(i / 2) * (s + 8), w: s, h: s }));
    }
    this.mask = new Path2D(); for (let x = 0; x < L.w; x++) { let y = 0; while (y < L.h && !L.cells[y * L.w + x]) y++; this.mask.rect(this.ox + x * this.cell, this.oy + y * this.cell, this.cell, (L.h - y) * this.cell); }
    this.fresh();
  }
  /** Drop every ready-made sprite: size, colours or pictures have changed. */
  fresh() { this.art.clear(); }
  x(i: number) { return this.ox + (i % this.L.w) * this.cell + this.cell / 2; }
  y(i: number) { return this.oy + floor(i / this.L.w) * this.cell + this.cell / 2; }
  /** The board cell at a point, or -1. */
  hit(x: number, y: number) { const { L } = this, u = floor((x - this.ox) / this.cell), v = floor((y - this.oy) / this.cell); return u >= 0 && u < L.w && v >= 0 && v < L.h && L.cells[v * L.w + u] ? v * L.w + u : -1; }

  // ---- sprites -------------------------------------------------------------------------------

  private make(key: string, side: number, f: (c: C, w: number) => void) { let e = this.art.get(key); if (e) return e; e = document.createElement("canvas"); e.width = e.height = max(4, Math.ceil(side)); f(e.getContext("2d")!, e.width); this.art.set(key, e); return e; }
  private paint(c: C, name: Picture, w: number, fill: number, dy = 0) { const im = pic(name); if (!im) return false; const s = min(w / im.naturalWidth, w / im.naturalHeight) * fill, iw = im.naturalWidth * s, ih = im.naturalHeight * s; c.imageSmoothingQuality = "high"; c.drawImage(im, (w - iw) / 2, (w - ih) / 2 + dy * w, iw, ih); return true; }
  /** A piece or special, a cell wide, with its soft shadow. */
  piece(p: number): HTMLCanvasElement {
    return this.make(`p${p}`, this.cell * this.d * 1.08, (c, w) => {
      const k = r.kind(p), g = max(0, r.colour(p));
      c.save(); c.translate(w / 2, w * 0.87); c.scale(1, 0.28); const s2 = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.38); s2.addColorStop(0, "rgba(4,14,28,.55)"); s2.addColorStop(1, "rgba(4,14,28,0)"); c.fillStyle = s2; c.beginPath(); c.arc(0, 0, w * 0.38, 0, 7); c.fill(); c.restore();
      if (k === r.PLAIN) { if (!this.paint(c, `p${g}` as Picture, w, 0.9)) simplePiece(c, g, w); }
      else {
        // Specials keep their colour: they still match with pieces of it, so it shows as a glow behind them.
        if (k !== r.PRISM) { const h = c.createRadialGradient(w / 2, w / 2, w * 0.1, w / 2, w / 2, w * 0.5); h.addColorStop(0, COLOUR[g]); h.addColorStop(0.62, `${COLOUR[g]}cc`); h.addColorStop(1, `${COLOUR[g]}00`); c.fillStyle = h; c.beginPath(); c.arc(w / 2, w / 2, w * 0.5, 0, 7); c.fill(); }
        if (k === r.COL) { c.translate(w, 0); c.rotate(PI / 2); }
        if (!this.paint(c, k === r.ROW || k === r.COL ? "lance" : k === r.BOMB ? "box" : k === r.DART ? "dove" : "orb", w, 0.98)) simpleSpecial(c, k === r.COL ? r.ROW : k, w);
      }
      if (this.api.look.colourblind && k !== r.PRISM) { c.setTransform(1, 0, 0, 1, 0, 0); const R = w * 0.13, x = w * 0.82, y = w * 0.82; c.fillStyle = "#111"; c.beginPath(); c.arc(x, y, R * 1.2, 0, 7); c.fill(); c.fillStyle = "#fff"; c.font = `bold ${R * 1.9}px sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("RBGYVW"[g], x, y + R * 0.1); }
    });
  }
  /** The same piece all white, to flash it when it is hit. */
  pale(p: number) { return this.make(`w${p}`, this.cell * this.d * 1.08, (c, w) => { c.drawImage(this.piece(p), 0, 0, w, w); c.globalCompositeOperation = "source-atop"; c.fillStyle = "#FFF8E6"; c.fillRect(0, 0, w, w); }); }
  /** A piece, or the trolley that moves like one. */
  piece2(p: number) { return p === r.DROP ? this.make("tr", this.cell * this.d * 1.08, (c, w) => { if (!this.paint(c, "trolley", w, 0.98)) simpleThing(c, "trolley", w); }) : this.piece(p); }
  /** For things in flight. */
  lance() { return this.make("fl", this.cell * this.d * 1.15, (c, w) => { if (!this.paint(c, "lance", w, 1)) simpleSpecial(c, r.ROW, w); }); }
  dove() { return this.make("fd", this.cell * this.d * 1.5, (c, w) => { if (!this.paint(c, "dove", w, 1)) simpleSpecial(c, r.DART, w); }); }
  glow() { return this.make("fg", 96, (c, w) => { const im = pic("fx_flash"); if (im) { c.drawImage(im, 0, 0, w, w); return; } const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, "#fff"); g.addColorStop(0.3, "rgba(255,230,160,.8)"); g.addColorStop(1, "rgba(255,200,90,0)"); c.fillStyle = g; c.fillRect(0, 0, w, w); }); }
  /** A strip of light, bright along its middle, soft at its ends. */
  beam(col: string) { return this.make(`fb${col}`, 128, (c, w) => { const g = c.createLinearGradient(0, 0, 0, w); g.addColorStop(0, `${col}00`); g.addColorStop(0.36, `${col}99`); g.addColorStop(0.5, "#ffffff"); g.addColorStop(0.64, `${col}99`); g.addColorStop(1, `${col}00`); c.fillStyle = g; c.fillRect(0, 0, w, w); c.globalCompositeOperation = "destination-in"; const e = c.createLinearGradient(0, 0, w, 0); e.addColorStop(0, "rgba(0,0,0,0)"); e.addColorStop(0.12, "#000"); e.addColorStop(0.88, "#000"); e.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = e; c.fillRect(0, 0, w, w); }); }
  thing(t: Thing): HTMLCanvasElement {
    return this.make(t, this.cell * this.d, (c, w) => {
      if (t === "ink") ink(c, w); else if (t.startsWith("carpet")) carpet(c, w, +t[6]);
      else if (!this.paint(c, t as Picture, w, t.startsWith("hat") || t === "ribbon" || t === "vine" ? 1 : t === "pearl" ? 0.6 : 0.96)) simpleThing(c, t, w);
    });
  }
  /** A picture at any size, for bars and cards. */
  icon(k: number | Kit | "star", size: number): HTMLCanvasElement {
    return this.make(`i${k}@${round(size)}`, size * this.d, (c, w) => {
      if (k === "star") { if (!this.paint(c, "star", w, 1)) star(c, w / 2, w / 2, w * 0.46); return; }
      if (typeof k === "string") {
        if (k === "rocket" || k === "bomb" || k === "orb") { const kk = k === "rocket" ? r.ROW : k === "bomb" ? r.BOMB : r.PRISM; if (!this.paint(c, k === "rocket" ? "lance" : k === "bomb" ? "box" : "orb", w, 1)) simpleSpecial(c, kk, w); return; }
        if (!this.paint(c, BOOSTER[k], w, 1)) simpleBooster(c, k, w); return;
      }
      if (k < 6) { if (!this.paint(c, `p${k}` as Picture, w, 1)) simplePiece(c, k, w); return; }
      const G = GOAL_ART[k]; if (!G) return;
      if (G === "ribbon") { if (!this.paint(c, "p5", w, 0.8)) simplePiece(c, 5, w); }
      if (G === "ink") ink(c, w); else if (G === "carpet0") carpet(c, w, 0); else if (!this.paint(c, G as Picture, w, 1)) simpleThing(c, G, w);
    });
  }

  // ---- the scene behind the board ------------------------------------------------------------

  paintBack() {
    const { b, W, H, d, L, cell, ox, oy, rim } = this, S = this.api.look.scheme, light = !!S.light, bw = cell * L.w, bh = cell * L.h; b.setTransform(d, 0, 0, d, 0, 0); b.clearRect(0, 0, W, H); b.imageSmoothingQuality = "high";
    const im = pic(`backdrop${this.room}` as Picture);
    const hung = !!im && this.hang(im);
    if (hung) { /* it hangs behind the whole screen */ }
    else if (im) { const s = max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; b.drawImage(im, (W - w) / 2, (H - h) * 0.4, w, h); }
    else {
      const sky = b.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, light ? "#8FD3E4" : "#1D6E86"); sky.addColorStop(0.5, light ? "#CDEBE6" : "#175468"); sky.addColorStop(1, light ? "#F6E2BE" : "#0D3547"); b.fillStyle = sky; b.fillRect(0, 0, W, H);
      // Two tall arches of the palace, far off.
      b.fillStyle = light ? "rgba(255,248,230,.45)" : "rgba(255,230,180,.07)"; for (const x of [0.5, 0.08, 0.92]) { const w = max(110, W * 0.36), q = x * W; b.beginPath(); b.moveTo(q - w / 2, H); b.lineTo(q - w / 2, H * 0.3); b.arc(q, H * 0.3, w / 2, PI, 0); b.lineTo(q + w / 2, H); b.fill(); }
    }
    if (!hung) { const v = b.createRadialGradient(W / 2, H * 0.5, min(W, H) * 0.35, W / 2, H * 0.5, max(W, H) * 0.75); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, light ? "rgba(60,40,10,.22)" : "rgba(2,10,24,.5)"); b.fillStyle = v; b.fillRect(0, 0, W, H);
    // Soft edges, so the scene melts into the page round it.
    b.globalCompositeOperation = "destination-out"; const side = innerWidth - W > 60 ? 60 : 0; for (const [x, y, w, h, x1, y1] of [[0, 0, W, 16, 0, 1], [0, H, W, -16, 0, -1], [0, 0, side, H, 1, 0], [W, 0, -side, H, -1, 0]] as const) { if (!w || !h) continue; const g = b.createLinearGradient(x, y, x + (x1 ? w : 0), y + (y1 ? h : 0)); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); b.fillStyle = g; b.fillRect(min(x, x + w), min(y, y + h), abs(w), abs(h)); } b.globalCompositeOperation = "source-over"; }
    this.paintBoard(bw, bh, ox, oy, rim, light);
  }
  private paintBoard(bw: number, bh: number, ox: number, oy: number, rim: number, light: boolean) {
    const { b, L, cell } = this, fr = pic("frame");
    // Its shadow on the wall.
    b.fillStyle = "rgba(2,12,24,.13)"; for (let k = 5; k > 0; k--) { b.beginPath(); b.roundRect(ox - rim - k * 1.5, oy - rim + 4 - k, bw + rim * 2 + k * 3, bh + rim * 2 + k * 2.4, rim + k * 2); b.fill(); }
    // The floor: glazed tiles, two tones of one sea colour.
    b.fillStyle = light ? "#2F6E80" : "#0B2B3C"; b.beginPath(); b.roundRect(ox - rim * 0.6, oy - rim * 0.6, bw + rim * 1.2, bh + rim * 1.2, rim * 0.6); b.fill();
    const A = pic("cell_a"), B = pic("cell_b");
    for (let i = 0; i < L.w * L.h; i++) {
      const u = i % L.w, w = floor(i / L.w), x = ox + u * cell, y = oy + w * cell, odd = (u + w) % 2;
      if (!L.cells[i]) { cushion(b, x, y, cell); continue; }
      const t = odd ? B : A; if (t) { b.drawImage(t, x, y, cell, cell); continue; }
      b.fillStyle = light ? (odd ? "#5E9FAE" : "#6FAFBC") : odd ? "#1C4A60" : "#235670"; b.beginPath(); b.roundRect(x + 0.6, y + 0.6, cell - 1.2, cell - 1.2, cell * 0.1); b.fill();
      b.fillStyle = "rgba(255,255,255,.1)"; b.fillRect(x + cell * 0.1, y + 1, cell * 0.8, 1.4); b.fillStyle = "rgba(0,0,0,.16)"; b.fillRect(x + cell * 0.1, y + cell - 2.4, cell * 0.8, 1.6);
    }
    // Shade under the top and left edge of the frame.
    for (const [x, y, w, h, gx, gy] of [[ox, oy, bw, cell * 0.28, 0, 1], [ox, oy, cell * 0.2, bh, 1, 0]] as const) { const g = b.createLinearGradient(x, y, x + (gx ? w : 0), y + (gy ? h : 0)); g.addColorStop(0, "rgba(2,14,26,.42)"); g.addColorStop(1, "rgba(2,14,26,0)"); b.fillStyle = g; b.fillRect(x, y, w, h); }
    if (fr) {
      // The picture has a see-through margin, then its band, then the opening: put the opening just on the board's edge.
      const [out, open] = this.bandOf(fr), k = (rim * 1.04) / (open - out), off = open * k - 1; this.nine(b, fr, ox - off, oy - off, bw + off * 2, bh + off * 2, 96, 96 * k, true); return;
    }
    const x = ox - rim, y = oy - rim, w = bw + rim * 2, h = bh + rim * 2, ring = (q: number, col: string | CanvasGradient) => { b.fillStyle = col; b.beginPath(); b.roundRect(x + q, y + q, w - q * 2, h - q * 2, rim * 1.1 - q * 0.5); b.roundRect(x + rim - 1.5, y + rim - 1.5, w - rim * 2 + 3, h - rim * 2 + 3, 5); b.fill("evenodd"); };
    const g = b.createLinearGradient(x, y, x + w * 0.4, y + h); g.addColorStop(0, "#FFF0B8"); g.addColorStop(0.3, "#F2BC45"); g.addColorStop(0.62, "#C98518"); g.addColorStop(1, "#F0C055"); ring(0, "#6A3E08"); ring(1.2, g); ring(rim * 0.3, "#8C520C"); ring(rim * 0.38, L.hard ? "#C2334A" : "#12808A"); ring(rim * 0.72, "#F4CB6A"); ring(rim * 0.88, "#6A3E08");
  }
  private band: [number, number] | null = null;
  /** Where a frame picture's band starts and ends, counted from its left edge at half height. */
  private bandOf(im: HTMLImageElement): [number, number] {
    if (this.band) return this.band; const e = document.createElement("canvas"); e.width = 96; e.height = 1; const c = e.getContext("2d")!; c.drawImage(im, 0, im.naturalHeight / 2, 96, 1, 0, 0, 96, 1); const p = c.getImageData(0, 0, 96, 1).data; let a = 0; while (a < 90 && p[a * 4 + 3] < 200) a++; let z = a; while (z < 95 && p[z * 4 + 3] >= 128) z++; return (this.band = z > a + 4 ? [a, z] : [0, 40]);
  }
  /** A picture stretched by its middles only. `cut` is the corner in the picture, `to` its size on screen. */
  nine(c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number, cut: number, to: number, hollow = false) {
    const W = im.naturalWidth, H = im.naturalHeight, k = W / (im.naturalWidth || 1) * cut, q = min(to, w / 2, h / 2), sx = [0, k, W - k], sw = [k, W - 2 * k, k], sh = [k, H - 2 * k, k], sy = [0, k, H - k], dx = [x, x + q, x + w - q], dw = [q, w - 2 * q, q], dy = [y, y + q, y + h - q], dh = [q, h - 2 * q, q];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (!(hollow && i === 1 && j === 1) && dw[i] > 0 && dh[j] > 0) c.drawImage(im, sx[i], sy[j], sw[i], sh[j], dx[i], dy[j], dw[i], dh[j]);
  }
  /** A wide picture stretched only in its middle, so its ends keep their shape. */
  three(c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number, end: number) { c.drawImage(this.flat(`3${im.src}`, w, h, (k) => this.slices(k, im, 0, 0, w, h, end)), x, y, w, h); }
  /** A big picture brought to its size on screen once, then only copied: shrinking it anew in every frame is slow on a phone. */
  private flat(key: string, w: number, h: number, f: (c: C) => void) {
    const k = `${key}@${round(w * 4)}x${round(h * 4)}`, had = this.art.get(k); if (had) return had; const e = document.createElement("canvas"); e.width = max(2, round(w * this.d)); e.height = max(2, round(h * this.d)); const c = e.getContext("2d")!; c.imageSmoothingQuality = "high"; c.scale(e.width / w, e.height / h); f(c); this.art.set(k, e); return e;
  }
  private slices(c: C, im: HTMLImageElement, x: number, y: number, w: number, h: number, end: number) { const W = im.naturalWidth, H = im.naturalHeight, q = min(w / 2, W * end * (h / H)), e = q * (H / h), mid = w - 2 * q; c.drawImage(im, 0, 0, e, H, x, y, q, h); /* a square button has no middle */ if (mid > 1) c.drawImage(im, W * end, 0, W - 2 * W * end, H, x + q - 0.5, y, mid + 1, h); c.drawImage(im, W - e, 0, e, H, x + w - q, y, q, h); }

  // ---- the bars ------------------------------------------------------------------------------

  /** Where goal j of n sits, for things flying to it. */
  goalAt(j: number, n: number): [number, number] { const g = this.goals, room = (g.w * 0.84) / n, mid = g.x + g.w * 0.08 + room * (j + 0.5); return this.beside(n) ? [mid - min(room * 0.25, g.h * 0.36), g.y + g.h * 0.5] : [mid, g.y + g.h * 0.42]; }
  /** Numbers stand beside the pictures where there is room, else under them. */
  private beside(n: number) { return (this.goals.w * 0.84) / n >= this.goals.h * 0.98; }
  paintBars(o: { need: number[]; moves: number; mood: Mood; hop: number; bump: number[]; tick: number; kit: Record<Kit, number>; armed: InLevel | null; tide: number | null; daily: boolean }) {
    const { u, W, H, d } = this, L = this.L, light = !!this.api.look.scheme.light; u.setTransform(d, 0, 0, d, 0, 0); u.clearRect(0, 0, W, H); u.imageSmoothingQuality = "high"; u.textAlign = "center"; u.textBaseline = "middle"; u.lineJoin = "round";
    this.paintQueen(o.mood, o.hop);
    // The goals, on a hanging cloth.
    const g = this.goals, bar = pic("goalbar");
    if (bar) this.three(u, bar, g.x - g.h * 0.1, g.y - g.h * 0.04, g.w + g.h * 0.2, g.h * 1.1, 0.125);
    else { u.fillStyle = "rgba(2,12,24,.3)"; u.beginPath(); u.roundRect(g.x + 1, g.y + 4, g.w, g.h, 9); u.fill(); const q = u.createLinearGradient(0, g.y, 0, g.y + g.h); q.addColorStop(0, "#177E88"); q.addColorStop(1, "#0B4B59"); u.fillStyle = "#F0C055"; u.beginPath(); u.roundRect(g.x, g.y, g.w, g.h, 9); u.fill(); u.fillStyle = q; u.beginPath(); u.roundRect(g.x + 3, g.y + 3, g.w - 6, g.h - 6, 7); u.fill(); }
    const n = L.goals.length, room = (g.w * 0.84) / max(1, n), side = this.beside(n), size = side ? min(g.h * 0.66, room * 0.54) : min(g.h * 0.56, room * 0.92);
    L.goals.forEach(([k], j) => {
      const [x, y] = this.goalAt(j, n), left = max(0, o.need[k]), bb = o.bump[j] ?? 0, s = size * (1 + sin(bb * PI) * 0.28); u.drawImage(this.icon(k, size), x - s / 2, y - s / 2, s, s);
      const tx = side ? x + min(room * 0.47, g.h * 0.68) : x, ty = side ? y : g.y + g.h * 0.78, px = side ? min(g.h * 0.42, room * 0.3) : min(g.h * 0.34, 27);
      if (left) this.words(u, `${left}`, tx, ty, px, bar ? "#5A1230" : "#FFFDF0", bar ? "#FFF3DC" : "#0A3440", bar ? 3 : 4); else this.tick(u, tx, ty, min(g.h * 0.2, 14));
    });
    if (L.hard) { const x = g.x + g.w / 2, w = min(g.w * 0.62, 104), h = 17, y = this.tall ? g.y + g.h - 1 : g.y - 9; u.fillStyle = "#7A1023"; u.beginPath(); u.roundRect(x - w / 2, y, w, h, 4); u.fill(); u.fillStyle = "#E23F56"; u.beginPath(); u.roundRect(x - w / 2 + 1.5, y + 1.5, w - 3, h - 4, 3); u.fill(); this.words(u, "Hard level", x, y + h / 2, 12, "#FFF6E0", "#7A1023"); }
    // Moves left.
    const m = this.moves, plate = pic("moves"), low = o.tide === null ? o.moves <= 5 : o.tide > 0.7, cx = m.x + m.w / 2, cy = m.y + m.h / 2, z = 1 + sin(o.tick * PI) * 0.1;
    u.save(); u.translate(cx, cy); u.scale(z, z); u.translate(-cx, -cy);
    if (plate) u.drawImage(this.flat("moves", m.w, m.h, (k) => k.drawImage(plate, 0, 0, m.w, m.h)), m.x, m.y, m.w, m.h); else { u.fillStyle = "#7A4A0A"; u.beginPath(); u.arc(cx, cy + 2, m.w * 0.49, 0, 7); u.fill(); const q = u.createRadialGradient(cx - m.w * 0.15, cy - m.h * 0.2, 2, cx, cy, m.w * 0.5); q.addColorStop(0, "#FFF3C4"); q.addColorStop(1, "#E0A02C"); u.fillStyle = q; u.beginPath(); u.arc(cx, cy, m.w * 0.47, 0, 7); u.fill(); u.fillStyle = "#FFF9EA"; u.beginPath(); u.arc(cx, cy, m.w * 0.36, 0, 7); u.fill(); }
    if (o.tide === null) { this.words(u, `${max(0, o.moves)}`, cx, cy - m.h * (plate ? 0.015 : 0.05), m.h * 0.38, plate ? (low ? "#C4122F" : "#5A1230") : low ? "#FFF3E0" : "#FFFDF4", plate ? "#FFF3DC" : low ? "#B3122E" : "#4A2C08", low ? 6 : 5); this.small(u, "moves", cx, cy + m.h * (plate ? 0.21 : 0.22), max(10, m.h * 0.12), "#4A2C08"); }
    else { const q = m.w * (plate ? 0.32 : 0.33), oy2 = plate ? m.h * 0.035 : 0; u.translate(0, oy2); const wy = cy + q - q * 2 * min(1, max(0, o.tide)); u.save(); u.beginPath(); u.arc(cx, cy, q, 0, 7); u.clip(); u.fillStyle = "#EAF7F4"; u.fillRect(cx - q, cy - q, q * 2, q * 2); const w = u.createLinearGradient(0, wy, 0, cy + q); w.addColorStop(0, "#37C3C9"); w.addColorStop(1, "#0C6B86"); u.fillStyle = w; u.beginPath(); u.moveTo(cx - q, cy + q); for (let k = 0; k <= 12; k++) u.lineTo(cx - q + (k / 12) * q * 2, wy + sin(k * 1.2) * q * 0.07); u.lineTo(cx + q, cy + q); u.fill(); u.restore(); this.words(u, "Tide", cx, cy, m.h * 0.19, "#FFFDF4", low ? "#B3122E" : "#0A3440"); }
    u.restore();
    this.paintShelf(o.kit, o.armed, light);
  }
  /** Queen Marigold beside the board, standing behind its frame. */
  private paintQueen(mood: Mood, hop: number) {
    const { u, queen: q } = this, im = pic(queenOf(mood)) ?? pic("mari_happy"), s = 1 + sin(hop * PI) * 0.06, base = q.y + q.h; u.save();
    const nx = q.x + q.w / 2;
    u.beginPath(); u.rect(q.x - q.w * 0.12, q.y - q.h * 0.25, q.w * 1.24, base - q.y + q.h * 0.25 - 1); u.clip(); u.translate(nx, base); u.scale(2 - s, s);
    if (im) { const h = q.h * 1.0, w = (im.naturalWidth / im.naturalHeight) * h; u.drawImage(this.flat(im.src, w, h, (k) => k.drawImage(im, 0, 0, w, h)), -w / 2, -h + q.h * 0.015, w, h); }
    u.restore();
  }
  private paintShelf(kit: Record<Kit, number>, armed: InLevel | null, light: boolean) {
    const { u, shelf } = this, face = pic("btn"), lit = pic("btn_gold"); void light;
    if (face) {
      for (const q of this.spots) {
        const n = kit[q.k], on = armed === q.k, y = q.y - (on ? 4 : 0), s = q.w * 0.66;
        if (on) { const g = u.createRadialGradient(q.x + q.w / 2, y + q.h / 2, q.w * 0.3, q.x + q.w / 2, y + q.h / 2, q.w * 0.78); g.addColorStop(0, "rgba(255,240,170,.95)"); g.addColorStop(1, "rgba(255,220,120,0)"); u.fillStyle = g; u.fillRect(q.x - q.w * 0.3, y - q.h * 0.3, q.w * 1.6, q.h * 1.6); }
        this.three(u, (on && lit) || face, q.x, y, q.w, q.h, 0.2); u.globalAlpha = n || on ? 1 : 0.6; u.drawImage(this.icon(q.k, q.w), q.x + (q.w - s) / 2, y + q.h * 0.46 - s / 2, s, s); u.globalAlpha = 1;
        const w = max(20, q.w * 0.34), tx = q.x + q.w * 0.86, ty = y + q.h * 0.84; u.fillStyle = "#8C520C"; u.beginPath(); u.arc(tx, ty, w / 2 + 1.5, 0, 7); u.fill(); u.fillStyle = n ? "#FFF6DC" : "#59B83C"; u.beginPath(); u.arc(tx, ty, w / 2, 0, 7); u.fill(); this.small(u, n ? `${n}` : "+", tx, ty + 0.5, w * 0.72, n ? "#5A1230" : "#FFFFFF");
      }
      return;
    }
    // A lacquered plank with gold ends; in the wide layout there are two.
    for (const y of this.wide ? [this.spots[0].y, this.spots[2].y] : [shelf.y]) { const h = this.spots[0].h, py = y + h * 0.66, ph = h * 0.24, g = u.createLinearGradient(0, py, 0, py + ph); g.addColorStop(0, "#C4753A"); g.addColorStop(0.2, "#8E4720"); g.addColorStop(1, "#5A2710"); u.fillStyle = "rgba(2,10,20,.3)"; u.beginPath(); u.roundRect(shelf.x + 3, py + 4, shelf.w - 6, ph, 6); u.fill(); u.fillStyle = "#F0C055"; u.beginPath(); u.roundRect(shelf.x, py - 1, shelf.w, ph + 2, 7); u.fill(); u.fillStyle = g; u.beginPath(); u.roundRect(shelf.x + 9, py + 1, shelf.w - 18, ph - 2, 3); u.fill(); u.fillStyle = "rgba(255,220,170,.35)"; u.fillRect(shelf.x + 11, py + 2, shelf.w - 22, 1.5); }
    for (const q of this.spots) {
      const n = kit[q.k], on = armed === q.k, s = q.w * (on ? 0.96 : 0.82), cx = q.x + q.w / 2, by = q.y + q.h * 0.86 - (on ? 6 : 0);
      if (on) { const g = u.createRadialGradient(cx, by - s / 2, 2, cx, by - s / 2, s * 0.7); g.addColorStop(0, "rgba(255,240,180,.95)"); g.addColorStop(1, "rgba(255,220,120,0)"); u.fillStyle = g; u.beginPath(); u.arc(cx, by - s / 2, s * 0.7, 0, 7); u.fill(); }
      u.globalAlpha = n || on ? 1 : 0.55; u.drawImage(this.icon(q.k, q.w), cx - s / 2, by - s, s, s); u.globalAlpha = 1;
      // How many, on a small paper tag hung from the plank.
      const tw = max(20, q.w * 0.32), th = max(16, q.w * 0.25), tx = cx + q.w * 0.26, ty = q.y + q.h * 0.86; u.fillStyle = "#7A4A0A"; u.beginPath(); u.roundRect(tx - tw / 2 - 1, ty - th / 2 - 1, tw + 2, th + 3, 4); u.fill(); u.fillStyle = n ? "#FFF6DC" : "#CFEFE4"; u.beginPath(); u.roundRect(tx - tw / 2, ty - th / 2, tw, th, 3); u.fill(); this.small(u, n ? `${n}` : "+", tx, ty + 0.5, th * 0.8, "#4A2C08");
    }
  }
  /** Lettering with a dark edge, for the numbers that matter. */
  words(c: C, t: string, x: number, y: number, px: number, fill: string, edge: string, w = 4) { c.font = `400 ${px}px ${FACE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = max(2.5, (px / 20) * w); c.strokeStyle = edge; c.strokeText(t, x, y + px * 0.04); c.fillStyle = fill; c.fillText(t, x, y); }
  small(c: C, t: string, x: number, y: number, px: number, fill: string) { c.font = `400 ${px}px ${FACE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = fill; c.fillText(t, x, y); }
  private tick(c: C, x: number, y: number, s: number) { c.lineCap = "round"; c.lineJoin = "round"; for (const [w, col] of [[0.62, "#0A3440"], [0.36, "#8BE36A"]] as const) { c.lineWidth = s * w; c.strokeStyle = col; c.beginPath(); c.moveTo(x - s * 0.7, y); c.lineTo(x - s * 0.15, y + s * 0.5); c.lineTo(x + s * 0.8, y - s * 0.6); c.stroke(); } }
}
/** Where the board has no cell: a buttoned cushion, so a hole looks meant. */
function cushion(c: C, x: number, y: number, w: number) {
  c.fillStyle = "#0A2433"; c.fillRect(x, y, w, w); const g = c.createRadialGradient(x + w / 2, y + w / 2, 0, x + w / 2, y + w / 2, w * 0.72); g.addColorStop(0, "#5E1430"); g.addColorStop(0.25, "#8A2142"); g.addColorStop(0.7, "#7A1B3A"); g.addColorStop(1, "#4A0E24"); c.fillStyle = g; c.fillRect(x, y, w, w);
  c.strokeStyle = "rgba(30,4,14,.5)"; c.lineWidth = w * 0.03; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + w); c.moveTo(x + w, y); c.lineTo(x, y + w); c.stroke(); c.strokeStyle = "rgba(255,170,180,.16)"; c.beginPath(); c.moveTo(x + w * 0.04, y); c.lineTo(x + w, y + w * 0.96); c.moveTo(x + w * 0.96, y); c.lineTo(x, y + w * 0.96); c.stroke();
  c.fillStyle = "#6A3E08"; c.beginPath(); c.arc(x + w / 2, y + w / 2 + w * 0.015, w * 0.1, 0, 7); c.fill(); c.fillStyle = "#F0BE4E"; c.beginPath(); c.arc(x + w / 2, y + w / 2, w * 0.085, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.arc(x + w * 0.475, y + w * 0.475, w * 0.03, 0, 7); c.fill();
}
export function star(c: C, x: number, y: number, R: number) { c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? R * 0.5 : R, a = (i / 10) * PI * 2 - PI / 2; c.lineTo(x + cos(a) * q, y + sin(a) * q); } c.closePath(); c.lineJoin = "round"; c.lineWidth = R * 0.22; c.strokeStyle = "#8C520C"; c.stroke(); c.fillStyle = "#FFCB3D"; c.fill(); }
/** What stands for each goal that is not a piece colour. */
export const GOAL_ART: Record<number, Thing> = { 6: "hat1", 7: "ink", 8: "ribbon", 9: "carpet0", 10: "vase2", 11: "pearl", 12: "vine", 13: "trolley" };
export const GOAL_WORD: Record<number, string> = { 0: "roses", 1: "teacups", 2: "pears", 3: "bells", 4: "butterflies", 5: "seashells", 6: "hat boxes", 7: "ink", 8: "ribbons", 9: "marigold carpet", 10: "vases", 11: "pearls", 12: "vines", 13: "tea trolleys" };
function simpleBooster(c: C, k: InLevel, w: number) {
  c.save(); c.translate(w / 2, w / 2); const R = w * 0.4; c.lineWidth = w * 0.05; c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = "#5E3408"; c.fillStyle = "#F6C042";
  if (k === "hammer") { c.rotate(0.6); c.fillStyle = "#B06A2C"; c.beginPath(); c.roundRect(-R * 0.13, -R * 0.3, R * 0.26, R * 1.3, R * 0.1); c.fill(); c.stroke(); c.fillStyle = "#F6C042"; c.beginPath(); c.roundRect(-R * 0.7, -R * 0.95, R * 1.4, R * 0.75, R * 0.2); c.fill(); c.stroke(); }
  else if (k === "shuffle") { c.fillStyle = "#2FB5AE"; c.beginPath(); c.moveTo(0, R); for (let i = 0; i <= 8; i++) { const a = PI + (i / 8) * PI; c.lineTo(cos(a) * R, sin(a) * R * 0.9 + (i % 2 ? 0 : R * 0.1)); } c.closePath(); c.fill(); c.stroke(); }
  else { if (k === "cannon") c.rotate(PI / 2); c.fillStyle = "#2FB5AE"; c.beginPath(); c.moveTo(-R, 0); c.lineTo(-R * 0.45, -R * 0.55); c.lineTo(-R * 0.45, -R * 0.2); c.lineTo(R * 0.45, -R * 0.2); c.lineTo(R * 0.45, -R * 0.55); c.lineTo(R, 0); c.lineTo(R * 0.45, R * 0.55); c.lineTo(R * 0.45, R * 0.2); c.lineTo(-R * 0.45, R * 0.2); c.lineTo(-R * 0.45, R * 0.55); c.closePath(); c.fill(); c.stroke(); }
  c.restore();
}

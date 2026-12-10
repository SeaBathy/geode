// Pictures for Gem Match, each drawn once and kept as a bitmap. Sizes are in cells: 1 fills the square.
import { drawGem, mix, ramps } from "../../art";
import { BLAST, COL, CRATE, IRON, kind, PRISM, ROW, STONE } from "./rules";

type C = CanvasRenderingContext2D;
type P = [number, number];
const path = (c: C, pts: P[]) => { c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };

function star(c: C, n: number, outer: number, inner: number, turn = 0) { path(c, Array.from({ length: n * 2 }, (_, i): P => { const a = (i * Math.PI) / n + turn, r = i % 2 ? inner : outer; return [Math.sin(a) * r, -Math.cos(a) * r]; })); }

/** A white mark in the middle of a gem, a different one for each colour. */
function mark(c: C, g: number) {
  c.save(); c.scale(0.15, 0.15); c.lineJoin = "round"; c.beginPath();
  if (g === 0) c.arc(0, 0, 0.9, 0, 7);
  else if (g === 1) c.rect(-0.8, -0.8, 1.6, 1.6);
  else if (g === 2) path(c, [[-0.35, -1], [0.35, -1], [0.35, -0.35], [1, -0.35], [1, 0.35], [0.35, 0.35], [0.35, 1], [-0.35, 1], [-0.35, 0.35], [-1, 0.35], [-1, -0.35], [-0.35, -0.35]]);
  else if (g === 3) path(c, [[0, -1], [1, 0.8], [-1, 0.8]]);
  else if (g === 4) star(c, 5, 1.2, 0.5);
  else path(c, [[-1.1, -0.35], [1.1, -0.35], [1.1, 0.35], [-1.1, 0.35]]);
  c.strokeStyle = "#101418"; c.lineWidth = 0.7; c.stroke(); c.fillStyle = "#fff"; c.fill(); c.restore();
}

export function drawStone(c: C) {
  const rim: P[] = [[-0.1, -0.42], [0.2, -0.39], [0.39, -0.18], [0.43, 0.1], [0.28, 0.35], [0, 0.42], [-0.29, 0.36], [-0.42, 0.1], [-0.36, -0.22]], tone = ["#B7A48F", "#A08D79", "#83715F", "#6B5B4C", "#5D4E41", "#685849", "#86745F", "#A59380", "#C2B09B"];
  c.lineJoin = "round";
  rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length]; path(c, [a, b, [0, 0]]); c.fillStyle = c.strokeStyle = tone[i]; c.lineWidth = 0.012; c.fill(); c.stroke(); });
  path(c, rim); c.strokeStyle = "#3B3028"; c.lineWidth = 0.03; c.stroke();
  // The broken face, with crystals inside.
  const hole = rim.map(([x, y]): P => [x * 0.66, y * 0.66]);
  path(c, hole); c.fillStyle = "#EFE4D2"; c.fill();
  hole.forEach((a, i) => { const b = hole[(i + 1) % hole.length], s = 0.84; path(c, [[a[0] * s, a[1] * s], [b[0] * s, b[1] * s], [0.02, 0.02]]); c.fillStyle = ramps[3][[2, 1, 2, 0, 1, 0, 1, 2, 3][i]]; c.fill(); });
}

function drawPrism(c: C) {
  const n = 12, at = (i: number, r: number): P => [Math.sin((i * 2 * Math.PI) / n) * r, -Math.cos((i * 2 * Math.PI) / n) * r], order = [2, 4, 1, 7, 0, 3];
  c.lineJoin = "round";
  for (let i = 0; i < n; i++) {
    const r = ramps[order[i >> 1]], light = i < 3 || i > 8;
    for (const [a, b, t] of [[0.45, 0.29, light ? r[2] : r[1]], [0.29, 0, light ? mix(r[2], r[3], 0.4) : r[2]]] as [number, number, string][]) { path(c, [at(i, a), at(i + 1, a), at(i + 1, b), at(i, b)]); c.fillStyle = c.strokeStyle = t; c.lineWidth = 0.008; c.fill(); c.stroke(); }
  }
  path(c, Array.from({ length: n }, (_, i) => at(i, 0.45))); c.strokeStyle = "#fff"; c.lineWidth = 0.035; c.stroke();
  star(c, 4, 0.3, 0.075); c.fillStyle = "#fff"; c.strokeStyle = "rgba(20,24,40,.35)"; c.lineWidth = 0.02; c.stroke(); c.fill();
}

/** A wooden crate, or one bound in iron. */
function drawCrate(c: C, iron: boolean) {
  const wood = iron ? ["#5E6875", "#7C8795", "#9FABB8"] : ["#7A5230", "#A97445", "#CF9A63"];
  c.beginPath(); c.roundRect(-0.45, -0.45, 0.9, 0.9, 0.08); c.fillStyle = wood[0]; c.fill();
  for (let i = 0; i < 3; i++) { c.beginPath(); c.roundRect(-0.39, -0.39 + i * 0.265, 0.78, 0.245, 0.03); c.fillStyle = wood[1]; c.fill(); c.fillStyle = wood[2]; c.fillRect(-0.37, -0.375 + i * 0.265, 0.74, 0.04); }
  c.strokeStyle = wood[2]; c.lineWidth = 0.13; c.lineCap = "butt"; c.beginPath(); c.moveTo(-0.36, 0.36); c.lineTo(0.36, -0.36); c.stroke(); c.strokeStyle = wood[0]; c.lineWidth = 0.02; c.stroke();
  c.strokeStyle = wood[2]; c.lineWidth = 0.09; c.strokeRect(-0.395, -0.395, 0.79, 0.79);
  c.fillStyle = iron ? "#E4ECF4" : "#F4D9B5"; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.arc(x * 0.39, y * 0.39, 0.035, 0, 7); c.fill(); }
}

function drawPiece(c: C, p: number, marks: boolean) {
  const k = kind(p), g = p & 7;
  if (k === STONE) return drawStone(c);
  if (k === CRATE || k === IRON) return drawCrate(c, k === IRON);
  if (k === PRISM) return drawPrism(c);
  if (k === BLAST) {
    star(c, 8, 0.54, 0.38); c.lineJoin = "round"; c.fillStyle = "#fff"; c.strokeStyle = ramps[g][0]; c.lineWidth = 0.07; c.stroke(); c.fill();
    c.beginPath(); c.arc(0, 0, 0.35, 0, 7); c.fillStyle = ramps[g][0]; c.fill(); drawGem(c, g, 0, 0, 0.33);
  } else {
    drawGem(c, g, 0, 0, 0.44);
    if (k === ROW || k === COL) {
      c.save(); if (k === COL) c.rotate(Math.PI / 2);
      for (const s of [-1, 1]) { path(c, [[s * 0.5, 0], [s * 0.3, -0.17], [s * 0.3, -0.06], [0, -0.06], [0, 0.06], [s * 0.3, 0.06], [s * 0.3, 0.17]]); c.strokeStyle = ramps[g][0]; c.lineJoin = "round"; c.lineWidth = 0.09; c.stroke(); }
      for (const s of [-1, 1]) { path(c, [[s * 0.5, 0], [s * 0.3, -0.17], [s * 0.3, -0.06], [0, -0.06], [0, 0.06], [s * 0.3, 0.06], [s * 0.3, 0.17]]); c.fillStyle = "#fff"; c.fill(); }
      c.restore();
    }
  }
  if (marks && k !== ROW && k !== COL) mark(c, g);
  else if (marks) { c.save(); c.translate(0, k === ROW ? 0.26 : 0); c.translate(k === COL ? 0.24 : 0, 0); c.scale(0.8, 0.8); mark(c, g); c.restore(); }
}

export function drawFrost(c: C, layers: number) {
  c.beginPath(); c.roundRect(-0.48, -0.48, 0.96, 0.96, 0.12); c.fillStyle = layers > 1 ? "#A9D3E8" : "#5F93B0"; c.fill();
  c.save(); c.clip();
  // Facets like cracked ice, then pale corners.
  for (const [pts, a] of [[[[-0.5, -0.5], [0.12, -0.5], [-0.2, 0.06], [-0.5, 0.2]], 0.3], [[[0.5, -0.12], [0.5, 0.5], [0.05, 0.5], [0.2, 0.1]], 0.16], [[[0.12, -0.5], [0.5, -0.5], [0.5, -0.12], [0.2, 0.1]], 0.1]] as [P[], number][]) { path(c, pts); c.fillStyle = `rgba(255,255,255,${layers > 1 ? a * 1.6 : a})`; c.fill(); }
  c.fillStyle = `rgba(255,255,255,${layers > 1 ? 0.95 : 0.6})`;
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = layers > 1 ? 1.25 : 0.9; path(c, [[x * 0.5, y * 0.5], [x * (0.5 - 0.26 * k), y * 0.5], [x * (0.5 - 0.1 * k), y * (0.5 - 0.1 * k)], [x * 0.5, y * (0.5 - 0.26 * k)]]); c.fill(); }
  c.restore();
  c.beginPath(); c.roundRect(-0.465, -0.465, 0.93, 0.93, 0.11); c.strokeStyle = layers > 1 ? "#fff" : "rgba(230,246,255,.75)"; c.lineWidth = layers > 1 ? 0.06 : 0.03; c.stroke();
}

export class Sprites {
  private kept = new Map<string, HTMLCanvasElement>();
  constructor(private px: number, private marks: boolean) {}
  /** Bitmaps are 1.2 cells wide, to leave room for points and edges. */
  private make(key: string, draw: (c: C) => void) {
    let e = this.kept.get(key);
    if (!e) { e = document.createElement("canvas"); e.width = e.height = Math.max(2, Math.ceil(this.px * 1.2)); const c = e.getContext("2d")!; c.translate(e.width / 2, e.height / 2); c.scale(this.px, this.px); draw(c); this.kept.set(key, e); }
    return e;
  }
  piece(p: number) { return this.make(`p${p}`, (c) => drawPiece(c, p, this.marks)); }
  white(p: number) { return this.make(`w${p}`, (c) => { drawPiece(c, p, false); c.globalCompositeOperation = "source-in"; c.fillStyle = "#fff"; c.fillRect(-1, -1, 2, 2); }); }
  frost(n: number) { return this.make(`f${n}`, (c) => drawFrost(c, n)); }
}

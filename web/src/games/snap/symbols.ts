// The 31 symbols of Twin Snap: the six gems, and 25 simple shapes in clear colours. Each looks unlike the others at a
// glance, in any size and turned any way.
import { drawGem } from "../../art";

type C = CanvasRenderingContext2D;
const INK = ["#E0445A", "#2D7FE0", "#1FA36A", "#E8A317", "#8B5CD6", "#E2649C", "#1B9AAA", "#F07A2A", "#5A6B7D"];
function poly(c: C, pts: [number, number][]) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
function star(c: C, n: number, inner: number) { const p: [number, number][] = []; for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, r = i % 2 ? inner : 1; p.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(c, p); }
/** Shapes drawn in a box from -1 to 1. Each fills with its colour unless it strokes. */
const SHAPES: ((c: C) => void)[] = [
  (c) => { c.beginPath(); c.arc(0, 0, 0.85, 0, 7); c.fill(); },
  (c) => { c.beginPath(); c.arc(0, 0, 0.75, 0, 7); c.lineWidth = 0.3; c.stroke(); },
  (c) => { c.fillRect(-0.75, -0.75, 1.5, 1.5); },
  (c) => { poly(c, [[0, -0.95], [0.75, 0], [0, 0.95], [-0.75, 0]]); c.fill(); },
  (c) => { poly(c, [[0, -0.9], [0.9, 0.75], [-0.9, 0.75]]); c.fill(); },
  (c) => { star(c, 5, 0.42); c.fill(); },
  (c) => { star(c, 4, 0.3); c.fill(); },
  (c) => { c.beginPath(); c.moveTo(0, 0.85); c.bezierCurveTo(-1.3, -0.1, -0.55, -1.05, 0, -0.4); c.bezierCurveTo(0.55, -1.05, 1.3, -0.1, 0, 0.85); c.fill(); },
  (c) => { c.beginPath(); c.arc(0, 0, 0.85, 0.6, -0.6 + Math.PI * 2, false); c.arc(0.35, -0.1, 0.65, -0.9 + Math.PI * 2, 0.9, true); c.fill(); },
  (c) => { c.beginPath(); c.arc(0, 0, 0.45, 0, 7); c.fill(); c.lineWidth = 0.16; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; c.beginPath(); c.moveTo(Math.cos(a) * 0.62, Math.sin(a) * 0.62); c.lineTo(Math.cos(a) * 0.95, Math.sin(a) * 0.95); c.stroke(); } },
  (c) => { poly(c, [[0.25, -0.95], [-0.55, 0.12], [-0.02, 0.12], [-0.25, 0.95], [0.55, -0.15], [0.05, -0.15]]); c.fill(); },
  (c) => { c.lineWidth = 0.34; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.65, -0.65); c.lineTo(0.65, 0.65); c.moveTo(0.65, -0.65); c.lineTo(-0.65, 0.65); c.stroke(); },
  (c) => { c.fillRect(-0.22, -0.85, 0.44, 1.7); c.fillRect(-0.85, -0.22, 1.7, 0.44); },
  (c) => { c.beginPath(); c.moveTo(0, -0.95); c.bezierCurveTo(0.2, -0.5, 0.7, -0.1, 0.7, 0.3); c.arc(0, 0.3, 0.7, 0, Math.PI); c.bezierCurveTo(-0.7, -0.1, -0.2, -0.5, 0, -0.95); c.fill(); },
  (c) => { c.beginPath(); c.moveTo(-0.8, 0.8); c.quadraticCurveTo(-0.9, -0.8, 0.85, -0.85); c.quadraticCurveTo(0.8, 0.85, -0.8, 0.8); c.fill(); },
  (c) => { const p: [number, number][] = []; for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; p.push([Math.cos(a) * 0.88, Math.sin(a) * 0.88]); } poly(c, p); c.fill(); },
  (c) => { poly(c, [[0, -0.95], [0.75, -0.1], [0.3, -0.1], [0.3, 0.9], [-0.3, 0.9], [-0.3, -0.1], [-0.75, -0.1]]); c.fill(); },
  (c) => { poly(c, [[-0.85, 0.6], [-0.85, -0.45], [-0.42, 0], [0, -0.75], [0.42, 0], [0.85, -0.45], [0.85, 0.6]]); c.fill(); },
  (c) => { for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; c.beginPath(); c.arc(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.38, 0, 7); c.fill(); } c.fillStyle = "#FFE27A"; c.beginPath(); c.arc(0, 0, 0.28, 0, 7); c.fill(); },
  (c) => { c.beginPath(); c.arc(-0.4, 0.15, 0.45, 0, 7); c.arc(0.1, -0.2, 0.55, 0, 7); c.arc(0.5, 0.2, 0.42, 0, 7); c.fill(); c.fillRect(-0.4, 0.15, 0.9, 0.47); },
  (c) => { c.beginPath(); c.moveTo(-0.95, 0); c.quadraticCurveTo(0, -0.95, 0.95, 0); c.quadraticCurveTo(0, 0.95, -0.95, 0); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, 0.32, 0, 7); c.fill(); c.fillStyle = "#1B1B1B"; c.beginPath(); c.arc(0, 0, 0.16, 0, 7); c.fill(); },
  (c) => { c.beginPath(); c.arc(0, 0.05, 0.9, Math.PI, 0); c.closePath(); c.fill(); c.lineWidth = 0.14; c.beginPath(); c.moveTo(0, 0.05); c.lineTo(0, 0.75); c.arc(-0.2, 0.75, 0.2, 0, Math.PI); c.stroke(); },
  (c) => { poly(c, [[0, -0.95], [0.75, 0.35], [-0.75, 0.35]]); c.fill(); c.fillRect(-0.15, 0.3, 0.3, 0.6); },
  (c) => { c.beginPath(); c.arc(-0.45, 0, 0.42, 0, 7); c.lineWidth = 0.22; c.stroke(); c.fillRect(-0.05, -0.11, 1, 0.22); c.fillRect(0.55, 0, 0.16, 0.38); c.fillRect(0.8, 0, 0.16, 0.28); },
  (c) => { c.beginPath(); c.moveTo(-0.95, 0); c.quadraticCurveTo(-0.2, -0.75, 0.55, 0); c.quadraticCurveTo(-0.2, 0.75, -0.95, 0); c.fill(); poly(c, [[0.45, 0], [0.95, -0.45], [0.95, 0.45]]); c.fill(); },
];
/** Draws symbol id (0-30) centred at x, y, about size wide, turned by rot. */
export function drawSymbol(c: C, id: number, x: number, y: number, size: number, rot = 0) {
  if (id < 6) { c.save(); c.translate(x, y); c.rotate(rot); drawGem(c, [0, 1, 2, 3, 4, 5][id], 0, 0, size * 0.48); c.restore(); return; }
  const k = id - 6, col = INK[k % INK.length];
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(size * 0.5, size * 0.5); c.fillStyle = col; c.strokeStyle = col; SHAPES[k % SHAPES.length](c); c.restore();
}
export const SHAPE_COUNT = SHAPES.length;

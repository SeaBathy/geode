// Rock, finds, tools and creatures, all drawn in a 100 x 100 square.
import { drawGem, mix, ramps } from "../../art";
import { BOULDER, CHEST, FOSSIL, GEM, isFossil, isGem, KEG, SPARK } from "./rules";

type C = CanvasRenderingContext2D;
const INK = "#2B2230", GOLD = "#F2B93B";
const paths = new Map<string, Path2D>();
const path = (d: string) => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };
function f(c: C, d: string, fill: string, w = 4) { const p = path(d); c.fillStyle = fill; c.fill(p); if (w) { c.strokeStyle = INK; c.lineWidth = w; c.stroke(p); } }
function l(c: C, d: string, colour: string, w = 4) { c.strokeStyle = colour; c.lineWidth = w; c.stroke(path(d)); }
function o(c: C, x: number, y: number, a: number, b: number, fill: string, w = 4) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fillStyle = fill; c.fill(); if (w) { c.strokeStyle = INK; c.lineWidth = w; c.stroke(); } }
const eyes = (c: C, x: number, y: number, gap: number, r: number) => { for (const s of [-1, 1]) { o(c, x + s * gap, y, r, r * 1.15, "#FFF", 2.5); o(c, x + s * gap + r * 0.15, y + r * 0.15, r * 0.5, r * 0.6, INK, 0); } };
export function box(c: C, x: number, y: number, size: number, draw: () => void) { c.save(); c.translate(x - size / 2, y - size / 2); c.scale(size / 100, size / 100); c.lineJoin = c.lineCap = "round"; draw(); c.restore(); }

/** Light, middle and dark of each layer, and the open shaft behind it. */
export const TONES: [string, string, string, string][] = [
  ["#A9744A", "#8A5A38", "#6B432A", "#33221A"], ["#D77E5C", "#B85F42", "#934430", "#3D1D1A"], ["#EBC583", "#D3A65F", "#B08345", "#46331F"], ["#C9CDB9", "#A7AD98", "#858C78", "#2E332C"],
  ["#A6DCF2", "#74B9DC", "#4C90BB", "#12304A"], ["#C7A0EC", "#9A6FCB", "#7149A3", "#271640"], ["#6B5158", "#4E3A42", "#37272E", "#3B0F0B"], ["#4F61A8", "#374684", "#262F61", "#0B0D26"],
];
const seeded = (n: number) => { let h = n * 7919 + 13; return () => { h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) + 0x3c6ef372; return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }; };

/** A block of rock filling the square, with what is in it if the lamp shows that. */
export function drawBlock(c: C, layer: number, variant: number, kind: number, lit: boolean, turf: boolean) {
  const [hi, mid, lo] = TONES[layer], r = seeded(variant + layer * 10);
  c.save(); c.beginPath(); c.roundRect(1, 1, 98, 98, 15); c.fillStyle = mid; c.fill(); c.clip();
  c.fillStyle = lo; c.fillRect(0, 84, 100, 16); c.fillStyle = hi; c.fillRect(0, 0, 100, 10); c.globalAlpha = 0.5; c.fillRect(0, 0, 8, 100); c.globalAlpha = 1;
  if (layer === 2) { c.strokeStyle = lo; c.globalAlpha = 0.5; c.lineWidth = 5; for (const y of [30, 52, 72]) { c.beginPath(); c.moveTo(-5, y + r() * 8); c.bezierCurveTo(30, y - 8 + r() * 10, 60, y + 10, 105, y + r() * 8); c.stroke(); } c.globalAlpha = 1; }
  else if (layer === 4 || layer === 5) { for (let i = 0; i < 4; i++) { const x = r() * 90, y = r() * 80, s = 20 + r() * 30; c.globalAlpha = 0.3; c.fillStyle = i % 2 ? hi : lo; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s, y + s * 0.3); c.lineTo(x + s * 0.4, y + s); c.fill(); } c.globalAlpha = 0.7; c.strokeStyle = "#FFF"; c.lineWidth = 3; c.beginPath(); c.moveTo(16, 34); c.lineTo(32, 18); c.moveTo(16, 48); c.lineTo(26, 38); c.stroke(); c.globalAlpha = 1; }
  else if (layer === 6) { c.translate(variant % 2 ? 100 : 0, variant > 1 ? 100 : 0); c.scale(variant % 2 ? -1 : 1, variant > 1 ? -1 : 1); c.strokeStyle = "#FF7A2E"; c.lineWidth = 4.5; c.beginPath(); c.moveTo(r() * 40, 100); c.lineTo(30 + r() * 20, 66); c.lineTo(14 + r() * 20, 44); c.moveTo(34 + r() * 14, 68); c.lineTo(80 + r() * 20, 50 + r() * 14); c.stroke(); c.strokeStyle = "#FFD46B"; c.lineWidth = 1.6; c.stroke(); }
  else if (layer === 7) { for (let i = 0; i < 7; i++) { c.globalAlpha = 0.5 + r() * 0.5; c.fillStyle = i % 3 ? "#FFF" : GOLD; const s = 1.6 + r() * 2.6; c.beginPath(); c.arc(10 + r() * 80, 14 + r() * 68, s, 0, 7); c.fill(); } c.globalAlpha = 1; }
  else for (let i = 0; i < 6; i++) { c.globalAlpha = 0.55; c.fillStyle = i % 2 ? hi : lo; c.beginPath(); c.ellipse(12 + r() * 76, 20 + r() * 58, 4 + r() * 8, 3 + r() * 5, r(), 0, 7); c.fill(); c.globalAlpha = 1; }
  if (layer === 3) { c.globalAlpha = 0.35; l(c, "M60 60 Q74 58 72 70 Q66 78 58 72 Q56 64 64 66", lo, 4); c.globalAlpha = 1; }
  c.restore();
  if (turf) { c.beginPath(); c.roundRect(0, -3, 100, 24, [12, 12, 8, 8]); c.fillStyle = "#57B85A"; c.fill(); c.fillStyle = "#8EDB78"; c.beginPath(); c.roundRect(0, -3, 100, 10, 6); c.fill(); c.fillStyle = "#57B85A"; for (const x of [12, 34, 58, 82]) { c.beginPath(); c.moveTo(x - 8, 18); c.lineTo(x, 32); c.lineTo(x + 8, 18); c.fill(); } }
  if (lit && kind) drawFind(c, kind, 50, 53, 78);
  c.strokeStyle = "rgba(20,12,20,.45)"; c.lineWidth = 3; c.beginPath(); c.roundRect(1.5, 1.5, 97, 97, 15); c.stroke();
}
/** A find by itself, for the rock, the air and the cart. */
export function drawFind(c: C, kind: number, x: number, y: number, size: number) {
  box(c, x, y, size, () => {
    if (isGem(kind)) { const g = [1, 4, 6, 5, 2, 0, 3, 7][kind - GEM]; o(c, 50, 52, 46, 42, "rgba(20,12,24,.45)", 0); drawGem(c, g, 24, 64, 20); drawGem(c, g, 74, 66, 18); drawGem(c, g, 50, 42, 32); }
    else if (kind === SPARK) { o(c, 50, 54, 46, 42, "rgba(60,10,0,.5)", 0); f(c, "M46 92 L24 66 L34 60 L14 36 L38 44 L40 12 L58 38 L78 18 L72 48 L90 56 L72 68 L68 90 L56 76 Z", "#FF7A2E"); f(c, "M48 78 L36 62 L44 56 L34 46 L48 48 L48 32 L58 48 L68 42 L64 56 L74 62 L60 66 L58 76 Z", "#FFE07A", 0); }
    else if (kind === KEG) { f(c, "M22 24 Q50 14 78 24 Q90 54 78 88 Q50 98 22 88 Q10 54 22 24 Z", "#C0392F"); l(c, "M17 40 Q50 50 83 40 M17 72 Q50 82 83 72", "#4A3A3A", 7); l(c, "M50 20 Q50 4 66 6", INK, 7); l(c, "M50 20 Q50 5 64 7", "#E3C08A", 3.5); f(c, "M64 -2 L70 6 L80 2 L74 11 L82 18 L71 17 L66 25 L64 15 L54 14 L62 8 Z", "#FFD24D", 2.5); l(c, "M50 50 V62 M50 69 V70", "#FFF", 8); }
    else if (kind === CHEST) { f(c, "M8 44 Q8 16 30 16 H70 Q92 16 92 44 Z", "#A9662F"); f(c, "M8 44 H92 V88 H8 Z", "#8A4F22"); f(c, "M22 17 H34 V88 H22 Z M66 17 H78 V88 H66 Z", GOLD, 3); f(c, "M6 40 H94 V50 H6 Z", GOLD, 3); f(c, "M40 38 H60 V60 Q50 70 40 60 Z", "#FFE7A6", 3.5); o(c, 50, 50, 4, 4, INK, 0); l(c, "M50 50 V58", INK, 4); }
    else if (kind === BOULDER) { f(c, "M12 60 L20 26 L48 10 L80 22 L92 54 L80 86 L34 92 Z", "#6E7480"); f(c, "M20 26 L48 10 L80 22 L58 38 L32 42 Z", "#A3AAB6", 0); f(c, "M58 38 L80 22 L92 54 L80 86 L62 66 Z", "#555B68", 0); l(c, "M12 60 L20 26 L48 10 L80 22 L92 54 L80 86 L34 92 Z", INK, 4); }
    else if (isFossil(kind)) {
      o(c, 50, 52, 46, 44, "rgba(40,28,24,.4)", 0); const bone = "#FBF1DA", k = kind - FOSSIL;
      if (k === 0) { o(c, 50, 52, 37, 36, bone); l(c, "M50 52 Q58 44 62 54 Q62 68 47 67 Q31 62 34 46 Q40 28 60 31 Q80 38 78 58", "#A98860", 5.5); l(c, "M50 88 V76 M24 76 L33 66 M16 46 L29 48", "#A98860", 3.5); }
      else if (k === 1) { l(c, "M50 92 Q46 50 54 12", INK, 10); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 74 - i * 17, w = 30 - i * 5; f(c, `M50 ${y} Q${50 + s * w * 0.5} ${y - 22} ${50 + s * w} ${y - 14} Q${50 + s * w * 0.7} ${y + 2} 50 ${y} Z`, bone, 3); } l(c, "M50 92 Q46 50 54 12", bone, 5); }
      else if (k === 2) { f(c, "M8 52 Q22 28 46 32 L50 46 V58 L46 72 Q22 76 8 52 Z", bone); o(c, 25, 48, 4.5, 4.5, INK, 0); l(c, "M46 52 H82", INK, 9); l(c, "M54 38 V66 M64 40 V64 M74 44 V60", INK, 9); f(c, "M78 52 L94 32 V72 Z", bone); l(c, "M46 52 H82 M54 38 V66 M64 40 V64 M74 44 V60", bone, 5); }
      else { f(c, "M24 64 L64 24 Q60 8 74 10 Q80 12 80 20 Q92 20 90 32 Q86 42 74 36 L36 76 Q42 90 28 90 Q20 88 20 80 Q8 80 10 68 Q14 60 24 64 Z", bone); l(c, "M34 62 L62 34", "#FFF", 4); }
    }
  });
}
/** One friend for each layer. joy makes it jump for the eye only; the caller moves it. */
export function drawPal(c: C, layer: number, x: number, y: number, size: number) {
  box(c, x, y, size, () => {
    if (layer === 0) { l(c, "M14 84 Q26 60 42 78 Q58 96 64 70 Q68 44 62 32", INK, 27); l(c, "M14 84 Q26 60 42 78 Q58 96 64 70 Q68 44 62 32", "#F49A9A", 20); l(c, "M30 66 V78 M48 78 V90 M58 62 H74", "#D87676", 3.5); eyes(c, 61, 30, 8, 6.5); l(c, "M55 42 Q61 47 67 42", INK, 3); }
    else if (layer === 1) { l(c, "M20 60 L8 52 M18 72 L6 74 M80 60 L92 52 M82 72 L94 74 M26 84 L18 93 M74 84 L82 93", INK, 5); f(c, "M14 70 Q16 34 50 34 Q84 34 86 70 Q84 88 50 88 Q16 88 14 70 Z", "#D02C4B"); l(c, "M50 36 V87", INK, 4); for (const [a, b] of [[32, 54], [68, 54], [30, 74], [70, 74]]) o(c, a, b, 6, 6, INK, 0); o(c, 50, 34, 20, 15, "#3B3040"); eyes(c, 50, 32, 8, 6.5); l(c, "M42 20 Q36 10 28 12 M58 20 Q64 10 72 12", INK, 4); }
    else if (layer === 2) { f(c, "M8 88 Q10 72 26 74 H66 Q74 60 70 44 Q72 32 84 34 Q96 38 92 54 Q88 88 66 88 Z", "#F0D08A"); o(c, 42, 56, 30, 28, "#C9743F"); l(c, "M42 56 Q50 48 54 58 Q52 70 40 68 Q28 62 32 48 Q42 34 58 44", "#7E3F22", 5); l(c, "M76 36 L70 20 M88 37 L92 20", INK, 5); o(c, 70, 18, 6, 6, "#FFF", 3); o(c, 92, 18, 6, 6, "#FFF", 3); o(c, 71, 18, 2.5, 3, INK, 0); o(c, 91, 18, 2.5, 3, INK, 0); l(c, "M78 50 Q82 54 87 50", INK, 3); }
    else if (layer === 3) { f(c, "M50 60 Q34 30 6 36 Q12 48 8 60 Q20 56 24 68 Q34 62 42 76 Z", "#7D6A8C"); f(c, "M50 60 Q66 30 94 36 Q88 48 92 60 Q80 56 76 68 Q66 62 58 76 Z", "#7D6A8C"); f(c, "M34 44 L32 22 L46 34 H54 L68 22 L66 44 Q72 80 50 82 Q28 80 34 44 Z", "#9A86AB"); eyes(c, 50, 50, 8, 7); l(c, "M43 64 Q50 70 57 64", INK, 3); f(c, "M45 66 L47 72 L49 67 Z M51 67 L53 72 L55 66 Z", "#FFF", 0); }
    else if (layer === 4) { f(c, "M50 12 Q80 14 80 54 Q80 90 50 90 Q20 90 20 54 Q20 14 50 12 Z", "#2F4660"); f(c, "M50 32 Q70 32 68 62 Q66 86 50 86 Q34 86 32 62 Q30 32 50 32 Z", "#F4FBFF", 0); f(c, "M20 50 Q6 60 12 78 L24 68 Z M80 50 Q94 60 88 78 L76 68 Z", "#2F4660"); eyes(c, 50, 38, 9, 7); f(c, "M42 50 H58 L50 60 Z", GOLD, 3); f(c, "M30 88 H46 L44 95 H28 Z M54 88 H70 L72 95 H56 Z", GOLD, 3); }
    else if (layer === 5) { l(c, "M28 72 L12 84 M40 80 L32 94 M72 72 L88 84 M60 80 L68 94", INK, 6); f(c, "M30 46 L38 20 L48 42 L56 12 L64 42 L76 24 L74 50 Z", ramps[3][2]); f(c, "M18 62 Q20 42 50 42 Q80 42 82 62 Q80 84 50 84 Q20 84 18 62 Z", ramps[6][1]); f(c, "M16 56 Q2 50 8 36 L17 44 L22 34 Q30 48 16 56 Z M84 56 Q98 50 92 36 L83 44 L78 34 Q70 48 84 56 Z", ramps[6][2]); eyes(c, 50, 60, 11, 7.5); l(c, "M43 74 Q50 79 57 74", INK, 3); }
    else if (layer === 6) { f(c, "M50 8 Q58 24 70 22 Q68 34 78 44 Q90 90 50 90 Q10 90 22 44 Q32 38 30 22 Q42 26 50 8 Z", "#FF7A2E"); f(c, "M50 42 Q64 52 66 66 Q66 86 50 86 Q34 86 34 66 Q36 52 50 42 Z", "#FFD46B", 0); eyes(c, 50, 58, 10, 7.5); l(c, "M42 72 Q50 80 58 72", INK, 3.5); }
    else { l(c, "M30 66 Q26 86 34 94 M44 70 Q42 86 48 96 M56 70 Q60 86 54 96 M70 66 Q76 84 66 94", INK, 8); l(c, "M30 66 Q26 86 34 94 M44 70 Q42 86 48 96 M56 70 Q60 86 54 96 M70 66 Q76 84 66 94", "#A9B7FF", 4); f(c, "M14 64 Q10 14 50 14 Q90 14 86 64 Q76 74 68 66 Q58 76 50 66 Q42 76 32 66 Q22 74 14 64 Z", "#8799F5"); l(c, "M26 42 Q30 26 44 23", "#DCE2FF", 5); eyes(c, 50, 46, 12, 8); l(c, "M44 58 Q50 63 56 58", INK, 3); }
  });
}
export function drawMole(c: C, x: number, y: number, size: number, swing: number, asleep: boolean) {
  box(c, x, y, size, () => {
    c.save(); c.translate(72, 62); c.rotate(-0.5 + swing * 1.5); l(c, "M0 0 V-40", INK, 10); l(c, "M0 0 V-39", "#C98B4B", 5); f(c, "M-24 -32 Q0 -54 24 -32 Q0 -42 -24 -32 Z", "#C3CEDA", 3.5); c.restore();
    f(c, "M20 92 Q14 46 50 42 Q86 46 80 92 Z", "#6B5566"); f(c, "M34 92 Q32 70 50 68 Q68 70 66 92 Z", "#A48A9C", 0);
    f(c, "M22 46 Q22 18 50 18 Q78 18 78 46 Z", GOLD); l(c, "M18 47 H82", INK, 9); l(c, "M19 47 H81", "#FFE08A", 4); o(c, 50, 31, 9, 9, "#FFFBE0", 3.5);
    if (asleep) l(c, "M32 59 Q37 63 42 59 M58 59 Q63 63 68 59", INK, 3.5); else { o(c, 37, 58, 4, 5, INK, 0); o(c, 63, 58, 4, 5, INK, 0); }
    o(c, 50, 68, 9, 7, "#F49A9A", 3); l(c, "M32 72 L18 69 M32 77 L19 80 M68 72 L82 69 M68 77 L81 80", INK, 2.4); o(c, 26, 88, 10, 7, "#F4B5A6", 3.5); o(c, 74, 88, 10, 7, "#F4B5A6", 3.5);
  });
}
export function drawTool(c: C, t: number, x: number, y: number, size: number) {
  if (t === 4) { drawMole(c, x, y, size, 0, false); return; }
  box(c, x, y, size, () => {
    if (t === 0) { l(c, "M24 88 L66 34", INK, 14); l(c, "M24 88 L66 34", "#C98B4B", 7.5); f(c, "M30 20 Q62 8 82 36 Q92 52 88 74 Q80 46 62 34 Q48 22 30 20 Z", "#C3CEDA"); l(c, "M44 21 Q66 20 78 42", "#FFF", 3.5); }
    else if (t === 1) { f(c, "M26 10 H74 V40 H26 Z", "#E0A027"); f(c, "M14 18 H26 V30 H14 Z M74 18 H86 V30 H74 Z", "#5C6672"); f(c, "M30 40 H70 L50 94 Z", "#C3CEDA"); l(c, "M34 50 L64 44 M39 62 L61 55 M43 74 L56 68", "#5C6672", 5); l(c, "M34 18 H50", "#FFE7A6", 5); }
    else if (t === 2) { o(c, 46, 58, 32, 32, "#3A3F52"); l(c, "M26 52 Q30 38 42 36", "#8B93AE", 6); f(c, "M58 22 L74 34 L66 44 L50 32 Z", "#6B7390"); l(c, "M67 28 Q74 10 86 16", INK, 8); l(c, "M67 28 Q74 11 85 16", "#E3C08A", 4); f(c, "M84 4 L88 12 L97 11 L91 18 L95 27 L86 23 L79 28 L80 19 L73 13 L82 12 Z", "#FFD24D", 2.5); }
    else { l(c, "M32 26 Q32 6 50 6 Q68 6 68 26", INK, 9); l(c, "M32 26 Q32 7 50 7 Q68 7 68 26", "#C3CEDA", 4); f(c, "M28 24 H72 L76 36 H24 Z", "#E0A027"); f(c, "M28 36 H72 L76 78 H24 Z", "#FFF3B8"); f(c, "M50 42 Q64 60 56 72 Q50 76 44 72 Q36 60 50 42 Z", "#FF9A2E", 0); f(c, "M50 56 Q56 66 50 72 Q44 66 50 56 Z", "#FFE07A", 0); f(c, "M22 78 H78 V92 H22 Z", "#E0A027"); }
  });
}
export function drawCart(c: C, x: number, y: number, size: number, heap: number) {
  box(c, x, y, size, () => {
    for (let i = 0; i < Math.min(5, heap); i++) drawGem(c, [4, 1, 0, 2, 3][i], [50, 32, 68, 42, 60][i], [26, 34, 33, 18, 17][i], 14);
    f(c, "M8 38 H92 L82 72 H18 Z", "#6C8194", 5); l(c, "M14 46 H86", "#B4C5D2", 6); for (const q of [30, 70]) { o(c, q, 80, 12, 12, "#3E4C59", 5); o(c, q, 80, 4, 4, GOLD, 0); }
  });
}
/** Cracks for damage 0 to 1. */
export function drawCracks(c: C, hurt: number, variant: number) {
  const d = ["M50 50 L34 30 L38 14 M50 50 L72 40 L84 46", "M50 50 L42 72 L50 92 M34 30 L14 34 M72 40 L78 20", "M42 72 L20 78 M50 50 L70 70 L90 74 M70 70 L66 92 M50 50 L54 24"];
  c.save(); c.translate(50, 50); c.rotate((variant % 4) * Math.PI / 2); c.translate(-50, -50); c.lineCap = c.lineJoin = "round";
  for (let i = 0; i < 3; i++) if (hurt > i * 0.3) { l(c, d[i], "rgba(18,10,16,.8)", 5 + hurt * 2); l(c, d[i], "rgba(255,255,255,.18)", 1.5); }
  c.restore();
}
export const tint = (layer: number, k: number) => mix(TONES[layer][3], TONES[layer][2], k);

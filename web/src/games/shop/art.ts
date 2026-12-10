// Everything in the workshop, drawn by hand in a 100 x 100 square: six families of seven, makers, gifts and the customers.
import { drawGem, ramps } from "../../art";

type C = CanvasRenderingContext2D;
const INK = "#3B2A35", GOLD = "#F2B93B", PALE = "#FFE7A6", DEEP = "#B97A16";
const paths = new Map<string, Path2D>();
const path = (d: string) => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };
/** A filled shape with the common outline. */
function f(c: C, d: string, fill: string, line = 3.2) { const p = path(d); c.fillStyle = fill; c.fill(p); if (line) { c.strokeStyle = INK; c.lineWidth = line; c.stroke(p); } }
/** A bare stroke, for seams, shine and stems. */
function l(c: C, d: string, colour: string, w = 3) { c.strokeStyle = colour; c.lineWidth = w; c.stroke(path(d)); }
function o(c: C, x: number, y: number, rx: number, ry: number, fill: string, line = 3.2) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = INK; c.lineWidth = line; c.stroke(); } }
const dots = (c: C, list: number[][], r: number, fill: string, line = 0) => { for (const [x, y] of list) o(c, x, y, r, r, fill, line); };
function star(c: C, x: number, y: number, r: number, fill = "#FFFDF0") { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, k = i % 2 ? r * 0.28 : r; c.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k); } c.closePath(); c.fillStyle = fill; c.fill(); }
const jewel = (c: C, g: number, x: number, y: number, r: number) => { o(c, x, y, r + 1.6, r + 1.6, INK, 0); drawGem(c, g, x, y, r); };
function flower(c: C, x: number, y: number, r: number, petal: string, mid = GOLD) { for (let i = 0; i < 5; i++) { const a = (i * 2 * Math.PI) / 5 - 1.57; o(c, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, r * 0.5, petal, 0); } o(c, x, y, r * 0.34, r * 0.34, mid, 0); }

// ---- jewels -------------------------------------------------------------------------------------

const jewels: ((c: C) => void)[] = [
  (c) => {
    f(c, "M14 78 L22 58 L40 50 L62 52 L82 62 L88 80 L70 88 L28 88 Z", "#8D8794"); f(c, "M22 58 L40 50 L62 52 L52 66 L30 68 Z", "#B4AEBB", 0);
    f(c, "M34 60 L30 34 L42 18 L54 32 L52 60 Z", ramps[0][1]); f(c, "M42 18 L54 32 L52 60 L43 60 Z", ramps[0][2], 0); l(c, "M42 18 L43 59", ramps[0][3], 2);
    f(c, "M56 62 L60 42 L70 34 L77 46 L74 66 Z", ramps[0][1]); f(c, "M70 34 L77 46 L74 66 L67 64 Z", ramps[0][2], 0);
  },
  (c) => { drawGem(c, 0, 50, 52, 37); star(c, 74, 24, 10); },
  (c) => {
    o(c, 50, 64, 27, 26, GOLD); c.save(); c.globalCompositeOperation = "destination-out"; o(c, 50, 64, 17, 16, "#000", 0); c.restore(); c.beginPath(); c.ellipse(50, 64, 17, 16, 0, 0, 7); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
    l(c, "M29 56 Q26 72 36 82", PALE, 3.5); f(c, "M36 40 L64 40 L58 48 L42 48 Z", DEEP); jewel(c, 0, 50, 27, 18); star(c, 70, 16, 8);
  },
  (c) => {
    l(c, "M14 12 Q18 52 50 56 Q82 52 86 12", INK, 8); l(c, "M14 12 Q18 52 50 56 Q82 52 86 12", GOLD, 4.5);
    dots(c, [[17, 28], [24, 41], [35, 51], [65, 51], [76, 41], [83, 28]], 4.2, PALE, 2);
    f(c, "M42 52 L58 52 L62 62 L38 62 Z", GOLD); o(c, 50, 74, 19, 20, GOLD); drawGem(c, 0, 50, 74, 15); star(c, 70, 60, 8);
  },
  (c) => {
    f(c, "M8 78 Q50 62 92 78 L90 88 Q50 73 10 88 Z", "#DDE7F0"); f(c, "M10 76 L16 46 L30 64 L36 34 L46 58 L50 20 L54 58 L64 34 L70 64 L84 46 L90 76 Q50 61 10 76 Z", "#EEF4F9");
    l(c, "M18 70 L20 58 M36 62 L38 48 M64 62 L62 48 M82 70 L80 58", "#AFC2D3", 2.5);
    jewel(c, 0, 50, 50, 11); jewel(c, 6, 33, 60, 6); jewel(c, 6, 67, 60, 6); dots(c, [[16, 44], [36, 32], [64, 32], [84, 44]], 4.5, "#FFF", 2.4); jewel(c, 0, 50, 17, 7);
  },
  (c) => {
    f(c, "M14 82 L8 34 L30 54 L50 18 L70 54 L92 34 L86 82 Z", GOLD); f(c, "M50 18 L70 54 L92 34 L86 82 L50 82 Z", "#E0A027", 0); l(c, "M19 74 L15 48", PALE, 4); l(c, "M14 82 L8 34 L30 54 L50 18 L70 54 L92 34 L86 82 Z", INK, 3.2);
    f(c, "M12 76 H88 V90 H12 Z", "#F9D269"); jewel(c, 0, 50, 58, 12); jewel(c, 2, 28, 68, 6); jewel(c, 2, 72, 68, 6); dots(c, [[24, 83], [37, 83], [50, 83], [63, 83], [76, 83]], 3, "#FFF"); dots(c, [[8, 31], [50, 14], [92, 31]], 6, ramps[0][2], 3);
  },
  (c) => {
    f(c, "M18 66 Q6 26 36 28 Q50 10 64 28 Q94 26 82 66 Z", ramps[3][1]); l(c, "M30 38 Q24 48 27 60", ramps[3][2], 5);
    f(c, "M12 64 Q4 22 46 20 L46 28 Q20 30 24 64 Z", GOLD); f(c, "M88 64 Q96 22 54 20 L54 28 Q80 30 76 64 Z", "#E0A027"); f(c, "M44 22 H56 V64 H44 Z", "#F9D269");
    dots(c, [[14, 46], [20, 32], [33, 24], [86, 46], [80, 32], [67, 24]], 3.6, "#FFF", 1.8); o(c, 50, 15, 8, 8, GOLD); l(c, "M50 2 V12 M45 6 H55", INK, 5.5); l(c, "M50 3 V11 M46 6 H54", PALE, 2.5);
    f(c, "M8 62 Q50 54 92 62 L90 80 Q50 72 10 80 Z", "#F9D269"); f(c, "M10 79 Q50 71 90 79 L89 92 Q50 85 11 92 Z", "#FFF8EE"); dots(c, [[22, 86], [36, 83], [50, 82], [64, 83], [78, 86]], 2.6, INK);
    jewel(c, 0, 50, 66, 9); jewel(c, 2, 29, 68, 6); jewel(c, 1, 71, 68, 6); jewel(c, 7, 50, 42, 7); star(c, 88, 14, 9); star(c, 12, 18, 6);
  },
];

// ---- garden -------------------------------------------------------------------------------------

const LEAF = "#57B85A", LIGHT = "#9BDD77", DARK = "#2F8049", BARK = "#9A6337", POT = "#D8764A";
const pot = (c: C, x = 50, y = 62, w = 22, h = 28) => { f(c, `M${x - w} ${y + 6} L${x - w * 0.72} ${y + h} H${x + w * 0.72} L${x + w} ${y + 6} Z`, POT); f(c, `M${x - w - 3} ${y - 3} H${x + w + 3} V${y + 7} H${x - w - 3} Z`, "#EC9463"); l(c, `M${x - w * 0.7} ${y + 12} L${x - w * 0.55} ${y + h - 5}`, "#F3AE85", 3); };
const garden: ((c: C) => void)[] = [
  (c) => { for (const [x, y, a] of [[34, 60, -0.5], [64, 64, 0.6], [50, 36, 0.1]]) { c.save(); c.translate(x, y); c.rotate(a); f(c, "M0 -20 Q15 -2 11 10 Q0 21 -11 10 Q-15 -2 0 -20 Z", "#B27A42"); l(c, "M-5 -3 Q-7 6 -3 11", "#E6B679", 3.5); c.restore(); } },
  (c) => { f(c, "M12 84 Q16 64 50 64 Q84 64 88 84 Z", "#7A5134"); dots(c, [[30, 76], [52, 73], [70, 78]], 2.5, "#B58458"); l(c, "M50 68 Q52 50 49 42", INK, 8); l(c, "M50 68 Q52 50 49 42", LEAF, 4.5); f(c, "M49 44 Q22 46 20 22 Q46 18 49 44 Z", LEAF); f(c, "M49 44 Q52 20 80 22 Q78 46 49 44 Z", LIGHT); l(c, "M30 28 Q40 32 46 40 M70 28 Q60 32 53 40", DARK, 2); },
  (c) => { l(c, "M50 64 V24", INK, 8); l(c, "M50 64 V24", LEAF, 4.5); f(c, "M50 52 Q26 54 20 34 Q44 30 50 52 Z", LEAF); f(c, "M50 48 Q56 26 80 30 Q76 50 50 48 Z", LIGHT); f(c, "M50 30 Q32 26 36 8 Q52 10 50 30 Z", LIGHT); f(c, "M50 30 Q50 10 66 10 Q68 26 50 30 Z", LEAF); pot(c); },
  (c) => { l(c, "M50 64 V34", INK, 8); l(c, "M50 64 V34", LEAF, 4.5); f(c, "M49 64 Q22 58 20 32 Q46 40 49 64 Z", LEAF); f(c, "M51 64 Q78 58 80 32 Q54 40 51 64 Z", LIGHT); f(c, "M32 12 Q38 20 41 22 Q46 8 50 6 Q54 8 59 22 Q62 20 68 12 Q74 42 50 44 Q26 42 32 12 Z", ramps[2][1]); f(c, "M41 22 Q46 8 50 6 Q54 8 59 22 Q58 36 50 42 Q42 36 41 22 Z", ramps[2][2], 2.2); pot(c); },
  (c) => { f(c, "M18 90 Q22 76 50 76 Q78 76 82 90 Z", LIGHT); f(c, "M45 82 L47 50 H53 L55 82 Z", BARK); f(c, "M50 12 Q68 10 70 26 Q84 34 76 48 Q70 62 50 58 Q30 62 24 48 Q16 34 30 26 Q32 10 50 12 Z", LEAF); f(c, "M36 24 Q40 16 50 17 Q44 22 44 30 Q34 34 30 42 Q26 32 36 24 Z", LIGHT, 0); l(c, "M50 60 L42 46 M50 54 L58 42", BARK, 3); },
  (c) => {
    f(c, "M10 92 Q14 78 50 78 Q86 78 90 92 Z", LIGHT); f(c, "M38 86 Q45 76 43 56 H57 Q55 76 62 86 Z", BARK); l(c, "M47 62 V80", "#C99059", 3);
    f(c, "M50 6 Q70 2 76 18 Q94 22 90 42 Q92 60 72 60 Q60 70 50 62 Q40 70 28 60 Q8 60 10 42 Q6 22 24 18 Q30 2 50 6 Z", LEAF); f(c, "M28 22 Q34 8 48 12 Q38 18 38 26 Q22 30 18 44 Q12 28 28 22 Z", LIGHT, 0); f(c, "M72 56 Q88 54 86 40 Q80 50 66 50 Q60 58 50 56 Q60 66 72 56 Z", DARK, 0);
    dots(c, [[30, 46], [48, 32], [68, 28], [74, 46], [52, 52]], 6.5, ramps[2][1], 2.5); dots(c, [[28, 44], [46, 30], [66, 26], [72, 44], [50, 50]], 2, "#FFD5DB");
  },
  (c) => {
    f(c, "M6 94 Q10 80 50 80 Q90 80 94 94 Z", LIGHT); f(c, "M34 90 Q44 78 40 56 L26 44 L32 40 L44 48 L48 36 H54 L56 50 L70 40 L75 45 L60 58 Q57 78 67 90 Z", BARK); l(c, "M47 58 Q50 72 46 84", "#C99059", 3);
    f(c, "M50 4 Q68 -2 76 12 Q96 12 94 32 Q100 50 80 54 Q68 62 60 50 Q50 56 40 50 Q32 62 20 54 Q0 50 6 32 Q4 12 24 12 Q32 -2 50 4 Z", ramps[5][1]); f(c, "M26 16 Q34 3 48 8 Q36 14 36 22 Q18 24 14 40 Q8 20 26 16 Z", ramps[5][2], 0); f(c, "M78 50 Q92 48 90 34 Q84 44 70 42 Q62 50 52 46 Q62 54 78 50 Z", "#C9608D", 0);
    for (const [x, y, r] of [[26, 34, 8], [46, 22, 9], [68, 22, 8], [80, 38, 7], [56, 38, 8], [36, 46, 6]]) flower(c, x, y, r, "#FFF4F8"); for (const [x, y] of [[20, 78], [80, 74], [72, 64]]) o(c, x, y, 3.4, 2.4, ramps[5][2], 1.4);
    l(c, "M20 84 V74 M84 88 V80", DARK, 2.5); flower(c, 20, 73, 5, "#FFF"); flower(c, 84, 79, 5, ramps[4][2], ramps[2][1]);
  },
];

// ---- bakery -------------------------------------------------------------------------------------

const CRUST = "#D98E42", BREAD = "#F0B968", CREAM = "#FFF4DE", PINK = "#F79CBB", BERRY = "#D02C4B";
const bakery: ((c: C) => void)[] = [
  (c) => { f(c, "M26 30 Q16 58 20 86 Q50 94 80 86 Q84 58 74 30 Z", "#F3E7CF"); f(c, "M24 12 Q50 22 76 12 L72 32 Q50 38 28 32 Z", "#FFF8E8"); l(c, "M28 31 Q50 37 72 31", "#C7734A", 4.5); l(c, "M50 78 V52 M50 60 L42 54 M50 60 L58 54 M50 69 L42 63 M50 69 L58 63", "#C9973F", 4); l(c, "M27 46 Q24 62 27 78", "#FFF", 3.5); },
  (c) => { f(c, "M20 50 Q18 20 48 20 Q82 18 82 50 Z", CREAM); l(c, "M34 34 Q42 26 54 28", "#FFF", 5); l(c, "M62 34 Q70 38 71 46", "#E5CDA0", 3.5); f(c, "M10 48 H90 Q88 84 62 88 H38 Q12 84 10 48 Z", ramps[6][1]); l(c, "M18 58 H82", "#E7FEFF", 4.5); l(c, "M22 66 Q26 76 34 80", ramps[6][2], 3.5); },
  (c) => { f(c, "M12 62 Q8 32 30 30 Q50 22 70 30 Q92 32 88 62 Q86 78 72 78 H28 Q14 78 12 62 Z", CRUST); f(c, "M18 52 Q18 36 34 36 Q50 29 66 36 Q80 36 82 50 Q66 44 50 46 Q32 46 18 52 Z", BREAD, 0); l(c, "M32 38 L40 54 M48 34 L56 52 M64 37 L70 51", INK, 8); l(c, "M32 38 L40 54 M48 34 L56 52 M64 37 L70 51", CREAM, 4.5); },
  (c) => { f(c, "M24 54 H76 L68 90 H32 Z", ramps[6][1]); l(c, "M36 58 L39 86 M50 58 V86 M64 58 L61 86", "#0B7E8E", 2.8); f(c, "M18 56 Q12 42 28 38 Q28 24 42 24 Q50 12 58 24 Q72 24 72 38 Q88 42 82 56 Q50 64 18 56 Z", PINK); l(c, "M28 44 Q50 52 74 42 M40 30 Q50 34 62 30", "#FFD5E3", 4.5); o(c, 50, 17, 8, 8, BERRY); o(c, 47.5, 14.5, 2, 2, "#FFD5DB", 0); dots(c, [[34, 50], [64, 50], [44, 41], [60, 38]], 2.2, GOLD); },
  (c) => {
    f(c, "M8 54 L20 84 Q50 92 80 84 L92 54 Z", CRUST); l(c, "M22 62 L29 82 M36 65 L40 85 M50 66 V86 M64 65 L60 85 M78 62 L71 82", "#A9642A", 3); o(c, 50, 50, 42, 19, BREAD); o(c, 50, 48, 33, 13, "#8E1B3A", 0);
    for (const [x, y] of [[28, 47], [72, 47], [40, 41], [60, 41], [40, 54], [60, 54], [50, 47]]) { o(c, x, y, 8, 7, BERRY, 2.4); o(c, x - 2.5, y - 2.5, 2, 1.6, "#FFB3C0", 0); }
    f(c, "M50 36 Q34 34 38 20 Q44 14 50 22 Q56 14 62 20 Q66 34 50 36 Z", "#FFFDF8"); f(c, "M50 22 Q56 8 70 10 Q68 22 50 22 Z", LEAF, 2.4);
  },
  (c) => {
    o(c, 50, 86, 44, 8, "#DDE7F0"); f(c, "M14 40 V80 Q50 94 86 80 V40 Z", "#F6D7A4"); f(c, "M14 55 Q50 69 86 55 V64 Q50 78 14 64 Z", BERRY, 0); l(c, "M14 40 V80 Q50 94 86 80 V40", INK, 3.2);
    f(c, "M14 38 Q14 58 22 56 Q28 54 30 62 Q36 70 40 60 Q46 54 52 64 Q60 72 63 60 Q68 52 74 60 Q84 62 86 38 Z", PINK); o(c, 50, 37, 36, 13, "#FFC2D9"); for (const x of [26, 42, 58, 74]) { const y = 34 - (x === 42 || x === 58 ? 3 : 0); o(c, x, y, 7.5, 6, CREAM, 2.4); o(c, x, y - 7, 5, 5, BERRY, 2.2); } l(c, "M19 46 V56", "#FFE0EC", 3.5);
  },
  (c) => {
    o(c, 50, 91, 46, 7, "#DDE7F0"); f(c, "M10 64 V86 Q50 98 90 86 V64 Z", "#FFFDF8"); o(c, 50, 64, 40, 8, "#FFF"); f(c, "M22 40 V62 Q50 71 78 62 V40 Z", "#FFFDF8"); o(c, 50, 40, 28, 6.5, "#FFF"); f(c, "M33 20 V38 Q50 45 67 38 V20 Z", "#FFFDF8"); o(c, 50, 20, 17, 5, "#FFF");
    l(c, "M11 68 Q18 80 26 72 Q34 84 42 75 Q50 86 58 75 Q66 84 74 72 Q82 80 89 68", PINK, 3.5); l(c, "M23 44 Q30 55 37 47 Q44 58 50 49 Q57 58 63 47 Q70 55 77 44", GOLD, 3.2); l(c, "M34 24 Q39 33 44 27 Q50 35 56 27 Q61 33 66 24", PINK, 3);
    for (const [x, y, r] of [[18, 62, 7], [28, 67, 6], [80, 62, 7], [71, 39, 6], [63, 42, 5]]) flower(c, x, y, r, PINK); f(c, "M50 18 Q34 8 42 2 Q48 -1 50 6 Q52 -1 58 2 Q66 8 50 18 Z", BERRY, 2.6); star(c, 88, 24, 8, PALE); star(c, 12, 34, 6, PALE);
  },
];

// ---- boats --------------------------------------------------------------------------------------

const WOOD = "#C98B4B", WOODL = "#E9B878", WOODD = "#8F5A2B", SAIL = "#FFF6E2";
const sea = (c: C, y = 84) => { f(c, `M4 ${y} Q12 ${y - 8} 20 ${y} T36 ${y} T52 ${y} T68 ${y} T84 ${y} T98 ${y} L92 95 H8 Z`, ramps[0][1], 0); l(c, `M4 ${y} Q12 ${y - 8} 20 ${y} T36 ${y} T52 ${y} T68 ${y} T84 ${y} T98 ${y}`, "#BFE0FF", 3.4); };
const boats: ((c: C) => void)[] = [
  (c) => { c.save(); c.translate(50, 50); c.rotate(-0.5); f(c, "M-42 -15 H42 V7 H-42 Z", WOOD); f(c, "M-42 7 H42 V16 H-42 Z", WOODD); l(c, "M-34 -8 H14 M-12 0 H34 M24 -8 H34", WOODD, 2.6); o(c, 22, -6, 5, 3, WOODL, 2); c.restore(); },
  (c) => { sea(c, 78); for (const y of [34, 46, 58, 70]) { f(c, `M14 ${y} Q10 ${y + 6} 14 ${y + 11} H86 Q90 ${y + 6} 86 ${y} Z`, y % 24 === 10 ? WOODL : WOOD); o(c, 86, y + 5.5, 4.5, 5.5, WOODL, 2.4); } l(c, "M28 32 V82 M70 32 V82", INK, 8); l(c, "M28 33 V81 M70 33 V81", "#F0E0B5", 4.5); },
  (c) => { l(c, "M30 22 L66 78", INK, 8); l(c, "M30 22 L66 78", WOODL, 4.5); f(c, "M20 10 Q30 8 34 18 L38 28 L28 32 L21 24 Z", WOODL); f(c, "M6 46 Q50 58 94 46 Q90 80 68 84 H32 Q10 80 6 46 Z", WOOD); f(c, "M6 46 Q50 58 94 46 L92 55 Q50 67 8 55 Z", ramps[2][1]); l(c, "M16 66 Q50 76 84 66", WOODD, 3); l(c, "M30 54 V49 M70 54 V49", INK, 4); sea(c, 86); },
  (c) => { l(c, "M48 8 V70", INK, 7); l(c, "M48 9 V70", WOODL, 3.5); f(c, "M52 10 Q80 36 84 58 H52 Z", ramps[6][1]); f(c, "M52 34 Q70 34 78 43 L84 58 H52 Z", "#E7FEFF", 0); l(c, "M52 10 Q80 36 84 58 H52 Z", INK, 3.2); f(c, "M44 18 Q24 40 20 58 H44 Z", SAIL); f(c, "M10 66 H92 Q86 86 70 88 H30 Q16 84 10 66 Z", WOOD); l(c, "M18 74 H85", WOODL, 4); sea(c, 88); },
  (c) => { l(c, "M50 4 V72", INK, 7); l(c, "M50 5 V72", "#DDE7F0", 3.5); f(c, "M54 6 Q88 34 90 62 H54 Z", SAIL); l(c, "M55 28 H72 M55 44 H83", "#D9C9A4", 2.5); f(c, "M46 10 Q20 34 10 62 Q30 56 46 62 Z", ramps[2][1]); l(c, "M40 26 Q26 42 20 55", ramps[2][2], 4); f(c, "M6 68 L96 66 Q90 86 74 88 H28 Q12 84 6 68 Z", "#FFFDF8"); f(c, "M11 77 L91 76 Q86 88 74 89 H28 Q16 86 11 77 Z", ramps[0][0], 0); f(c, "M40 68 L44 59 H66 L70 67 Z", WOODL); dots(c, [[50, 64], [60, 64]], 2.2, INK); sea(c, 90); },
  (c) => { l(c, "M34 10 V70 M64 4 V70", INK, 7); l(c, "M34 11 V70 M64 5 V70", WOODL, 3.5); f(c, "M30 18 Q12 38 4 62 Q20 56 30 60 Z", SAIL); f(c, "M38 14 Q56 20 58 34 L60 58 H38 Z", SAIL); f(c, "M68 10 Q90 18 92 36 L95 58 H68 Z", SAIL); l(c, "M40 30 H56 M40 44 H58 M70 28 H88 M70 43 H92", "#E0B056", 3.2); f(c, "M34 10 L50 4 L34 1 Z", BERRY, 2.4); f(c, "M64 5 L80 -1 L64 -3 Z", BERRY, 2.4); f(c, "M2 60 L18 68 H92 L98 62 Q94 88 78 90 H30 Q14 86 2 60 Z", ramps[1][0]); l(c, "M16 72 H92", GOLD, 4); dots(c, [[34, 80], [48, 80], [62, 80], [76, 80]], 2.6, PALE); sea(c, 91); },
  (c) => {
    l(c, "M24 14 V70 M50 3 V70 M77 12 V70", INK, 6.5); l(c, "M24 15 V70 M50 4 V70 M77 13 V70", WOODL, 3.2); l(c, "M2 58 L20 66", INK, 6); l(c, "M3 58 L20 66", GOLD, 3);
    const sail = (x: number, y: number, w: number, h: number) => f(c, `M${x - w} ${y} H${x + w} Q${x + w + 5} ${y + h / 2} ${x + w} ${y + h} Q${x} ${y + h - 5} ${x - w} ${y + h} Q${x - w + 4} ${y + h / 2} ${x - w} ${y} Z`, SAIL, 2.6);
    sail(24, 22, 9, 15); sail(24, 40, 12, 19); sail(50, 11, 9, 14); sail(50, 27, 12, 15); sail(50, 44, 14, 18); sail(77, 20, 9, 15); sail(77, 38, 12, 20); star(c, 50, 53, 8, ramps[2][1]); star(c, 24, 49, 6, ramps[2][1]); star(c, 77, 47, 6, ramps[2][1]);
    f(c, "M50 4 Q58 -2 66 2 Q60 6 66 9 Q58 6 50 10 Z", BERRY, 2.2); f(c, "M24 14 Q30 9 37 12 L33 15 L37 19 Q30 16 24 20 Z", BERRY, 2.2); f(c, "M77 12 Q83 7 90 10 L86 13 L90 17 Q83 14 77 18 Z", BERRY, 2.2);
    f(c, "M8 62 L20 70 H76 L80 60 H97 Q98 84 80 91 H30 Q14 86 8 62 Z", WOODD); l(c, "M15 73 H77 L82 65 H95", GOLD, 4); l(c, "M20 82 H88", GOLD, 2.6); dots(c, [[30, 77.5], [42, 77.5], [54, 77.5], [66, 77.5], [80, 76], [89, 72]], 2.8, PALE, 1.4); sea(c, 92);
  },
];

// ---- clothes ------------------------------------------------------------------------------------

const V = ramps[3], R = ramps[5];
const clothes: ((c: C) => void)[] = [
  (c) => { f(c, "M28 28 H72 V74 H28 Z", V[1]); l(c, "M28 36 L72 32 M28 45 L72 41 M28 54 L72 50 M28 63 L72 59 M28 72 L72 68", V[2], 3); l(c, "M28 28 H72 V74 H28 Z", INK, 3.2); o(c, 50, 24, 30, 9, WOODL); o(c, 50, 23, 7, 2.6, WOODD, 0); f(c, "M20 74 Q50 84 80 74 V80 Q50 92 20 80 Z", WOOD); l(c, "M72 60 Q92 60 86 76 Q80 90 94 92", V[1], 3.5); },
  (c) => { f(c, "M14 36 H76 V66 H14 Z", V[1]); f(c, "M30 56 L88 56 L92 84 Q76 78 62 85 Q46 90 34 84 Z", V[2]); o(c, 76, 47, 12, 17, V[1]); o(c, 76, 47, 7, 11, V[2], 2.2); o(c, 76, 47, 2.6, 5, WOODL, 2); l(c, "M22 42 V60", V[2], 4); dots(c, [[44, 68], [58, 72], [72, 66], [80, 76], [48, 80]], 3, "#FFF"); },
  (c) => { f(c, "M28 66 V34 Q30 8 52 10 Q74 12 74 36 L75 44 Q80 34 89 38 Q96 44 88 54 L74 68 Z", R[1]); l(c, "M38 46 Q36 22 50 18", R[2], 5); f(c, "M24 66 H78 V88 H24 Z", "#FFFDF8"); l(c, "M34 69 V85 M45 69 V85 M56 69 V85 M67 69 V85", "#D6C9D6", 3); f(c, "M54 50 Q40 42 46 34 Q52 30 54 38 Q56 30 62 34 Q68 42 54 50 Z", "#FFF", 0); },
  (c) => { f(c, "M56 46 L76 84 L58 92 L42 52 Z", V[1]); f(c, "M22 20 Q50 40 78 20 Q90 36 74 48 Q50 62 26 48 Q10 36 22 20 Z", V[1]); f(c, "M36 48 L28 88 H48 L54 52 Z", V[1]); l(c, "M33 64 L51 64 M31 74 L50 74 M60 64 L66 62 M64 73 L71 70", GOLD, 5); l(c, "M30 34 Q50 46 70 34", V[2], 5); l(c, "M30 89 V96 M36 89 V96 M42 89 V96 M47 89 V95 M61 91 L64 98 M67 89 L70 96 M73 86 L77 93", V[0], 3.2); f(c, "M38 48 Q46 42 56 46 L58 58 Q46 64 36 58 Z", V[1]); },
  (c) => { f(c, "M34 16 L12 28 L6 54 L22 58 L26 46 V88 H74 V46 L78 58 L94 54 L88 28 L66 16 Q50 30 34 16 Z", "#9CC4F5"); f(c, "M34 16 L30 30 L44 38 L50 27 L56 38 L70 30 L66 16 Q50 30 34 16 Z", "#E2F0FF"); l(c, "M50 34 V86", "#3D6FB8", 2.4); dots(c, [[50, 46], [50, 59], [50, 72]], 3.4, "#FFF", 1.8); f(c, "M58 50 H70 V60 Q64 66 58 60 Z", "#7FB0EC", 2.2); l(c, "M32 48 V80", "#CFE4FF", 4.5); },
  (c) => { f(c, "M36 12 L32 26 L38 46 Q18 66 14 88 Q50 98 86 88 Q82 66 62 46 L68 26 L64 12 Q60 24 50 24 Q40 24 36 12 Z", R[1]); l(c, "M42 54 Q30 68 28 88 M50 54 V92 M58 54 Q70 68 72 88", "#C9608D", 2.8); f(c, "M37 42 H63 L64 51 H36 Z", V[1]); f(c, "M50 47 Q38 36 34 46 Q34 56 50 47 Q62 36 66 46 Q66 56 50 47 Z", V[2], 2.4); dots(c, [[24, 78], [38, 74], [60, 76], [76, 80], [48, 84], [34, 88], [66, 90]], 2.8, "#FFF"); l(c, "M40 30 L43 42", R[3], 3.5); },
  (c) => {
    f(c, "M38 10 L34 24 L40 42 Q10 58 4 88 Q50 102 96 88 Q90 58 60 42 L66 24 L62 10 Q58 20 50 20 Q42 20 38 10 Z", V[1]); f(c, "M50 44 Q34 58 30 93 Q50 97 70 93 Q66 58 50 44 Z", "#FFF4FB", 2.6);
    l(c, "M40 48 Q18 64 14 88 M60 48 Q82 64 86 88", V[2], 3.2); l(c, "M34 76 Q40 84 45 77 Q50 85 55 77 Q60 84 66 76", R[1], 3); l(c, "M5 86 Q14 94 22 88 Q28 96 34 92 M95 86 Q86 94 78 88 Q72 96 66 92", GOLD, 3.6);
    f(c, "M39 38 H61 L62 46 H38 Z", GOLD, 2.6); jewel(c, 5, 50, 42, 5); jewel(c, 0, 50, 24, 4.5); for (const [x, y] of [[26, 66], [74, 66], [17, 78], [83, 78]]) flower(c, x, y, 6, R[2]); dots(c, [[42, 64], [58, 64], [50, 56], [50, 70]], 2.2, GOLD); star(c, 84, 22, 10, PALE); star(c, 16, 30, 7, PALE); star(c, 80, 42, 5, PALE);
  },
];

// ---- pottery ------------------------------------------------------------------------------------

const CLAY = "#C4653F", CLAYL = "#E8946B", TEAL = ramps[6][1], TEALL = ramps[6][2], WHITE = "#FDFBF4", BLUE = ramps[0][1];
const pottery: ((c: C) => void)[] = [
  (c) => { f(c, "M12 78 Q6 56 26 50 Q28 26 52 28 Q76 26 76 50 Q96 56 88 80 Q50 90 12 78 Z", CLAY); l(c, "M34 42 Q40 35 52 36 M22 62 Q26 57 34 58", CLAYL, 5.5); l(c, "M60 62 Q72 62 76 70", "#8E4325", 3.5); },
  (c) => { f(c, "M16 24 H84 V78 H16 Z", WHITE); f(c, "M16 78 H84 V86 H16 Z", CLAY); f(c, "M50 30 Q58 42 70 51 Q58 60 50 72 Q42 60 30 51 Q42 42 50 30 Z", TEAL, 0); o(c, 50, 51, 6, 6, WHITE, 0); f(c, "M16 24 H32 Q30 36 16 38 Z M84 24 H68 Q70 36 84 38 Z M16 78 H32 Q30 66 16 64 Z M84 78 H68 Q70 66 84 64 Z", TEAL, 0); l(c, "M16 24 H84 V78 H16 Z", INK, 3.2); },
  (c) => { f(c, "M36 78 H64 L68 90 H32 Z", CLAY); f(c, "M8 40 Q12 80 40 82 H60 Q88 80 92 40 Z", CLAYL); f(c, "M10 50 Q50 64 90 50 L87 62 Q50 75 13 62 Z", TEAL, 0); l(c, "M8 40 Q12 80 40 82 H60 Q88 80 92 40", INK, 3.2); o(c, 50, 40, 42, 11, "#8E4325"); l(c, "M18 41 Q50 54 82 41", CLAY, 3.5); },
  (c) => { l(c, "M70 42 Q94 36 92 56 Q90 74 68 72", INK, 13); l(c, "M70 42 Q94 36 92 56 Q90 74 68 72", TEALL, 7); f(c, "M16 26 V76 Q18 90 44 90 Q70 90 72 76 V26 Z", TEAL); l(c, "M25 38 V74", TEALL, 5.5); f(c, "M44 72 Q26 56 34 46 Q42 42 44 52 Q46 42 54 46 Q62 56 44 72 Z", WHITE, 0); o(c, 44, 26, 28, 8, WHITE); o(c, 44, 27, 21, 5, "#7A4A2C", 0); l(c, "M36 14 Q32 9 37 4 M50 14 Q46 9 51 4", "#BFD9EC", 3.5); },
  (c) => { f(c, "M38 10 H62 L60 30 Q88 46 80 72 Q74 90 60 91 H40 Q26 90 20 72 Q12 46 40 30 Z", WHITE); f(c, "M18 56 Q50 46 82 56 L80 72 Q50 64 20 72 Z", BLUE, 0); l(c, "M23 63 Q30 56 37 62 T50 60 T64 62 T77 63", WHITE, 3); l(c, "M38 10 H62 L60 30 Q88 46 80 72 Q74 90 60 91 H40 Q26 90 20 72 Q12 46 40 30 Z", INK, 3.2); f(c, "M34 6 H66 V15 H34 Z", BLUE); l(c, "M41 31 H59 M30 82 H70", BLUE, 3.5); },
  (c) => { l(c, "M66 24 Q94 22 88 48 Q84 60 74 62", INK, 12); l(c, "M66 24 Q94 22 88 48 Q84 60 74 62", BLUE, 6.5); f(c, "M30 8 Q24 18 34 30 Q10 48 20 74 Q26 91 48 91 Q72 91 78 74 Q86 48 62 30 L66 8 Q50 18 30 8 Z", WHITE); l(c, "M34 30 Q48 35 62 30", GOLD, 4); flower(c, 49, 60, 16, BLUE); f(c, "M30 66 Q22 60 26 50 Q34 56 30 66 Z M69 66 Q77 60 73 50 Q65 56 69 66 Z", LEAF, 0); l(c, "M24 80 Q48 88 74 80", GOLD, 4); dots(c, [[49, 38], [37, 42], [61, 42]], 2.6, BLUE); },
  (c) => {
    l(c, "M74 42 Q100 38 94 60 Q90 74 72 74", INK, 12); l(c, "M74 42 Q100 38 94 60 Q90 74 72 74", GOLD, 6.5); f(c, "M26 74 Q12 70 12 50 Q12 42 3 38 L14 32 Q24 38 25 50 Z", TEAL); l(c, "M2 38 L14 32", GOLD, 5); f(c, "M34 88 H66 L70 95 H30 Z", GOLD);
    f(c, "M50 30 Q84 30 84 60 Q82 90 50 90 Q18 90 16 60 Q16 30 50 30 Z", TEAL); f(c, "M30 40 Q22 48 23 62", TEAL, 0); l(c, "M28 42 Q22 50 23 60", TEALL, 5); f(c, "M30 34 Q50 14 70 34 Q50 42 30 34 Z", TEALL); l(c, "M29 35 Q50 44 71 35", GOLD, 4); o(c, 50, 17, 6.5, 6.5, GOLD);
    flower(c, 52, 62, 17, "#FFF4F8"); flower(c, 30, 70, 8, R[2]); flower(c, 72, 72, 8, R[2]); l(c, "M22 80 Q50 92 78 80", GOLD, 3.6); star(c, 86, 22, 9, PALE); star(c, 16, 18, 6, PALE);
  },
];

const all = [jewels, garden, bakery, boats, clothes, pottery];
/** Gem colour that goes with each family, for bursts and rewards. */
export const HUE = [0, 1, 4, 6, 3, 2];
/** Draws a family's step, centred on x, y. */
export function drawItem(c: C, fam: number, tier: number, x: number, y: number, size: number) {
  c.save(); c.translate(x - size / 2, y - size / 2); c.scale(size / 100, size / 100);
  // First steps are small; the finest fill their square.
  const k = 0.76 + tier * 0.04; c.translate(50, 50); c.scale(k, k); c.translate(-50, -50); c.lineJoin = c.lineCap = "round";
  all[fam][tier](c); c.restore();
}

// ---- makers and gifts -----------------------------------------------------------------------------

/** A crate, a basket or a cart, with what it makes peeping out. */
export function drawMaker(c: C, kind: number, families: number[], x: number, y: number, size: number) {
  c.save(); c.translate(x - size / 2, y - size / 2); c.scale(size / 100, size / 100); c.lineJoin = c.lineCap = "round";
  if (kind === 1) { l(c, "M18 56 Q20 6 50 6 Q80 6 82 56", INK, 9); l(c, "M18 56 Q20 6 50 6 Q80 6 82 56", WOODL, 5); }
  families.forEach((f, i) => drawItem(c, f, 0, families.length === 1 ? 50 : 32 + i * 36, 34, families.length === 1 ? 62 : 50));
  if (kind === 0) { f(c, "M10 50 H90 L86 92 H14 Z", WOOD); l(c, "M12 64 H88 M13 78 H87", WOODD, 3); f(c, "M8 46 H92 V57 H8 Z", WOODL); f(c, "M18 57 H30 L31 92 H20 Z M70 57 H82 L80 92 H69 Z", WOODL, 2.6); dots(c, [[24, 66], [25, 84], [76, 66], [75, 84]], 2.2, INK); }
  else if (kind === 1) { f(c, "M10 52 H90 Q86 88 72 92 H28 Q14 88 10 52 Z", "#DDA255"); l(c, "M16 64 H84 M19 76 H81 M28 54 L34 90 M50 54 V90 M72 54 L66 90", WOODD, 3); l(c, "M8 52 H92", INK, 11); l(c, "M8 52 H92", WOODL, 6); }
  else { f(c, "M6 48 H94 L84 78 H16 Z", "#6C8194"); l(c, "M10 55 H90", "#A9BBC9", 5); l(c, "M30 50 L34 76 M70 50 L66 76", "#4B5D6E", 3); for (const q of [28, 72]) { o(c, q, 82, 12, 12, "#4B5D6E"); o(c, q, 82, 4, 4, GOLD, 2); } }
  c.restore();
}
export function drawGift(c: C, left: number, x: number, y: number, size: number) {
  c.save(); c.translate(x - size / 2, y - size / 2); c.scale(size / 100, size / 100); c.lineJoin = c.lineCap = "round";
  f(c, "M16 42 H84 V88 H16 Z", ramps[3][1]); f(c, "M10 28 H90 V46 H10 Z", ramps[3][2]); f(c, "M43 28 H57 V88 H43 Z", GOLD); f(c, "M50 28 Q22 26 26 12 Q38 4 50 28 Q62 4 74 12 Q78 26 50 28 Z", GOLD);
  for (let i = 0; i < left; i++) o(c, 50 + (i - (left - 1) / 2) * 17, 67, 6.5, 6.5, "#FFF", 2.6);
  c.restore();
}
/** Dust over a cell, a little different each time. depth 1 lets what is below show through. */
export function drawDust(c: C, i: number, depth: number, x: number, y: number, size: number, light: boolean) {
  c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.beginPath(); c.roundRect(-48, -48, 96, 96, 16); c.clip();
  const tone = light ? ["#A8A79B", "#97968A", "#85857A"] : ["#7E7C80", "#6C6A70", "#59575F"], k = Math.min(3, depth) - 1;
  c.globalAlpha = depth === 1 ? 0.5 : 1; c.fillStyle = tone[k]; c.fillRect(-50, -50, 100, 100); c.globalAlpha = depth === 1 ? 0.75 : 1;
  for (let n = 0; n < 5; n++) { const a = ((i * 37 + n * 71) % 100) - 50, b = ((i * 53 + n * 43) % 96) - 48, r = 12 + ((i * 13 + n * 29) % 16); c.globalAlpha = depth === 1 ? 0.3 : 0.4; c.fillStyle = n % 2 ? "#FFFFFF" : "#2A2830"; c.globalAlpha *= 0.35; c.beginPath(); c.ellipse(a, b, r * 1.3, r, 0, 0, 7); c.fill(); }
  c.globalAlpha = depth === 1 ? 0.4 : 0.55; c.strokeStyle = "#E9E6E0"; c.lineWidth = 2; c.lineCap = "round";
  // A web in one corner.
  c.save(); c.rotate(((i * 7) % 4) * Math.PI / 2); c.beginPath(); for (const a of [0.12, 0.78, 1.45]) { c.moveTo(-48, -48); c.lineTo(-48 + Math.cos(a) * 46, -48 + Math.sin(a) * 46); } for (const r of [18, 30, 42]) { c.moveTo(-48 + r, -46); c.quadraticCurveTo(-48 + r * 0.62, -48 + r * 0.62, -46, -48 + r); } c.stroke(); c.restore();
  c.globalAlpha = 0.9; c.fillStyle = "#F1EFE6"; for (let n = 1; n < depth; n++) { c.beginPath(); c.arc((n - depth / 2) * 20, 34, 5, 0, 7); c.fill(); }
  c.restore();
}

// ---- customers ------------------------------------------------------------------------------------

const FUR = ["#C98B5A", "#F2A65A", "#E9E4DC", "#8FA0B5", "#7FC36A", "#B98AD9", "#8A6A55", "#F5D27A"], INNER = ["#E9BF95", "#FFE2BE", "#F7B5C4", "#C9D4E0", "#B9E6A5", "#E2C7F2", "#D9BDA4", "#FFF0C0"];
export const WHO = ["Bear", "Fox", "Rabbit", "Mouse", "Frog", "Owl", "Badger", "Cat"];
/** A customer's head and shoulders. joy 0 to 1 closes the eyes and opens the smile. */
export function drawCustomer(c: C, who: number, x: number, y: number, size: number, joy: number, grand: boolean) {
  const a = FUR[who], b = INNER[who], coat = [ramps[0], ramps[1], ramps[2], ramps[4], ramps[3], ramps[6], ramps[2], ramps[0]][who];
  c.save(); c.translate(x - size / 2, y - size / 2); c.scale(size / 100, size / 100); c.lineJoin = c.lineCap = "round";
  f(c, "M16 100 Q18 76 50 76 Q82 76 84 100 Z", coat[1]); f(c, "M38 78 L50 92 L62 78 Z", coat[3], 2.4);
  if (who === 2) { f(c, "M34 34 Q18 2 32 -2 Q46 2 46 30 Z", a); f(c, "M66 34 Q82 2 68 -2 Q54 2 54 30 Z", a); l(c, "M33 8 Q37 18 39 28 M67 8 Q63 18 61 28", b, 5); }
  else if (who === 1 || who === 7) { f(c, "M20 42 L18 8 L44 24 Z", a); f(c, "M80 42 L82 8 L56 24 Z", a); f(c, "M25 32 L24 18 L36 25 Z M75 32 L76 18 L64 25 Z", b, 0); }
  else if (who === 4) { o(c, 30, 24, 13, 13, a); o(c, 70, 24, 13, 13, a); }
  else if (who === 5) { f(c, "M22 36 L16 12 L42 22 Z", a); f(c, "M78 36 L84 12 L58 22 Z", a); }
  else { const r = who === 3 ? 18 : 12; o(c, who === 3 ? 22 : 25, 24, r, r, a); o(c, who === 3 ? 78 : 75, 24, r, r, a); o(c, who === 3 ? 22 : 25, 24, r * 0.55, r * 0.55, b, 0); o(c, who === 3 ? 78 : 75, 24, r * 0.55, r * 0.55, b, 0); }
  o(c, 50, 50, 34, 31, a);
  if (who === 6) { f(c, "M44 20 H56 L58 62 H42 Z", "#FFF8EE", 0); l(c, "M33 34 Q30 48 34 60 M67 34 Q70 48 66 60", "#FFF8EE", 7); }
  if (who === 1) f(c, "M18 54 Q34 50 50 64 Q66 50 82 54 Q76 81 50 81 Q24 81 18 54 Z", "#FFF8EE", 0);
  else if (who === 5) { o(c, 36, 46, 15, 15, b, 2); o(c, 64, 46, 15, 15, b, 2); }
  else o(c, 50, 63, 17, 12, b, 0);
  const ey = who === 4 ? 25 : 46, ex = who === 4 ? 20 : 14;
  if (joy > 0.3) l(c, `M${50 - ex - 6} ${ey + 2} Q${50 - ex} ${ey - 7} ${50 - ex + 6} ${ey + 2} M${50 + ex - 6} ${ey + 2} Q${50 + ex} ${ey - 7} ${50 + ex + 6} ${ey + 2}`, INK, 4);
  else { o(c, 50 - ex, ey, 5, 6, INK, 0); o(c, 50 + ex, ey, 5, 6, INK, 0); o(c, 51.5 - ex, ey - 2.5, 1.8, 1.8, "#FFF", 0); o(c, 51.5 + ex, ey - 2.5, 1.8, 1.8, "#FFF", 0); }
  if (who === 5) f(c, "M44 54 H56 L50 66 Z", GOLD, 2.4); else if (who !== 4) f(c, "M44 56 Q50 52 56 56 Q54 62 50 63 Q46 62 44 56 Z", who === 2 || who === 3 ? "#E7708F" : INK, 0);
  if (who !== 5) { if (joy > 0.3) f(c, "M38 65 Q50 70 62 65 Q60 78 50 78 Q40 78 38 65 Z", "#A32342", 2.6); else l(c, who === 4 ? "M34 58 Q50 70 66 58" : "M41 67 Q46 71 50 66 Q54 71 59 67", INK, 3); }
  if (who === 7 || who === 3) l(c, "M26 60 L10 57 M26 65 L11 68 M74 60 L90 57 M74 65 L89 68", INK, 2.2);
  o(c, 26, 60, 5, 3.4, "rgba(240,110,130,.5)", 0); o(c, 74, 60, 5, 3.4, "rgba(240,110,130,.5)", 0);
  if (grand) { f(c, "M30 22 L26 2 L40 10 L50 -4 L60 10 L74 2 L70 22 Z", GOLD); jewel(c, 2, 50, 13, 4); }
  c.restore();
}

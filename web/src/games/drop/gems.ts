// Ten round gems, each with its own cut and its own mark in the middle. Original art on the shared colour ramps.
import { mix, ramps } from "../../art";

type C = CanvasRenderingContext2D;
type P = [number, number];
export const KINDS = 10;
export const NAMES = ["Ruby", "Citrine", "Amethyst", "Emerald", "Rose quartz", "Sapphire", "Aquamarine", "Diamond", "Fire opal", "Star stone"];
/** The shared gem colour nearest to each kind, for crystals and rewards. */
export const GEM = [2, 4, 3, 1, 5, 0, 6, 7, 4, 7];
const SIDES = [6, 8, 10, 8, 12, 12, 14, 16, 18, 21];

const on = (a: number, r: number): P => [Math.sin(a) * r, -Math.cos(a) * r];
const star = (n: number, r: number, inner: number): P[] => Array.from({ length: n * 2 }, (_, i) => on((Math.PI * i) / n, i % 2 ? inner : r));
const poly = (n: number, r: number): P[] => Array.from({ length: n }, (_, i) => on((2 * Math.PI * i) / n, r));
function path(c: C, p: P[]) { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }

function mark(c: C, k: number) {
  const arm = 0.15, len = 0.43;
  switch (k) {
    case 0: return path(c, poly(3, 0.46));
    case 1: return path(c, poly(4, 0.46));
    case 2: return path(c, star(5, 0.48, 0.2));
    case 3: return path(c, [[-arm, -len], [arm, -len], [arm, -arm], [len, -arm], [len, arm], [arm, arm], [arm, len], [-arm, len], [-arm, arm], [-len, arm], [-len, -arm], [-arm, -arm]]);
    case 4: c.beginPath(); for (let i = 0; i < 5; i++) { const [x, y] = on((2 * Math.PI * i) / 5, 0.26); c.moveTo(x + 0.19, y); c.arc(x, y, 0.19, 0, 7); } return;
    case 5: return path(c, poly(6, 0.43));
    case 6: c.beginPath(); c.arc(0, 0, 0.42, -0.9, 3.9); c.arc(0.0, -0.22, 0.36, 2.75, 0.4, true); return c.closePath();
    case 7: return path(c, star(4, 0.52, 0.17));
    case 8: return path(c, star(9, 0.5, 0.3));
    default: return path(c, star(7, 0.54, 0.22));
  }
}

/** The part that rolls with the gem. Evenly lit, so it looks right at any angle. */
export function drawCut(c: C, k: number, r: number, strong: boolean) {
  const n = SIDES[k], T = 0.66;
  const ramp = (i: number) => (k === 9 ? ramps[[2, 4, 1, 6, 0, 3, 5][Math.floor(i / 3) % 7]] : k === 8 ? ramps[i % 2 ? 2 : 4] : ramps[GEM[k]]);
  c.save(); c.scale(r, r);
  c.beginPath(); c.arc(0, 0, 0.985, 0, 7); c.fillStyle = ramp(0)[1]; c.fill(); c.clip();
  c.lineWidth = 0.014; c.lineJoin = "round";
  const tri = (col: string, ...p: P[]) => { path(c, p); c.fillStyle = c.strokeStyle = col; c.fill(); c.stroke(); };
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n, b = (2 * Math.PI * (i + 1)) / n, m = (a + b) / 2, q = ramp(i), far = 1.1;
    tri(i % 2 ? mix(q[1], q[2], 0.2) : mix(q[0], q[1], 0.75), on(a, far), on(m, far + 0.1), on(b, far), on(m, T));
    tri(i % 2 ? mix(q[1], q[2], 0.75) : mix(q[1], q[2], 0.42), on(b, far), on(m, T), on(m + (2 * Math.PI) / n, T));
  }
  const q = k === 9 ? ramps[7] : k === 8 ? ramps[2] : ramps[GEM[k]];
  path(c, Array.from({ length: n }, (_, i) => on((2 * Math.PI * (i + 0.5)) / n, T)));
  c.fillStyle = k === 9 ? "#2B2550" : mix(q[0], q[1], k === 7 ? 0.25 : 0.5); c.fill(); c.strokeStyle = q[2]; c.lineWidth = 0.03; c.stroke();
  mark(c, k);
  if (strong) { c.strokeStyle = "#000000B0"; c.lineWidth = 0.1; c.stroke(); }
  c.fillStyle = k === 8 ? ramps[4][2] : strong ? "#FFFFFF" : mix(q[2], q[3], 0.55); c.fill();
  c.restore();
}

/** Light and rim. Drawn over the cut without turning, so the light always comes from the upper left. */
export function drawLight(c: C, k: number, r: number) {
  c.save(); c.scale(r, r);
  const g = c.createRadialGradient(-0.34, -0.42, 0.05, -0.1, -0.12, 1.12);
  g.addColorStop(0, "rgba(255,255,255,.42)"); g.addColorStop(0.4, "rgba(255,255,255,.06)"); g.addColorStop(0.7, "rgba(0,0,20,.02)"); g.addColorStop(1, "rgba(0,0,20,.42)");
  c.beginPath(); c.arc(0, 0, 0.985, 0, 7); c.fillStyle = g; c.fill();
  c.strokeStyle = k === 9 ? "#FFF7DE" : ramps[GEM[k]][0]; c.lineWidth = Math.max(0.035, 1 / r); c.beginPath(); c.arc(0, 0, 0.97, 0, 7); c.stroke();
  c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 0.07; c.lineCap = "round"; c.beginPath(); c.arc(0, 0, 0.82, 3.55, 4.45); c.stroke();
  c.restore();
}

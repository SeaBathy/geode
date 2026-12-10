// What lies still on a hole of Cavern Links, drawn once: the cave below, the course and its walls.
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
const { cos, floor, PI, sin } = Math, { CELL, COLS } = r;
/** Turf, border and cave for every ten holes. */
export const ZONES = [{ turf: 1, edge: 4, cave: 6 }, { turf: 6, edge: 7, cave: 0 }, { turf: 3, edge: 5, cave: 3 }, { turf: 4, edge: 2, cave: 2 }, { turf: 0, edge: 6, cave: 3 }, { turf: 5, edge: 3, cave: 5 }];
const NIGHT = "#070B14";
const poly = (c: C, colour: string, ...p: number[]) => { c.fillStyle = colour; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };

/** The outline of one square with its corners cut off. */
export function square(c: C, cell: number, cut: number[], grow = 0) {
  const x = (cell % COLS) * CELL - grow, y = floor(cell / COLS) * CELL - grow, e = x + CELL + grow * 2, b = y + CELL + grow * 2, [p, q, s, t] = cut; c.moveTo(x + p, y); c.lineTo(e - q, y); c.lineTo(e, y + q); c.lineTo(e, b - s); c.lineTo(e - s, b); c.lineTo(x + t, b); c.lineTo(x, b - t); c.lineTo(x, y + p); c.closePath();
}
const course = (c: C, h: r.Hole, grow = 0) => { c.beginPath(); h.cells.forEach((q, i) => square(c, q, h.cuts[i], grow)); };

/** The cave around, in the same units as the course: x0 to x1 and y0 to y1 are the edges of the screen. */
export function cave(c: C, zone: number, level: number, x0: number, y0: number, x1: number, y1: number) {
  const Z = ZONES[zone % 6], q = ramps[Z.cave], f = r.seeded(level * 31 + 5), w = x1 - x0, h = y1 - y0, g = c.createRadialGradient(x0 + w / 2, y0 + h * 0.45, 1, x0 + w / 2, y0 + h / 2, h * 0.65); g.addColorStop(0, mix(q[0], NIGHT, 0.35)); g.addColorStop(1, mix(q[0], NIGHT, 0.82)); c.fillStyle = g; c.fillRect(x0, y0, w, h);
  // Flat stones deep down, then crystals growing at the edges.
  for (let i = 0; i < 46; i++) { const x = x0 + f() * w, y = y0 + f() * h, s = 0.5 + f() * 1.3, a = f() * 6, p = Array.from({ length: 6 }, (_, k) => [x + cos(a + k * 1.05) * s * (0.7 + f() * 0.3), y + sin(a + k * 1.05) * s * (0.7 + f() * 0.3)]).flat(); poly(c, mix(q[0], NIGHT, 0.5 + f() * 0.35), ...p); }
  for (let i = 0; i < 30; i++) {
    const side = i % 4, t = f(), x = side === 0 ? x0 : side === 1 ? x1 : x0 + t * w, y = side > 1 ? (side === 2 ? y0 : y1) : y0 + t * h, a = Math.atan2(y0 + h / 2 - y, x0 + w / 2 - x) + PI / 2 + (f() - 0.5) * 0.9, l = 0.7 + f() * 1.2, s = 0.16 + f() * 0.24, p = ramps[i % 3 ? Z.cave : Z.edge], k = (v: string) => mix(v, NIGHT, 0.45);
    c.save(); c.translate(x, y); c.rotate(a); poly(c, k(p[1]), -s, 0.3, -s * 0.2, 0.3, -s * 0.2, -l * 0.82, -s, -l * 0.72); poly(c, k(p[0]), -s * 0.2, 0.3, s, 0.3, s, -l * 0.7, -s * 0.2, -l * 0.82); poly(c, k(p[2]), -s, -l * 0.72, -s * 0.2, -l * 0.82, 0, -l); poly(c, k(p[1]), -s * 0.2, -l * 0.82, s, -l * 0.7, 0, -l); c.restore();
  }
}

export function ground(c: C, h: r.Hole, zone: number, level: number) {
  const Z = ZONES[zone % 6], q = ramps[Z.turf], e = ramps[Z.edge], f = r.seeded(level * 77 + 1), lawn = mix(q[0], q[1], 0.62);
  // A slab of rock with light from the upper left: shadow, side, then the turf.
  c.save(); c.translate(0.35, 0.75); c.fillStyle = "rgba(0,0,8,.5)"; course(c, h, 0.2); c.fill(); c.restore();
  for (let i = 8; i > 0; i--) { c.save(); c.translate(0, i * 0.055); c.fillStyle = mix(mix(e[0], NIGHT, 0.25), NIGHT, i / 14); course(c, h, 0.17); c.fill(); c.restore(); }
  c.fillStyle = mix(e[0], e[1], 0.5); course(c, h, 0.17); c.fill();
  c.save(); course(c, h); c.clip(); c.fillStyle = lawn; c.fillRect(-1, -1, r.W + 2, r.H + 2);
  for (let i = -8; i < 20; i++) if (i % 2) poly(c, mix(lawn, q[1], 0.28), i, -0.5, i + 1, -0.5, i + 1 - 4, r.H + 1, i - 4, r.H + 1);
  for (let i = 0; i < 110; i++) { const x = f() * r.W, y = f() * r.H; c.fillStyle = mix(lawn, f() < 0.5 ? q[2] : q[0], 0.35); c.beginPath(); c.arc(x, y, 0.02 + f() * 0.03, 0, 7); c.fill(); }

  for (const s of h.slopes) { // light where it comes from, dark where it goes
    const g = c.createLinearGradient(s.x + 1 - Math.sign(s.ax), s.y + 1 - Math.sign(s.ay), s.x + 1 + Math.sign(s.ax), s.y + 1 + Math.sign(s.ay)); g.addColorStop(0, mix(q[2], "#ffffff", 0.2)); g.addColorStop(0.5, mix(lawn, q[0], 0.15)); g.addColorStop(1, mix(q[0], NIGHT, 0.35)); c.fillStyle = g; c.fillRect(s.x, s.y, s.w, s.h);
    const strong = Math.hypot(s.ax, s.ay) > 4.6 ? 3 : 2; c.save(); c.translate(s.x + 1, s.y + 1); c.rotate(Math.atan2(s.ay, s.ax)); c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 0.1; c.lineCap = c.lineJoin = "round"; for (let i = 0; i < strong; i++) { const x = (i - (strong - 1) / 2) * 0.46; c.beginPath(); c.moveTo(x - 0.14, -0.34); c.lineTo(x + 0.14, 0); c.lineTo(x - 0.14, 0.34); c.stroke(); } c.restore();
  }
  for (const s of h.sand) { c.fillStyle = mix(ramps[4][0], "#2A1500", 0.2); c.beginPath(); c.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 7); c.fill(); c.fillStyle = "#E2BE7E"; c.beginPath(); c.ellipse(s.x + 0.02, s.y + 0.05, s.rx - 0.05, s.ry - 0.07, 0, 0, 7); c.fill(); for (let i = 0; i < 26; i++) { const a = f() * 6.3, k = Math.sqrt(f()) * 0.82; c.fillStyle = i % 2 ? "#B98E4C" : "#F8E3B4"; c.beginPath(); c.arc(s.x + cos(a) * k * s.rx, s.y + 0.04 + sin(a) * k * s.ry, 0.032, 0, 7); c.fill(); } }
  for (const w of h.water) { c.fillStyle = mix(ramps[0][0], NIGHT, 0.3); c.fillRect(w.x, w.y, w.w, w.h); c.fillStyle = ramps[0][1]; c.fillRect(w.x + 0.07, w.y + 0.07, w.w - 0.14, w.h - 0.14); c.fillStyle = mix(ramps[0][1], ramps[6][1], 0.55); c.fillRect(w.x + 0.07, w.y + 0.2, w.w - 0.14, w.h - 0.27); }
  for (const s of h.strips) { c.fillStyle = mix(ramps[4][0], NIGHT, 0.3); c.beginPath(); c.roundRect(s.x, s.y, s.w, s.h, 0.16); c.fill(); }
  // The walls throw a shadow on the turf.
  c.strokeStyle = "rgba(0,0,12,.34)"; c.lineWidth = 0.3; c.beginPath(); for (const s of h.walls) { c.moveTo(s.ax + 0.1, s.ay + 0.14); c.lineTo(s.bx + 0.1, s.by + 0.14); } c.stroke();
  // Tee and cup.
  c.fillStyle = "rgba(255,255,255,.28)"; c.beginPath(); c.arc(...h.tee, 0.42, 0, 7); c.fill(); c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 0.05; c.stroke();
  c.fillStyle = mix(q[2], "#ffffff", 0.3); c.beginPath(); c.arc(...h.cup, r.CUP + 0.09, 0, 7); c.fill(); c.fillStyle = "#05070E"; c.beginPath(); c.arc(...h.cup, r.CUP, 0, 7); c.fill(); c.fillStyle = "#26304A"; c.beginPath(); c.arc(h.cup[0], h.cup[1] + 0.07, r.CUP - 0.06, 0.2, PI - 0.2); c.fill();
  c.restore();

  const walls = (w: number, colour: string, dx = 0, dy = 0) => { c.strokeStyle = colour; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); for (const s of h.walls) { c.moveTo(s.ax + dx, s.ay + dy); c.lineTo(s.bx + dx, s.by + dy); } c.stroke(); };
  walls(0.26, mix(e[0], NIGHT, 0.15)); walls(0.19, e[1], -0.01, -0.02); walls(0.07, e[2], -0.035, -0.045);
  for (const s of h.walls) { c.fillStyle = e[2]; for (const [x, y] of [[s.ax, s.ay], [s.bx, s.by]]) { c.beginPath(); c.arc(x, y, 0.125, 0, 7); c.fill(); } }
  for (const p of h.posts) { c.fillStyle = "rgba(0,0,12,.4)"; c.beginPath(); c.arc(p.x + 0.09, p.y + 0.14, p.r, 0, 7); c.fill(); c.fillStyle = ramps[2][0]; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); drawGem(c, 2, p.x, p.y, p.r * 1.02); }
}

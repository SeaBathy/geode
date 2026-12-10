// The parts of Crystal Pinball that never move, drawn once: the floor with its walls, the glass ramps, and small pictures to copy.
import { canvas, drawGem, glowCanvas, mix, ramps } from "../../art";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
const { abs, atan2, cos, hypot, PI, sin } = Math;
const INK = "#0B0820", DEEP = "#171040";
const path = (c: C, p: number[], shut = false) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); if (shut) c.closePath(); };
const turned = (p: number[]) => p.map((v, i) => (i % 2 ? v : r.flip(v)));
/** Fills a shape with flat facets meeting in one point, lit from the upper left. */
export function facets(c: C, p: number[], x: number, y: number, g: number, low = 0, high = 1) {
  const q = ramps[g]; for (let i = 0; i < p.length; i += 2) {
    const ax = p[i], ay = p[i + 1], bx = p[(i + 2) % p.length], by = p[(i + 3) % p.length], mx = (ax + bx) / 2 - x, my = (ay + by) / 2 - y, l = hypot(mx, my) || 1, v = low + (high - low) * (0.5 - (mx * 0.5 + my * 0.8) / l / 2);
    c.fillStyle = c.strokeStyle = v < 0.5 ? mix(q[0], q[1], v * 2) : mix(q[1], q[2], v * 2 - 1); c.lineWidth = 0.02; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(x, y); c.closePath(); c.fill(); c.stroke();
  }
}
/** An arrow in the floor, pointing a radians from straight up. */
export function arrow(c: C, x: number, y: number, a: number, colour: string) {
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = colour; path(c, [0, -0.42, 0.34, 0.05, 0.14, 0.05, 0.14, 0.4, -0.14, 0.4, -0.14, 0.05, -0.34, 0.05], true); c.fill(); c.restore();
}
/** Where the arrows for the five shots lie: left loop, left ramp, geode, right ramp, right loop. */
export const ARROWS: [number, number, number][] = [[0.56, 8.95, 0], [2.14, 9.15, 0.04], [r.MID, 9.35, 0], [r.flip(2.14), 9.15, -0.04], [r.flip(0.56), 8.95, 0]];
/** The four gems of the missions, in an arc below the geode. */
export const GEMS = [1, 2, 6, 4], SEATS: [number, number][] = [-1, -0.36, 0.36, 1].map((k) => [r.MID + k * 1.5, 11.75 - abs(k) * 0.42]);

/** The floor and everything standing on it, in table units. up is how much room there is above and below. */
export function table(c: C, up: number, light: boolean) {
  const H = r.H + 0.6;
  // The case around it.
  c.fillStyle = mix(ramps[3][0], INK, 0.35); c.beginPath(); c.roundRect(-0.1, -up, 10.2, H + up * 2, 0.45); c.fill(); c.strokeStyle = light ? mix(ramps[3][0], "#000000", 0.2) : mix(ramps[3][1], INK, 0.2); c.lineWidth = 0.07; c.stroke();
  for (const [x, y, g] of [[0.75, 0.75, 6], [9.25, 0.75, 6]]) drawGem(c, g, x, y, 0.42);
  // The playfield under the arch.
  c.save(); c.beginPath(); for (let i = 0; i < r.arch.length; i += 2) c.lineTo(r.arch[i], r.arch[i + 1]); c.lineTo(9.97, H + up); c.lineTo(0.03, H + up); c.closePath(); c.clip();
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#2A1B66"); g.addColorStop(0.45, DEEP); g.addColorStop(1, INK); c.fillStyle = g; c.fillRect(0, 0, 10, H + up);
  // A great cut stone laid into the floor around the geode.
  const X = r.MID, Y = 9.6, ring = (n: number, k: number, turn: number) => Array.from({ length: n }, (_, i) => [X + k * 0.92 * cos((2 * PI * (i + turn)) / n), Y + k * 1.12 * sin((2 * PI * (i + turn)) / n)]), A = ring(12, 5.6, 0), B = ring(12, 3.5, 0.5), D = ring(12, 1.9, 0), tri = (v: number, ...p: number[][]) => { c.fillStyle = `rgba(150,130,255,${v})`; path(c, p.flat(), true); c.fill(); };
  A.forEach((a, i) => { const j = (i + 1) % 12, k = (n: number) => 0.035 + 0.035 * ((i * 5 + n * 3) % 4); tri(k(0), a, A[j], B[i]); tri(k(1), B[i], B[j], A[j]); tri(k(2) + 0.02, B[i], B[j], D[j]); tri(k(3), D[i], D[j], B[i]); });
  c.strokeStyle = "rgba(190,175,255,.13)"; c.lineWidth = 0.03; for (const q of [A, B, D]) { path(c, q.flat(), true); c.stroke(); }
  // Lanes that lead somewhere are a little lighter.
  c.fillStyle = "rgba(147,236,242,.07)"; c.fillRect(0.03, 5, 0.95, 4); c.fillRect(r.flip(0.98), 5, 0.95, 4); c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(9.28, 4.6, 0.7, 14);
  for (let i = 0; i < 6; i++) { c.fillStyle = `rgba(255,215,121,${0.1 + i * 0.05})`; path(c, [9.61, 13.6 - i * 1.5, 9.8, 13.9 - i * 1.5, 9.61, 13.8 - i * 1.5, 9.42, 13.9 - i * 1.5], true); c.fill(); }

  const shade = (p: number[]) => { c.save(); c.translate(0.1, 0.16); c.fillStyle = "rgba(3,1,16,.5)"; path(c, p, true); c.fill(); c.restore(); };
  // Solid crystal between the lanes.
  const isle = [...r.ISLAND, 2.74, 8.2, 2.7, 7.5, 1.54, 7.5, 1.5, 8.35, 1.24, 8.75];
  for (const p of [isle, turned(isle)]) { shade(p); const m = p === isle ? 1.75 : r.flip(1.75); facets(c, p, m, 5.6, 3, 0.02, 0.72); }
  for (const m of [(x: number) => x, r.flip]) { c.fillStyle = INK; c.fillRect(Math.min(m(1.55), m(2.69)), 6.4, 1.14, 1.9); for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(147,236,242,${0.42 - i * 0.09})`; path(c, [m(1.6), 8.2 - i * 0.45, m(2.12), 7.95 - i * 0.45, m(2.64), 8.2 - i * 0.45, m(2.64), 8.05 - i * 0.45, m(2.12), 7.8 - i * 0.45, m(1.6), 8.05 - i * 0.45], true); c.fill(); } }
  for (const p of [r.WEDGE, turned(r.WEDGE)]) { shade(p); facets(c, p, p === r.WEDGE ? 0.4 : r.flip(0.4), 11.1, 0, 0, 0.75); }
  for (const p of [r.SLINGS, turned(r.SLINGS)]) { shade(p); facets(c, p, p === r.SLINGS ? 2.05 : r.flip(2.05), 14.15, 5, 0, 0.62); }
  // The geode: rough stone outside, dark and glittering inside.
  const G = r.GEODE, out = [...G, MID(1.5), 8.25, MID(1.55), 7.2, MID(1.25), 6.5, MID(0.7), 6.12, MID(0), 5.98, MID(-0.7), 6.12, MID(-1.25), 6.5, MID(-1.55), 7.2, MID(-1.5), 8.25];
  shade(out.slice(G.length)); c.fillStyle = "#4C4668"; path(c, out, true); c.fill();
  c.fillStyle = "#1A0B33"; path(c, G, true); c.fill(); c.strokeStyle = "#857DA8"; c.lineWidth = 0.06; path(c, out.slice(G.length)); c.stroke();

  // Walls: a bright edge on a dark one.
  const walls = (w: number, colour: string) => { c.strokeStyle = colour; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); for (const s of r.segs) if (s.k === r.WALL) { c.moveTo(s.ax, s.ay); c.lineTo(s.bx, s.by); } c.stroke(); };
  c.save(); c.translate(0.05, 0.09); walls(0.15, "rgba(3,1,16,.55)"); c.restore(); walls(0.14, ramps[3][1]); walls(0.055, ramps[3][3]);
  for (const x of r.LANES) { c.strokeStyle = ramps[6][0]; c.lineWidth = 0.22; c.beginPath(); c.moveTo(x, r.LANE_Y[0]); c.lineTo(x, r.LANE_Y[1]); c.stroke(); c.strokeStyle = ramps[6][2]; c.lineWidth = 0.1; c.stroke(); }
  for (const m of [(x: number) => x, r.flip]) { c.strokeStyle = ramps[2][1]; c.lineWidth = 0.2; c.beginPath(); c.moveTo(m(1.82), 12.85); c.lineTo(m(2.86), 14.9); c.stroke(); c.strokeStyle = ramps[2][2]; c.lineWidth = 0.07; c.stroke(); }
  for (const p of ARROWS) arrow(c, ...p, "rgba(0,0,0,.42)");
  for (const [x, y] of SEATS) { c.fillStyle = "rgba(0,0,0,.42)"; c.beginPath(); c.arc(x, y, 0.46, 0, 7); c.fill(); }
  c.restore();
}
function MID(k: number) { return r.MID + k; }

/** Rock at the bottom that swallows lost balls and carries the display. */
export function apron(c: C, up: number) {
  const y = r.H + 0.6 + up, p = [0.03, 16.25, 0.98, 16.55, 2.5, 17.25, 3.2, 17.5, r.flip(3.2), 17.5, r.flip(2.5), 17.25, r.flip(0.98), 16.55, r.flip(0.03), 16.25, r.flip(0.03), y - 0.1, 0.03, y - 0.1];
  c.fillStyle = mix(ramps[3][0], INK, 0.45); path(c, p, true); c.fill(); for (const m of [(x: number) => x, r.flip]) { c.fillStyle = mix(ramps[3][1], INK, 0.55); path(c, [m(0.03), 16.25, m(0.98), 16.55, m(0.7), 17.3, m(0.03), 17.5], true); c.fill(); c.fillStyle = mix(ramps[3][1], INK, 0.66); path(c, [m(0.98), 16.55, m(2.5), 17.25, m(0.7), 17.3], true); c.fill(); }
  c.strokeStyle = ramps[3][2]; c.lineWidth = 0.05; path(c, p.slice(0, 16)); c.stroke();
}

/** Glass tubes with the ball showing through. */
export function glass(c: C) {
  for (const q of r.rails) {
    const line = (w: number, colour: string, dx = 0, dy = 0) => { c.strokeStyle = colour; c.lineWidth = w; c.lineCap = "butt"; c.lineJoin = "round"; c.beginPath(); for (let i = 8; i < q.n; i += 3) c.lineTo(q.x[i] + dx, q.y[i] + dy); c.stroke(); };
    line(0.72, "rgba(3,1,16,.3)", 0.12, 0.2); line(0.72, "rgba(147,236,242,.16)");
    for (const side of [-1, 1]) { c.strokeStyle = side < 0 ? "rgba(231,254,255,.8)" : "rgba(47,182,198,.9)"; c.lineWidth = 0.065; c.beginPath(); for (let i = 8; i < q.n - 1; i += 2) { const a = atan2(q.y[i + 1] - q.y[i], q.x[i + 1] - q.x[i]) + (PI / 2) * side; c.lineTo(q.x[i] + cos(a) * 0.35, q.y[i] + sin(a) * 0.35); } c.stroke(); }
    c.fillStyle = "rgba(231,254,255,.7)"; for (let i = 30; i < q.n - 8; i += 34) { const a = atan2(q.y[i + 1] - q.y[i], q.x[i + 1] - q.x[i]); c.save(); c.translate(q.x[i], q.y[i]); c.rotate(a); c.fillRect(-0.035, -0.36, 0.07, 0.72); c.restore(); }
  }
}

export interface Set { px: number; ball: HTMLCanvasElement; shadow: HTMLCanvasElement; bumpers: HTMLCanvasElement[]; gems: HTMLCanvasElement[]; flipper: HTMLCanvasElement; glass: HTMLCanvasElement; glows: HTMLCanvasElement[]; heart: HTMLCanvasElement }
/** Flipper, seen lying flat with its pivot at (0.4, 0.4). */
export const FW = 2.6, FH = 0.8;
export function pictures(px: number): Set {
  const make = (w: number, h: number, f: (c: C) => void) => { const [e, c] = canvas(w * px, h * px); c.scale(px, px); f(c); return e; };
  const glows = ramps.map((q) => { const [e, c] = canvas(96, 96); c.drawImage(glowCanvas(96), 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = q[2]; c.fillRect(0, 0, 96, 96); return e; });
  return {
    px, glows,
    ball: make(0.6, 0.6, (c) => { const g = c.createRadialGradient(0.22, 0.19, 0.02, 0.3, 0.3, 0.28); g.addColorStop(0, "#FFFFFF"); g.addColorStop(0.35, "#DCE6F5"); g.addColorStop(0.75, "#7F8DB0"); g.addColorStop(1, "#343B5C"); c.fillStyle = g; c.beginPath(); c.arc(0.3, 0.3, r.R, 0, 7); c.fill(); c.strokeStyle = "rgba(147,236,242,.65)"; c.lineWidth = 0.035; c.beginPath(); c.arc(0.3, 0.3, r.R - 0.05, 0.5, 2.1); c.stroke(); }),
    shadow: make(0.7, 0.7, (c) => { const g = c.createRadialGradient(0.35, 0.35, 0.1, 0.35, 0.35, 0.35); g.addColorStop(0, "rgba(3,1,16,.65)"); g.addColorStop(1, "rgba(3,1,16,0)"); c.fillStyle = g; c.fillRect(0, 0, 0.7, 0.7); }),
    bumpers: [2, 2, 4].map((g) => make(1.5, 1.5, (c) => { c.fillStyle = "rgba(3,1,16,.5)"; c.beginPath(); c.arc(0.82, 0.88, 0.6, 0, 7); c.fill(); const o = Array.from({ length: 32 }, (_, i) => 0.75 + 0.6 * (i % 2 ? sin((floor2(i) * PI) / 8) : cos((floor2(i) * PI) / 8))); facets(c, o, 0.75, 0.75, g, 0.05, 1); c.fillStyle = mix(ramps[g][0], INK, 0.3); c.beginPath(); c.arc(0.75, 0.75, 0.42, 0, 7); c.fill(); c.strokeStyle = ramps[g][3]; c.lineWidth = 0.05; c.stroke(); drawGem(c, g, 0.75, 0.75, 0.34); })),
    gems: ramps.map((_, g) => make(1, 1, (c) => drawGem(c, g, 0.5, 0.5, 0.46))),
    heart: make(2.2, 2.2, (c) => {
      drawGem(c, 5, 1.1, 1.02, 0.34);
      for (const [x, y, a, l, g] of [[-0.95, 0.62, 1.15, 0.8, 3], [0.95, 0.62, -1.15, 0.8, 3], [-0.98, 0.1, 1.5, 0.62, 5], [0.98, 0.1, -1.5, 0.62, 5], [-0.75, -0.5, 2.25, 0.66, 3], [0.75, -0.5, -2.25, 0.66, 3], [-0.3, -0.78, 2.85, 0.55, 5], [0.3, -0.78, -2.85, 0.55, 5]]) { c.save(); c.translate(1.1 + x, 1.1 + y); c.rotate(a); const q = ramps[g], w = 0.16; c.fillStyle = q[1]; path(c, [-w, 0, -w * 0.2, 0, -w * 0.2, -l * 0.8, -w, -l * 0.7], true); c.fill(); c.fillStyle = q[0]; path(c, [-w * 0.2, 0, w, 0, w, -l * 0.7, -w * 0.2, -l * 0.8], true); c.fill(); c.fillStyle = q[2]; path(c, [-w, -l * 0.7, 0, -l, w, -l * 0.7, -w * 0.2, -l * 0.8], true); c.fill(); c.restore(); }
    }),
    flipper: make(FW, FH, (c) => {
      const F = r.FLIP, body = (k: number, colour: string) => { c.fillStyle = colour; const a = Math.asin((F.r0 - F.r1) / F.len); c.beginPath(); c.arc(0.4, 0.4, F.r0 * k, PI / 2 + a, -PI / 2 - a); c.arc(0.4 + F.len, 0.4, F.r1 * k, -PI / 2 - a, PI / 2 + a); c.closePath(); c.fill(); };
      body(1, ramps[4][0]); c.save(); c.translate(0, -0.015); body(0.82, ramps[4][1]); c.restore(); c.fillStyle = ramps[4][2]; path(c, [0.42, 0.2, 0.4 + F.len, 0.27, 0.4 + F.len, 0.36, 0.62, 0.36], true); c.fill(); c.fillStyle = ramps[4][3]; path(c, [0.75, 0.235, 1.3, 0.25, 1.2, 0.33, 0.8, 0.33], true); c.fill(); drawGem(c, 2, 0.4, 0.4, 0.19);
    }),
    glass: make(10, 14, glass),
  };
}
const floor2 = (i: number) => Math.floor(i / 2);

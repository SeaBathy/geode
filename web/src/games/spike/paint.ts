// Pictures of wheels, shards and the cave, drawn once and copied.
import { mix, ramps } from "../../art";
import type { Wheel } from "./rules";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const dice = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return ((seed >>> 8) & 0xffff) / 65536; };
const sheet = (px: number, py = px): [HTMLCanvasElement, C] => { const e = document.createElement("canvas"); e.width = Math.max(2, Math.ceil(px)); e.height = Math.max(2, Math.ceil(py)); return [e, e.getContext("2d")!]; };

/** A slice of geode with a radius of 1 in a square of 2.2: rough rock outside, bands of agate, crystals towards the hollow. */
export function wheelSprite(w: Wheel, hue: number, boss: boolean, px: number) {
  const [e, c] = sheet(px), q = ramps[w.gold ? 4 : hue], r = dice(w.look), k = px / 2.2; c.translate(px / 2, px / 2); c.scale(k, k);
  if (w.gold) {
    // A cut disc of citrine.
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU, b = ((i + 1) / 24) * TAU, lit = 0.5 + 0.5 * Math.cos((a + b) / 2 + 2.2);
      for (const [from, to, d] of [[1, 0.74, 0], [0.74, 0.4, 0.2], [0.4, 0, -0.1]]) {
        c.fillStyle = c.strokeStyle = mix(mix(q[1], q[0], 0.25), q[3], Math.min(1, Math.max(0, lit + d + (i % 2 ? 0.1 : -0.1)))); c.lineWidth = 0.008;
        c.beginPath(); for (const [t, m] of [[a, from], [b, from], [b, to], [a, to]]) c.lineTo(Math.cos(t) * m, Math.sin(t) * m); c.closePath(); c.fill(); c.stroke();
      }
    }
    c.strokeStyle = q[0]; c.lineWidth = 0.04; c.beginPath(); c.arc(0, 0, 0.98, 0, TAU); c.stroke(); return e;
  }
  const f1 = 3 + Math.floor(r() * 3), f2 = 5 + Math.floor(r() * 4), p1 = r() * 6, p2 = r() * 6, rock = mix("#5A4D4A", q[0], 0.35);
  const blob = (rad: number, rough: number, t: string, n = 72) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, m = rad * (1 + rough * (Math.sin(a * f1 + p1) * 0.6 + Math.sin(a * f2 + p2) * 0.4)); c.lineTo(Math.cos(a) * m, Math.sin(a) * m); } c.closePath(); c.fillStyle = t; c.fill(); };
  blob(1, 0.018, mix(rock, "#000000", 0.35), 34); blob(0.965, 0.02, rock, 34);
  for (let i = 0; i < 46; i++) { const a = r() * TAU, m = 0.91 + r() * 0.05; c.fillStyle = r() < 0.5 ? mix(rock, "#ffffff", 0.16) : mix(rock, "#000000", 0.25); c.beginPath(); c.arc(Math.cos(a) * m, Math.sin(a) * m, 0.008 + r() * 0.012, 0, TAU); c.fill(); }
  let rad = 0.89;
  for (const t of [q[3], q[0], q[1], q[2], q[1], mix(q[1], q[0], 0.5), q[2], q[3], q[2]]) { blob(rad, 0.022, t); rad -= t === q[3] ? 0.016 : 0.03 + r() * 0.045; if (rad < 0.56) break; }
  blob(rad, 0.02, mix(q[1], q[0], 0.7));
  // Crystals growing inwards, in two rows.
  for (const [n, from, long, dark] of [[17, rad + 0.01, 0.2, 0.35], [23, rad + 0.02, 0.13, 0]]) for (let i = 0; i < n; i++) {
    const a = ((i + r() * 0.5) / n) * TAU, l = from - long * (0.7 + r() * 0.6), h = (TAU / n) * 0.62, lit = 0.5 + 0.5 * Math.cos(a + 2.2), g = (x: number, y: number) => c.lineTo(Math.cos(x) * y, Math.sin(x) * y);
    c.fillStyle = mix(mix(q[1], q[2], lit), q[0], dark); c.beginPath(); g(a - h, from); g(a, from); g(a, l); c.fill();
    c.fillStyle = mix(mix(q[0], q[1], lit * 0.8 + 0.1), q[0], dark); c.beginPath(); g(a + h, from); g(a, from); g(a, l); c.fill();
    c.strokeStyle = q[3]; c.globalAlpha = 0.5 * (1 - dark); c.lineWidth = 0.008; c.beginPath(); g(a, from - 0.03); g(a, l); c.stroke(); c.globalAlpha = 1;
  }
  c.beginPath(); c.arc(0, 0, 0.31, 0, TAU); c.fillStyle = mix(q[0], "#000000", boss ? 0.55 : 0.4); c.fill(); c.lineWidth = 0.02; c.strokeStyle = mix(q[0], q[2], 0.6); c.stroke();
  return e;
}

/** A splinter 1 wide and 4 long, point up. */
export function shardSprite(g: number | "rock", px: number) {
  const [e, c] = sheet(px, px * 4), q = g === "rock" ? ["#241E22", "#6B5D60", "#A2928F", "#D9CCC6"] : ramps[g]; c.scale(px, px);
  const f = (t: string, ...p: number[]) => { c.fillStyle = c.strokeStyle = t; c.lineWidth = 0.02; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); c.stroke(); };
  f(q[0], 0.5, 0.02, 0.98, 1.5, 0.82, 3.1, 0.5, 3.98, 0.18, 3.1, 0.02, 1.5);
  f(q[2], 0.48, 0.16, 0.1, 1.5, 0.24, 3.05, 0.44, 3.3, 0.44, 1.5); f(q[3], 0.48, 0.16, 0.1, 1.5, 0.44, 1.7);
  f(q[1], 0.52, 0.16, 0.9, 1.5, 0.76, 3.05, 0.52, 3.3); f(mix(q[1], q[2], 0.5), 0.52, 0.16, 0.9, 1.5, 0.52, 1.7); f(mix(q[1], q[0], 0.4), 0.26, 3.1, 0.5, 3.3, 0.74, 3.1, 0.5, 3.86);
  return e;
}

/** Crystals in the dark for the lower left corner. */
export function cornerSprite(hue: number, back: string, px: number, light: boolean) {
  const [e, c] = sheet(px), r = dice(77 + hue), q = ramps[hue]; c.scale(px, px);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
    const x = 0.12 + i * 0.16 + r() * 0.05, h = (x < 0.2 ? 0.42 : 0.68 - x * 0.55) * (1 - row * 0.16) * (0.65 + r() * 0.6), w = 0.05 + r() * 0.045, lean = (r() - 0.3) * 0.22, t = (light ? 0.2 : 0.1) + row * 0.09;
    if (h < 0.06) continue;
    const f = (tint: string, ...p: number[]) => { c.fillStyle = tint; c.beginPath(); for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]); c.fill(); }, m = x + lean * 0.8;
    f(mix(back, q[light ? 1 : 2], t), x - w, 1, m - w, 1 - h * 0.8, x + lean, 1 - h, m, 1 - h * 0.76, x, 1); f(mix(back, q[1], t * 0.8), x, 1, m, 1 - h * 0.76, x + lean, 1 - h, m + w, 1 - h * 0.8, x + w, 1);
  }
  return e;
}
export function haloSprite(colour: string) { const [e, c] = sheet(128), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, colour + Math.round(255 * (1 - i / 8) ** 2).toString(16).padStart(2, "0")); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return e; }

/** A broken line from the rim to the hub with one fork: angle and radius in turn. */
export function crack(seed: number) {
  const r = dice(Math.floor(seed * 1e5) + 5), l: number[] = []; let m = 0.97, a = 0;
  while (m > 0.34) { l.push(a, m); m -= 0.07 + r() * 0.09; a += (r() - 0.5) * 0.2; }
  const fork = [l[4], l[5]], side = r() < 0.5 ? -1 : 1; for (let i = 2; i < 8; i += 2) fork.push(fork[i - 2] + side * (0.08 + r() * 0.1), fork[i - 1] - 0.03 - r() * 0.07);
  return [l, fork];
}

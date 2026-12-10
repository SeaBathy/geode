// Everything in Lantern Break that is drawn once and copied: bricks, gifts, lights and the cave behind them.
import { canvas, drawGem, glowCanvas, mix, ramps } from "../../art";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
export interface Sprite { e: HTMLCanvasElement; w: number; h: number }
const { abs, cos, PI, sin } = Math;
const poly = (c: C, colour: string, ...p: number[]) => { c.fillStyle = colour; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const NIGHT = "#070912";

/** A cut stone seen from above, w by h around the middle. light 0 is how it lies in the dark, 1 with the lantern beside it. */
function cut(c: C, w: number, h: number, g: number, light: number) {
  const q = ramps[g], tone = (a: string, k: number) => (light ? mix(a, q[3], k) : mix(a, NIGHT, 0.3 - k * 0.3)), x = w / 2, y = h / 2, b = 0.1;
  c.save(); c.beginPath(); c.roundRect(-x, -y, w, h, 0.09); c.clip();
  poly(c, tone(q[0], light ? 0.12 : 0), -x, -y, x, -y, x, y, -x, y);
  poly(c, tone(q[2], light ? 0.5 : 0.3), -x, -y, x, -y, x - b, -y + b, -x + b, -y + b); poly(c, tone(mix(q[1], q[2], 0.5), light ? 0.25 : 0.1), -x, -y, -x + b, -y + b, -x + b, y - b, -x, y);
  poly(c, tone(mix(q[0], q[1], 0.45), 0), x, -y, x, y, x - b, y - b, x - b, -y + b);
  const l = -x + b, t = -y + b, e = x - b, d = y - b, m = w * 0.16;
  poly(c, tone(q[1], light ? 0.15 : 0), l, t, e, t, e, d, l, d);
  poly(c, tone(mix(q[1], q[2], 0.55), light ? 0.35 : 0.12), l, t, -m, t, -m * 1.6, 0, l, d); poly(c, tone(mix(q[1], q[0], 0.3), light ? 0.1 : 0), e, t, m, t, m * 1.6, 0, e, d);
  poly(c, tone(mix(q[1], q[2], light ? 0.9 : 0.3), light ? 0.4 : 0.1), -m, t, m * 0.4, t, -m * 0.2, 0, -m * 1.6, 0);
  c.restore();
}
/** Rough rock: cannot be broken by the ball. */
function rock(c: C, w: number, h: number, seed: number, light: number) {
  const x = w / 2, y = h / 2, k = (v: number) => mix(mix("#232838", "#8B93A8", v), "#DCE6F5", light * 0.35);
  c.save(); c.beginPath(); c.roundRect(-x, -y, w, h, 0.06); c.clip(); poly(c, k(0.28), -x, -y, x, -y, x, y, -x, y);
  const a = -x + w * (0.3 + (seed % 3) * 0.12), b = -y + h * (0.4 + (seed % 2) * 0.2);
  poly(c, k(0.55), -x, -y, x * 0.6, -y, a, b); poly(c, k(0.42), -x, -y, a, b, -x, y); poly(c, k(0.2), x, y, a, b, x, -y); poly(c, k(0.1), -x, y, a, b, x, y);
  c.strokeStyle = k(0.62); c.lineWidth = 0.03; c.strokeRect(-x + 0.015, -y + 0.015, w - 0.03, h - 0.03); c.restore();
}
/** The sign on a special brick, about 0.4 high. */
function sign(c: C, k: number, light: number) {
  c.lineCap = c.lineJoin = "round"; c.lineWidth = 0.055;
  if (k === r.BOMB) { const glow = mix(ramps[4][1], "#FFFFFF", light * 0.5); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4; poly(c, i % 2 ? ramps[2][2] : glow, cos(a) * 0.19, sin(a) * 0.19, cos(a + 0.5) * 0.075, sin(a + 0.5) * 0.075, 0, 0, cos(a - 0.5) * 0.075, sin(a - 0.5) * 0.075); } c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, 0.055, 0, 7); c.fill(); }
  if (k === r.GIFT) { c.fillStyle = "#fff"; for (const x of [-0.12, 0.12]) { c.beginPath(); c.arc(x, 0, 0.085, 0, 7); c.fill(); } c.strokeStyle = "#fff"; c.lineWidth = 0.04; c.beginPath(); c.roundRect(-0.27, -0.15, 0.54, 0.3, 0.15); c.stroke(); }
  if (k === r.PRISM) { poly(c, "#fff", 0, -0.17, 0.2, 0.15, -0.2, 0.15); poly(c, ramps[6][1], 0, -0.06, 0.1, 0.1, -0.1, 0.1); }
  if (k === r.KEY) { c.strokeStyle = "#4A2703"; c.lineWidth = 0.07; c.beginPath(); c.arc(-0.14, 0, 0.1, 0, 7); c.moveTo(-0.04, 0); c.lineTo(0.25, 0); c.lineTo(0.25, 0.11); c.moveTo(0.13, 0); c.lineTo(0.13, 0.09); c.stroke(); }
  if (k === r.SPIKE) { poly(c, "#12091C", -0.2, -0.14, 0.2, -0.14, 0, 0.2); poly(c, "#fff", -0.09, -0.09, 0.09, -0.09, 0, 0.09); }
  if (k === r.GEM) drawGem(c, 7, 0, 0, 0.2);
}
const COLOURS = [6, 1, 4, 2, 1, 0, 3];
/** A falling gift with its sign. */
function gift(c: C, k: number) {
  if (k === r.THORN) { poly(c, ramps[3][2], -0.36, -0.42, 0.36, -0.42, 0, 0.52); poly(c, "#1B0D2B", -0.27, -0.36, 0.27, -0.36, 0, 0.36); poly(c, ramps[3][1], -0.2, -0.36, 0, -0.36, 0, 0.3); return; }
  const g = COLOURS[k], q = ramps[g]; c.fillStyle = q[3]; c.beginPath(); c.arc(0, 0, 0.47, 0, 7); c.fill(); c.fillStyle = mix(q[0], q[1], 0.35); c.beginPath(); c.arc(0, 0, 0.41, 0, 7); c.fill(); c.fillStyle = mix(q[0], q[1], 0.75); c.beginPath(); c.arc(0, 0, 0.41, 2.4, 5.5); c.fill();
  c.fillStyle = c.strokeStyle = "#fff"; c.lineWidth = 0.075; c.lineCap = c.lineJoin = "round"; const dot = (x: number, y: number, s: number) => { c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); }, line = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  if (k === r.MULTI) { dot(0, -0.15, 0.1); dot(-0.16, 0.12, 0.1); dot(0.16, 0.12, 0.1); }
  if (k === r.WIDE) { line(-0.25, 0, 0.25, 0); line(-0.15, -0.11, -0.26, 0, -0.15, 0.11); line(0.15, -0.11, 0.26, 0, 0.15, 0.11); }
  if (k === r.FIRE) { c.beginPath(); c.moveTo(0.02, -0.29); c.bezierCurveTo(0.08, -0.12, 0.24, -0.06, 0.2, 0.1); c.bezierCurveTo(0.16, 0.28, -0.16, 0.28, -0.2, 0.1); c.bezierCurveTo(-0.22, -0.02, -0.1, -0.04, -0.1, -0.14); c.bezierCurveTo(-0.02, -0.1, 0.04, -0.18, 0.02, -0.29); c.fill(); }
  if (k === r.LASER) { line(-0.14, 0.18, -0.14, -0.02); line(0.14, 0.18, 0.14, -0.02); dot(-0.14, -0.2, 0.05); dot(0.14, -0.2, 0.05); }
  if (k === r.CATCH) { c.lineWidth = 0.1; c.beginPath(); c.moveTo(-0.17, -0.18); c.lineTo(-0.17, 0.02); c.arc(0, 0.02, 0.17, PI, 0, true); c.lineTo(0.17, -0.18); c.stroke(); }
  if (k === r.SHIELD) { line(-0.24, 0.16, 0.24, 0.16); dot(0, -0.16, 0.085); line(-0.09, 0.0, 0, -0.02, 0.09, 0.0); }
}

export class Art {
  private kept = new Map<string, Sprite>();
  /** px: canvas pixels for one world unit. */
  constructor(private px: number) {}
  private make(key: string, w: number, h: number, paint: (c: C) => void): Sprite {
    let s = this.kept.get(key); if (s) return s;
    const [e, c] = canvas(w * this.px, h * this.px); c.scale(this.px, this.px); c.translate(w / 2, h / 2); paint(c); this.kept.set(key, (s = { e, w, h })); return s;
  }
  brick(b: r.Brick, light: number) {
    const worn = b.max - b.hp, seed = (Math.round(b.x * 7 + b.y * 13) & 7) % 6, key = `b${b.k} ${b.g} ${b.w.toFixed(2)} ${b.h.toFixed(2)} ${b.max} ${worn} ${b.k === r.STONE ? seed : 0} ${light}`;
    return this.make(key, b.w + 0.1, b.h + 0.1, (c) => {
      const { w, h } = b;
      if (b.k === r.STONE) return rock(c, w, h, seed, light);
      if (b.k === r.GATE) { rock(c, w, h, 1, light); c.strokeStyle = mix(ramps[4][1], "#ffffff", light * 0.5); c.lineWidth = 0.09; c.beginPath(); for (let x = -w / 2 + 0.2; x < w / 2; x += 0.24) { c.moveTo(x, -h / 2 + 0.07); c.lineTo(x, h / 2 - 0.07); } c.stroke(); return; }
      if (b.k === r.BUMPER) { const q = ramps[b.g]; c.fillStyle = mix(q[0], NIGHT, 0.35); c.beginPath(); c.arc(0, 0, w / 2, 0, 7); c.fill(); c.strokeStyle = light ? q[3] : q[2]; c.lineWidth = 0.08; c.beginPath(); c.arc(0, 0, w / 2 - 0.05, 0, 7); c.stroke(); drawGem(c, b.g, 0, 0, w * 0.33); if (light) { c.globalAlpha = 0.35; c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, w / 2, 0, 7); c.fill(); } return; }
      if (b.k === r.CORE) { const n = 14; c.save(); c.scale(w / 2, h / 2); for (let i = 0; i < n; i++) { const a = (i * 2 * PI) / n, e = ((i + 1) * 2 * PI) / n, v = 0.45 - sin((a + e) / 2) * 0.5; const t = mix(ramps[b.g][0], ramps[b.g][2], v + light * 0.25); poly(c, t, cos(a), sin(a), cos(e), sin(e), 0, 0); } c.restore(); drawGem(c, b.g, 0, 0, h * 0.4); if (light) { c.globalAlpha = 0.3; c.fillStyle = "#fff"; c.beginPath(); c.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); c.fill(); } return; }
      const dark = b.k === r.BOMB || b.k === r.SPIKE;
      if (b.k === r.GHOST) { c.globalAlpha = 0.75; cut(c, w, h, 7, light); c.globalAlpha = 1; c.setLineDash([0.12, 0.08]); c.strokeStyle = "#fff"; c.lineWidth = 0.045; c.beginPath(); c.roundRect(-w / 2 + 0.03, -h / 2 + 0.03, w - 0.06, h - 0.06, 0.08); c.stroke(); c.setLineDash([]); }
      else cut(c, w, h, b.k === r.KEY ? 4 : b.g, light);
      if (dark) { c.fillStyle = light ? "#4A3A55" : "#1A1422"; c.beginPath(); c.roundRect(-w / 2 + 0.06, -h / 2 + 0.06, w - 0.12, h - 0.12, 0.06); c.fill(); }
      // Tough ones wear a setting: one band for every hit more. It breaks off as they crack.
      for (let i = 0; i < b.hp - 1; i++) { c.strokeStyle = i ? ramps[7][1] : mix(ramps[4][2], "#ffffff", light * 0.5); c.lineWidth = 0.05; const o = 0.035 + i * 0.085; c.beginPath(); c.roundRect(-w / 2 + o, -h / 2 + o, w - 2 * o, h - 2 * o, 0.07); c.stroke(); }
      if (worn > 0) { c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 0.03; c.beginPath(); for (let i = 0; i < worn + 1; i++) { const x = (i - 0.5) * w * 0.35, u = i % 2 ? 1 : -1; c.moveTo(x - 0.1, (-h / 2) * u); c.lineTo(x + 0.04, -h * 0.12 * u); c.lineTo(x - 0.05, h * 0.06 * u); c.lineTo(x + 0.1, h * 0.28 * u); } c.stroke(); }
      const z = Math.min(1.15, h / 0.46); c.scale(z, z); sign(c, b.k, light);
    });
  }
  gift(k: number) { return this.make(`g${k}`, 1.1, 1.1, (c) => gift(c, k)); }
  hueOf = (k: number) => COLOURS[k];
  glow(g: number) { return this.make(`l${g}`, 2, 2, (c) => { const e = glowCanvas(128), [f, d] = canvas(128, 128); d.drawImage(e, 0, 0); d.globalCompositeOperation = "source-in"; d.fillStyle = ramps[g][2]; d.fillRect(0, 0, 128, 128); c.drawImage(f, -1, -1, 2, 2); }); }
}

/** The cave: crystals on all sides, once in the dark and once lit, so the lantern can show what it passes. */
export function cave(w: number, h: number, px: number, hue: number, roof: number, lit: boolean) {
  const [e, c] = canvas(w * px, h * px), pal = r.HUES[hue % 8], q = ramps[pal[0]], base = mix(q[0], NIGHT, lit ? 0.45 : 0.74); c.scale(px, px);
  const down = c.createLinearGradient(0, 0, 0, h); down.addColorStop(0, base); down.addColorStop(0.6, mix(base, NIGHT, 0.45)); down.addColorStop(1, mix(base, NIGHT, 0.8)); c.fillStyle = down; c.fillRect(0, 0, w, h);
  const s = { seed: 77 + hue * 991 }, f = (a: number, b: number) => a + (b - a) * r.luck(s);
  const shard = (x: number, y: number, a: number, len: number, wide: number, g: number, far: number) => {
    const p = ramps[g], k = (v: string) => mix(v, base, lit ? 0.3 + far * 0.4 : 0.72 + far * 0.18); c.save(); c.translate(x, y); c.rotate(a);
    poly(c, k(p[1]), -wide, 0, -wide * 0.2, 0, -wide * 0.2, -len * 0.82, -wide, -len * 0.74); poly(c, k(mix(p[0], p[1], 0.4)), -wide * 0.2, 0, wide, 0, wide, -len * 0.7, -wide * 0.2, -len * 0.82); poly(c, k(p[2]), -wide, -len * 0.74, -wide * 0.2, -len * 0.82, 0, -len); poly(c, k(p[1]), -wide * 0.2, -len * 0.82, wide, -len * 0.7, 0, -len); c.restore();
  };
  for (const far of [1, 0.5, 0]) {
    for (let i = 0; i < 9; i++) { const y = f(0, h), side = i % 2; shard(side ? w + 0.1 : -0.1, y, (side ? -1 : 1) * f(0.9, 1.9), f(1.2, 3.4) * (1 - far * 0.2), f(0.18, 0.42), pal[i % 3], far); }
    for (let i = 0; i < 8; i++) { const x = f(0, w); shard(x, h + 0.1, (x - w / 2) * 0.06 + f(-0.25, 0.25), f(1, 3.1) * (0.6 + abs(x / w - 0.5)), f(0.2, 0.45), pal[(i + 1) % 3], far); }
    for (let i = 0; i < 9; i++) shard(f(0, w), -0.1, PI + f(-0.3, 0.3), roof * 0.5 + f(0.4, 1.5), f(0.16, 0.36), pal[i % 3], far);
  }
  return e;
}

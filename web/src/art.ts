// Tiles and gems drawn with Canvas 2D. A port of the Android app's art, so both look the same.
import { Core } from "./core";

// ---- colours --------------------------------------------------------------------------------

export interface Scheme { top: string; bottom: string; panel: string; line: string; text: string; soft: string; accent: string; onAccent: string; shade: string; light?: boolean }
const scheme = (top: string, bottom: string, panel: string, line: string, text: string, soft: string, accent: string, onAccent: string, shade: string, light = false): Scheme => ({ top, bottom, panel, line, text, soft, accent, onAccent, shade, light });
const schemes: Record<string, Scheme> = {
  PINE: scheme("#1B3B35", "#102622", "#1F433C", "#315B52", "#F1EFE6", "#A9C0B8", "#E3C27A", "#2A2310", "#0A1B18"),
  DUSK: scheme("#383350", "#211E33", "#403B5A", "#5A5477", "#F2EFF6", "#B9B3CC", "#E5B8A0", "#33201A", "#161325"),
  SLATE: scheme("#33414E", "#1F2931", "#3A4956", "#536473", "#EFF2F4", "#AFBDC8", "#9CC7DD", "#14252F", "#131B21"),
  CLAY: scheme("#553C33", "#33241F", "#5E443A", "#7C5E52", "#F7EFE8", "#D0B7AA", "#E9C08A", "#35230F", "#221612"),
  INK: scheme("#000000", "#000000", "#17191B", "#303438", "#E4E4E0", "#9A9E9F", "#D6B878", "#262010", "#000000"),
  PAPER: scheme("#D9DCD3", "#C6CBC1", "#E9EBE4", "#B2B9AD", "#24302C", "#4F5C56", "#2F6657", "#F6F7F2", "#4C5A54", true),
};
export const schemeOf = (b: string, night: boolean) => schemes[b === "AUTO" ? (night ? "PINE" : "PAPER") : b] ?? schemes.PINE;

type Ramp = [deep: string, base: string, bright: string, glint: string];
export const SAPPHIRE = 0, EMERALD = 1, RUBY = 2, AMETHYST = 3, CITRINE = 4, ROSE = 5, AQUAMARINE = 6, DIAMOND = 7;
export const ramps: Ramp[] = [
  ["#0F2F7A", "#2C6BD6", "#7FB4FF", "#E2F0FF"], ["#06503A", "#16A06D", "#6FE3B2", "#E0FFF2"], ["#6E0F26", "#D02C4B", "#FF8296", "#FFE6EA"], ["#3F1C7A", "#8A4FD6", "#C79BFF", "#F4E9FF"],
  ["#8A4A06", "#EBA21F", "#FFD779", "#FFF7DE"], ["#8C3560", "#E787AE", "#FFC2D9", "#FFF1F7"], ["#0B5F6E", "#2FB6C6", "#93ECF2", "#E7FEFF"], ["#6E8CA8", "#BFD9EC", "#EAF7FF", "#FFFFFF"],
];

/** Red, green and blue of "#rrggbb" or the short "#rgb". */
const rgb = (h: string) => (h.length === 4 ? [1, 2, 3].map((i) => parseInt(h[i] + h[i], 16)) : [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
export const mix = (a: string, b: string, t: number) => { const k = Math.min(1, Math.max(0, t)), p = rgb(a), q = rgb(b); return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
const alpha = (h: string, a: number) => `rgba(${rgb(h).join(",")},${a})`;
const shade = (r: Ramp, v: number) => (v < 0.45 ? mix(r[0], r[1], v / 0.45) : v < 0.8 ? mix(r[1], r[2], (v - 0.45) / 0.35) : mix(r[2], r[3], (v - 0.8) / 0.2));

interface Stone { face: string; edge: string; side: string; back: string; deep: string; ink: string; red: string; green: string; blue: string }
export function stoneOf(material: string, strong: boolean): Stone {
  const dark = material === "ONYX";
  const [face, edge, side, back, deep] = ({
    IVORY: ["#F8F3E6", "#FFFEFA", "#DCD2B9", "#4E8A6E", "#2F5F4A"], PORCELAIN: ["#F5F8FA", "#FFFFFF", "#CCD6DE", "#5580AE", "#355A82"], JADE: ["#DDEDDF", "#F5FCF4", "#B0CDB6", "#3F7F63", "#275743"],
    ROSE: ["#F8E9E6", "#FFF9F7", "#DFC3BE", "#B06A78", "#7E4552"], AMBER: ["#F7E3B6", "#FFF6DC", "#DDBD7D", "#A86A2C", "#74461A"], ONYX: ["#343A43", "#596270", "#242930", "#8C7A4E", "#5E5132"],
  } as Record<string, string[]>)[material];
  return {
    face, edge, side, back, deep, ink: dark ? "#E9E6DC" : "#23304F",
    // The strong set is Okabe-Ito, chosen to stay apart for every common kind of colour blindness.
    red: strong ? (dark ? "#FF9A4D" : "#C85200") : dark ? "#FF7F7C" : "#BF2A35",
    green: strong ? (dark ? "#F0E442" : "#1B1B1B") : dark ? "#74D3A0" : "#1D7A4F",
    blue: strong ? (dark ? "#6FC3F2" : "#0072B2") : dark ? "#8DB7FF" : "#27509B",
  };
}

// ---- gems -----------------------------------------------------------------------------------

type C = CanvasRenderingContext2D;
type P = [number, number];
export function canvas(w: number, h: number): [HTMLCanvasElement, C] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext("2d")!];
}
const trace = (c: C, pts: P[]) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
/** Filled and hairlined in one colour, which closes the gaps antialiasing leaves between facets. */
function poly(c: C, colour: string, ...pts: P[]) { trace(c, pts); c.fillStyle = c.strokeStyle = colour; c.lineWidth = 0.012; c.lineJoin = "round"; c.fill(); c.stroke(); }
const ring = (n: number, rx: number, ry: number, turn = 0): P[] => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * (i + turn)) / n - Math.PI / 2; return [rx * Math.cos(a), ry * Math.sin(a)]; });
const outlines: P[][] = [
  ring(10, 0.94, 0.94),
  [[0.36, -0.96], [0.68, -0.66], [0.68, 0.66], [0.36, 0.96], [-0.36, 0.96], [-0.68, 0.66], [-0.68, -0.66], [-0.36, -0.96]],
  ring(12, 0.78, 0.98, 0.5),
  [[0, -1], [0.34, -0.5], [0.64, -0.02], [0.72, 0.38], [0.52, 0.76], [0.2, 0.95], [-0.2, 0.95], [-0.52, 0.76], [-0.72, 0.38], [-0.64, -0.02], [-0.34, -0.5]],
  ring(6, 0.96, 0.96),
  [[0, -0.52], [0.26, -0.83], [0.62, -0.86], [0.92, -0.56], [0.92, -0.14], [0.58, 0.38], [0, 0.92], [-0.58, 0.38], [-0.92, -0.14], [-0.92, -0.56], [-0.62, -0.86], [-0.26, -0.83]],
  [[0, -1], [0.38, -0.62], [0.58, 0], [0.38, 0.62], [0, 1], [-0.38, 0.62], [-0.58, 0], [-0.38, -0.62]],
];
/** Brightness of a facet from the way it faces; the light is at the upper left. */
const lit = (x: number, y: number, i: number, steep: number) => Math.min(0.97, Math.max(0.04, 0.46 + ((-x * 0.55 - y * 0.83) / Math.max(0.001, Math.hypot(x, y))) * steep + (i % 2 ? -0.075 : 0.075)));

function gloss(c: C, t: P[], r: Ramp) {
  const g = c.createLinearGradient(-0.5, -0.6, 0.35, 0.4);
  g.addColorStop(0, alpha(r[3], 0.85)); g.addColorStop(0.42, alpha(r[3], 0.3)); g.addColorStop(0.75, alpha(r[3], 0));
  trace(c, t); c.fillStyle = g; c.fill();
}
function edge(c: C, o: P[], r: Ramp) {
  const g = c.createLinearGradient(-0.6, -0.8, 0.6, 0.9);
  g.addColorStop(0, alpha(r[3], 0.9)); g.addColorStop(1, alpha(r[0], 0.75));
  trace(c, o); c.strokeStyle = g; c.lineWidth = 0.045; c.stroke();
}

/** Gems already drawn, by kind and size: a gem is some forty shapes, far too many to draw anew for every gem in every frame. */
const cut = new Map<number, HTMLCanvasElement>(), GROW = Math.log(1.1), ROOM = 1.12;
export function drawGem(c: C, gem: number, cx: number, cy: number, radius: number) {
  if (!(radius > 0)) return;
  const m = c.getTransform(), px = radius * Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)); if (px < 0.4) return;
  if (px > 320) { facets(c, gem, cx, cy, radius); return; }
  // Sizes go up in tenths, and the next one up is shrunk to fit: a gem that swells and shrinks needs only a few pictures.
  const step = Math.max(0, Math.ceil(Math.log(px) / GROW)), key = step * 16 + gem; let e = cut.get(key);
  if (!e) { if (cut.size > 200) cut.clear(); const R = Math.exp(step * GROW), side = Math.ceil(R * ROOM * 2); let g: C; [e, g] = canvas(side, side); facets(g, gem, side / 2, side / 2, side / 2 / ROOM); cut.set(key, e); }
  const r = radius * ROOM; c.drawImage(e, cx - r, cy - r, r * 2, r * 2);
}
function facets(c: C, gem: number, cx: number, cy: number, radius: number) {
  const r = ramps[gem];
  c.save(); c.translate(cx, cy); c.scale(radius, radius);
  if (gem === DIAMOND) {
    const t: P[] = [[-0.56, -0.72], [-0.2, -0.72], [0.2, -0.72], [0.56, -0.72]], m: P[] = [[-0.98, -0.22], [-0.46, -0.22], [0, -0.22], [0.46, -0.22], [0.98, -0.22]], tip: P = [0, 0.92];
    const f = (v: number, ...q: P[]) => poly(c, shade(r, v), ...q);
    f(0.8, t[0], m[0], m[1]); f(0.98, t[0], t[1], m[1]); f(0.62, t[1], m[1], m[2]); f(0.9, t[1], t[2], m[2]); f(0.52, t[2], m[2], m[3]); f(0.7, t[2], t[3], m[3]); f(0.44, t[3], m[3], m[4]);
    f(0.66, m[0], m[1], tip); f(0.95, m[1], m[2], tip); f(0.48, m[2], m[3], tip); f(0.26, m[3], m[4], tip);
    edge(c, [t[0], t[3], m[4], tip, m[0]], r);
  } else if (gem === EMERALD) {
    const o = outlines[gem], n = o.length;
    const rings = [1, 0.78, 0.55].map((k) => o.map(([x, y]): P => [x * k, y * (k + (1 - k) * 0.22)]));
    for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = rings[s], b = rings[s + 1]; poly(c, shade(r, lit(a[i][0] + a[j][0], a[i][1] + a[j][1], i, 0.36) + s * 0.06), a[i], a[j], b[j], b[i]); }
    const t = rings[2];
    poly(c, shade(r, 0.5), ...t); poly(c, shade(r, 0.66), t[7], t[0], t[1], [0, 0.05], t[6]);
    gloss(c, t, r); edge(c, o, r);
  } else {
    const o = outlines[gem], n = o.length, ctr: P = [0, gem === ROSE ? -0.08 : gem === AMETHYST ? 0.2 : 0];
    const mid = o.map((q, i): P => [(q[0] + o[(i + 1) % n][0]) / 2, (q[1] + o[(i + 1) % n][1]) / 2]);
    const t = mid.map((q): P => [ctr[0] + (q[0] - ctr[0]) * 0.6, ctr[1] + (q[1] - ctr[1]) * 0.6]);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      poly(c, shade(r, lit(mid[i][0] - ctr[0], mid[i][1] - ctr[1], i, 0.4)), o[i], o[j], t[i]);
      poly(c, shade(r, lit(o[j][0] - ctr[0], o[j][1] - ctr[1], i + 1, 0.34) + 0.07), t[i], o[j], t[j]);
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; poly(c, shade(r, (i % 2 ? 0.5 : 0.68) - (lit(o[j][0] - ctr[0], o[j][1] - ctr[1], 0, 0.3) - 0.46) * 0.3), ctr, t[i], t[j]); }
    gloss(c, t, r); edge(c, o, r);
  }
  c.restore();
}

export function gemCanvas(gem: number, px: number) { const [e, c] = canvas(px, px); drawGem(c, gem, px / 2, px / 2, px * 0.46); return e; }

/** A splinter of crystal: a long irregular kite with a raised ridge. */
export function shardCanvas(r: Ramp, px: number, rnd: () => number) {
  const [e, c] = canvas(px, px);
  c.translate(px / 2, px / 2); c.scale(px * 0.46, px * 0.46);
  const w = 0.26 + rnd() * 0.3;
  const o: P[] = [[rnd() * 0.2 - 0.1, -0.98], [w, -0.35 + rnd() * 0.3], [w * 0.7, 0.5], [rnd() * 0.3 - 0.15, 0.96], [-w * 0.9, 0.3 - rnd() * 0.4]];
  const ridge: P = [w * (rnd() * 0.5 - 0.35), -0.2 + rnd() * 0.35];
  [0.72, 0.42, 0.3, 0.62, 0.93].forEach((v, i) => poly(c, shade(r, v + rnd() * 0.06), o[i], o[(i + 1) % 5], ridge));
  edge(c, o, r);
  return e;
}
export function chipRamp(material: string): Ramp { const s = stoneOf(material, false); return [s.side, s.face, s.edge, s.edge]; }

export function glowCanvas(px: number) {
  const [e, c] = canvas(px, px), h = px / 2, g = c.createRadialGradient(h, h, 0, h, h, h);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2.4})`);
  c.fillStyle = g; c.fillRect(0, 0, px, px);
  return e;
}
export function starCanvas(px: number) {
  const [e, c] = canvas(px, px), h = px / 2, a = h * 1.06, b = h * 0.94;
  c.fillStyle = "#fff"; c.beginPath(); c.moveTo(h, 0); c.quadraticCurveTo(a, b, px, h); c.quadraticCurveTo(a, a, h, px); c.quadraticCurveTo(b, a, 0, h); c.quadraticCurveTo(b, b, h, 0); c.fill();
  const g = c.createRadialGradient(h, h, 0, h, h, h / 2); g.addColorStop(0, "rgba(255,255,255,.8)"); g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g; c.fillRect(0, 0, px, px);
  return e;
}
export function ringCanvas(px: number) { const [e, c] = canvas(px, px); c.strokeStyle = "#fff"; c.lineWidth = px * 0.018; c.beginPath(); c.arc(px / 2, px / 2, px * 0.48, 0, 7); c.stroke(); return e; }

// x, lean, height, width of each crystal point, in the order they grow
const points = [[0.02, 0.03, 0.34, 0.085], [-0.13, -0.28, 0.3, 0.075], [0.15, 0.3, 0.33, 0.078], [-0.05, -0.08, 0.56, 0.1], [0.1, 0.14, 0.5, 0.085], [-0.24, -0.5, 0.26, 0.062], [0.26, 0.55, 0.24, 0.06], [0, 0, 0.7, 0.115], [-0.16, -0.2, 0.46, 0.075], [0.2, 0.26, 0.42, 0.07]];
/** The cabinet piece for one gem, growing with stage 0 to 6. */
export function drawCluster(c: C, gem: number, stage: number, w: number, h: number, rockTop: string, rockLow: string) {
  const r = ramps[gem], u = Math.min(w, h * 1.1);
  c.save(); c.clearRect(0, 0, w, h); c.translate(w / 2, h * 0.84); c.scale(u, u);
  points.slice(0, [0, 1, 3, 5, 7, 8, 10][Math.min(6, stage)]).sort((a, b) => b[2] - a[2]).forEach((s, i) => {
    c.save(); c.translate(s[0], -0.01); c.rotate(s[1]);
    const q = (x: number, y: number): P => [x * s[3], -y * s[2]], k = (i % 3) * 0.035;
    poly(c, shade(r, 0.78 - k), q(-1, 0), q(-0.3, 0), q(-0.3, 0.74), q(-1, 0.8)); poly(c, shade(r, 0.55 - k), q(-0.3, 0), q(0.5, 0), q(0.5, 0.72), q(-0.3, 0.74)); poly(c, shade(r, 0.26 + k), q(0.5, 0), q(1, 0), q(1, 0.8), q(0.5, 0.72));
    poly(c, shade(r, 0.95), q(-1, 0.8), q(-0.3, 0.74), q(0.05, 1)); poly(c, shade(r, 0.7), q(-0.3, 0.74), q(0.5, 0.72), q(0.05, 1)); poly(c, shade(r, 0.4), q(0.5, 0.72), q(1, 0.8), q(0.05, 1));
    c.restore();
  });
  const g = c.createLinearGradient(0, -0.04, 0, 0.14); g.addColorStop(0, rockTop); g.addColorStop(1, rockLow);
  trace(c, [[-0.43, 0.1], [-0.36, 0.01], [-0.25, -0.035], [-0.13, 0], [-0.02, -0.03], [0.1, 0.005], [0.22, -0.04], [0.35, 0.015], [0.43, 0.1], [0.3, 0.14], [-0.3, 0.14]]);
  c.fillStyle = g; c.fill(); c.restore();
}

// ---- tiles ----------------------------------------------------------------------------------

export interface Look { faces: string; material: string; strong: boolean; labels: boolean }
export const RATIO = 1.3, DEPTH_X = 0.045, DEPTH_Y = 0.15, MARGIN = 0.06;

const box = (c: C, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const oval = (c: C, l: number, t: number, r: number, b: number) => { c.beginPath(); c.ellipse((l + r) / 2, (t + b) / 2, (r - l) / 2, (b - t) / 2, 0, 0, 7); c.fill(); };
const disc = (c: C, x: number, y: number, r: number, colour: string) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const shape = (c: C, d: string) => c.fill(new Path2D(d));
const turned = (c: C, deg: number, x: number, y: number, f: () => void) => { c.save(); c.translate(x, y); c.rotate((deg * Math.PI) / 180); c.translate(-x, -y); f(); c.restore(); };

/** Draws whole tiles, w pixels wide, on a 100 x 130 grid. */
export class TileArt {
  private s: Stone; private dark: boolean; private jewels: boolean; private numbers: boolean;
  readonly bw: number; readonly bh: number;
  constructor(readonly look: Look, readonly w: number) {
    this.s = stoneOf(look.material, look.strong);
    this.dark = look.material === "ONYX"; this.jewels = look.faces === "JEWELS"; this.numbers = look.faces !== "CLASSIC";
    this.bw = Math.ceil(w * (1 + DEPTH_X + MARGIN * 2)); this.bh = Math.ceil(w * (RATIO + DEPTH_Y + MARGIN * 2));
  }

  /** The solid between two depths, 0 being the face and 1 the table. */
  private extrude(c: C, from: number, to: number) {
    const w = this.w;
    for (let i = 0; i <= 10; i++) { const k = from + ((to - from) * i) / 10; box(c, w * DEPTH_X * k, w * DEPTH_Y * k, w, w * RATIO, w * 0.13); c.fill(); }
  }

  mask(c: C) { c.save(); c.translate(this.w * MARGIN, this.w * MARGIN); c.fillStyle = "#fff"; this.extrude(c, 0, 1); c.restore(); }
  rim(c: C) { const w = this.w, k = w * 0.028; c.save(); c.translate(w * MARGIN, w * MARGIN); c.strokeStyle = "#fff"; c.lineWidth = w * 0.06; box(c, k, k, w - 2 * k, w * RATIO - 2 * k, w * 0.13 - k); c.stroke(); c.restore(); }
  /** Needs a canvas with 0.3 w of room on every side. */
  shadow(c: C) {
    const w = this.w, o = w * (0.3 + MARGIN);
    c.save(); c.shadowColor = "rgba(0,0,0,.63)"; c.shadowBlur = w * 0.16; c.shadowOffsetX = 5000; c.fillStyle = "#000";
    box(c, o + w * DEPTH_X - 5000, o + w * DEPTH_Y, w, w * RATIO, w * 0.13); c.fill(); c.restore();
  }

  tile(c: C, face: number, crystal: boolean) {
    const { w, s } = this, h = w * RATIO, dy = w * DEPTH_Y;
    const grad = (x0: number, y0: number, x1: number, y1: number, ...stops: string[]) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((v, i) => g.addColorStop(i / (stops.length - 1), v)); return g; };
    c.save(); c.translate(w * MARGIN, w * MARGIN);
    c.fillStyle = grad(0, h * 0.8, 0, h + dy, s.back, s.deep); this.extrude(c, 0.5, 1);
    c.fillStyle = grad(0, h * 0.7, 0, h + dy * 0.6, s.side, mix(s.side, "#000000", 0.13)); this.extrude(c, 0, 0.55);
    c.fillStyle = grad(0, 0, w * 0.3, h, s.edge, s.face); box(c, 0, 0, w, h, w * 0.13); c.fill();
    if (crystal) { c.fillStyle = grad(0, 0, w, h, "rgba(168,221,245,.4)", "rgba(233,201,242,.25)", "rgba(182,240,226,.33)", "rgba(168,221,245,.4)"); c.fill(); }
    const k = w * 0.011; c.lineWidth = w * 0.022; c.strokeStyle = grad(0, 0, w, h, `rgba(255,255,255,${this.dark ? 0.3 : 0.95})`, alpha(s.side, 0.9)); box(c, k, k, w - 2 * k, h - 2 * k, w * 0.13 - k); c.stroke();
    c.save(); c.scale(w / 100, w / 100);
    if (this.look.labels) { this.label(c, face); c.translate(21, 25); c.scale(0.73, 0.73); } else { c.translate(8, 10.4); c.scale(0.84, 0.84); }
    this.face(c, face); c.restore();
    if (crystal) drawGem(c, DIAMOND, w * 0.845, h * 0.885, w * 0.12);
    c.restore();
  }

  private label(c: C, f: number) {
    const r = Core.faceRank(f), t = ({ WINDS: "ESWN"[r - 1], DRAGONS: ["Rd", "Gr", "Wh"][r - 1], FLOWERS: "Fl", SEASONS: "Se" } as Record<string, string>)[Core.faceSuit(f)] ?? `${r}`;
    c.font = "700 23px Figtree"; c.fillStyle = this.s.ink; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillText(t, 8, 24);
  }

  private text(c: C, t: string, x: number, y: number, size: number, colour: string, font = "GeodeTiles") {
    c.font = `${font === "Figtree" ? "700 " : ""}${size}px ${font}`; c.fillStyle = colour; c.textAlign = "center"; c.textBaseline = "alphabetic";
    const m = c.measureText(t);
    c.fillText(t, x + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  }

  private face(c: C, f: number) {
    const r = Core.faceRank(f), { s } = this;
    switch (Core.faceSuit(f)) {
      case "DOTS": return this.dots(c, r);
      case "BAMBOO": return this.bamboo(c, r);
      case "CHARACTERS":
        if (!this.numbers) { this.text(c, "一二三四五六七八九"[r - 1], 50, 31, 60, s.ink); return this.text(c, "萬", 50, 94, 66, s.red); }
        this.text(c, `${r}`, 50, 52, 96, s.red, "Figtree");
        if (this.jewels) return drawGem(c, RUBY, 50, 111, 16);
        c.fillStyle = s.red; box(c, 24, 107, 52, 8, 4); return c.fill();
      case "WINDS":
        if (!this.numbers) return this.text(c, "東南西北"[r - 1], 50, 65, 96, s.ink);
        this.text(c, "ESWN"[r - 1], 50, 50, 92, this.jewels && !this.dark ? "#6F38B8" : s.ink, "Figtree");
        if (this.jewels) return drawGem(c, AMETHYST, 50, 110, 17);
        return turned(c, [90, 180, 270, 0][r - 1], 50, 110, () => { c.fillStyle = s.blue; shape(c, "M50 95L64 121L50 114L36 121Z"); });
      case "DRAGONS": return this.dragon(c, r);
      case "FLOWERS": return this.flower(c, r);
      default: return this.season(c, r);
    }
  }

  private dot(c: C, x: number, y: number, r: number, colour: string) {
    const s = this.s;
    if (this.jewels) return drawGem(c, colour === s.red ? RUBY : colour === s.green ? CITRINE : SAPPHIRE, x, y, r * 1.06);
    disc(c, x, y, r, colour); disc(c, x, y, r * 0.68, s.face); disc(c, x, y, r * 0.4, colour);
  }

  private dots(c: C, n: number) {
    const { blue: b, green: g, red: r, face } = this.s, d = (x: number, y: number, q: number, k: string) => this.dot(c, x, y, q, k);
    if (n === 1) {
      if (this.jewels) return drawGem(c, SAPPHIRE, 50, 65, 46);
      disc(c, 50, 65, 45, b); disc(c, 50, 65, 38, face); c.fillStyle = g;
      for (let i = 0; i < 12; i++) turned(c, i * 30, 50, 65, () => oval(c, 45.5, 30, 54.5, 47));
      disc(c, 50, 65, 16, r); disc(c, 50, 65, 9.5, face); disc(c, 50, 65, 5, r);
    } else if (n === 2) { d(50, 31, 25, g); d(50, 99, 25, b); }
    else if (n === 3) { d(20, 21, 20, b); d(50, 65, 20, r); d(80, 109, 20, g); }
    else if (n === 4) { d(23, 29, 22, b); d(77, 29, 22, g); d(23, 101, 22, g); d(77, 101, 22, b); }
    else if (n === 5) { d(20, 22, 19, b); d(80, 22, 19, g); d(50, 65, 19, r); d(20, 108, 19, g); d(80, 108, 19, b); }
    else if (n === 6) for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) d(25 + x * 50, 21 + y * 44, 20, y ? r : g);
    else if (n === 7) { d(15, 14, 14.5, g); d(50, 27, 14.5, g); d(85, 40, 14.5, g); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) d(28 + x * 44, 76 + y * 38, 17.5, r); }
    else if (n === 8) for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) d(28 + x * 44, 14 + y * 34, 16, b);
    else for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) d(16 + x * 34, 21 + y * 44, 16, [g, r, b][y]);
  }

  private stick(c: C, x: number, y: number, len: number, colour: string, wide = 14, turn = 0) {
    turned(c, turn, x, y, () => {
      const t = y - len / 2, b = t + len, s = this.s;
      if (this.jewels) {
        const r = ramps[colour === s.red ? RUBY : colour === s.blue ? AQUAMARINE : EMERALD], h = wide * 0.58;
        c.fillStyle = r[1]; box(c, x - h, t, 2 * h, len, 4); c.fill();
        c.fillStyle = r[2]; trace(c, [[x - h, t + 4], [x - h * 0.4, t + 8], [x - h * 0.4, b - 8], [x - h, b - 4]]); c.fill();
        c.fillStyle = r[0]; trace(c, [[x + h, t + 4], [x + h * 0.45, t + 8], [x + h * 0.45, b - 8], [x + h, b - 4]]); c.fill();
        c.fillStyle = r[3]; trace(c, [[x - h * 0.8, t + 2], [x + h * 0.8, t + 2], [x + h * 0.4, t + 8], [x - h * 0.4, t + 8]]); c.fill();
      } else {
        const h = wide / 2;
        c.fillStyle = colour; box(c, x - h * 0.84, t + 2, h * 1.68, len - 4, 3); c.fill();
        for (let k = 0; k < 3; k++) { box(c, x - h * 1.1, t + ((len - 7) * k) / 2, h * 2.2, 7, 3.5); c.fill(); }
        c.fillStyle = alpha(s.edge, 0.75); box(c, x - 1.4, t + 10, 2.8, y - 16.5 - t, 1.4); c.fill(); box(c, x - 1.4, y + 6.5, 2.8, b - 16.5 - y, 1.4); c.fill();
      }
    });
  }

  private bamboo(c: C, n: number) {
    const { blue: b, green: g, red: r } = this.s;
    const row = (y: number, count: number, len: number, gap: number, wide: number, k: (i: number) => string) => { for (let i = 0; i < count; i++) this.stick(c, 50 + (i - (count - 1) / 2) * gap, y, len, k(i), wide); };
    if (n === 1) this.bird(c);
    else if (n === 2) { this.stick(c, 50, 31, 60, g, 20); this.stick(c, 50, 99, 60, b, 20); }
    else if (n === 3) { this.stick(c, 50, 31, 60, b, 19); row(99, 2, 60, 48, 19, () => g); }
    else if (n === 4) { row(31, 2, 60, 50, 19, (i) => (i ? g : b)); row(99, 2, 60, 50, 19, (i) => (i ? b : g)); }
    else if (n === 5) { row(31, 2, 58, 68, 17, (i) => (i ? b : g)); this.stick(c, 50, 65, 62, r, 17); row(99, 2, 58, 68, 17, (i) => (i ? g : b)); }
    else if (n === 6) { row(31, 3, 58, 33, 17, () => g); row(99, 3, 58, 33, 17, () => b); }
    else if (n === 7) { this.stick(c, 50, 18, 38, r, 17); row(65, 3, 40, 33, 17, () => g); row(111, 3, 40, 33, 17, (i) => (i === 1 ? b : g)); }
    else if (n === 8) for (const k of [g, b]) {
      c.save(); if (k === b) { c.translate(0, 130); c.scale(1, -1); }
      this.stick(c, 10, 30, 58, k); this.stick(c, 90, 30, 58, k); this.stick(c, 36, 34, 50, k, 14, 35); this.stick(c, 64, 34, 50, k, 14, -35); c.restore();
    } else { row(19, 3, 40, 33, 17, () => r); row(65, 3, 40, 33, 17, () => b); row(111, 3, 40, 33, 17, () => g); }
  }

  /** The one of bamboo is traditionally a bird. */
  private bird(c: C) {
    const s = this.s, g = this.jewels ? ramps[EMERALD][1] : s.green;
    for (const [turn, len, k] of [[62, 50, s.blue], [36, 56, g], [10, 52, s.red]] as [number, number, string][]) turned(c, turn, 47, 78, () => {
      c.fillStyle = k; shape(c, `M47 76Q36 ${78 + len * 0.6} 47 ${78 + len}Q58 ${78 + len * 0.6} 47 76Z`); disc(c, 47, 78 + len * 0.76, 3, s.face);
    });
    c.fillStyle = g; shape(c, "M40 88C20 70 32 47 52 45C55 37 52 29 55 21C59 8 79 9 80 24C81 36 73 40 74 52C75 76 62 92 40 88Z");
    c.fillStyle = s.red; shape(c, "M78 18L97 26L78 31Z"); disc(c, 59, 6, 4.4, s.red); disc(c, 69, 3, 4.4, s.red);
    disc(c, 70, 21, 4.8, s.face); disc(c, 71, 21, 2.5, this.dark ? s.side : s.ink);
    c.fillStyle = s.face; shape(c, "M67 53C50 49 35 60 34 75C50 81 64 71 67 53Z"); c.fillStyle = s.blue; shape(c, "M62 58C51 55 41 62 40 71C50 75 59 68 62 58Z");
  }

  private dragon(c: C, r: number) {
    const s = this.s;
    if (this.jewels) return drawGem(c, [CITRINE, EMERALD, DIAMOND][r - 1], 50, 65, 50);
    if (r === 1) {
      if (!this.numbers) return this.text(c, "中", 50, 65, 100, s.red);
      c.fillStyle = s.red; shape(c, "M50 10L90 65L50 120L10 65Z"); c.fillStyle = s.face; shape(c, "M50 41L67 65L50 89L33 65Z");
    } else if (r === 2) {
      if (!this.numbers) return this.text(c, "發", 50, 65, 98, s.green);
      for (let i = 0; i < 4; i++) turned(c, i * 90, 50, 65, () => disc(c, 50, 39, 21, s.green));
      disc(c, 50, 65, 18, s.green); disc(c, 50, 65, 9, s.face);
    } else { c.strokeStyle = s.blue; c.lineWidth = 9; box(c, 9, 10, 82, 110, 10); c.stroke(); c.lineWidth = 3.5; box(c, 23, 24, 54, 82, 4); c.stroke(); }
  }

  /** Flowers share a pink round frame and seasons a teal square one: same frame, same family, they match. */
  private frame(c: C, colour: string, r: number, mark: string) {
    box(c, 2, 34, 96, 96, r); c.fillStyle = alpha(colour, this.dark ? 0.3 : 0.16); c.fill(); c.strokeStyle = colour; c.lineWidth = 4.5; c.stroke();
    this.text(c, mark, 50, 12, 31, this.dark ? mix(colour, "#ffffff", 0.3) : mix(colour, "#000000", 0.18));
  }

  private flower(c: C, r: number) {
    const petals = (n: number, len: number, wide: number, k: string, turn = 0) => { c.fillStyle = k; for (let i = 0; i < n; i++) turned(c, turn + (i * 360) / n, 50, 82, () => oval(c, 50 - wide / 2, 82 - len, 50 + wide / 2, 82 - len * 0.12)); };
    this.frame(c, "#D0568A", 48, "梅蘭菊竹"[r - 1]);
    if (r === 1) { petals(5, 36, 30, "#D94C74"); disc(c, 50, 82, 9, "#F7D98A"); }
    else if (r === 2) { petals(3, 39, 17, "#6F4BB0", 60); petals(3, 37, 24, "#A07BDB"); disc(c, 50, 82, 7, "#F7D98A"); }
    else if (r === 3) { petals(14, 39, 10, "#D9821F"); petals(10, 26, 9, "#F2B54A", 13); disc(c, 50, 82, 7, "#9A5310"); }
    else {
      c.fillStyle = "#2F8A5B";
      for (let k = 0; k < 3; k++) { box(c, 45.5, 46 + k * 24.5, 9, 23, 3); c.fill(); }
      for (const [x, y, a] of [[54, 68, 58], [46, 82, -60], [54, 98, 66]]) { c.save(); c.translate(x, y); c.rotate((a * Math.PI) / 180); shape(c, "M0 0Q-9 -17 0 -34Q9 -17 0 0Z"); c.restore(); }
    }
  }

  private season(c: C, r: number) {
    this.frame(c, "#1F8C96", 18, "春夏秋冬"[r - 1]);
    const line = (x: number, y: number, u: number, v: number) => { c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke(); };
    c.save(); c.lineCap = "round";
    if (r === 1) {
      c.fillStyle = "#3F9A4E"; box(c, 46.5, 76, 7, 43, 3); c.fill(); shape(c, "M50 86C27 88 15 70 15 53C37 51 50 64 50 86Z");
      c.fillStyle = "#66BC62"; shape(c, "M50 95C72 96 85 80 85 62C63 61 50 73 50 95Z");
    } else if (r === 2) {
      c.fillStyle = "#E39A1E"; for (let i = 0; i < 8; i++) turned(c, i * 45, 50, 82, () => { box(c, 46, 42, 8, 14, 4); c.fill(); });
      disc(c, 50, 82, 20, "#E39A1E");
    } else if (r === 3) turned(c, 28, 50, 82, () => {
      c.fillStyle = "#C4572A"; shape(c, "M50 43C81 64 79 96 50 110C21 96 19 64 50 43Z");
      c.strokeStyle = this.s.edge; c.lineWidth = 3.6; line(50, 58, 50, 108); for (const y of [77, 92]) { line(50, y + 4, 64, y - 8); line(50, y + 4, 36, y - 8); }
      c.strokeStyle = "#C4572A"; c.lineWidth = 5; line(50, 110, 50, 121);
    }); else {
      c.strokeStyle = this.s.blue; c.lineWidth = 5.5;
      for (let i = 0; i < 6; i++) turned(c, i * 60, 50, 82, () => { line(50, 82, 50, 44); for (const k of [-1, 1]) line(50, 61, 50 + k * 10.2, 52.9); });
    }
    c.restore();
  }
}

/** One finished tile as a picture, for pages outside the board. */
export function tileCanvas(look: Look, w: number, face: number, crystal = false) { const a = new TileArt(look, w), [e, c] = canvas(a.bw, a.bh); a.tile(c, face, crystal); return e; }

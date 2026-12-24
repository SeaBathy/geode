// Plunge: drawing and touch. A round tower in simple perspective; the rules are in rules.ts.
import { STEP, stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, drawGem, glowCanvas, mix, ramps } from "../../art";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
type P = [number, number];
const W = 9, H = 16;
/** Radius of floors, column and the ball's place; the eye's distance and height; and how large things look. */
const OUT = 3.12, IN = 1.12, MID = 2.2, THICK = 0.44, FAR = 13, EYE = 4.7, LENS = 15.4, TOP = 2.1;
/** Stone, light and background for every stretch between two halls. bad: the gem that marks danger there. */
const zones = [
  { gem: 6, sky: ["#123B4C", "#071822"], pole: "#2B6C7E", bad: 2 }, { gem: 3, sky: ["#3A2260", "#150B2A"], pole: "#5B3F92", bad: 2 }, { gem: 4, sky: ["#6A4316", "#271405"], pole: "#8F6228", bad: 2 }, { gem: 1, sky: ["#114A3A", "#051D17"], pole: "#2A7A5C", bad: 2 },
  { gem: 5, sky: ["#6A2B50", "#270C1E"], pole: "#95507A", bad: 0 }, { gem: 0, sky: ["#18306E", "#070F2C"], pole: "#3458A0", bad: 2 }, { gem: 7, sky: ["#40566C", "#131D28"], pole: "#6E8CA8", bad: 2 },
];
const giftGem = [2, 0, 4, 5, 3, 1, 6];
const hash = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
interface Broken { f: r.Floor; at: number; turn: number; t: number; hard: number }
interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; hue: string; size: number; a: number }

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? structuredClone(api.saved) : r.begin(Math.floor(api.random() * 2 ** 32)), ready = true, over = false, timer = 0, kept = 0, end = 0;
  let cam = s.n * r.STEPS, clock = 0, shown = s.points, squash = 0, heat = 0, zone = Math.floor(s.n / r.HALL) % zones.length, before = zone, fade = 1, keyTurn = 0, slowness = 0, lite = false;
  let broken: Broken[] = [], bits: Bit[] = [], floats: { text: string; x: number; y: number; t: number; hue: string }[] = []; const marks = new Map<number, number[]>(), out: r.Event[] = [];

  // ---- perspective: angle 0 is the front, depth counts down ----
  const K = (z: number) => LENS / (FAR - z), eye = () => cam - EYE;
  const at = (rad: number, a: number, depth: number): P => { const k = K(rad * Math.cos(a)); return [W / 2 + rad * Math.sin(a) * k, TOP + (depth - eye()) * k]; };
  const quad = (c: C, colour: string, a: P, b: P, d: P, e: P) => { c.fillStyle = colour; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.fill(); };
  const poly = (c: C, colour: string, ...p: number[]) => { c.fillStyle = colour; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };

  /** Colours by zone, kind, light and distance, mixed once. */
  const mixed = new Map<number, string>();
  function tone(z: number, kind: number, light: number, deep: number) {
    const l = Math.max(0, Math.min(9, Math.round(light * 9))), key = ((z * 8 + kind) * 10 + l) * 8 + Math.min(7, deep); let t = mixed.get(key);
    if (!t) { const q = zones[z], g = ramps[kind === r.BAD ? q.bad : kind === r.DRILL ? 4 : kind === r.GLASS ? 7 : q.gem], v = l / 9; t = kind === r.BAD ? mix(mix("#1A0710", g[0], 0.7), g[1], v * 0.75) : v < 0.55 ? mix(g[0], g[1], v / 0.55) : mix(g[1], g[2], (v - 0.55) / 0.45); if (kind === r.DRILL && q.gem === 4) t = mix(t, "#ffffff", 0.45); t = mix(t, q.sky[1], Math.min(0.75, deep * 0.17)); if (api.look.scheme.light) t = mix(t, "#ffffff", 0.1); mixed.set(key, t); } return t;
  }
  const zoneOf = (n: number) => Math.floor(Math.max(0, n - 1) / r.HALL) % zones.length;

  // ---- pictures made once ----
  let art = new Map<string, HTMLCanvasElement>(); const px = () => st.scale * Math.min(devicePixelRatio || 1, 2.5);
  function pic(key: string, w: number, h: number, paint: (c: C) => void) { let e = art.get(key); if (!e) { const u = px(), [a, c] = canvas(w * u, h * u); c.scale(u, u); c.translate(w / 2, h / 2); paint(c); art.set(key, (e = a)); } return e; }
  const put = (c: C, e: HTMLCanvasElement, x: number, y: number, w: number, h = w) => c.drawImage(e, x - w / 2, y - h / 2, w, h);
  const glow = (hue: string) => pic(`w${hue}`, 2, 2, (c) => { c.drawImage(glowCanvas(128), -1, -1, 2, 2); c.globalCompositeOperation = "source-in"; c.fillStyle = hue; c.fillRect(-1, -1, 2, 2); }), gem = (g: number) => pic(`g${g}`, 1, 1, (c) => drawGem(c, g, 0, 0, 0.47));
  /** A cut crystal ball: rings of facets lit from the upper left. */
  const ball = (hot: boolean) => pic(`ball${hot}`, 1.6, 1.6, (c) => {
    const q = hot ? ["#B8410A", "#FF9A1F", "#FFE08A", "#FFFFFF"] : ["#8E3B16", "#F2703A", "#FFB08A", "#FFF1E6"], R = [0, 0.3, 0.56, 0.74], shade = (x: number, y: number, o: number) => { const v = Math.max(0, Math.min(1, 0.52 - (x * 0.62 + y * 0.85) * 0.72 + o)); return v < 0.4 ? mix(q[0], q[1], v / 0.4) : v < 0.75 ? mix(q[1], q[2], (v - 0.4) / 0.35) : mix(q[2], q[3], (v - 0.75) / 0.25); };
    for (let i = 0; i < 3; i++) for (let j = 0; j < 12; j++) { const a = ((j + (i % 2) / 2) * r.TAU) / 12, b = a + r.TAU / 12, m = (a + b) / 2, p = (n: number, t: number): P => [Math.cos(t) * R[n], Math.sin(t) * R[n]], x = (Math.cos(m) * (R[i] + R[i + 1])) / 2, y = (Math.sin(m) * (R[i] + R[i + 1])) / 2, t = shade(x * 1.2, y * 1.2, j % 2 ? 0.05 : -0.05); c.fillStyle = c.strokeStyle = t; c.lineWidth = 0.012; c.beginPath(); c.moveTo(...p(i, a)); c.lineTo(...p(i + 1, a)); c.lineTo(...p(i + 1, b)); c.lineTo(...p(i, b)); c.closePath(); c.fill(); c.stroke(); }
    c.strokeStyle = hot ? "#FFF3C4" : "#5A2410"; c.lineWidth = 0.04; c.beginPath(); c.arc(0, 0, 0.74, 0, 7); c.stroke(); c.fillStyle = "rgba(255,255,255,.85)"; c.beginPath(); c.ellipse(-0.26, -0.34, 0.17, 0.1, -0.7, 0, 7); c.fill();
  });
  const badge = (k: number) => pic(`up${k}`, 1.5, 1.5, (c) => {
    const q = ramps[giftGem[k]]; c.fillStyle = q[0]; c.beginPath(); c.arc(0, 0.05, 0.7, 0, 7); c.fill(); c.fillStyle = q[1]; c.beginPath(); c.arc(0, 0, 0.64, 0, 7); c.fill(); c.strokeStyle = q[3]; c.lineWidth = 0.06; c.stroke(); c.strokeStyle = c.fillStyle = "#fff"; c.lineWidth = 0.14; c.lineCap = c.lineJoin = "round";
    if (k === r.EMBER) { c.beginPath(); c.moveTo(0, -0.46); c.bezierCurveTo(0.12, -0.18, 0.36, -0.06, 0.3, 0.2); c.bezierCurveTo(0.24, 0.46, -0.24, 0.46, -0.3, 0.2); c.bezierCurveTo(-0.34, 0.02, -0.16, -0.06, -0.16, -0.24); c.bezierCurveTo(-0.06, -0.2, 0, -0.3, 0, -0.46); c.fill(); }
    else if (k === r.WARD) { c.beginPath(); c.moveTo(0, -0.42); c.lineTo(0.34, -0.27); c.quadraticCurveTo(0.35, 0.22, 0, 0.44); c.quadraticCurveTo(-0.35, 0.22, -0.34, -0.27); c.closePath(); c.fill(); } else if (k === r.FORTUNE) { c.beginPath(); c.moveTo(-0.28, 0.14); c.lineTo(0, -0.16); c.lineTo(0.28, 0.14); c.moveTo(-0.28, 0.38); c.lineTo(0, 0.08); c.lineTo(0.28, 0.38); c.stroke(); }
    else if (k === r.BLAST) { c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, n = i % 2 ? 0.2 : 0.46; c.lineTo(Math.cos(a) * n, Math.sin(a) * n); } c.closePath(); c.fill(); } else if (k === r.MAGNET) { c.lineWidth = 0.18; c.lineCap = "butt"; c.beginPath(); c.moveTo(-0.23, 0.36); c.lineTo(-0.23, -0.04); c.arc(0, -0.04, 0.23, Math.PI, 0); c.lineTo(0.23, 0.36); c.stroke(); }
    else if (k === r.WIDE) { c.beginPath(); c.moveTo(-0.4, 0); c.lineTo(0.4, 0); c.moveTo(-0.22, -0.2); c.lineTo(-0.42, 0); c.lineTo(-0.22, 0.2); c.moveTo(0.22, -0.2); c.lineTo(0.42, 0); c.lineTo(0.22, 0.2); c.stroke(); } else { c.beginPath(); c.ellipse(0.04, -0.06, 0.16, 0.42, 0.6, 0, 7); c.fill(); c.lineWidth = 0.07; c.beginPath(); c.moveTo(0.2, -0.3); c.lineTo(-0.34, 0.42); c.stroke(); }
  });

  // ---- floors ----
  const CUT = r.TAU / 24, cuts: number[] = [], spots = new Float64Array(20 * 90), kinds = new Int8Array(90), spikes: number[] = [], heaps = new Map<string, number[]>(), ranks = [r.GAP, r.DRILL, r.GLASS, r.BAD];
  /** spread moves the pieces outwards when a floor comes apart. */
  function floor(c: C, f: r.Floor, turn: number, t: number, spread: number, rise: number, alpha: number) {
    const z = f.hall ? zoneOf(f.n + 1) : zoneOf(f.n), deep = Math.max(0, Math.round((f.n * r.STEPS - cam) / r.STEPS)), shake = !f.hall && f.hits >= r.CRACK - 2 && !spread && !api.look.calm ? Math.sin(clock * 55) * 0.03 : 0, D = f.n * r.STEPS + shake - rise;
    // Every place where something begins or ends, and even cuts between, so that it looks like a cut stone.
    cuts.length = 0; for (let i = 0; i < 24; i++) cuts.push(i * CUT); const arcs = f.arcs.map((a) => ({ k: a.k, m: a.a + a.spin * t, w: r.half(s, f, a, t) })); for (const a of arcs) for (const e of [a.m - a.w, a.m + a.w]) cuts.push(((e % r.TAU) + r.TAU) % r.TAU); cuts.sort((a, b) => a - b);
    const kind = (a: number) => { for (const k of ranks) for (const q of arcs) if (q.k === k && Math.abs(r.diff(a, q.m)) < q.w) return k; return r.SOLID; }, base = turn + f.spin * t, n = cuts.length; spikes.length = 0;
    c.globalAlpha = alpha; for (let i = 0; i < n; i++) { const a = cuts[i], b = i + 1 < n ? cuts[i + 1] : cuts[0] + r.TAU; kinds[i] = b - a < 0.002 ? -1 : kind((a + b) / 2); }
    // The corners of every piece, worked out once: inner and outer edge, the bevel between, above and below.
    const r0 = IN + spread, r1 = OUT + spread, y0 = D - eye(), plain = spread > 0.02; let o = 0;
    for (let i = 0; i < n; i++) {
      if (kinds[i] <= 0) continue; const a = cuts[i] + base, b = (i + 1 < n ? cuts[i + 1] : cuts[0] + r.TAU) + base + 0.012, y = y0 + (spread ? -spread * 0.25 * (0.5 + hash(i, f.n)) : 0); o = i * 20;
      for (let e = 0; e < 2; e++) { const q = e ? b : a, sn = Math.sin(q), cs = Math.cos(q); for (let j = 0; j < 3; j++) { const rad = j === 0 ? r0 : j === 1 ? r1 : r1 - 0.17, k = K(rad * cs); spots[o++] = W / 2 + rad * sn * k; spots[o++] = TOP + y * k; if (j < 2) { spots[o++] = TOP + (y + THICK) * k; } } o += 2; }
    }
    // For each end: inner x, top, bottom (0 to 2), outer x, top, bottom (3 to 5), bevel x, top (6, 7).
    // Pieces of one colour are filled together, which is many times quicker than one by one.
    const face = (colour: string, i: number, p0: number, p1: number, p2: number, p3: number, p4: number, p5: number, p6: number, p7: number) => { const q = i * 20; let l = heaps.get(colour); if (!l) heaps.set(colour, (l = [])); l.push(spots[q + p0], spots[q + p1], spots[q + p2], spots[q + p3], spots[q + p4], spots[q + p5], spots[q + p6], spots[q + p7]); };
    const flush = () => { for (const [colour, l] of heaps) { if (!l.length) continue; c.fillStyle = colour; c.beginPath(); for (let i = 0; i < l.length; i += 8) { c.moveTo(l[i], l[i + 1]); c.lineTo(l[i + 2], l[i + 3]); c.lineTo(l[i + 4], l[i + 5]); c.lineTo(l[i + 6], l[i + 7]); c.closePath(); } c.fill("nonzero"); l.length = 0; } };
    for (let pass = 0; pass < (plain || lite ? 2 : 3); pass++) { c.globalAlpha = alpha; for (let i = 0; i < n; i++) {
      const k = kinds[i]; if (k <= 0) continue; const a = cuts[i] + base, b = (i + 1 < n ? cuts[i + 1] : cuts[0] + r.TAU) + base, m = (a + b) / 2, odd = Math.floor(cuts[i] / CUT + 0.001) % 2; 
      if (pass === 0) {
        // Outer wall towards the eye, and the cut ends beside an opening.
        if (Math.cos(m) > OUT / FAR - 0.1) face(tone(z, k, 0.16 + 0.3 * Math.max(0, Math.cos(m + 0.8)) + odd * 0.07, deep), i, 3, 4, 13, 14, 13, 15, 3, 5); if (plain) continue;
        let p = i; do p = (p + n - 1) % n; while (kinds[p] < 0 && p !== i); let q = i; do q = (q + 1) % n; while (kinds[q] < 0 && q !== i);
        if (kinds[p] === 0 && Math.sin(a) > -0.2) face(tone(z, k, 0.1, deep), i, 0, 1, 3, 4, 3, 5, 0, 2); if (kinds[q] === 0 && Math.sin(b) < 0.2) face(tone(z, k, 0.34, deep), i, 10, 11, 13, 14, 13, 15, 10, 12);
      } else {
        // The top, and then a bevel round the rim that catches the light.
        const light = 0.6 + 0.16 * Math.cos(m + 2.2) + (odd ? 0.09 : -0.03); if (pass === 2) { face(tone(z, k, light + 0.22, deep), i, 6, 7, 3, 4, 13, 14, 16, 17); continue; } face(tone(z, k, light, deep), i, 0, 1, 3, 4, 13, 14, 10, 11);
        if (k === r.BAD && b - a > 0.09 && !plain) { spikes.push(m, 1.72, a + (b - a) * 0.3, 2.45); if (b - a > 0.2) spikes.push(a + (b - a) * 0.8, 2.5); }
      }
    } flush(); }
    // Spikes of the back half first, then those in front.
    c.globalAlpha = alpha; const red = ramps[zones[z].bad], dim = deep > 1 ? Math.min(0.6, deep * 0.15) : 0, hi = mix(red[2], zones[z].sky[1], dim), lo = mix(red[1], zones[z].sky[1], dim);
    for (let half = 0; half < 2; half++) for (let side = 0; side < 2; side++) {
      c.fillStyle = side ? lo : hi; c.beginPath();
      for (let i = 0; i < spikes.length; i += 2) { const cs = Math.cos(spikes[i]); if (cs > 0 !== half > 0) continue; const k = K(spikes[i + 1] * cs), x = W / 2 + spikes[i + 1] * Math.sin(spikes[i]) * k, y = TOP + y0 * k, w = 0.15 * k; c.moveTo(x - w * 0.1, y + w * 0.4); c.lineTo(side ? x + w : x - w, y); c.lineTo(x, y - 0.46 * k); c.closePath(); } c.fill();
    }
    if (spread) { c.globalAlpha = 1; return; }
    for (const a of arcs) if (a.k === r.DRILL) { const m = a.m + base; for (const d of [1.75, 2.3, 2.85]) { c.strokeStyle = ramps[4][0]; c.lineWidth = 0.11 * K(d * Math.cos(m)); c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(...at(d - 0.14, m - 0.1, D)); c.lineTo(...at(d + 0.06, m, D)); c.lineTo(...at(d - 0.14, m + 0.1, D)); c.stroke(); } } else if (a.k === r.GLASS) { c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 0.05; for (const d of [-0.5, 0.1, 0.6]) { const m = a.m + base + a.w * d; c.beginPath(); c.moveTo(...at(IN + 0.3, m - 0.05, D)); c.lineTo(...at(2, m + 0.03, D)); c.lineTo(...at(OUT - 0.3, m - 0.03, D)); c.stroke(); } }
    // Chips where the ball has struck, and cracks when the stone is tired.
    for (const a of marks.get(f.n) ?? []) { const m = a + f.spin * t + turn, [x, y] = at(MID, m, D), k = K(MID * Math.cos(m)); c.fillStyle = "rgba(242,112,58,.55)"; c.beginPath(); c.ellipse(x, y, 0.27 * k, 0.11 * k, 0, 0, 7); c.fill(); for (let i = 0; i < 4; i++) { const q = hash(i, a) * 6.28; c.beginPath(); c.ellipse(x + Math.cos(q) * 0.36 * k, y + Math.sin(q) * 0.15 * k, 0.07 * k, 0.035 * k, 0, 0, 7); c.fill(); } }
    if (!f.hall && f.hits >= r.CRACK - 4) { c.strokeStyle = "rgba(10,6,16,.7)"; c.lineWidth = 0.05; for (let i = 0; i < (f.hits - 1) * 4; i++) { const m = hash(i, f.n) * r.TAU; if (kind(m) !== r.SOLID) continue; let d = IN + 0.1 + hash(i, 7) * 0.8, q = m + base; c.beginPath(); c.moveTo(...at(d, q, D)); for (let j = 0; j < 3; j++) { d = Math.min(OUT, d + 0.3); q += (hash(i, j + 20) - 0.5) * 0.24; c.lineTo(...at(d, q, D)); } c.stroke(); } }
  }
  function column(c: C, from: number, to: number, z: number) {
    const deep = Math.max(0, (from + to) / 2 - cam) / r.STEPS, q = zones[z]; for (let i = 0; i < 12; i++) { const a = (i * r.TAU) / 12 + s.turn, b = a + r.TAU / 12 + 0.02, m = (a + b) / 2; if (Math.cos(m) < -0.06) continue; const v = Math.round((0.28 + 0.45 * Math.max(0, Math.cos(m + 0.75)) + (i % 2 ? 0.1 : 0)) * 24), dark = Math.round(Math.min(0.75, deep * 0.2) * 30), key = -1 - ((z * 40 + v) * 40 + dark); let hue = mixed.get(key); if (!hue) mixed.set(key, (hue = mix(mix(mix(q.pole, "#000000", 0.55), mix(q.pole, "#ffffff", 0.25), v / 24), q.sky[1], dark / 30))); quad(c, hue, at(IN, a, from), at(IN, b, from), at(IN, b, to), at(IN, a, to)); }
  }

  function scene(c: C, L: number, R: number, T: number, B: number) {
    const a = zones[before].sky, b = zones[zone].sky, lit = (h: string) => (api.look.scheme.light ? mix(h, "#ffffff", 0.22) : h), g = c.createLinearGradient(0, T, 0, B); g.addColorStop(0, lit(mix(a[0], b[0], fade))); g.addColorStop(1, lit(mix(a[1], b[1], fade))); c.fillStyle = g; c.fillRect(L, T, R - L, B - T);
    if (lite) return;
    // Splinters of crystal far behind, sliding up as the ball goes down.
    const hue = ramps[zones[zone].gem]; for (let i = 0; i < 18; i++) { const deep = 0.25 + hash(i, 2) * 0.5, w = R - L, x = L + ((hash(i, 5) * w + Math.sin(s.turn) * deep * 0.8 + w) % w), h = B - T + 4, y = T - 2 + ((((hash(i, 8) * h - cam * deep * 1.2) % h) + h) % h), n = 0.3 + deep * 0.8, q = hash(i, 9) - 0.5; c.globalAlpha = 0.1 + deep * 0.12; poly(c, hue[2], x, y - n * 1.6, x + n * 0.4, y - n * 0.2, x + q * n, y + n * 1.4, x - n * 0.06, y); c.globalAlpha *= 0.6; poly(c, hue[1], x, y - n * 1.6, x - n * 0.06, y, x + q * n, y + n * 1.4, x - n * 0.42, y - n * 0.1); } c.globalAlpha = 1;
  }

  function hero(c: C) {
    const D = s.d + (ready || s.over ? 0 : s.v * STEP * mixing), [x, y] = at(MID, 0, D), k = K(MID), hot = r.blazing(s), n = r.BALL * k / 0.74, f = r.floorAt(s, s.n); heat += ((hot ? 1 : Math.min(0.5, s.streak * 0.18)) - heat) * 0.2;
    if (f && r.under(s, f).k !== r.GAP) { const [sx, sy] = at(MID, 0, f.n * r.STEPS), q = Math.max(0, 1 - (f.n * r.STEPS - D) / 3.4); c.globalAlpha = 0.42 * q; c.fillStyle = "#05050C"; c.beginPath(); c.ellipse(sx, sy, 0.36 * k * (0.6 + q * 0.4), 0.14 * k * (0.6 + q * 0.4), 0, 0, 7); c.fill(); c.globalAlpha = 1; }
    if (over && end > 0.02) return;
    // The faster the fall, the longer the tail; on fire it burns.
    if (s.v > 4 && !ready) { const len = Math.min(7, 2 + s.streak); for (let i = Math.round(len); i > 0; i--) { const w = (1 - i / (len + 1)) * 1.9 * n * (hot ? 1.5 : 1), sway = api.look.calm ? 0 : Math.sin(clock * 30 + i * 1.3) * 0.07 * i * (hot ? 1 : 0.3); c.globalAlpha = (hot ? 0.75 : 0.38) * (1 - i / (len + 2)); put(c, glow(hot ? (i < 3 ? "#FFF0A8" : i < 5 ? "#FFA62E" : "#F2542A") : "#FFB08A"), x + sway, y - i * 0.34 * (1 + s.v * 0.02), w); } c.globalAlpha = 1; }
    if (heat > 0.3) { c.globalAlpha = heat * 0.9; put(c, glow(hot ? "#FFB93C" : "#FF8A5A"), x, y, n * (3.6 + Math.sin(clock * 22) * 0.2)); c.globalAlpha = 1; }
    const sq = api.look.calm ? 0 : squash, fast = api.look.calm ? 0 : Math.max(0, Math.min(0.16, (s.v - 5) * 0.015)); c.save(); c.translate(x, y + sq * 0.16); c.scale(1 + sq * 0.28 - fast, 1 - sq * 0.3 + fast); put(c, ball(hot), 0, 0, n * 1.6); c.restore();
    if (s.has[r.WARD] > 0) { c.strokeStyle = ramps[0][2]; c.lineWidth = 0.06; for (let i = 0; i < s.has[r.WARD]; i++) { c.globalAlpha = 0.9 - i * 0.2; c.beginPath(); c.arc(x, y, r.BALL * k * (1.35 + i * 0.22), clock * 2 + i, clock * 2 + i + 4.6); c.stroke(); } c.globalAlpha = 1; }
  }

  // ---- the clock ----
  let mixing = 0;
  const spray = (x: number, y: number, n: number, hue: string, power = 1, size = 0.12) => { if (api.look.calm) return; for (let i = 0; i < n && bits.length < 110; i++) { const a = Math.random() * 6.28, v = (1.5 + Math.random() * 5) * power; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 2.5 * power, t: 0, life: 0.35 + Math.random() * 0.45, hue, size: size * (0.6 + Math.random()), a }); } };
  /** Small numbers are drawn here: waking the shell's effects for every floor would cost too much. */
  const float = (text: string, x: number, y: number, hue: string) => { if (floats.length < 8) floats.push({ text, x, y, t: 0, hue }); };
  const here = () => at(MID, 0, s.d), scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  function shatter(n: number, power: number) { const f = r.floorAt(s, n); if (f && broken.length < (lite ? 1 : 3)) broken.push({ f: { ...f, arcs: f.arcs.map((a) => ({ ...a })) }, at: s.t, turn: s.turn, t: 0, hard: power }); marks.delete(n); }
  /** After this frame: waking the stage from inside its own step would start its loop a second time. */
  const shake = (power: number) => queueMicrotask(() => st.shake(power));
  function tell(o: r.Event) {
    const p = here(), [x, y] = st.toHost(...p), g = zones[zone].gem;
    switch (o.e) {
      case "bounce": { squash = 1; api.tone("bounce", 0.8 + Math.random() * 0.06, 0.8); api.buzz(5 + o.hard * 8); const f = r.floorAt(s, o.n); if (f) { const m = marks.get(o.n) ?? []; if (m.length < 6) m.push(-s.turn - f.spin * s.t); marks.set(o.n, m); } spray(p[0], p[1] + 0.35, 5, "#FFB08A", 0.6, 0.08); if (o.hard > 0.6) shake(0.16); break; }
      case "pass": shatter(o.n, 0.6); api.note(-8 + scale[Math.min(10, o.streak - 1)], 170, 0.55); api.buzz(6); if (o.streak > 1) float(`+${o.points}`, p[0] + (o.streak % 2 ? 1.7 : -1.7), p[1], ramps[4][r.blazing(s) ? 2 : 3]); if (o.streak === 5 || o.streak === 9 || o.streak === 14) { api.chime(Math.min(12, o.streak)); api.reward(g, o.streak > 8 ? 2 : 1, x, y); api.say(o.streak > 8 ? "Unstoppable!" : "Plunge!", ...st.toHost(W / 2, 4.4), 4); } if (o.n % r.HALL === 0 && o.n) { before = zone; zone = zoneOf(o.n + 1); fade = 0; } break;
      case "blaze": api.tone("power", 1.1); api.buzz(16); break;
      case "smash": shatter(o.n, 1.5); api.tone("boom", 1.25, 1); api.tone("hit", 0.8, 0.6); if (o.bad || s.smashed % 4 === 1) api.burst(x, y, o.bad ? 2 : g, 1.3); float(o.bad ? `Saved! +${o.points}` : `Smash! +${o.points}`, W / 2, p[1] - 1.6, o.bad ? ramps[2][2] : ramps[4][2]); shake(0.55); st.slow(0.25, 130); api.buzz(26); spray(...p, 22, "#FFD779", 1.7, 0.16); if (s.smashed % 3 === 0) api.reward(4, 1, x, y); break;
      case "drill": shatter(o.n, 1.2); api.tone("boom", 1.8, 0.6); api.tone("whoosh", 1.4, 1.4); spray(...p, 12, ramps[4][2], 1.3); api.buzz(14); break;
      case "gem": { api.tone("coin", 1 + Math.min(0.6, s.streak * 0.06)); spray(...p, 8, ramps[7][2], 0.9, 0.1); if (s.gems % 4 === 0) api.reward(7, 1, x, y); break; }
      case "gift": { const u = r.gifts[o.k]; api.sound("surge", 0.8); api.say(u.name, ...st.toHost(W / 2, 4.6), giftGem[o.k]); api.burst(x, y, giftGem[o.k], 1.2); api.reward(giftGem[o.k], 2, x, y); api.buzz(18); api.save(structuredClone(s)); break; }
      case "crack": api.tone("hit", 1.6, 0.5); break; case "broke": shatter(o.n, 1); api.tone("boom", 1.5, 0.6); shake(0.25); break;
      case "ward": shatter(o.n, 1.4); api.tone("boom", 1, 0.8); api.sound("surge", 0.5); api.say("Ward!", x, y - 60, 0); api.burst(x, y, 0, 1.4); shake(0.5); st.slow(0.25, 220); api.buzz(28); break;
      case "close": api.tone("whoosh", 2); float(`Close! +${2 * r.times(s)}`, W / 2, p[1] - 1.4, ramps[6][2]); break;
      case "over": lose(); break;
    }
  }
  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) { if (s.over) { end += dt; return; } if (ready) return; if (keyTurn) r.rotate(s, keyTurn * dt * 4.2); out.length = 0; r.step(s, dt, out); for (const o of out) tell(o); out.length = 0; if ((kept += dt) > 4) { kept = 0; api.save(structuredClone(s)); } },
    draw(c, m, dt) {
      const L = -st.left / st.scale, R = W - L, T = -st.top / st.scale, B = H - T; clock += dt; mixing = m;
      // A phone that can't keep up gets a plainer tower.
      if (dt > 0 && !lite) { slowness += (dt - slowness) * 0.02; if (slowness > 0.025) lite = true; } fade = Math.min(1, fade + dt * 1.4); squash = Math.max(0, squash - dt * 7);
      const goal = Math.max(s.n * r.STEPS - (s.streak ? 1.2 : 0), s.d); cam += (goal - cam) * Math.min(1, dt * (s.streak > 1 ? 13 : 8)); if (cam < s.d - 2.2) cam = s.d - 2.2; scene(c, L, R, T, B);
      // From the deepest floor up, each with the column that stands on it. The ball is above its floor and below all that has gone.
      const first = s.n, last = Math.min(s.floors[s.floors.length - 1].n, s.n + Math.ceil((B - 6.4) / 2.9)); column(c, last * r.STEPS, last * r.STEPS + 4, zoneOf(last));
      for (let n = last; n >= first; n--) {
        const f = r.floorAt(s, n)!, D = n * r.STEPS, deep = n - first; c.globalAlpha = 1; floor(c, f, s.turn, s.t, 0, 0, 1); column(c, n === first ? eye() - 3 : D - r.STEPS, D, zoneOf(n));
        if (f.hall) for (const a of f.arcs) { const th = a.a + s.turn, q = K(MID * Math.cos(th)), [x, y] = at(MID, th, D - 0.95 - (api.look.calm ? 0 : Math.sin(clock * 3 + a.a) * 0.08)); if (Math.cos(th) < -0.45) continue; c.globalAlpha = 0.7; put(c, glow(ramps[giftGem[a.up!]][2]), x, y, 2.3 * q); c.globalAlpha = 1; put(c, badge(a.up!), x, y, 1.15 * q); }
        else if (f.gem < 90 && !f.got) { const th = f.gem + f.spin * s.t + s.turn, q = K(MID * Math.cos(th)), [x, y] = at(MID, th, D - 0.75 - (api.look.calm ? 0 : Math.sin(clock * 3 + n) * 0.07)); if (Math.cos(th) > -0.5) { c.globalAlpha = Math.max(0.4, 1 - deep * 0.18); put(c, gem(7), x, y, 0.62 * q); } } c.globalAlpha = 1;
      }
      hero(c);
      for (const b of broken) { b.t += dt; const q = b.t / (api.look.calm ? 0.2 : 0.42); if (q < 1) floor(c, b.f, b.turn + b.t * (b.f.n % 2 ? 0.7 : -0.7), b.at, api.look.calm ? 0.01 : 0.05 + q * 1.5 * b.hard, q * 0.5, (1 - q) ** 1.5 * 0.9); } broken = broken.filter((b) => b.t < (api.look.calm ? 0.2 : 0.42));
      for (const b of bits) { b.t += dt; b.vy += 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; const q = Math.max(0, 1 - b.t / b.life), n = b.size * (0.4 + q); c.globalAlpha = Math.min(1, q * 2); c.save(); c.translate(b.x, b.y); c.rotate(b.a + b.t * 8); poly(c, b.hue, -n * 0.5, 0, 0, -n, n * 0.5, 0, 0, n); c.restore(); } bits = bits.filter((b) => b.t < b.life); c.globalAlpha = 1;
      for (const q of floats) { q.t += dt * 1.5; const n = api.look.calm ? 1 : Math.min(1, 0.4 + q.t * 5); c.globalAlpha = Math.min(1, Math.max(0, (1 - q.t) * 3)); c.save(); c.translate(q.x, q.y - q.t * 0.9); c.scale(n, n); text(c, q.text, 0, 0, 0.85, q.hue); c.restore(); } floats = floats.filter((q) => q.t < 1); c.globalAlpha = 1;
      words(c, T, B, L);
    },
    sleep: () => ready && !s.over && !bits.length && !broken.length && !floats.length && Math.abs(s.n * r.STEPS - cam) < 0.02 && fade === 1,
    paused() { if (!over) { ready = true; keyTurn = 0; if (s.t > 0) api.save(structuredClone(s)); } },
  });

  const written = new Map<string, { e: HTMLCanvasElement; w: number }>();
  function text(c: C, t: string, x: number, y: number, n: number, colour = "#ffffff", w = 700, part = 3) {
    const u = Math.round(n * px()), key = `${t}|${Math.round(u)}|${colour}|${w}|${part}`; let q = written.get(key);
    if (!q) { if (written.size > 120) written.clear(); const [e, g] = canvas(1, 1), font = `${w} ${u}px Figtree`; g.font = font; const wide = g.measureText(t).width; e.width = Math.ceil(wide + u * 0.3); e.height = Math.ceil(u * 1.4); g.font = font; g.lineJoin = "round"; g.lineWidth = u * 0.2; g.strokeStyle = "rgba(8,8,18,.6)"; if (part & 1) g.strokeText(t, u * 0.15, u * 1.05); g.fillStyle = colour; if (part & 2) g.fillText(t, u * 0.15, u * 1.05); written.set(key, (q = { e, w: wide / u })); }
    c.drawImage(q.e, x - (q.w * n) / 2 - n * 0.15, y - n * 1.05, (q.e.width / u) * n, (q.e.height / u) * n);
  }
  function words(c: C, T: number, B: number, L: number) {
    const top = Math.max(T, 0), low = Math.min(B, H), v = `${Math.round(shown).toLocaleString("en-GB")}`; shown += (s.points - shown) * 0.3; if (s.points - shown < 0.6) shown = s.points;
    c.font = "700 1.5px Figtree"; for (const part of [1, 2]) { let a = W / 2 - c.measureText(v).width / 2; for (const d of v) { const w = c.measureText(d).width; text(c, d, a + w / 2, top + 1.75, 1.5, "#ffffff", 700, part); a += w; } }
    if (r.times(s) > 1) text(c, `×${r.times(s)}`, W / 2, top + 2.65, 0.8, ramps[4][2]);
    // What has been collected, on the left; the way to the next hall, on the right.
    let y = top + 1; const x = Math.max(L + 0.75, 0.75); s.has.forEach((n, k) => { if (!n || k === r.FORTUNE) return; put(c, badge(k), x, y, 1.05); if (n > 1) text(c, `${n}`, x + 0.44, y + 0.62, 0.58); y += 1.2; });
    const bx = Math.min(W - L - 0.6, W - 0.55), y0 = top + 1, y1 = top + 5.2, done = (s.n % r.HALL) / r.HALL; c.lineCap = "round"; c.strokeStyle = "rgba(255,255,255,.22)"; c.lineWidth = 0.17; c.beginPath(); c.moveTo(bx, y0); c.lineTo(bx, y1); c.stroke(); c.strokeStyle = ramps[zones[zone].gem][2]; c.beginPath(); c.moveTo(bx, y0); c.lineTo(bx, y0 + (y1 - y0) * done); c.stroke(); put(c, gem(zones[(zone + 1) % zones.length].gem), bx, y1 + 0.3, 0.8); c.fillStyle = "#F2703A"; c.beginPath(); c.arc(bx, y0 + (y1 - y0) * done, 0.2, 0, 7); c.fill();
    const f = r.floorAt(s, s.n); if (f?.hall && !over) { let best = f.arcs[0]; for (const a of f.arcs) if (Math.abs(r.diff(a.a, -s.turn)) < Math.abs(r.diff(best.a, -s.turn))) best = a; const g = r.gifts[best.up!], q = ramps[giftGem[best.up!]], h = ready ? low - 4.1 : low - 2.7; c.fillStyle = "rgba(8,8,18,.8)"; c.beginPath(); c.roundRect(0.5, h, W - 1, 2.1, 0.3); c.fill(); c.strokeStyle = q[2]; c.lineWidth = 0.08; c.stroke(); put(c, badge(best.up!), 1.65, h + 1.05, 1.5); c.textAlign = "left"; c.fillStyle = q[2]; c.font = "700 0.8px Figtree"; c.fillText(g.name, 2.65, h + 0.95); c.fillStyle = "#fff"; c.font = "600 0.5px Figtree"; c.fillText(g.text, 2.65, h + 1.65); }
    if (ready && !over) text(c, s.t > 0 ? "Drag to carry on" : "Drag to turn the tower", W / 2, low - 0.8, 0.8);
  }

  // ---- touch: the tower follows the finger exactly ----
  const rate = () => 4.3 / Math.min(api.width, 460); let held = -1, last = 0;
  function wake() { if (over || api.paused) return false; st.wake(); if (ready) { ready = false; api.tone("whoosh"); if (!s.t) api.save(structuredClone(s)); } return true; }
  const down = (e: PointerEvent) => { if (e.button) return; e.preventDefault(); held = e.pointerId; last = e.clientX; wake(); }, move = (e: PointerEvent) => { if (e.pointerId !== held) return; const d = e.clientX - last; last = e.clientX; if (!ready && !over && !api.paused) r.rotate(s, d * rate()); }, up = (e: PointerEvent) => { if (e.pointerId === held) held = -1; };
  const side = (e: KeyboardEvent) => (e.key === "ArrowLeft" || e.key === "a" ? -1 : e.key === "ArrowRight" || e.key === "d" ? 1 : 0), key = (e: KeyboardEvent) => { if ((e.target as Element).closest?.("button, input")) return; const d = side(e); if (d || e.key === " ") { e.preventDefault(); if (wake()) keyTurn = d || keyTurn; } }, free = (e: KeyboardEvent) => { if (side(e) === keyTurn) keyTurn = 0; };
  st.canvas.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up); addEventListener("keydown", key); addEventListener("keyup", free);
  const tick = window.setInterval(() => { if (!ready) { api.score(s.points); api.status(`Floor ${s.n}`); } }, 200);
  function lose() {
    over = true; end = 0; keyTurn = 0; api.score(s.points); api.tone("boom", 1.1); api.tone("lose"); api.buzz(44); shake(0.8); st.slow(0.25, 240); const p = here(), [x, y] = st.toHost(...p); api.burst(x, y, 4, 1.5); api.burst(x, y, 2, 1); spray(...p, 30, "#F2703A", 1.7, 0.18); spray(...p, 12, "#FFE08A", 1.3, 0.12);
    timer = window.setTimeout(() => api.end({ won: false, title: "Hit the spikes", figures: [["Floors", `${s.n}`], ["Best plunge", `${s.best}`]], more: { label: "Carry on, with a ward", act: () => { r.rescue(s); over = false; ready = true; end = 0; held = -1; api.save(structuredClone(s)); api.sound("surge", 0.6); st.wake(); } } }), 660);
  }
  if (s.t) { api.score(s.points); api.status(`Floor ${s.n}`); }

  return {
    destroy() { clearTimeout(timer); clearInterval(tick); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); removeEventListener("keydown", key); removeEventListener("keyup", free); st.destroy(); },
    resize() { art = new Map(); written.clear(); st.resize(); }, relook() { mixed.clear(); st.wake(); },
    pilot() {
      if (over) return null; const b = api.host.getBoundingClientRect(), y = api.height * 0.7; if (held < 0) return [api.width / 2, y];
      const d = (r.plan(s, 8) - s.turn) / rate(), most = 26, x = last - b.x + Math.max(-most, Math.min(most, d)); return x < 12 || x > api.width - 12 ? null : [x, y];
    },
    demo(): Gesture | null { if (over) return null; const x = api.width / 2, y = api.height * 0.7; if (ready) return [[x, y]]; const d = Math.max(-x + 8, Math.min(x - 8, (r.plan(s, 20) - s.turn) / rate())); return Math.abs(d) < 3 ? null : [[x, y], [x + d, y]]; },
  };
}

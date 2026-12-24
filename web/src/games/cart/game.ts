// Cart Dash: drawing and touch. A crystal mine in simple perspective; the rules are in rules.ts.
import { STEP, stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, drawCluster, drawGem, glowCanvas, mix, ramps } from "../../art";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
const W = 9, H = 16;
/** Metres between tracks, how far the eye is behind and above the cart, and how large a metre is there. */
const LANE = 2.15, BACK = 5.2, EYE = 5.4, SIZE = 1.22, FOCUS = SIZE * BACK, HORIZON = 5.9, FAR = 88;
const RING = 6, FOG = 16, SHADES = 8, PEG = 1.25;

/** Colours and crystals of each tunnel: rock in shade and light, distance, two kinds of crystal, and one for what must be avoided. */
const looks = [
  { rock: ["#10262E", "#467C84"], far: "#6FB9BC", gems: [6, 0], bad: 2, wood: "#7A5B3E" }, { rock: ["#38200F", "#A06C34"], far: "#F0B95C", gems: [4, 5], bad: 3, wood: "#6B4224" },
  { rock: ["#2E0D1C", "#93384A"], far: "#F08A62", gems: [2, 4], bad: 0, wood: "#4F2A2A" }, { rock: ["#0C2A1E", "#3F8C64"], far: "#93E0AC", gems: [1, 4], bad: 2, wood: "#6A5638" },
  { rock: ["#070A16", "#2C3660"], far: "#0A0E20", gems: [0, 3], bad: 2, wood: "#2E2C40" }, { rock: ["#1B1440", "#6A58B0"], far: "#C3A8F6", gems: [3, 5], bad: 4, wood: "#55467A" },
];
const tunnelGem = [6, 4, 2, 1, 0, 3], tunnelNote = ["easy", "crystals", "pays more", "power-ups", "pays most", "pays more"], giftName = ["Magnet", "Shield", "Double"], giftGem = [2, 0, 4];
/** Outline of the cave from the left floor edge over the ceiling to the right, and how light each side of it is. */
const shape = [[-4.3, 0], [-5.6, 1.6], [-6.3, 4], [-5, 6.6], [-2.1, 8.1], [2.1, 8.1], [5, 6.6], [6.3, 4], [5.6, 1.6], [4.3, 0]], light = [3.6, 4.4, 2.8, 1.4, 0.6, 1.2, 2.2, 3.2, 2.6];
const hash = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const jitter = Array.from({ length: 64 }, (_, i) => shape.map((p, j) => [p[0] + (hash(i, j) - 0.5) * (j % 9 ? 1.3 : 0.5), Math.max(0, p[1] + (j % 9 ? (hash(i, j + 20) - 0.5) * 1.2 : 0))]));

interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; hue: string }
interface Shown { z: number; kind: number; o: any }

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? structuredClone(api.saved) : r.begin(Math.floor(api.random() * 2 ** 32)), ready = true, over = false, timer = 0, kept = 0, end = 0;
  let roll = 0, squash = 0, eyeX = (s.lane - 1) * LANE * 0.7, clock = 0, flash = 0, shown = s.points, pop = 0, slowness = 0, lite = false;
  /** Where the tunnel changed, and the gate that is being passed. */
  let since = -99, before = s.zone, gate: { z: number; kinds: number[]; lane: number } | null = null;
  let sparks: Spark[] = [];
  const out: r.Event[] = [], things: Shown[] = [];

  // ---- pictures made once ----
  const art = new Map<string, HTMLCanvasElement>();
  const made = (key: string, w: number, h: number, paint: (c: C) => void) => { let e = art.get(key); if (!e) { const [a, c] = canvas(w, h); paint(c); art.set(key, (e = a)); } return e; };
  const gem = (g: number) => made(`g${g}`, 96, 96, (c) => drawGem(c, g, 48, 48, 44));
  const glow = (colour: string) => made(`w${colour}`, 128, 128, (c) => { c.drawImage(glowCanvas(128), 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = colour; c.fillRect(0, 0, 128, 128); });
  const cluster = (g: number, n: number, rock: string) => made(`c${g}.${n}.${rock}`, 220, 220, (c) => drawCluster(c, g, n, 220, 220, mix(rock, "#ffffff", 0.12), mix(rock, "#000000", 0.3)));
  const boulder = (g: number) => made(`b${g}`, 260, 300, (c) => {
    // Tall splinters close together, dark at the foot, so it reads as a wall.
    const q = ramps[g], rod = (x: number, w: number, h: number, lean: number, k: number) => { c.save(); c.translate(x, 292); c.rotate(lean); const f = (t: string, ...p: number[]) => { c.fillStyle = c.strokeStyle = t; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], -p[i + 1]); c.closePath(); c.fill(); c.stroke(); };
      f(mix(q[1], q[2], 0.5 - k), -w, 0, -w * 0.25, 0, -w * 0.25, h * 0.8, -w, h * 0.84); f(mix(q[0], q[1], 0.9 - k), -w * 0.25, 0, w * 0.5, 0, w * 0.5, h * 0.78, -w * 0.25, h * 0.8); f(mix(q[0], q[1], 0.3), w * 0.5, 0, w, 0, w, h * 0.84, w * 0.5, h * 0.78); f(mix(q[2], q[3], 0.7), -w, h * 0.84, -w * 0.25, h * 0.8, 0, h); f(q[2], -w * 0.25, h * 0.8, w * 0.5, h * 0.78, 0, h); f(mix(q[0], q[1], 0.7), w * 0.5, h * 0.78, w, h * 0.84, 0, h); c.restore(); };
    rod(70, 30, 205, -0.2, 0.2); rod(190, 32, 220, 0.18, 0.25); rod(130, 42, 280, 0, 0.1); rod(38, 24, 120, -0.28, 0); rod(224, 24, 130, 0.26, 0); rod(95, 30, 150, -0.08, -0.1); rod(170, 30, 140, 0.1, -0.1);
    const g2 = c.createLinearGradient(0, 210, 0, 300); g2.addColorStop(0, "rgba(10,8,16,0)"); g2.addColorStop(1, "rgba(10,8,16,.6)"); c.globalCompositeOperation = "source-atop"; c.fillStyle = g2; c.fillRect(0, 210, 260, 90);
  });
  /** A board with warning stripes and an arrow for the way past it. */
  const board = (up: boolean) => made(`p${up}`, 300, up ? 112 : 290, (c) => {
    const h = up ? 112 : 290, band = up ? [0, 112] : [170, 120];
    if (!up) { c.fillStyle = "#4A3524"; c.fillRect(0, 0, 300, 180); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "#5E4630" : "#6C5138"; c.fillRect(4, 6 + i * 34, 292, 30); c.fillStyle = "rgba(255,230,190,.14)"; c.fillRect(4, 6 + i * 34, 292, 4); } for (const x of [22, 278]) { c.fillStyle = "#2E2118"; c.fillRect(x - 9, 0, 18, 180); for (let i = 0; i < 5; i++) { c.fillStyle = "#B9A78C"; c.beginPath(); c.arc(x, 20 + i * 34, 4, 0, 7); c.fill(); } } }
    c.fillStyle = "#F4B733"; c.fillRect(0, band[0], 300, band[1]); c.save(); c.beginPath(); c.rect(0, band[0], 300, band[1]); c.clip(); c.fillStyle = "#2A2230";
    for (let i = -2; i < 9; i++) { if (i > 1 && i < 5) continue; c.beginPath(); const x = i * 44 - 10; c.moveTo(x, band[0] + band[1]); c.lineTo(x + 24, band[0] + band[1]); c.lineTo(x + 24 + band[1] * 0.5, band[0]); c.lineTo(x + band[1] * 0.5, band[0]); c.fill(); } c.restore();
    c.fillStyle = "#2A2230"; c.fillRect(92, band[0] + 8, 116, band[1] - 16); c.strokeStyle = "#FFF3CF"; c.lineWidth = 15; c.lineCap = c.lineJoin = "round"; const m = band[0] + band[1] / 2, d = up ? -1 : 1; c.beginPath(); c.moveTo(118, m - d * 14); c.lineTo(150, m + d * 16); c.lineTo(182, m - d * 14); c.stroke();
    c.fillStyle = "rgba(255,255,255,.4)"; c.fillRect(0, band[0], 300, 6); c.fillStyle = "rgba(0,0,0,.3)"; c.fillRect(0, h - 8, 300, 8);
  });
  const truck = (g: number, lamp: boolean) => made(`t${g}${lamp}`, 260, 260, (c) => {
    const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
    for (let i = 0; i < 5; i++) drawGem(c, i % 2 ? g : (g + 1) % 7, 44 + i * 43, 58 + (i % 2) * -18, 40); drawGem(c, g, 130, 46, 44);
    c.fillStyle = "#15171C"; for (const x of [62, 198]) { c.beginPath(); c.arc(x, 232, 26, 0, 7); c.fill(); }
    f("#4C5866", 6, 74, 254, 74, 226, 232, 34, 232); f("#5F6E7E", 6, 74, 130, 74, 130, 232, 34, 232); f("#8798A8", 2, 64, 258, 64, 256, 88, 4, 88); f("#343D48", 24, 168, 236, 168, 233, 184, 27, 184);
    c.fillStyle = "#C6D3DE"; for (const x of [24, 78, 182, 236]) { c.beginPath(); c.arc(x, 76, 5, 0, 7); c.fill(); }
    if (lamp) { c.fillStyle = "#2A2F37"; c.beginPath(); c.arc(130, 126, 36, 0, 7); c.fill(); c.fillStyle = "#FFE9A6"; c.beginPath(); c.arc(130, 126, 27, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(124, 120, 13, 0, 7); c.fill(); }
  });
  const gift = (k: number) => made(`i${k}`, 128, 128, (c) => { const q = ramps[giftGem[k]]; c.fillStyle = q[0]; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.fillStyle = q[1]; c.beginPath(); c.arc(64, 62, 52, 0, 7); c.fill(); c.lineWidth = 4; c.strokeStyle = q[3]; c.stroke(); icon(c, k, 64, 62, 30); });
  function icon(c: C, k: number, x: number, y: number, n: number) {
    c.save(); c.translate(x, y); c.scale(n, n); c.strokeStyle = c.fillStyle = "#fff"; c.lineWidth = 0.42; c.lineCap = "butt"; c.lineJoin = "round";
    if (k === r.MAGNET) { c.beginPath(); c.moveTo(-0.55, 0.8); c.lineTo(-0.55, -0.1); c.arc(0, -0.1, 0.55, Math.PI, 0); c.lineTo(0.55, 0.8); c.stroke(); c.fillStyle = "#FFD779"; c.fillRect(-0.77, 0.5, 0.44, 0.36); c.fillRect(0.33, 0.5, 0.44, 0.36); }
    else if (k === r.SHIELD) { c.beginPath(); c.moveTo(0, -0.95); c.lineTo(0.78, -0.62); c.quadraticCurveTo(0.8, 0.5, 0, 1); c.quadraticCurveTo(-0.8, 0.5, -0.78, -0.62); c.closePath(); c.fill(); }
    else { c.font = "700 1.5px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("×2", 0, 0.1); }
    c.restore();
  }

  /** Rock colours by tunnel, shade and distance, made when colours change. */
  let tones: string[][][] = [], fars: string[] = [];
  function paint() {
    const L = api.look.scheme.light, air = (h: string) => (L ? mix(h, "#ffffff", 0.34) : h);
    fars = looks.map((l) => air(l.far));
    tones = looks.map((l, z) => Array.from({ length: SHADES }, (_, i) => Array.from({ length: FOG + 1 }, (_, f) => mix(air(mix(l.rock[0], l.rock[1], i / (SHADES - 1))), fars[z], (f / FOG) ** 1.15 * 0.97))));
  }
  paint();

  // ---- perspective ----
  let bend = 0, hill = 0, at = 0, far = FAR;
  const K = (z: number) => FOCUS / Math.max(0.6, z + BACK), X = (x: number, z: number, k = K(z)) => W / 2 + (x - eyeX + (z > 0 ? bend * z * z : 0)) * k, Y = (y: number, z: number, k = K(z)) => HORIZON + (EYE - y - (z > 0 ? hill * z * z : 0)) * k;
  const fog = (z: number) => Math.min(FOG, Math.max(0, Math.round((z / far) * FOG))), laneX = (l: number) => (l - 1) * LANE;
  const cartX = () => { const e = s.slide * s.slide * (3 - 2 * s.slide); return laneX(s.from + (s.lane - s.from) * e); };
  function quad(c: C, colour: string, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) { c.fillStyle = colour; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.fill(); }
  const zoneAt = (z: number) => (z < since ? before : s.zone);

  function cave(c: C, L: number, R: number, T: number, B: number) {
    const z0 = zoneAt(at + 30), t = tones[z0];
    c.fillStyle = fars[z0]; c.fillRect(X(-8, 60), Y(10, 60), X(8, 60) - X(-8, 60), Y(-1, 60) - Y(10, 60));
    const gx = X(0, FAR), gy = Y(3, FAR), g = z0 === r.DARK ? 2.2 : 7; c.globalAlpha = 0.85; c.drawImage(glow(z0 === r.DARK ? ramps[3][1] : "#ffffff"), gx - g / 2, gy - g / 2, g, g); c.globalAlpha = 1;
    const first = Math.floor((at - BACK + 1) / RING), last = Math.floor((at + FAR) / RING);
    for (let i = last - (last % 2); i >= first; i--) {
      // Far away every second ring is enough.
      const wide = i % 2 === 0 && (i + 1) * RING - at > 28 ? 2 : 1; if (i % 2 && i * RING - at > 28) continue;
      const za = Math.max(-BACK + 1.1, i * RING - at), zb = (i + wide) * RING - at, cut = (za - (i * RING - at)) / RING, ka = K(za), a = jitter[((i % 64) + 64) % 64], b = jitter[(((i + wide) % 64) + 64) % 64], q = tones[zoneAt(i * RING + 1)] ?? t, f = fog((za + zb) / 2);
      const px = (j: number) => X(a[j][0] + (b[j][0] - a[j][0]) * cut, za, ka), py = (j: number) => Y(a[j][1] + (b[j][1] - a[j][1]) * cut, za, ka);
      // Each ring reaches a little under the one before it, which hides the seams without outlines.
      const ze = zb + (zb < 60 ? 0.35 + zb * 0.02 : 1), ke = K(ze), ex = (j: number) => X(b[j][0], ze, ke), ey = (j: number) => Y(b[j][1], ze, ke);
      for (let j = 0; j < 9; j++) {
        const n = Math.min(SHADES - 1, Math.max(0, Math.round(light[j] + hash(i, j + 50) * 2.4)));
        // Two triangles in different light make it look cut.
        if (zb >= 34 || lite) quad(c, q[n][f], px(j), py(j), px(j + 1), py(j + 1), ex(j + 1), ey(j + 1), ex(j), ey(j));
        else { const u = ex(j) * 0.04, o = ey(j) * 0.04; c.fillStyle = q[n][f]; c.beginPath(); c.moveTo(px(j), py(j)); c.lineTo(px(j + 1), py(j + 1)); c.lineTo(ex(j + 1), ey(j + 1)); c.lineTo(ex(j + 1) * 0.96 + u, ey(j + 1) * 0.96 + o); c.fill(); c.fillStyle = q[Math.min(SHADES - 1, n + 1)][f]; c.beginPath(); c.moveTo(px(j), py(j)); c.lineTo(ex(j), ey(j)); c.lineTo(ex(j + 1), ey(j + 1)); c.fill(); }
      }
      quad(c, q[2 + (((i % 2) + 2) % 2 ? 1 : 0)][f], px(0), py(0), px(9), py(9), ex(9), ey(9), ex(0), ey(0));
    }
    // Sleepers, then rails.
    const near = -BACK + 1.3, zn = s.zone === r.DARK || lite ? 30 : 52, wood = looks[s.zone].wood, pegs = Math.floor((at + zn) / PEG);
    for (let i = pegs; i * PEG - at > near; i--) {
      const z = i * PEG - at, ka = K(z), kb = K(z + 0.42), ya = Y(0.02, z, ka), yb = Y(0.02, z + 0.42, kb), f = fog(z * 1.1); if (ya - yb < 0.012) continue;
      c.fillStyle = mix(wood, fars[zoneAt(i * PEG)], (f / FOG) * 0.95); c.beginPath();
      for (let l = 0; l < 3; l++) { if (pit(l, i * PEG)) continue; const x = laneX(l); c.moveTo(X(x - 0.82, z, ka), ya); c.lineTo(X(x + 0.82, z, ka), ya); c.lineTo(X(x + 0.82, z + 0.42, kb), yb); c.lineTo(X(x - 0.82, z + 0.42, kb), yb); } c.fill();
    }
    // Rails in three lengths, paler with distance.
    for (const [from, to, f, shadow] of rails) {
      const ka = K(from), kb = K(to), ya = Y(0.12, from, ka), yb = Y(0.12, to, kb), ga = Y(0.02, from, ka), gb = Y(0.02, to, kb);
      for (let pass = shadow ? 0 : 1; pass < 2; pass++) {
        c.fillStyle = pass ? mix("#DCE6EE", fars[s.zone], f) : "rgba(0,0,0,.3)"; c.beginPath();
        for (let l = 0; l < 3; l++) for (const side of [-0.52, 0.52]) { const x = laneX(l) + side, x0 = pass ? x - 0.065 : x, x1 = pass ? x + 0.065 : x + 0.16, a = pass ? ya : ga, b = pass ? yb : gb; c.moveTo(X(x0, from, ka), a); c.lineTo(X(x1, from, ka), a); c.lineTo(X(x1, to, kb), b); c.lineTo(X(x0, to, kb), b); }
        c.fill();
      }
    }
  }
  const rails: [number, number, number, boolean][] = [[40, 62, 0.8, false], [26, 40, 0.6, false], [16, 26, 0.45, false], [9, 16, 0.3, true], [4, 9, 0.18, true], [-BACK + 1.3, 4, 0.05, true]];
  const pit = (l: number, z: number) => { for (const o of s.things) if (o.k === r.PIT && o.lane === l && z > o.z - 0.2 && z < o.z + o.len) return true; return false; };

  function chasm(c: C, o: r.Thing) {
    const a = Math.max(-BACK + 1.2, o.z - at), b = o.z + o.len - at; if (b < -BACK + 1.4 || a > far) return;
    const left = s.things.some((q) => q.k === r.PIT && q.z === o.z && q.lane === o.lane - 1), right = s.things.some((q) => q.k === r.PIT && q.z === o.z && q.lane === o.lane + 1), x0 = laneX(o.lane) - (left || o.lane ? LANE / 2 + 0.01 : 2), x1 = laneX(o.lane) + (right || o.lane < 2 ? LANE / 2 + 0.01 : 2), q = looks[s.zone], g = ramps[q.gems[0]];
    c.globalAlpha = Math.min(1, (far - a) / 14); c.save(); c.beginPath(); c.moveTo(X(x0, a), Y(0, a)); c.lineTo(X(x1, a), Y(0, a)); c.lineTo(X(x1, b), Y(0, b)); c.lineTo(X(x0, b), Y(0, b)); c.closePath(); c.fillStyle = "#07060C"; c.fill(); c.clip();
    // The far wall of the hole, lit from below.
    const wall = c.createLinearGradient(0, Y(0, b), 0, Y(-3.4, b)); wall.addColorStop(0, mix(q.rock[1], "#000000", 0.25)); wall.addColorStop(0.5, q.rock[0]); wall.addColorStop(1, g[1]); c.fillStyle = wall; c.fillRect(X(x0, b), Y(0, b), X(x1, b) - X(x0, b), Y(-3.6, b) - Y(0, b)); c.restore();
    c.strokeStyle = "#F4B733"; c.lineWidth = 0.1 * K(a); c.beginPath(); c.moveTo(X(x0, a), Y(0, a)); c.lineTo(X(x1, a), Y(0, a)); c.stroke(); c.lineWidth = 0.07 * K(b); c.beginPath(); c.moveTo(X(x0, b), Y(0, b)); c.lineTo(X(x1, b), Y(0, b)); c.stroke(); c.globalAlpha = 1;
  }

  const sprite = (c: C, e: CanvasImageSource, x: number, y: number, z: number, w: number, h: number) => { const k = K(z); c.drawImage(e, X(x, z, k) - (w * k) / 2, Y(y, z, k) - h * k, w * k, h * k); };
  /** Sides and top of a block; its front is a picture drawn over it. */
  function box(c: C, x: number, w: number, y0: number, y1: number, z: number, deep: number, side: string, top: string) {
    const ka = K(z), kb = K(z + deep), l = x - w / 2, q = x + w / 2;
    if (X(l, z + deep, kb) < X(l, z, ka)) quad(c, side, X(l, z, ka), Y(y0, z, ka), X(l, z, ka), Y(y1, z, ka), X(l, z + deep, kb), Y(y1, z + deep, kb), X(l, z + deep, kb), Y(y0, z + deep, kb));
    if (X(q, z + deep, kb) > X(q, z, ka)) quad(c, side, X(q, z, ka), Y(y0, z, ka), X(q, z, ka), Y(y1, z, ka), X(q, z + deep, kb), Y(y1, z + deep, kb), X(q, z + deep, kb), Y(y0, z + deep, kb));
    if (Y(y1, z + deep, kb) < Y(y1, z, ka)) quad(c, top, X(l, z, ka), Y(y1, z, ka), X(q, z, ka), Y(y1, z, ka), X(q, z + deep, kb), Y(y1, z + deep, kb), X(l, z + deep, kb), Y(y1, z + deep, kb));
  }
  const shade = (c: C, x: number, z: number, w: number, a: number) => { const k = K(z); c.fillStyle = `rgba(4,4,12,${a})`; c.beginPath(); c.ellipse(X(x, z, k), Y(0.02, z, k), (w * k) / 2, w * k * 0.17, 0, 0, 7); c.fill(); };

  function thing(c: C, o: r.Thing, z: number) {
    const x = laneX(o.lane), bad = looks[s.zone].bad;
    if (o.k === r.LOW) { box(c, x, 2, 0.12, 0.82, z, 0.4, "#9A6A14", "#FFD879"); const k = K(z), w = 2 * k; c.drawImage(board(true), X(x, z, k) - w / 2, Y(0.84, z, k), w, 0.74 * k); c.fillStyle = "#3A2A1E"; for (const d of [-0.8, 0.8]) c.fillRect(X(x + d - 0.09, z, k), Y(0.12, z, k), 0.18 * k, 0.12 * k); }
    else if (o.k === r.HIGH) { const k = K(z), w = LANE * 0.99 * k; c.fillStyle = "#3A2A1E"; for (const d of [-1, 1]) c.fillRect(X(x + d * 1 - 0.09, z, k), Y(1.35, z, k), 0.18 * k, 1.35 * k); c.drawImage(board(false), X(x, z, k) - w / 2, Y(3.3, z, k), w, 2.05 * k); }
    else if (o.k === r.ROCK) { shade(c, x, z, 2.5, 0.4); sprite(c, boulder(bad), x, -0.05, z, 2.35, 2.7); }
    else if (o.k === r.WAGON) { const n = Math.min(4, o.z + o.len - (z + at)); if (n < 0.4) return; box(c, x, 1.9, 0.3, 1.6, z, n - 0.35, "#39434E", "#222833"); const k = K(z); if (z > -BACK + 1.4) { c.drawImage(truck(bad, false), X(x, z, k) - 1.02 * k, Y(2.05, z, k), 2.04 * k, 2.05 * k); } }
    else if (o.k === r.COMING) { const k = K(z); c.globalAlpha *= 0.5; quad(c, "#FFE9A6", X(x - 0.5, z), Y(0.05, z), X(x + 0.5, z), Y(0.05, z), X(x + 0.95, z - 7), Y(0.05, Math.max(-BACK + 1, z - 7)), X(x - 0.95, z - 7), Y(0.05, Math.max(-BACK + 1, z - 7))); c.globalAlpha *= 2; c.drawImage(truck(4, true), X(x, z, k) - 1.05 * k, Y(2.15, z, k), 2.1 * k, 2.15 * k); if (lite) return; const g = (3 + Math.sin(clock * 20) * 0.2) * k; c.globalAlpha *= 0.8; c.drawImage(glow("#FFE9A6"), X(x, z, k) - g / 2, Y(1.12, z, k) - g / 2, g, g); }
    else if (o.k === r.DROP) {
      const v = r.speed(s), tell = z / v, fall = Math.min(1, Math.max(0, (0.85 - tell) / 0.35)), y = 5.6 * (1 - fall * fall) - 0.05, k = K(z);
      // A ring on the track says where it will come down.
      if (fall < 1) { c.strokeStyle = c.fillStyle = ramps[bad][2]; c.lineWidth = 0.12 * k; const p = 0.8 + 0.2 * Math.sin(clock * 12); c.beginPath(); c.ellipse(X(x, z, k), Y(0.03, z, k), 0.95 * k * p, 0.34 * k * p, 0, 0, 7); c.stroke(); c.beginPath(); c.ellipse(X(x, z, k), Y(0.03, z, k), 0.4 * k * p, 0.14 * k * p, 0, 0, 7); c.fill(); }
      const w = 2.3 * k, h = 2.6 * k, shiver = fall === 0 && tell < 1.8 ? Math.sin(clock * 60) * 0.05 * k : 0; c.save(); c.translate(X(x, z, k) + shiver, Y(y, z, k)); c.scale(1, -1); c.drawImage(boulder(bad), -w / 2, 0, w, h); c.restore(); if (fall === 1) shade(c, x, z, 2.5, 0.4);
    }
  }
  function frameOf(c: C, i: number, z: number) {
    const k = K(z), q = mix(looks[s.zone].wood, fars[zoneAt(z + at)], (fog(z) / FOG) * 0.9), hi = mix(q, "#ffffff", 0.16), lo = mix(q, "#000000", 0.25), bar = (x: number, y0: number, y1: number, w: number) => { c.fillStyle = q; c.fillRect(X(x - w / 2, z, k), Y(y1, z, k), w * k, (y1 - y0) * k); c.fillStyle = hi; c.fillRect(X(x - w / 2, z, k), Y(y1, z, k), w * 0.28 * k, (y1 - y0) * k); };
    bar(-3.95, 0, 6.2, 0.42); bar(3.95, 0, 6.2, 0.42); c.fillStyle = q; c.fillRect(X(-4.5, z, k), Y(6.7, z, k), 9 * k, 0.55 * k); c.fillStyle = lo; c.fillRect(X(-4.5, z, k), Y(6.28, z, k), 9 * k, 0.13 * k); c.fillStyle = hi; c.fillRect(X(-4.5, z, k), Y(6.7, z, k), 9 * k, 0.1 * k);
    // Lamps hang on alternate sides.
    if (lite) return; const x = i % 2 ? -3.1 : 3.1, g = 2.6 * k; c.fillStyle = lo; c.fillRect(X(x, z, k) - 0.03 * k, Y(6.2, z, k), 0.06 * k, 0.6 * k); c.drawImage(glow("#FFD98A"), X(x, z, k) - g / 2, Y(5.4, z, k) - g / 2, g, g); c.fillStyle = "#FFF1C4"; c.beginPath(); c.arc(X(x, z, k), Y(5.4, z, k), 0.2 * k, 0, 7); c.fill();
  }
  /** The rock face at a fork. Its three openings glow in the colours of the tunnels until one is entered. */
  function face(c: C, z: number, kinds: number[], chosen: number, L: number, R: number, T: number) {
    if (z < -BACK + 0.9) return; const k = K(z), q = tones[before][1], f = fog(z * 0.8), a = Math.min(1, (FAR - z) / 16); c.globalAlpha = a;
    const arch = (x: number) => { c.moveTo(X(x - 0.98, z, k), Y(-0.02, z, k)); c.lineTo(X(x - 0.98, z, k), Y(2.6, z, k)); c.lineTo(X(x - 0.6, z, k), Y(3.4, z, k)); c.lineTo(X(x, z, k), Y(3.75, z, k)); c.lineTo(X(x + 0.6, z, k), Y(3.4, z, k)); c.lineTo(X(x + 0.98, z, k), Y(2.6, z, k)); c.lineTo(X(x + 0.98, z, k), Y(-0.02, z, k)); c.closePath(); };
    const x0 = Math.min(L, X(-8, z, k)), x1 = Math.max(R, X(8, z, k)), y0 = Math.min(T, Y(10, z, k));
    kinds.forEach((n, l) => { if (chosen >= 0) return; const g = c.createLinearGradient(0, Y(3.7, z, k), 0, Y(0, z, k)); g.addColorStop(0, mix(looks[n].rock[0], "#000000", 0.2)); g.addColorStop(0.75, n === r.DARK ? "#11162E" : looks[n].far); g.addColorStop(1, looks[n].rock[1]); c.fillStyle = g; c.beginPath(); arch(laneX(l)); c.fill(); });
    c.fillStyle = q[f]; c.beginPath(); c.rect(x0, y0, x1 - x0, Y(0, z, k) - y0); for (let l = 0; l < 3; l++) arch(laneX(l)); c.fill("evenodd");
    // Facets on the rock, and a crystal frame around each way.
    for (let i = 0; i < 20; i++) { const low = i >= 14, x = low ? (i % 2 ? -1 : 1) * (4.6 + ((i - 14) >> 1) * 1.6) : -7 + (i % 7) * 2.3 + hash(i, 3), y = low ? 0.9 + hash(i, 5) * 2 : 4.5 + Math.floor(i / 7) * 2.2 + hash(i, 5), w = 1 + hash(i, 7), p = tones[before][2 + Math.floor(hash(i, 9) * 3)][f]; c.fillStyle = p; c.beginPath(); c.moveTo(X(x - w, z, k), Y(y, z, k)); c.lineTo(X(x, z, k), Y(y + w * 0.9, z, k)); c.lineTo(X(x + w, z, k), Y(y + 0.3, z, k)); c.lineTo(X(x + 0.2, z, k), Y(y - 0.5, z, k)); c.fill(); }
    kinds.forEach((n, l) => { const g = ramps[tunnelGem[n]]; c.lineJoin = "round"; c.strokeStyle = g[0]; c.lineWidth = 0.3 * k; c.beginPath(); arch(laneX(l)); c.stroke(); c.strokeStyle = g[2]; c.lineWidth = 0.15 * k; c.stroke(); const p = gem(tunnelGem[n]), w = 0.95 * k; c.drawImage(p, X(laneX(l), z, k) - w / 2, Y(4.4, z, k) - w / 2, w, w); });
    c.globalAlpha = 1;
  }

  function cart(c: C) {
    const x = cartX(), k = K(0), y = s.over && s.by === r.PIT ? -end * end * 16 : s.y, cx = X(x, 0, k), gy = Y(0, 0, k), calm = api.look.calm;
    if (!(s.over && s.by === r.PIT)) shade(c, x, 0, 2.1 * (1 - s.y * 0.2), 0.45);
    if (s.safe > 0 && !s.over && Math.sin(clock * 40) > 0.3) c.globalAlpha = 0.55;
    c.save(); c.translate(cx, gy - y * k); if (s.over && s.by !== r.PIT) { c.translate(0, -Math.sin(Math.min(1, end * 1.8) * Math.PI) * 1.4); c.rotate(end * 2.2 * (s.lane === 0 ? -1 : 1)); } else c.rotate(roll * 0.22); const sq = calm ? 0 : squash; c.scale(k * (1 + sq * 0.14), k * (1 - sq * 0.18));
    const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], -p[i + 1]); c.closePath(); c.fill(); }, disc = (t: string, px: number, py: number, n: number) => { c.fillStyle = t; c.beginPath(); c.arc(px, -py, n, 0, 7); c.fill(); };
    const down = Math.min(1, s.duck * 8), n = r.heap(s), hum = calm || ready ? 0 : Math.sin(clock * 38) * 0.012;
    // Scarf, driver, cargo, then the cart in front of them.
    const hy = 1.62 - down * 0.72 + hum;
    for (let i = 0; i < 2; i++) { const w = Math.sin(clock * 11 + i * 1.7) * 0.1; c.strokeStyle = i ? ramps[2][1] : ramps[2][2]; c.lineWidth = 0.15; c.lineCap = "round"; c.beginPath(); c.moveTo(0.1 - i * 0.2, -(hy - 0.28)); c.quadraticCurveTo(0.35 - roll * 0.5, -(hy - 0.2 + w), 0.62 - i * 0.16 - roll * 0.9, -(hy - 0.1 + w * 2.2 - i * 0.12)); c.stroke(); }
    f("#3B5D7E", -0.42, hy - 0.95, -0.46, hy - 0.45, -0.24, hy - 0.2, 0.24, hy - 0.2, 0.46, hy - 0.45, 0.42, hy - 0.95); disc("#C98E62", -0.34, hy + 0.0, 0.12); disc("#C98E62", 0.34, hy + 0.0, 0.12); disc("#B97E54", 0, hy, 0.33);
    c.fillStyle = "#EBA21F"; c.beginPath(); c.arc(0, -(hy + 0.06), 0.4, Math.PI, 0); c.closePath(); c.fill(); c.fillStyle = "#FFD779"; c.beginPath(); c.arc(-0.08, -(hy + 0.1), 0.27, Math.PI, Math.PI * 1.7); c.fill(); f("#B9740E", -0.48, hy + 0.02, 0.48, hy + 0.02, 0.44, hy + 0.12, -0.44, hy + 0.12); f("#B9740E", -0.05, hy + 0.12, 0.05, hy + 0.12, 0.04, hy + 0.48, -0.04, hy + 0.48);
    const pile = [[-0.55, 1.0, 6], [0.55, 1.0, 0], [-0.28, 1.06, 4], [0.3, 1.06, 1], [-0.62, 1.22, 2], [0.62, 1.22, 5], [0, 1.0, 3], [-0.46, 1.36, 7], [0.46, 1.36, 4]];
    for (const [px, py, g] of pile.slice(0, n * 2 + (n === 4 ? 1 : 0))) { const w = 0.5 + (pop > 0 ? pop * 0.12 : 0); c.drawImage(gem(g), px - w / 2, -(py + w / 2), w, w); }
    for (const d of [-0.55, 0.55]) { disc("#14171D", d, 0.2, 0.22); disc("#8B99A6", d, 0.2, 0.1); }
    f("#1F5C74", -0.92, 1.08, 0.92, 1.08, 0.72, 0.22, -0.72, 0.22); f("#2E86A0", -0.92, 1.08, 0, 1.08, 0, 0.22, -0.72, 0.22); f("#46A9BF", -0.92, 1.08, -0.62, 1.08, -0.5, 0.22, -0.72, 0.22); f("#174758", 0.6, 1.08, 0.92, 1.08, 0.72, 0.22, 0.5, 0.22);
    f("#DCE6EE", -1, 1.02, 1, 1.02, 0.98, 1.18, -0.98, 1.18); f("#93A5B3", -1, 1.02, 1, 1.02, 0.99, 1.07, -0.99, 1.07); f("#12394A", -0.8, 0.52, 0.8, 0.52, 0.78, 0.6, -0.78, 0.6);
    c.drawImage(gem(tunnelGem[s.zone]), -0.22, -1.0, 0.44, 0.44); for (const d of [-0.74, 0.74]) disc("#DCE6EE", d, 0.9, 0.05);
    if (s.shield) { c.globalAlpha = 0.15; disc(ramps[0][2], 0, 0.95, 1.35); c.globalAlpha = 0.95; c.strokeStyle = ramps[0][3]; c.lineWidth = 0.06; c.beginPath(); c.arc(0, -0.95, 1.35, 0, 7); c.stroke(); }
    if (s.magnet > 0) { c.globalAlpha = 0.7; c.strokeStyle = ramps[2][2]; c.lineWidth = 0.07; for (let i = 0; i < 2; i++) { const p = (clock * 1.6 + i / 2) % 1; c.globalAlpha = 0.7 * p; c.beginPath(); c.arc(0, -0.8, 2.6 - p * 1.6, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } }
    c.restore(); c.globalAlpha = 1;
  }

  // ---- the clock ----
  const spark = (x: number, y: number, n: number, hue: string, power = 1) => { if (api.look.calm) return; for (let i = 0; i < n && sparks.length < 90; i++) sparks.push({ x: x + (Math.random() - 0.5) * 0.5, y, z: at + 0.3, vx: (Math.random() - 0.5) * 6 * power, vy: (1 + Math.random() * 4) * power, vz: -Math.random() * 5, t: 0, life: 0.25 + Math.random() * 0.35, hue }); };
  const place = (x: number, y: number, z = 0) => st.toHost(X(x, z), Y(y, z));
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  /** After this frame: waking the stage from inside its own step would start its loop a second time. */
  const shake = (power: number) => queueMicrotask(() => st.shake(power));
  function tell(o: r.Event) {
    const x = cartX(), [px, py] = place(x, 1.4 + s.y);
    switch (o.e) {
      case "jump": api.tone("jump", 0.9); api.buzz(6); squash = -0.6; break;
      case "duck": api.tone("whoosh", 0.8, 0.8); squash = 0.8; break;
      case "slide": api.tone("whoosh", 1.3, 0.7); spark(x, 0.15, 5, "#FFE9A6"); break;
      case "land": api.tone("land", 1.1, 0.7); squash = 1; spark(x - 0.5, 0.1, 4, "#FFE9A6"); spark(x + 0.5, 0.1, 4, "#FFE9A6"); break;
      case "late": roll += s.lane ? 0.5 : -0.5; break;
      case "gem": api.note((o.prize ? 5 : -5) + scale[Math.min(7, o.n - 1)] + (r.heap(s) - 1) * 2, 160, o.prize ? 0.5 : 0.36); pop = 1; if (!api.look.calm) spark(x, 1 + s.y, 2, ramps[o.prize ? 7 : looks[s.zone].gems[0]][3], 0.8); break;
      case "line": api.chime(Math.min(12, 1 + Math.floor(o.chain / 2))); if (o.up) { api.say(`Cargo ×${r.heap(s)}`, px, py - 70, 4); api.burst(px, py, 4, 0.8); api.buzz(14); api.sound("surge", 0.5); } if (o.chain % 4 === 0) api.reward(o.chain % 7, 1, px, py); break;
      case "missed": if (o.down) { api.tone("hit", 0.7, 0.5); api.say(`Cargo ×${r.heap(s)}`, px, py - 60, 7); } break;
      case "near": api.tone("whoosh", 2, 1.4); api.note(12, 120, 0.5); api.say(`Close! +${o.n}`, px, py - 60, 6); api.buzz(12); st.slow(0.45, 130); break;
      case "bump": api.tone("hit"); api.buzz(24); shake(0.5); spark(x, 0.8, 14, "#FFE9A6", 1.4); api.say("Bump!", px, py - 50, 2); break;
      case "block": api.tone("boom", 1.5, 0.8); api.buzz(26); shake(0.6); st.slow(0.3, 180); api.burst(px, py - 30, 0, 1.4); break;
      case "gift": api.tone("power"); api.say(giftName[o.k], px, py - 60, giftGem[o.k]); api.burst(px, py, giftGem[o.k], 0.7); api.buzz(14); break;
      case "zone": { const t = r.tunnels[o.k]; api.tone("whoosh", 0.6, 2); api.sound("surge", 0.5); flash = 1; api.say(t.plus ? `${t.name}: ×${r.times(s)}` : t.name, ...st.toHost(W / 2, 4.4), tunnelGem[o.k]); api.reward(tunnelGem[o.k], s.forks > 3 ? 2 : 1, px, py); api.save(structuredClone(s)); break; }
      case "chase": api.say("Runaway cart!", ...st.toHost(W / 2, 4.4), 7); api.sound("hint"); break;
      case "caught": if (o.n >= o.all * 0.8) { api.say("Caught it!", px, py - 80, 7); api.burst(px, py - 20, 7, 2); api.sound("diamond"); api.reward(7, 3, px, py); st.slow(0.4, 260); } else api.say(`It got away: ${o.n} of ${o.all}`, ...st.toHost(W / 2, 4.4), 7); break;
      case "over": lose(); break;
    }
  }
  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      if (s.over) { end += dt; return; }
      if (ready) return;
      const zone = s.zone, fork = s.fork, here = s.slide < 0.5 ? s.from : s.lane;
      out.length = 0; r.step(s, dt, out);
      if (s.zone !== zone || (fork && !s.fork)) { before = zone; since = fork ? fork.z : s.z; if (fork) gate = { z: fork.z, kinds: fork.kinds, lane: here }; }
      for (const o of out) tell(o); out.length = 0;
      if ((kept += dt) > 4) { kept = 0; api.save(structuredClone(s)); }
    },
    draw(c, m, dt) {
      const calm = api.look.calm, L = -st.left / st.scale, R = W - L, T = -st.top / st.scale, B = H - T; clock += dt;
      // A phone that can't keep up gets a plainer cave.
      if (dt > 0 && !lite) { slowness += (dt - slowness) * 0.02; if (slowness > 0.026) lite = true; }
      const v = ready || s.over ? 0 : r.speed(s), x = cartX(); at = s.z + v * STEP * m;
      eyeX += (x * 0.72 - eyeX) * Math.min(1, dt * 9); const tilt = s.slide < 1 ? (s.lane - s.from) * Math.sin(s.slide * Math.PI) : 0; roll += (tilt - roll) * Math.min(1, dt * 18); squash += (0 - squash) * Math.min(1, dt * 11); flash = Math.max(0, flash - dt * 2); pop = Math.max(0, pop - dt * 7);
      const q = calm ? 0.3 : 1; bend = (Math.sin(at / 130) * 0.0011 + Math.sin(at / 61) * 0.0006) * q; hill = (Math.sin(at / 97 + 1) * 0.0006 - 0.0002) * q;
      far = s.zone === r.DARK ? Math.max(38, r.speed(s) * 1.9) : FAR;
      c.save(); c.translate(W / 2, H * 0.7); if (!calm && Math.abs(roll) > 0.02) c.rotate(roll * -0.012); c.scale(1.02, 1.02); c.translate(-W / 2, -H * 0.7);
      const l2 = L - 1, r2 = R + 1, t2 = T - 1, b2 = B + 1;
      cave(c, l2, r2, t2, b2);
      for (const o of s.things) if (o.k === r.PIT) chasm(c, o);

      // Everything that stands on the ground, from far to near.
      let n = 0; const add = (z: number, kind: number, o: any) => { const e = things[n] ?? (things[n] = { z: 0, kind: 0, o: null }); e.z = z; e.kind = kind; e.o = o; n++; }, stop = s.fork ? s.fork.z - at : 999;
      for (const o of s.things) {
        if (o.gone || o.k === r.PIT) continue; let z = o.z - at; if (o.k === r.COMING) z += Math.max(0, z) * 0.6;
        if (o.k === r.WAGON) { for (let d = 0; d < o.len; d += 4) if (z + d > -BACK + 1 && z + d < far) add(z + d, 1, o); } else if (z > -BACK + 1 && z < far) add(z, 1, o);
      }
      for (const g of s.gems) { const z = g.z - at; if (!g.got && z < Math.min(far, 62) && z > -BACK + 1) add(z, 2, g); }
      for (const g of s.gifts) { const z = g.z - at; if (!g.got && z < far && z > -BACK + 1) add(z, 3, g); }
      for (let i = Math.ceil((at - 3.6) / 9); i * 9 < at + Math.min(far, 66); i++) { const z = i * 9 - at; if (z > stop) break; if (i % 2 === 0) add(z, 4, i); add(z + 2, 5, i); add(z + 5, 5, i + 1000); }
      if (s.fork && stop < FAR) add(stop, 6, null);
      if (gate) { if (gate.z - at < -BACK + 0.9) gate = null; else add(gate.z - at, 7, null); }
      if (s.chase > 0 || s.chaseEnd) add(Math.min(24, (s.chaseEnd || 1e9) - at + 20), 8, null);
      add(0, 9, null);
      things.length = Math.max(n, things.length); for (let i = n; i < things.length; i++) things[i].z = -999;
      things.sort((a, b) => b.z - a.z);
      for (let i = 0; i < n; i++) {
        const { z, kind, o } = things[i]; c.globalAlpha = Math.min(1, Math.max(0, (far - z) / (far * 0.22)));
        if (kind === 1) thing(c, o, z);
        else if (kind === 2) {
          // With the magnet on they come to the cart by themselves.
          const pull = s.magnet > 0 && z < 11 ? Math.min(1, (11 - Math.max(0, z)) / 10) ** 2 : 0, gx = laneX(o.lane) + (x - laneX(o.lane)) * pull, k = K(z), w = (o.prize ? 0.98 : 0.8) * k, g = o.prize ? 7 : looks[zoneAt(o.z)].gems[o.line % 2], turn = calm ? 1 : 0.72 + 0.28 * Math.abs(Math.cos(clock * 2.6 + o.z * 0.35)), y = 0.62 + o.y + (s.y - o.y) * pull;
          if (o.y < 0.1 && z < 26) shade(c, gx, z, 0.8, 0.25); c.drawImage(gem(g), X(gx, z, k) - (w * turn) / 2, Y(y, z, k) - w / 2, w * turn, w);
        } else if (kind === 3) { const k = K(z), w = 1.5 * k, y = 0.95 + (calm ? 0 : Math.sin(clock * 4) * 0.1), gw = 3.2 * k; shade(c, laneX(o.lane), z, 1.2, 0.3); c.globalAlpha *= 0.8; c.drawImage(glow(ramps[giftGem[o.k]][2]), X(laneX(o.lane), z, k) - gw / 2, Y(y, z, k) - gw / 2, gw, gw); c.globalAlpha = 1; c.drawImage(gift(o.k), X(laneX(o.lane), z, k) - w / 2, Y(y, z, k) - w / 2, w, w); }
        else if (kind === 4) frameOf(c, o / 2, z);
        else if (kind === 5) { const look = looks[zoneAt(z + at)], side = hash(o, 1) < 0.5 ? -1 : 1, w = 1.6 + hash(o, 2) * 1.7, k = K(z), g = look.gems[hash(o, 3) < 0.6 ? 0 : 1], px = side * (4.75 + hash(o, 4) * 0.6); if (s.zone === r.DARK) { const gw = w * 2 * k; c.drawImage(glow(ramps[g][1]), X(px, z, k) - gw / 2, Y(0.8, z, k) - gw / 2, gw, gw); } sprite(c, cluster(g, 2 + Math.floor(hash(o, 6) * 5), look.rock[1]), px, -w * 0.12, z, w, w); }
        else if (kind === 6) face(c, z, s.fork!.kinds, -1, l2, r2, t2);
        else if (kind === 7) face(c, z, gate!.kinds, gate!.lane, l2, r2, t2);
        else if (kind === 8) { const k = K(z), e = truck(7, false), hop = Math.abs(Math.sin(clock * 9)) * 0.12, gw = 4 * k; c.globalAlpha = 0.9; run += (laneX(s.runaway) - run) * Math.min(1, dt * 4); c.drawImage(glow("#EAF7FF"), X(run, z, k) - gw / 2, Y(1.2, z, k) - gw / 2, gw, gw); c.globalAlpha = 1; c.drawImage(e, X(run, z, k) - 1 * k, Y(2 + hop, z, k), 2 * k, 2 * k); }
        else cart(c);
      }
      c.globalAlpha = 1;
      for (const p of sparks) { p.t += dt; p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const z = p.z - at, k = K(z); if (z > -BACK + 1.2) { c.globalAlpha = Math.max(0, 1 - p.t / p.life); c.fillStyle = p.hue; const w = 0.09 * k; c.fillRect(X(p.x, z, k) - w / 2, Y(Math.max(0, p.y), z, k) - w / 2, w, w); } } c.globalAlpha = 1;
      sparks = sparks.filter((p) => p.t < p.life && p.z - at > -BACK + 1.2);
      // Streaks of light past the eye, more of them the faster it goes.
      if (!calm && !lite && v > 17) { c.strokeStyle = "#fff"; c.lineCap = "round"; const many = Math.min(16, (v - 16) * 1.3); for (let i = 0; i < many; i++) { const p = (clock * (1.3 + hash(i, 2)) + hash(i, 8)) % 1, a = hash(i, Math.floor(clock * (1.3 + hash(i, 2)) + hash(i, 8))) * 6.28, d = 3.2 + p * p * 11, e = d + 0.5 + p * 1.6; c.globalAlpha = 0.2 * p; c.lineWidth = 0.05; c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * d * 0.8, HORIZON + Math.sin(a) * d); c.lineTo(W / 2 + Math.cos(a) * e * 0.8, HORIZON + Math.sin(a) * e); c.stroke(); } c.globalAlpha = 1; }
      c.restore();
      if (flash > 0) { c.globalAlpha = flash * 0.25; c.fillStyle = looks[s.zone].rock[0]; c.fillRect(L, T, R - L, B - T); c.globalAlpha = 1; }
      words(c, "#ffffff", T, B, v);
    },
    sleep: () => ready && !s.over && Math.abs(cartX() * 0.72 - eyeX) < 0.01,
    paused() { if (!over) { ready = true; if (s.t > 0) api.save(structuredClone(s)); } },
  });
  let run = 0;
  const wordsMade = new Map<string, { pic: HTMLCanvasElement; wide: number }>();

  function words(c: C, ink: string, T: number, B: number, v: number) {
    // Outlined words are slow to draw, so each is made once. Numbers are put together from digits.
    const text = (t: string, x: number, y: number, n: number, colour = ink, w = 700, part = 3) => {
      const px = n * st.scale * Math.min(devicePixelRatio || 1, 2.5), font = `${w} ${px}px Figtree`, key = `${t}|${Math.round(px)}|${colour}|${w}|${part}`; let e = wordsMade.get(key);
      if (!e) { if (wordsMade.size > 120) wordsMade.clear(); const [m, g] = canvas(1, 1); g.font = font; const wide = g.measureText(t).width; m.width = Math.ceil(wide + px * 0.3); m.height = Math.ceil(px * 1.4); g.font = font; g.lineJoin = "round"; g.lineWidth = px * 0.2; g.strokeStyle = "rgba(8,10,20,.62)"; if (part & 1) g.strokeText(t, px * 0.15, px * 1.05); g.fillStyle = colour; if (part & 2) g.fillText(t, px * 0.15, px * 1.05); wordsMade.set(key, (e = { pic: m, wide: wide / px })); }
      c.drawImage(e.pic, x - (e.wide * n) / 2 - n * 0.15, y - n * 1.05, (e.pic.width / px) * n, (e.pic.height / px) * n); return e.wide * n;
    };
    const number = (v: string, x: number, y: number, n: number) => { c.font = `700 ${n}px Figtree`; for (const part of [1, 2]) { let at = x - c.measureText(v).width / 2; for (const d of v) { const w = c.measureText(d).width; text(d, at + w / 2, y, n, ink, 700, part); at += w; } } };
    shown += (s.points - shown) * 0.3; if (s.points - shown < 1) shown = s.points;
    c.textAlign = "center"; c.textBaseline = "alphabetic"; const near = s.fork ? (s.fork.z - s.z) / Math.max(10, v || r.speed(s)) : 9, top = Math.max(T, 0);
    number(Math.round(shown).toLocaleString("en-GB"), W / 2, top + 1.75, 1.5); const n = r.times(s); text(`×${n}`, W / 2, top + 2.75, 0.85, n >= 8 ? ramps[2][2] : n >= 4 ? ramps[4][2] : ramps[6][2]);
    // Power-ups that run out, with what is left of them.
    let y = top + 1.3; for (const [k, left, full] of [[r.SHIELD, s.shield, 1], [r.MAGNET, s.magnet, 9], [r.DOUBLE, s.double, 10]]) if (left > 0) { c.drawImage(gift(k), 0.3, y - 0.55, 1.1, 1.1); c.strokeStyle = "#fff"; c.lineWidth = 0.13; c.beginPath(); c.arc(0.85, y, 0.62, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * left) / full); c.stroke(); y += 1.5; }
    if (s.fork && near < 3.4) {
      const a = Math.min(1, (3.4 - near) * 4), here = s.slide < 0.5 ? s.from : s.lane; c.globalAlpha = a;
      s.fork.kinds.forEach((k, l) => { const g = ramps[tunnelGem[k]], x = 0.1 + l * 2.95, on = l === here, y0 = top + 3.4; c.fillStyle = on ? g[1] : "rgba(10,12,24,.78)"; c.beginPath(); c.roundRect(x, y0, 2.9, 1.95, 0.22); c.fill(); c.lineWidth = on ? 0.12 : 0.06; c.strokeStyle = on ? "#fff" : g[2]; c.stroke(); c.textAlign = "center"; text(r.tunnels[k].name, x + 1.45, y0 + 0.88, 0.76, "#fff"); text(tunnelNote[k], x + 1.45, y0 + 1.6, 0.58, on ? "#fff" : g[2], 600); });
      c.globalAlpha = 1;
    }
    // The first low board, beam and pit come with a nudge.
    if (!s.over && s.t > 11 && api.best < 3000) { const o = s.things.find((q) => q.lane === s.lane && !r.solid(q.k) && q.z > s.z); if (o && (o.z - s.z) / r.speed(s) < 0.9 && s.y <= 0 && s.duck <= 0 && s.taught < 4) { const d = o.k === r.HIGH ? 1 : -1, x = X(cartX(), 0), y2 = Y(3.1, 0) + (api.look.calm ? 0 : Math.sin(clock * 14) * 0.15); c.lineCap = c.lineJoin = "round"; for (const [w, colour] of [[0.62, "rgba(8,10,20,.6)"], [0.34, "#fff"]] as const) { c.lineWidth = w; c.strokeStyle = colour; c.beginPath(); c.moveTo(x - 0.75, y2 - d * 0.35); c.lineTo(x, y2 + d * 0.4); c.lineTo(x + 0.75, y2 - d * 0.35); c.stroke(); } } }
    if (ready && !over) { text(s.t > 0 ? "Tap to carry on" : "Tap to start", W / 2, Math.min(B, H) - 1, 0.95); }
  }

  // ---- touch ----
  function go(way: string) { if (over || api.paused) return; if (ready) { ready = false; api.tone("whoosh"); if (!s.t) api.save(structuredClone(s)); } st.wake(); if (way) { r.swipe(s, way, out); for (const o of out) tell(o); out.length = 0; } }
  let px = 0, py = 0, held = -1, lastWay = "";
  const down = (e: PointerEvent) => { if (e.button) return; e.preventDefault(); held = e.pointerId; px = e.clientX; py = e.clientY; lastWay = ""; go(""); };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== held) return;
    const dx = e.clientX - px, dy = e.clientY - py, ax = Math.abs(dx), ay = Math.abs(dy), way = ax > ay ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down", need = way === lastWay ? 62 : 22;
    if (Math.max(ax, ay) < need) return;
    px = e.clientX; py = e.clientY; lastWay = way; go(way);
  };
  const up = (e: PointerEvent) => { if (e.pointerId === held) held = -1; };
  const keys: Record<string, string> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down", " ": "up" };
  const key = (e: KeyboardEvent) => { const w = keys[e.key]; if (!w || e.repeat || (e.target as Element).closest?.("button, input")) return; e.preventDefault(); go(ready && e.key === " " ? "" : w); };
  st.canvas.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up); addEventListener("keydown", key);
  const tick = window.setInterval(() => { if (!ready) { api.score(s.points); api.status(r.tunnels[s.zone].name); } }, 200);

  const why = ["", "Hit a low board", "Hit a beam", "Into the gap", "Hit the rocks", "Hit a wagon", "Head on", "From above"];
  function lose() {
    over = true; end = 0; api.score(s.points); api.tone(s.by === r.PIT ? "lose" : "boom"); if (s.by !== r.PIT) api.tone("lose", 1, 0.7); api.buzz(40); shake(s.by === r.PIT ? 0.3 : 0.9); st.slow(0.35, 260);
    const [x, y] = place(cartX(), 1); if (s.by !== r.PIT) { api.burst(x, y, 4, 1.4); api.burst(x, y, looks[s.zone].bad, 1); spark(cartX(), 1, 24, "#FFE9A6", 1.8); }
    timer = window.setTimeout(() => api.end({ won: false, title: why[s.by] || "Crash", figures: [["Metres", Math.floor(s.z).toLocaleString("en-GB")], ["Crystals", `${s.crystals}`]], more: { label: "Carry on, shielded", act: () => { r.rescue(s); over = false; ready = true; end = 0; api.save(structuredClone(s)); api.sound("surge", 0.6); st.wake(); } } }), 640);
  }
  if (s.t) { api.score(s.points); api.status(r.tunnels[s.zone].name); }

  return {
    destroy() { clearTimeout(timer); clearInterval(tick); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); removeEventListener("keydown", key); st.destroy(); },
    resize: st.resize, relook() { paint(); st.wake(); },
    demo(): Gesture | null {
      const x = api.width / 2, y = api.height * 0.6; if (over) return null; if (ready) return [[x, y]];
      const f = s.fork && s.fork.z - s.z < r.speed(s) * 1.5 ? r.forkChoice(s, 0.5) : null, p = f !== null ? (f === s.lane ? null : { way: f < s.lane ? "left" : "right", due: 0 }) : r.plan(s);
      if (!p || (p.way === "up" && s.y > 0) || ((p.way === "up" || p.way === "down") && p.due > 0.28)) return null;
      const d = { left: [-60, 0], right: [60, 0], up: [0, -60], down: [0, 60] }[p.way]!; return [[x, y], [x + d[0], y + d[1]]];
    },
  };
}

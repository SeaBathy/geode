// Gem Serpent: drawing and touch. A pool seen from above; the rules are in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, drawCluster, drawGem, glowCanvas, mix, ramps } from "../../art";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
type P = [number, number];
/** Gems for the colours of the rules: far apart in hue and in shape. */
const gemOf = [0, 4, 2, 1, 3, 5, 6, 7], giftGem = [3, 2, 4], giftName = ["Ghost", "Magnet", "Surge"];
/** Water for every stretch of time: depth, light, and the crystals round the edge. */
const pools = [
  { deep: "#0B2B3A", light: "#1E5F6E", line: "#5FC6C8", rim: 6 }, { deep: "#1A1C48", light: "#3A4590", line: "#8FA4F0", rim: 0 }, { deep: "#33143E", light: "#6E3478", line: "#DB93E0", rim: 3 },
  { deep: "#0D3024", light: "#256A4C", line: "#80DDA8", rim: 1 }, { deep: "#3A1A18", light: "#80402C", line: "#F2AC70", rim: 4 }, { deep: "#10101F", light: "#2C3052", line: "#EAF7FF", rim: 7 },
];
const hash = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; hue: string; size: number }
interface Ring { x: number; y: number; t: number; hue: string; size: number }

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? structuredClone(api.saved) : r.begin(Math.floor(api.random() * 2 ** 32)), ready = true, over = false, timer = 0, kept = 0, end = 0;
  let clock = 0, shown = s.points, fade = 1, pool = s.phase % pools.length, before = pool, gulp = 0, pop = 0, look = 0;
  let bits: Bit[] = [], rings: Ring[] = []; const out: r.Event[] = [];

  // ---- the place on the screen: upright, or lying on its side on a wide screen ----
  const EDGE = 0.36; let up = true, k = 1, ox = 0, oy = 0;
  const at = (x: number, y: number): P => (up ? [x, y] : [y, r.AW - x]), turn = (a: number) => (up ? a : a - Math.PI / 2);
  function layout() {
    const w = api.width, h = api.height; up = w < h * 1.15; const unit = up ? Math.min(w / (r.AW + EDGE * 2), h / (r.AH + EDGE * 2 + 2.3)) : Math.min(h / (r.AW + EDGE * 2), w / (r.AH + EDGE * 2 + 3.9)); k = unit / st.scale;
    ox = up ? (w - r.AW * unit) / 2 : (w - (r.AH + 3.6) * unit) / 2 + 3.6 * unit; oy = up ? (h - (r.AH + 2.1) * unit) / 2 + 2.1 * unit : (h - r.AW * unit) / 2;
  }
  const host = (x: number, y: number): P => { const [a, b] = at(x, y), u = k * st.scale; return [ox + a * u, oy + b * u]; };

  // ---- pictures made once for this size ----
  let art = new Map<string, HTMLCanvasElement>();
  const px = () => k * st.scale * Math.min(devicePixelRatio || 1, 2.5);
  function pic(key: string, w: number, h: number, paint: (c: C) => void) { let e = art.get(key); if (!e) { const u = px(), [a, c] = canvas(w * u, h * u); c.scale(u, u); c.translate(w / 2, h / 2); paint(c); art.set(key, (e = a)); } return e; }
  const put = (c: C, e: HTMLCanvasElement, x: number, y: number, w: number, h = w) => c.drawImage(e, x - w / 2, y - h / 2, w, h);
  const gem = (g: number) => pic(`g${g}`, 1, 1, (c) => drawGem(c, g, 0, 0, 0.47)), glow = (hue: string) => pic(`w${hue}`, 2, 2, (c) => { c.drawImage(glowCanvas(128), -1, -1, 2, 2); c.globalCompositeOperation = "source-in"; c.fillStyle = hue; c.fillRect(-1, -1, 2, 2); });
  const rock = (n: number) => pic(`rock${n}`, 2, 2, (c) => { const [e, q] = canvas(256, 256); drawCluster(q, [6, 6, 7, 7, 6, 6][n], 6, 256, 256, mix(pools[n].light, "#ffffff", 0.25), pools[n].deep); c.drawImage(e, -1, -1, 2, 2); });
  const poly = (c: C, colour: string, ...p: number[]) => { c.fillStyle = colour; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  const gift = (n: number) => pic(`gift${n}`, 1.3, 1.3, (c) => {
    const q = ramps[giftGem[n]]; c.fillStyle = q[0]; c.beginPath(); c.arc(0, 0.04, 0.6, 0, 7); c.fill(); c.fillStyle = q[1]; c.beginPath(); c.arc(0, 0, 0.55, 0, 7); c.fill(); c.strokeStyle = q[3]; c.lineWidth = 0.05; c.stroke(); c.strokeStyle = c.fillStyle = "#fff"; c.lineWidth = 0.15; c.lineJoin = "round";
    if (n === r.GHOST) { c.beginPath(); c.moveTo(-0.26, 0.3); c.lineTo(-0.26, -0.04); c.arc(0, -0.04, 0.26, Math.PI, 0); c.lineTo(0.26, 0.3); c.lineTo(0.13, 0.2); c.lineTo(0, 0.3); c.lineTo(-0.13, 0.2); c.closePath(); c.fill(); c.fillStyle = q[0]; for (const x of [-0.1, 0.1]) { c.beginPath(); c.arc(x, -0.05, 0.055, 0, 7); c.fill(); } }
    else if (n === r.MAGNET) { c.beginPath(); c.moveTo(-0.2, 0.28); c.lineTo(-0.2, -0.04); c.arc(0, -0.04, 0.2, Math.PI, 0); c.lineTo(0.2, 0.28); c.stroke(); c.fillStyle = "#FFD779"; c.fillRect(-0.28, 0.18, 0.16, 0.13); c.fillRect(0.12, 0.18, 0.16, 0.13); } else poly(c, "#fff", 0.1, -0.36, -0.22, 0.06, -0.02, 0.06, -0.1, 0.36, 0.22, -0.08, 0.02, -0.08);
  });
  /** The pool with its floor of cut stone and a rim of crystal. */
  const water = (n: number) => pic(`pool${n}${up}${api.look.scheme.light}`, (up ? r.AW : r.AH) + EDGE * 2, (up ? r.AH : r.AW) + EDGE * 2, (c) => {
    const w = up ? r.AW : r.AH, h = up ? r.AH : r.AW, q = pools[n], L = api.look.scheme.light ? 0.06 : 0, deep = mix(q.deep, "#ffffff", L), light = mix(q.light, "#ffffff", L); c.translate(-w / 2, -h / 2); const g = ramps[q.rim];
    c.fillStyle = mix(g[0], "#000000", 0.25); c.beginPath(); c.roundRect(-EDGE, -EDGE, w + EDGE * 2, h + EDGE * 2, 0.5); c.fill(); c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 0.28); c.clip(); c.fillStyle = deep; c.fillRect(0, 0, w, h);
    const m = 1.25, nx = Math.ceil(w / m), ny = Math.ceil(h / m), v = (i: number, j: number): P => [(i + (i > 0 && i < nx ? (hash(i, j) - 0.5) * 0.8 : 0)) * (w / nx), (j + (j > 0 && j < ny ? (hash(j, i + 9) - 0.5) * 0.8 : 0)) * (h / ny)];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = v(i, j), b = v(i + 1, j), d = v(i, j + 1), e = v(i + 1, j + 1), mid = 1 - Math.hypot((i + 0.5) / nx - 0.5, (j + 0.5) / ny - 0.5) * 1.5, f = (z: number) => mix(deep, light, Math.max(0, mid * 0.55 + (hash(i * 3 + z, j) - 0.5) * 0.3)); c.lineWidth = 0.02; for (const [z, t] of [[1, [a, b, d]], [2, [b, e, d]]] as [number, P[]][]) { c.fillStyle = c.strokeStyle = f(z); c.beginPath(); t.forEach((p) => c.lineTo(...p)); c.closePath(); c.fill(); c.stroke(); } }
    // Ripples of light on the floor.
    c.strokeStyle = q.line; c.lineWidth = 0.035; c.globalAlpha = 0.13; for (let i = 0; i < 26; i++) { const x = hash(i, 1) * w, y = hash(i, 2) * h, t = hash(i, 3) * 6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(t) * 0.7, y + Math.sin(t) * 0.5, x + Math.cos(t + 0.8) * 1.3, y + Math.sin(t + 0.8) * 0.9); c.stroke(); } c.globalAlpha = 1; const sh = c.createLinearGradient(0, 0, 0, 0.7); sh.addColorStop(0, "rgba(0,0,0,.4)"); sh.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = sh; c.fillRect(0, 0, w, 0.7); c.restore();
    // The rim: cut stones side by side, lit from the upper left.
    const side = (len: number, put2: (t: number, d: number) => P, lit: number) => { const many = Math.round(len / 0.62); for (let i = 0; i < many; i++) { const a = (i / many) * len, b = ((i + 1) / many) * len, mid = (a + b) / 2, z = hash(i, lit * 10) * 0.25; poly(c, mix(g[1], g[2], lit + z - 0.2), ...put2(a, -EDGE + 0.06), ...put2(b, -EDGE + 0.06), ...put2(mid, -0.12)); poly(c, mix(g[0], g[1], 0.3 + lit * 0.6), ...put2(a, -EDGE + 0.06), ...put2(mid, -0.12), ...put2(a, 0.02)); poly(c, mix(g[0], g[1], 0.6 + lit * 0.4 + z), ...put2(a, 0.02), ...put2(mid, -0.12), ...put2(b, 0.02)); poly(c, mix(g[0], g[1], 0.15 + lit * 0.5), ...put2(b, -EDGE + 0.06), ...put2(mid, -0.12), ...put2(b, 0.02)); } };
    side(w, (t, d) => [t, d], 0.75); side(h, (t, d) => [d, t], 0.6); side(h, (t, d) => [w - d, t], 0.3); side(w, (t, d) => [t, h - d], 0.2); c.strokeStyle = mix(q.line, g[2], 0.5); c.lineWidth = 0.05; c.beginPath(); c.roundRect(0.02, 0.02, w - 0.04, h - 0.04, 0.2); c.stroke(); for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) drawGem(c, q.rim, x - Math.sign(x - w / 2) * -0.1, y - Math.sign(y - h / 2) * -0.1, 0.34);
  });

  // ---- creatures ----
  function tube(c: C, q: { path: number[]; rest: number; x: number; y: number }, len: number, wide: number, colours: [string, string]) {
    const n = Math.max(4, Math.ceil(len / 0.2)), pts: P[] = []; for (let i = 0; i <= n; i++) pts.push(at(...r.trail(q, (i / n) * len))); c.lineCap = c.lineJoin = "round";
    // Three strokes of falling width make a tapering tail.
    for (const [j, extra] of [[0, 0.16], [1, 0]] as P[]) for (const [from, w] of [[0.8, 0.42], [0.62, 0.72], [0, 1]]) { const a = Math.floor(n * (from === 0 ? 0 : from)), b = from === 0 ? Math.floor(n * 0.7) : from === 0.62 ? Math.floor(n * 0.88) : n; c.strokeStyle = colours[j]; c.lineWidth = wide * w + extra; c.beginPath(); for (let i = a; i <= b; i++) c.lineTo(...pts[i]); c.stroke(); }
  }
  function head(c: C, x: number, y: number, a: number, hue: [string, string, string, string], open: number, eye: number, size: number, cross: boolean) {
    const [hx, hy] = at(x, y); c.save(); c.translate(hx, hy); c.rotate(turn(a)); c.scale(size, size);
    if (Math.sin(clock * 2.2) > 0.75 && open < 0.2) { const t = 0.2 + Math.sin(clock * 40) * 0.04; c.strokeStyle = "#E23B5A"; c.lineWidth = 0.05; c.beginPath(); c.moveTo(0.5, 0); c.lineTo(0.5 + t, 0); c.lineTo(0.62 + t, -0.07); c.moveTo(0.5 + t, 0); c.lineTo(0.62 + t, 0.07); c.stroke(); }
    const o = open * 0.22; c.fillStyle = "rgba(0,0,0,.28)"; c.beginPath(); c.ellipse(0.06, 0.1, 0.55, 0.42, 0, 0, 7); c.fill(); if (open > 0.05) poly(c, "#5A1226", 0.1, -0.22, 0.56, -0.1 - o, 0.34, 0, 0.56, 0.1 + o, 0.1, 0.22);
    // Horns, then the two halves of the head so that the mouth can open.
    poly(c, "#FFF1C4", -0.2, -0.28, -0.56, -0.5, -0.02, -0.4); poly(c, "#E7C98A", -0.2, 0.28, -0.56, 0.5, -0.02, 0.4);
    for (const d of [-1, 1]) { c.save(); c.rotate(d * open * 0.28); poly(c, d < 0 ? hue[2] : hue[1], -0.4, 0, -0.36, d * 0.3, 0, d * 0.43, 0.3, d * 0.33, 0.6, d * 0.15, 0.62, 0); poly(c, d < 0 ? hue[3] : mix(hue[1], hue[2], 0.5), -0.3, d * 0.06, 0, d * 0.26, 0.36, d * 0.14, 0.5, d * 0.02, 0.1, 0); c.fillStyle = hue[0]; c.beginPath(); c.arc(0.5, d * 0.075, 0.03, 0, 7); c.fill(); c.restore(); }
    poly(c, hue[1], -0.4, 0, -0.1, -0.1, 0.16, 0, -0.1, 0.1); const blink = (clock % 3.1) > 3; for (const d of [-1, 1]) { c.fillStyle = "#fff"; c.beginPath(); c.ellipse(0.1, d * 0.27, 0.145, blink ? 0.02 : 0.135, 0, 0, 7); c.fill(); if (blink) continue; c.fillStyle = "#1A1220"; c.beginPath(); c.arc(0.1 + Math.cos(eye) * 0.055, d * 0.27 + Math.sin(eye) * 0.05, 0.075, 0, 7); c.fill(); if (cross) { c.strokeStyle = hue[0]; c.lineWidth = 0.07; c.beginPath(); c.moveTo(-0.04, d * 0.38); c.lineTo(0.24, d * 0.2); c.stroke(); } } c.restore();
  }
  const green: [string, string, string, string] = ["#083E3A", "#1C8F7A", "#4FD0AE", "#B8F5DF"];

  function serpent(c: C) {
    const n = s.body.length, len = n ? r.behind(s, n - 1) + 0.34 : r.NECK, dead = over ? Math.min(1, end * 2.2) : 0, skin: [string, string] = s.surge > 0 ? ["#8A4A06", "#FFB93C"] : ["#062C2B", "#1C7F70"]; c.globalAlpha = (s.ghost > 0 ? 0.5 + (s.ghost < 1.6 ? Math.abs(Math.sin(clock * 9)) * 0.4 : 0) : 1) * (1 - dead * 0.3) * (s.safe > 0 && Math.sin(clock * 30) > 0.4 ? 0.6 : 1); const alpha = c.globalAlpha;
    if (s.surge > 0 || s.magnet > 0) { const [x, y] = at(s.x, s.y); c.globalAlpha = 0.7; const w = 2.6 + Math.sin(clock * 14) * 0.2; put(c, glow(s.surge > 0 ? "#FFB93C" : ramps[2][2]), x, y, w); if (s.magnet > 0) { c.strokeStyle = ramps[2][2]; c.lineWidth = 0.05; for (let i = 0; i < 2; i++) { const p = (clock * 1.2 + i / 2) % 1; c.globalAlpha = 0.5 * p; c.beginPath(); c.arc(x, y, 3.6 * (1 - p) + 0.5, 0, 7); c.stroke(); } } c.globalAlpha = alpha; }
    tube(c, s, len, 0.48, skin);
    // The run at the front throbs when one more would burst it.
    let front = 0; while (front < n && s.body[front].c === s.body[0].c) front++;
    for (let i = n - 1; i >= 0; i--) { const d = r.behind(s, i); if (d < 0.12) continue; const [x, y] = at(...r.trail(s, d)), tail = n > 5 ? Math.max(0, i - n + 5) / 5 : 0, wave = gulp > 0 ? Math.max(0, 1 - Math.abs((1 - gulp) * (n + 3) - i) / 1.6) * 0.16 : 0, beat = front === 2 && i < 2 && !api.look.calm ? Math.sin(clock * 8) * 0.06 + 0.06 : 0, w = (0.68 - tail * 0.18) * (1 + wave + beat) * (1 - dead * 0.15); if (front === 2 && i < 2) put(c, glow(ramps[gemOf[s.body[0].c]][2]), x, y, 1.15); put(c, gem(gemOf[s.body[i].c]), x, y + (dead ? dead * dead * 0.1 * Math.sin(i) : 0), w); }
    let near = 9, eye = 0; for (const g of s.gems) { const d = Math.hypot(g.x - s.x, g.y - s.y); if (d < near) { near = d; eye = Math.atan2(g.y - s.y, g.x - s.x) - s.a; } } look += (Math.max(0, 1 - Math.max(0, near - 0.55) / 0.9) - look) * 0.3;
    // A small mark shows which way it has been told to go.
    if (!ready && !over) { const [x, y] = at(s.x + Math.cos(s.want) * 1.05, s.y + Math.sin(s.want) * 1.05); c.save(); c.translate(x, y); c.rotate(turn(s.want)); c.globalAlpha = 0.55; c.strokeStyle = "#fff"; c.lineWidth = 0.08; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(-0.08, -0.15); c.lineTo(0.08, 0); c.lineTo(-0.08, 0.15); c.stroke(); c.restore(); c.globalAlpha = alpha; }
    const hurt = s.scrape > 0 && Math.sin(clock * 60) > 0; head(c, s.x, s.y, s.a, hurt ? [...ramps[2]] : s.surge > 0 ? [...ramps[4]] : green, over ? 0.6 : look, eye, 1.12 + pop * 0.14, over); c.globalAlpha = 1;
  }
  function rival(c: C, q: r.Rival) {
    const hue = ramps[gemOf[q.c]]; if (q.t < 0) { const [x, y] = at(Math.min(r.AW - 0.5, Math.max(0.5, q.x)), q.y), w = 1 + Math.sin(clock * 14) * 0.15; c.globalAlpha = 0.9; put(c, glow(hue[2]), x, y, 2.6 * w); c.globalAlpha = 1; text(c, "!", x, y + 0.42, 1.2, hue[3]); return; }
    c.save(); c.beginPath(); c.rect(0, 0, up ? r.AW : r.AH, up ? r.AH : r.AW); c.clip(); tube(c, q, q.n * r.GAP + 0.3, 0.38, [hue[0], mix(hue[0], hue[1], 0.6)]); for (let i = q.n; i > 0; i--) { const [x, y] = at(...r.trail(q, i * r.GAP)); put(c, gem(gemOf[q.c]), x, y, i > q.n - 3 ? 0.44 : 0.56); } c.restore(); head(c, q.x, q.y, q.a, [...hue], 0.2, 0, 1, true);
  }
  function beetle(c: C, b: r.Beetle) {
    const [x, y] = at(b.x, b.y), q = ramps[2], grow = Math.min(1, b.t); c.save(); c.translate(x, y); c.rotate(turn(b.a)); c.scale(grow * 0.95, grow * 0.95); if (b.out > 0) c.globalAlpha = 0.5; c.strokeStyle = "#1A0E14"; c.lineWidth = 0.06; c.lineCap = "round"; for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const w = Math.sin(clock * 22 + i * 2 + d) * 0.09; c.beginPath(); c.moveTo(-0.16 + i * 0.16, d * 0.2); c.lineTo(-0.24 + i * 0.2 + w, d * 0.46); c.stroke(); }
    c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.ellipse(0, 0.06, 0.42, 0.34, 0, 0, 7); c.fill(); const j = 0.06 + Math.abs(Math.sin(clock * 7)) * 0.07; for (const d of [-1, 1]) { c.strokeStyle = "#F4E3C0"; c.lineWidth = 0.07; c.beginPath(); c.moveTo(0.32, d * 0.1); c.quadraticCurveTo(0.56, d * (0.16 + j), 0.6, d * j); c.stroke(); } c.fillStyle = "#2A1420"; c.beginPath(); c.arc(0.26, 0, 0.17, 0, 7); c.fill();
    poly(c, q[2], 0.22, 0, 0.1, -0.28, -0.2, -0.3, -0.42, 0); poly(c, q[1], 0.22, 0, 0.1, 0.28, -0.2, 0.3, -0.42, 0); poly(c, q[3], 0.1, -0.06, 0.04, -0.2, -0.16, -0.2, -0.2, -0.06); c.strokeStyle = q[0]; c.lineWidth = 0.04; c.beginPath(); c.moveTo(0.22, 0); c.lineTo(-0.42, 0); c.stroke(); c.fillStyle = "#FFE08A"; for (const d of [-1, 1]) { c.beginPath(); c.arc(0.33, d * 0.08, 0.045, 0, 7); c.fill(); } c.restore();
  }

  // ---- the clock ----
  const burst = (x: number, y: number, n: number, hue: string, power = 1, size = 0.1) => { if (api.look.calm) return; for (let i = 0; i < n && bits.length < 120; i++) { const a = Math.random() * 6.28, v = (1 + Math.random() * 4) * power; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.3 + Math.random() * 0.4, hue, size: size * (0.6 + Math.random()) }); } };
  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  /** After this frame: waking the stage from inside its own step would start its loop a second time. */
  const shake = (power: number) => queueMicrotask(() => st.shake(power));
  function tell(o: r.Event) {
    const [hx, hy] = host(s.x, s.y);
    switch (o.e) {
      case "eat": { const g = gemOf[o.c] ?? 7, [x, y] = host(o.x, o.y); gulp = 1; pop = 1; api.note(-5 + scale[Math.min(9, o.combo - 1)], 150, 0.5); api.buzz(6); burst(o.x, o.y, 7, ramps[o.c === 7 ? 7 : g][2]); rings.push({ x: o.x, y: o.y, t: 0, hue: ramps[g][2], size: 0.9 }); if (o.c === 7) { api.sound("diamond"); api.say(`+${o.n}`, x, y - 30, 7); api.burst(x, y, 7, 1); api.reward(7, 2, x, y); } else if (s.eaten % 12 === 0) api.reward(g, 1, x, y); if (o.combo % 4 === 0 && o.combo <= 16) api.say(`×${r.times(s)}`, hx, hy - 50, 4); break; }
      case "burst": { const g = gemOf[o.c]; api.chime(Math.min(12, o.chain * 3 + o.n - 2)); api.buzz(12 + o.chain * 6); for (const [x, y] of o.at) { burst(x, y, 6, ramps[g][2], 1.3, 0.13); rings.push({ x, y, t: 0, hue: ramps[g][3], size: 1.1 }); } const m = o.at[Math.floor(o.at.length / 2)], [x, y] = host(...m); api.burst(x, y, g, Math.min(1.8, 0.4 + o.chain * 0.35 + o.n * 0.06)); api.say(o.chain > 1 ? `Chain ×${o.chain}! +${o.points}` : `+${o.points}`, x, y - 40 - o.chain * 22, g); if (o.chain > 1 || o.n > 3) { api.reward(g, Math.min(4, o.chain), x, y); st.slow(0.4, 160 + o.chain * 40); } else if (s.bursts % 2 === 0) api.reward(g, 1, x, y); break; }
      case "gift": api.tone("power"); api.say(giftName[o.k], hx, hy - 50, giftGem[o.k]); api.burst(hx, hy, giftGem[o.k], 0.8); api.buzz(14); break;
      case "close": api.tone("whoosh", 1.8); api.say(`Close! +${o.n}`, hx, hy - 46, 6); break;
      case "scrape": api.tone("hit", 1.4, 0.8); api.buzz(16); burst(s.x, s.y, 8, "#FFE9A6", 1.2); st.slow(0.35, 130); break;
      case "cut": { const [x, y] = host(o.x, o.y); api.tone("hit", 0.7); api.say(`Bitten! −${o.n}`, x, y - 30, 2); shake(0.35); api.buzz(22); burst(o.x, o.y, 10, ramps[2][2]); break; }
      case "smash": { const [x, y] = host(o.x, o.y); api.tone("boom", 1.7, 0.6); api.burst(x, y, 2, 0.9); api.say(`+${o.n}`, x, y - 30, 4); burst(o.x, o.y, 14, "#FFE9A6", 1.5, 0.14); api.buzz(14); break; }
      case "broke": { const [x, y] = host(o.x, o.y); api.tone("boom", 1.1); api.sound("surge", 0.7); api.burst(x, y, 5, 1.8); api.say(`Rival down! +${o.n}`, x, y - 40, 5); api.reward(5, 3, x, y); shake(0.4); st.slow(0.3, 300); api.buzz(26); burst(o.x, o.y, 26, ramps[5][2], 2, 0.15); break; }
      case "pillar": api.tone("land", 0.6, 0.8); break; case "beetle": api.tone("hit", 2, 0.4); break; case "rich": api.sound("hint", 0.6); break;
      case "beam": api.note(14, 220, 0.3); break; case "fire": api.tone("shoot", 0.5, 2); api.tone("boom", 1.9, 0.4); break;
      case "rival": api.tone("lose", 1.6, 0.5); api.say("A rival!", ...host(r.AW / 2, 2), 5); break;
      case "phase": before = pool; pool = o.n % pools.length; fade = 0; api.reward(pools[pool].rim, 1, hx, hy); api.save(structuredClone(s)); break;
      case "over": lose(); break;
    }
  }
  const st = stage(api, {
    reach: false,
    width: 10, height: 10,
    step(dt) { if (s.over) { end += dt; return; } if (ready) return; out.length = 0; r.step(s, dt, out); for (const o of out) tell(o); out.length = 0; if ((kept += dt) > 4) { kept = 0; api.save(structuredClone(s)); } },
    draw(c, _, dt) {
      const S = api.look.scheme, calm = api.look.calm, w = up ? r.AW : r.AH, h = up ? r.AH : r.AW; clock += dt; gulp = Math.max(0, gulp - dt * 2.6); pop = Math.max(0, pop - dt * 6); fade = Math.min(1, fade + dt * 0.8);
      c.save(); c.translate((ox - st.left) / st.scale, (oy - st.top) / st.scale); c.scale(k, k);
      put(c, water(fade < 1 ? before : pool), w / 2, h / 2, w + EDGE * 2, h + EDGE * 2); if (fade < 1) { c.globalAlpha = fade; put(c, water(pool), w / 2, h / 2, w + EDGE * 2, h + EDGE * 2); c.globalAlpha = 1; }
      if (!calm) { c.strokeStyle = pools[pool].line; c.lineWidth = 0.04; for (let i = 0; i < 7; i++) { const p = (clock * 0.22 + i / 7) % 1, x = 1.6 + hash(i, Math.floor(clock * 0.22 + i / 7)) * (w - 3.2), y = 1.2 + hash(i + 9, Math.floor(clock * 0.22 + i / 7)) * (h - 2.4); c.globalAlpha = 0.22 * Math.sin(p * Math.PI); c.beginPath(); c.ellipse(x, y, 0.3 + p * 1.2, 0.2 + p * 0.85, 0, 0, 7); c.stroke(); } c.globalAlpha = 1; }
      // Where a pillar is about to grow.
      for (const p of s.pillars) if (p.t < 0) { const [x, y] = at(p.x, p.y), q = 1 + p.t / 1.8; c.strokeStyle = "#FFE08A"; c.lineWidth = 0.07; c.globalAlpha = 0.5 + 0.4 * Math.sin(clock * 12); c.beginPath(); c.arc(x, y, p.r, 0, 7); c.stroke(); c.fillStyle = "#FFE08A"; c.globalAlpha = 0.18; c.beginPath(); c.arc(x, y, p.r * q, 0, 7); c.fill(); c.globalAlpha = 1; }
      for (const b of s.beams) ray(c, b, false);
      const first = s.body[0]?.c, pair = s.body.length > 1 && s.body[1].c === first && s.body[2]?.c !== first;
      for (const g of s.gems) { const [x, y] = at(g.x, g.y), q = Math.min(1, g.t * 4), bob = calm ? 0 : Math.sin(clock * 2.6 + g.x * 3) * 0.05, go = g.life && g.life - g.t < 2 && Math.sin(clock * 14) > 0 ? 0.35 : 1, n = g.rich ? 7 : gemOf[g.c]; c.globalAlpha = 0.3 * go; c.fillStyle = "#000"; c.beginPath(); c.ellipse(x, y + 0.36, 0.3 * q, 0.12 * q, 0, 0, 7); c.fill(); if (g.rich || (pair && g.c === first)) { c.globalAlpha = (0.55 + 0.25 * Math.sin(clock * 7)) * go; put(c, glow(ramps[n][2]), x, y, g.rich ? 2.6 : 2); } c.globalAlpha = go; put(c, gem(n), x, y - bob, (g.rich ? 1.05 : 0.84) * (q < 1 ? q * (1.6 - q * 0.6) : 1)); } c.globalAlpha = 1;
      for (const g of s.gifts) { const [x, y] = at(g.x, g.y); c.globalAlpha = 0.6; put(c, glow(ramps[giftGem[g.k]][2]), x, y, 2.8 + Math.sin(clock * 5) * 0.2); c.globalAlpha = g.life < 2.2 && Math.sin(clock * 14) > 0 ? 0.4 : 1; put(c, gift(g.k), x, y, 1.3); } c.globalAlpha = 1;
      const order = s.pillars.filter((p) => p.t >= 0).sort((a, b) => at(a.x, a.y)[1] - at(b.x, b.y)[1]);
      for (const p of order) { const [x, y] = at(p.x, p.y); c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.arc(x, y, p.r * 1.04, 0, 7); c.fill(); }
      for (const b of s.beetles) beetle(c, b); for (const q of s.rivals) rival(c, q); serpent(c);
      for (const p of order) { const [x, y] = at(p.x, p.y), q = Math.min(1, p.t * 5) * Math.min(1, p.life * 1.5), w2 = p.r * 2.9; c.drawImage(rock(pool), x - (w2 * q) / 2, y - w2 * 0.78 * q + p.r * 0.36, w2 * q, w2 * q); }
      for (const b of s.beams) ray(c, b, true);
      for (const q of rings) { q.t += dt * 2.6; const [x, y] = at(q.x, q.y); c.globalAlpha = Math.max(0, 1 - q.t); c.strokeStyle = q.hue; c.lineWidth = 0.09 * (1 - q.t) + 0.02; c.beginPath(); c.arc(x, y, 0.3 + q.t * q.size, 0, 7); c.stroke(); } rings = rings.filter((q) => q.t < 1);
      for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - dt * 3; b.vy *= 1 - dt * 3; const [x, y] = at(b.x, b.y), q = Math.max(0, 1 - b.t / b.life); c.globalAlpha = q; c.fillStyle = b.hue; c.save(); c.translate(x, y); c.rotate(b.t * 9); c.fillRect(-b.size * q, -b.size * q, b.size * 2 * q, b.size * 2 * q); c.restore(); } bits = bits.filter((b) => b.t < b.life); c.globalAlpha = 1;
      words(c, S.text, S.soft, w, h); c.restore();
    },
    sleep: () => ready && !s.over && !bits.length && !rings.length && fade === 1,
    paused() { if (!over) { ready = true; if (s.t > 0) api.save(structuredClone(s)); } },
  });
  function ray(c: C, b: r.Beam, hot: boolean) {
    const [x0, y0] = at(b.x - (b.a ? 0 : b.x), b.a ? 0 : b.y), [x1, y1] = at(b.a ? b.x : r.AW, b.a ? r.AH : b.y);
    if (b.t <= 0 && !hot) { const q = 1 + b.t / 1.7; c.strokeStyle = ramps[2][2]; c.lineWidth = 0.07; c.globalAlpha = 0.35 + 0.55 * q * Math.abs(Math.sin(clock * (6 + q * 10))); c.setLineDash([0.35, 0.22]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]); c.globalAlpha = 0.16 * q; c.lineWidth = 0.68; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.globalAlpha = 1; for (const [x, y] of [[x0, y0], [x1, y1]]) put(c, gem(2), x, y, 0.7 + q * 0.25); }
    if (b.t > 0 && hot) { const q = Math.max(0, 1 - b.t / 0.7); for (const [w, hue, a] of [[0.95, ramps[2][1], 0.45], [0.6, ramps[2][2], 0.9], [0.26, "#ffffff", 1]] as [number, string, number][]) { c.globalAlpha = a * Math.min(1, q * 2.4); c.strokeStyle = hue; c.lineWidth = w * Math.min(1, q * 2); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } c.globalAlpha = 1; for (const [x, y] of [[x0, y0], [x1, y1]]) put(c, gem(2), x, y, 0.95); }
  }

  const written = new Map<string, { e: HTMLCanvasElement; w: number }>();
  function text(c: C, t: string, x: number, y: number, n: number, colour: string, edge = "rgba(8,10,20,.7)") {
    const u = n * px(), key = `${t}|${Math.round(u)}|${colour}|${edge}`; let q = written.get(key);
    if (!q) { if (written.size > 120) written.clear(); const [e, g] = canvas(1, 1), font = `700 ${u}px Figtree`; g.font = font; const wide = g.measureText(t).width; e.width = Math.ceil(wide + u * 0.3); e.height = Math.ceil(u * 1.4); g.font = font; if (edge) { g.lineJoin = "round"; g.lineWidth = u * 0.2; g.strokeStyle = edge; g.strokeText(t, u * 0.15, u * 1.05); } g.fillStyle = colour; g.fillText(t, u * 0.15, u * 1.05); written.set(key, (q = { e, w: wide / u })); }
    c.drawImage(q.e, x - (q.w * n) / 2 - n * 0.15, y - n * 1.05, (q.e.width / u) * n, (q.e.height / u) * n);
  }
  function words(c: C, ink: string, soft: string, w: number, h: number) {
    shown += (s.points - shown) * 0.3; if (s.points - shown < 0.6) shown = s.points; const x = up ? w / 2 : -2, y = up ? -0.78 : h * 0.3, n = up ? 1.5 : Math.round(shown) > 9999 ? 0.95 : 1.15, t = Math.round(shown).toLocaleString("en-GB"); c.textAlign = "center"; c.font = `700 ${n}px Figtree`; c.fillStyle = ink; c.fillText(t, x, y);
    // What everything counts for, and how long the streak still holds.
    const m = r.times(s), mx = up ? w - 1 : -2, my = up ? -1.25 : h * 0.3 + 1.6; c.lineWidth = 0.15; c.strokeStyle = soft; c.globalAlpha = 0.3; c.beginPath(); c.arc(mx, my, 0.74, 0, 7); c.stroke(); c.globalAlpha = 1; if (s.fresh > 0) { c.strokeStyle = api.look.scheme.light ? ramps[4][0] : ramps[4][2]; c.lineCap = "round"; c.beginPath(); c.arc(mx, my, 0.74, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * s.fresh) / 3.2); c.stroke(); } c.font = "700 0.72px Figtree"; c.fillStyle = ink; c.fillText(`×${m}`, mx, my + 0.26);
    let i = 0; for (const [g, left, full] of [[r.GHOST, s.ghost, 6], [r.MAGNET, s.magnet, 8], [r.SURGE, s.surge, 6]]) if (left > 0) { const gx = up ? 1 + i * 1.6 : -2 + (i - 0.5) * 1.5, gy = up ? -1.25 : h * 0.3 + 3.6; put(c, gift(g), gx, gy, 1.15); c.strokeStyle = ink; c.lineWidth = 0.11; c.beginPath(); c.arc(gx, gy, 0.64, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * left) / full); c.stroke(); i++; }
    if (ready && !over) { text(c, s.t > 0 ? "Drag to carry on" : "Drag to steer", w / 2, h - (up ? 2 : 1), 1, "#ffffff"); }
  }

  // ---- touch: a stick that follows the finger, so the smallest drag steers at once ----
  const REACH = 34; let held = -1, sx = 0, sy = 0;
  const aim = (a: number) => r.steer(s, up ? a : a + Math.PI / 2);
  function wake() { if (over || api.paused) return false; st.wake(); if (ready) { ready = false; api.tone("whoosh"); if (!s.t) api.save(structuredClone(s)); } return true; }
  const down = (e: PointerEvent) => { if (e.button) return; e.preventDefault(); held = e.pointerId; sx = e.clientX; sy = e.clientY; wake(); };
  const move = (e: PointerEvent) => { if (e.pointerId !== held || over || api.paused) return; const dx = e.clientX - sx, dy = e.clientY - sy, d = Math.hypot(dx, dy); if (d < 9) return; wake(); aim(Math.atan2(dy, dx)); if (d > REACH) { sx = e.clientX - (dx / d) * REACH; sy = e.clientY - (dy / d) * REACH; } };
  const lift = (e: PointerEvent) => { if (e.pointerId === held) held = -1; };
  const keys: Record<string, P> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }, pressed = new Set<string>();
  const key = (e: KeyboardEvent) => { if ((e.target as Element).closest?.("button, input")) return; if (e.key === " ") { e.preventDefault(); wake(); return; } if (!keys[e.key]) return; e.preventDefault(); if (e.repeat || !wake()) return; pressed.add(e.key); point(); }, free = (e: KeyboardEvent) => { if (pressed.delete(e.key) && pressed.size) point(); };
  function point() { let x = 0, y = 0; for (const q of pressed) { x += keys[q][0]; y += keys[q][1]; } if (x || y) aim(Math.atan2(y, x)); }
  st.canvas.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", lift); addEventListener("pointercancel", lift); addEventListener("keydown", key); addEventListener("keyup", free);
  const tick = window.setInterval(() => { if (!ready) { api.score(s.points); api.status(`${s.body.length} long`); } }, 200);

  const why: Record<string, string> = { self: "Tied in a knot", rock: "Into the crystal", rival: "The rival got you", beam: "Burnt by the beam" };
  function lose() {
    over = true; end = 0; pressed.clear(); api.score(s.points); api.tone("boom", 1.2, 0.8); api.tone("lose"); api.buzz(40); shake(0.7); st.slow(0.25, 260); const [x, y] = host(s.x, s.y); api.burst(x, y, 1, 1.5); for (let i = 0; i < s.body.length; i += 2) burst(...r.trail(s, r.behind(s, i)), 3, ramps[gemOf[s.body[i].c]][2], 0.9);
    timer = window.setTimeout(() => api.end({ won: false, title: why[s.by] ?? "Game over", figures: [["Longest", `${s.most}`], ["Bursts", `${s.bursts}`]], more: { label: "Carry on, shorter", act: () => { r.rescue(s); over = false; ready = true; end = 0; held = -1; api.save(structuredClone(s)); api.sound("surge", 0.6); st.wake(); } } }), 660);
  }
  layout(); if (s.t) { api.score(s.points); api.status(`${s.body.length} long`); }

  return {
    destroy() { clearTimeout(timer); clearInterval(tick); removeEventListener("pointermove", move); removeEventListener("pointerup", lift); removeEventListener("pointercancel", lift); removeEventListener("keydown", key); removeEventListener("keyup", free); st.destroy(); },
    resize() { st.resize(); layout(); art = new Map(); written.clear(); st.wake(); }, relook() { art = new Map(); st.wake(); },
    pilot() { if (over) return null; const b = api.host.getBoundingClientRect(); if (held < 0) return [api.width / 2, api.height * 0.6]; const a = turn(r.plan(s)); return [sx - b.x + Math.cos(a) * REACH * 0.95, sy - b.y + Math.sin(a) * REACH * 0.95]; },
    demo(): Gesture | null { if (over) return null; const x = api.width / 2, y = api.height * 0.6, a = turn(ready ? s.a : r.plan(s, 2)); return [[x, y], [x + Math.cos(a) * 60, y + Math.sin(a) * 60]]; },
  };
}

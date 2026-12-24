// Safe Crossing: drawing and touch. Rows seen from above at a slant; the rules are in rules.ts.
import { STEP, stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, drawCluster, drawGem, glowCanvas, mix, ramps } from "../../art";
import { meta } from "./meta";
import { type Friend, friends, paintFriend, paintLittle } from "./friends";
import * as r from "./rules";

type C = CanvasRenderingContext2D;
/** The world shown, the slant of the rows, their depth and how tall a metre looks. */
const W = 10.2, H = 16, SLANT = 0.13, DEEP = 0.94, TALL = 0.82, FOOT = 11.2;

/** One look for every stretch between two dens. */
const lands = [
  { name: "Meadow", a: "#5FA85B", b: "#569E54", side: "#356E3A", road: "#4A5464", water: "#2F8FB5", gems: [6, 1, 3], rock: "#5E7A66" },
  { name: "Amber hills", a: "#D9A650", b: "#CF9A46", side: "#94622A", road: "#5A4A4A", water: "#2E9C9C", gems: [4, 2, 1], rock: "#A5794A" },
  { name: "Rose garden", a: "#D98BA8", b: "#CF7F9D", side: "#93496A", road: "#54455E", water: "#5A7FD0", gems: [5, 3, 7], rock: "#A0708A" },
  { name: "Ice field", a: "#CFE5F0", b: "#C2DAE8", side: "#7FA3BC", road: "#50627A", water: "#2C6BB0", gems: [7, 0, 6], rock: "#93B0C4" },
  { name: "Night wood", a: "#2F5560", b: "#2A4D58", side: "#17303A", road: "#262B40", water: "#1E4C86", gems: [3, 6, 1], rock: "#3E5F6C" },
  { name: "Ember land", a: "#8C4A48", b: "#824341", side: "#522425", road: "#33282F", water: "#C2571E", gems: [2, 4, 5], rock: "#7A4A46" },
];
const carGems = [[2, 4, 0], [6, 3, 1], [4, 2, 5]], giftGem = [0, 4, 1], giftName = ["Bubble", "Slow traffic", "Lantern"];
const hash = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
interface Puff { x: number; row: number; h: number; vx: number; vh: number; t: number; life: number; hue: string; size: number }

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? structuredClone(api.saved) : r.begin(Math.floor(api.random() * 2 ** 32)), ready = true, over = false, timer = 0, kept = 0, end = 0;
  let cam = Math.max(s.row, 0), camX = 0, clock = 0, squash = 0, flow = 0, idle = 0, shown = s.points, bump = 0;
  let puffs: Puff[] = [], floats: { text: string; x: number; row: number; t: number; hue: string }[] = [];
  const out: r.Event[] = [], who: Friend = friends[(meta.medals ?? []).filter((m) => api.best >= m).length];

  // ---- pictures made once for this size ----
  let art = new Map<string, HTMLCanvasElement>(), made = 0;
  const px = () => st.scale * Math.min(devicePixelRatio || 1, 2.5);
  /** Paints a picture w by h units, with the origin where it will be placed. */
  function pic(key: string, w: number, h: number, ox: number, oy: number, paint: (c: C) => void) { let e = art.get(key); if (!e) { const u = px(), [a, c] = canvas(w * u, h * u); c.scale(u, u); c.translate(ox, oy); paint(c); art.set(key, (e = a)); made++; } return e; }
  const put = (c: C, e: HTMLCanvasElement, x: number, y: number, w: number, h: number, ox: number, oy: number) => c.drawImage(e, x - ox, y - oy, w, h);
  const poly = (c: C, colour: string, ...p: number[]) => { c.fillStyle = colour; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  /** A block standing on the ground: front, right side and top, in the same slant as the world. */
  function block(c: C, x0: number, x1: number, d0: number, d1: number, h0: number, h1: number, front: string, side = mix(front, "#000000", 0.28), top = mix(front, "#ffffff", 0.28)) {
    const p = (x: number, d: number, h: number): [number, number] => [x + d * SLANT, -d * DEEP - h * TALL];
    poly(c, side, ...p(x1, d0, h0), ...p(x1, d1, h0), ...p(x1, d1, h1), ...p(x1, d0, h1)); poly(c, front, ...p(x0, d0, h0), ...p(x1, d0, h0), ...p(x1, d0, h1), ...p(x0, d0, h1)); poly(c, top, ...p(x0, d0, h1), ...p(x1, d0, h1), ...p(x1, d1, h1), ...p(x0, d1, h1));
  }
  const at = (x: number, d: number, h: number): [number, number] => [x + d * SLANT, -d * DEEP - h * TALL];
  const wheel = (c: C, x: number, n = 0.17) => { c.fillStyle = "#14161C"; c.beginPath(); c.arc(x, -n * TALL, n, 0, 7); c.fill(); c.fillStyle = "#8D99A6"; c.beginPath(); c.arc(x, -n * TALL, n * 0.45, 0, 7); c.fill(); };
  /** Cars drive right; the picture is mirrored for the other way, with the side drawn again so that the light stays. */
  const car = (look: number, gem: number, dir: number, len: number) => pic(`car${look}.${gem}.${dir}`, len + 0.8, 2.1, len / 2 + 0.3, 1.8, (c) => {
    const q = ramps[gem], h = len / 2, f = (a: number, b: number) => (dir > 0 ? [a, b] : [-b, -a]) as [number, number]; c.fillStyle = "rgba(6,8,16,.3)"; c.beginPath(); c.ellipse(0.08, -0.3, h + 0.12, 0.42, 0, 0, 7); c.fill();
    if (look === 0) {
      block(c, ...f(-h, h * 0.42), 0.12, 0.8, 0.16, 0.5, mix(q[0], "#3A4250", 0.6)); const [a, b] = f(-h + 0.1, h * 0.36); for (let i = 0; i < 5; i++) drawGem(c, (gem + i * 2) % 7, a + 0.18 + ((b - a - 0.36) * i) / 4 + 0.05, -0.42 - 0.55 * TALL - (i % 2) * 0.12, 0.26);
      block(c, ...f(-h, h * 0.42), 0.1, 0.16, 0.16, 0.66, q[1]); block(c, ...f(h * 0.46, h), 0.1, 0.82, 0.16, 1.0, q[1]); const [u, v] = f(h * 0.62, h * 0.98); poly(c, "#D9F3FF", ...at(u, 0.1, 0.55), ...at(v, 0.1, 0.55), ...at(v, 0.1, 0.88), ...at(u, 0.1, 0.88)); for (const x of [-0.75, 0, 0.8]) wheel(c, x * h * dir);
    } else if (look === 1) {
      block(c, ...f(-h, h), 0.1, 0.8, 0.14, 0.48, q[1], mix(q[1], q[0], 0.6), q[2]); const [a, b] = f(-h * 0.62, h * 0.4), m = 0.16, t = 0.86, g = mix(q[1], q[2], 0.5);
      poly(c, mix(q[0], q[1], 0.5), ...at(b, 0.2, 0.48), ...at(b, 0.72, 0.48), ...at(b - m, 0.66, t), ...at(b - m, 0.26, t)); poly(c, g, ...at(a, 0.2, 0.48), ...at(b, 0.2, 0.48), ...at(b - m, 0.26, t), ...at(a + m, 0.26, t)); poly(c, q[3], ...at(a + m, 0.26, t), ...at(b - m, 0.26, t), ...at(b - m, 0.66, t), ...at(a + m, 0.66, t));
      poly(c, "#16324A", ...at(a + 0.12, 0.2, 0.53), ...at((a + b) / 2 - 0.04, 0.2, 0.53), ...at((a + b) / 2 - 0.04, 0.25, 0.79), ...at(a + m + 0.06, 0.25, 0.79)); poly(c, "#16324A", ...at((a + b) / 2 + 0.04, 0.2, 0.53), ...at(b - 0.12, 0.2, 0.53), ...at(b - m - 0.06, 0.25, 0.79), ...at((a + b) / 2 + 0.04, 0.25, 0.79));
      for (const x of [-0.58, 0.58]) wheel(c, x * h); c.fillStyle = "#FFF3C4"; c.beginPath(); c.arc(h * 0.92 * dir, -0.36 * TALL - 0.1, 0.07, 0, 7); c.fill();
    } else {
      const [a, b] = f(-h, h), n = dir > 0 ? b : a, o = dir > 0 ? a : b; poly(c, q[0], ...at(n, 0.14, 0.12), ...at(n, 0.7, 0.12), ...at(o, 0.7, 0.62), ...at(o, 0.14, 0.12)); poly(c, q[1], ...at(o, 0.12, 0.14), ...at(n, 0.12, 0.14), ...at(n, 0.12, 0.24), ...at(0, 0.12, 0.56), ...at(o, 0.12, 0.62)); poly(c, q[2], ...at(n, 0.12, 0.24), ...at(n, 0.72, 0.24), ...at(0, 0.72, 0.56), ...at(0, 0.12, 0.56)); poly(c, q[3], ...at(0, 0.12, 0.56), ...at(0, 0.72, 0.56), ...at(o, 0.72, 0.62), ...at(o, 0.12, 0.62));
      poly(c, "#16324A", ...at(0.12 * dir, 0.2, 0.52), ...at(0.5 * h * dir, 0.2, 0.41), ...at(0.5 * h * dir, 0.64, 0.41), ...at(0.12 * dir, 0.64, 0.52)); poly(c, q[1], ...at(o, 0.36, 0.62), ...at(o + 0.34 * dir, 0.36, 0.62), ...at(o, 0.36, 1.0)); for (const x of [-0.6, 0.55]) wheel(c, x * h * dir, 0.19);
    }
  });
  const log = (look: number, len: number, land: number) => pic(`log${look}.${len.toFixed(2)}.${land}`, len + 0.7, 1.5, len / 2 + 0.25, 1.2, (c) => {
    const h = len / 2; c.fillStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.ellipse(0.06, -0.36, h + 0.16, 0.5, 0, 0, 7); c.fill();
    if (look) { const q = lands[land].rock; block(c, -h, h, 0.08, 0.86, 0, 0.18, mix(q, "#000000", 0.15), mix(q, "#000000", 0.35), mix(q, "#ffffff", 0.3)); for (let i = 0; i < len * 1.4; i++) { const x = -h + 0.3 + hash(i, 3) * (len - 0.7), d = 0.2 + hash(i, 5) * 0.45; poly(c, mix(q, "#ffffff", 0.42 + hash(i, 8) * 0.2), ...at(x, d, 0.18), ...at(x + 0.3, d - 0.06, 0.18), ...at(x + 0.36, d + 0.16, 0.18), ...at(x + 0.06, d + 0.2, 0.18)); } return; }
    // A log is a long cylinder with rings at its end.
    const bark = "#8A5C37", y = (d: number, a: number) => at(0, d, a)[1]; c.fillStyle = mix(bark, "#000000", 0.32); c.beginPath(); c.roundRect(-h, y(0.1, 0.12), len, 0.28, 0.12); c.fill(); c.fillStyle = bark; c.beginPath(); c.roundRect(-h, y(0.8, 0.14), len, 0.76, 0.3); c.fill(); c.fillStyle = mix(bark, "#ffffff", 0.22); c.beginPath(); c.roundRect(-h + 0.12, y(0.76, 0.14), len - 0.3, 0.24, 0.12); c.fill();
    c.strokeStyle = mix(bark, "#000000", 0.24); c.lineWidth = 0.035; for (let i = 0; i < len * 1.6; i++) { const x = -h + 0.3 + hash(i, 2) * (len - 1), d = y(0.2 + hash(i, 4) * 0.36, 0.14); c.beginPath(); c.moveTo(x, d); c.lineTo(x + 0.3 + hash(i, 6) * 0.3, d); c.stroke(); }
    c.fillStyle = "#E0B683"; c.beginPath(); c.ellipse(h - 0.05, y(0.45, 0.1), 0.2, 0.38, 0, 0, 7); c.fill(); c.strokeStyle = "#A87848"; c.lineWidth = 0.04; for (const n of [0.24, 0.12]) { c.beginPath(); c.ellipse(h - 0.05, y(0.45, 0.1), n * 0.5, n, 0, 0, 7); c.stroke(); }
  });
  const waggon = (first: boolean, gem: number) => pic(`train${first}${gem}`, 3.4, 2.4, 0.15, 2.15, (c) => {
    const q = ramps[gem]; block(c, 0.04, 2.92, 0.12, 0.84, 0.16, first ? 1.15 : 1.32, q[1], q[0], q[2]); poly(c, "#FFE9A6", ...at(0.04, 0.12, 0.42), ...at(2.92, 0.12, 0.42), ...at(2.92, 0.12, 0.5), ...at(0.04, 0.12, 0.5));
    if (first) { block(c, 0.5, 0.95, 0.3, 0.66, 1.15, 1.6, "#3A4250"); poly(c, "#16324A", ...at(1.5, 0.12, 0.6), ...at(2.6, 0.12, 0.6), ...at(2.6, 0.12, 1.0), ...at(1.5, 0.12, 1.0)); } else for (const x of [0.35, 1.2, 2.05]) poly(c, "#D9F3FF", ...at(x, 0.12, 0.66), ...at(x + 0.6, 0.12, 0.66), ...at(x + 0.6, 0.12, 1.08), ...at(x, 0.12, 1.08)); for (const x of [0.5, 1.1, 1.9, 2.5]) wheel(c, x, 0.16);
  });
  /** What stands in the way on grass: crystals, a tree or a stone. */
  const plant = (kind: number, land: number) => pic(`plant${kind}.${land}`, 1.6, 2.1, 0.8, 1.8, (c) => {
    const l = lands[land]; c.fillStyle = "rgba(6,10,16,.25)"; c.beginPath(); c.ellipse(0.06, -0.08, 0.5, 0.2, 0, 0, 7); c.fill();
    if (kind < 3) { c.save(); c.translate(-0.62, -1.06); c.scale(0.01, 0.01); const e = canvas(248, 248); drawCluster(e[1], l.gems[kind], 4 + kind, 248, 248, mix(l.rock, "#ffffff", 0.1), mix(l.rock, "#000000", 0.2)); c.drawImage(e[0], 0, 0, 124, 124); c.restore(); }
    else if (kind === 3) { const q = mix(l.rock, "#ffffff", 0.1); poly(c, mix(q, "#000000", 0.25), -0.42, 0, 0.4, 0.02, 0.5, -0.34, 0.2, -0.3); poly(c, q, -0.42, 0, 0.22, 0.02, 0.2, -0.42, -0.36, -0.4); poly(c, mix(q, "#ffffff", 0.35), -0.36, -0.4, 0.2, -0.42, 0.5, -0.34, 0.26, -0.66, -0.16, -0.68); }
    else { const g = ramps[[1, 4, 5, 6, 6, 2][land]]; block(c, -0.11, 0.11, 0, 0.2, 0, 0.5, "#7A5236"); for (let i = 0; i < 3; i++) { const y = -0.32 - i * 0.36, w = 0.52 - i * 0.13; poly(c, g[1], -w, y, 0.05, y + 0.1, 0.03, y - 0.5); poly(c, mix(g[1], g[0], 0.6), 0.05, y + 0.1, w + 0.04, y - 0.06, 0.03, y - 0.5); poly(c, g[2], -w, y, -w * 0.35, y + 0.06, 0.03, y - 0.5); } }
  });
  const gift = (k: number, n = 1) => pic(`gift${k}.${n}`, 1.1 * n, 1.1 * n, 0.55 * n, 0.55 * n, (c) => {
    const q = ramps[giftGem[k]]; c.scale(n, n); c.fillStyle = q[0]; c.beginPath(); c.arc(0, 0.03, 0.5, 0, 7); c.fill(); c.fillStyle = q[1]; c.beginPath(); c.arc(0, 0, 0.45, 0, 7); c.fill(); c.strokeStyle = c.fillStyle = "#fff"; c.lineWidth = 0.075; c.lineCap = "round";
    if (k === r.BUBBLE) { c.beginPath(); c.arc(0, 0, 0.25, 0, 7); c.stroke(); c.beginPath(); c.arc(-0.02, -0.02, 0.14, Math.PI, Math.PI * 1.5); c.stroke(); } else if (k === r.SLOW) { c.beginPath(); c.arc(0, 0, 0.26, 0, 7); c.stroke(); c.beginPath(); c.moveTo(0, -0.15); c.lineTo(0, 0); c.lineTo(0.12, 0.07); c.stroke(); }
    else { poly(c, "#FFF3C4", -0.13, -0.12, 0.13, -0.12, 0.17, 0.2, -0.17, 0.2); c.beginPath(); c.arc(0, -0.14, 0.12, Math.PI, 0); c.stroke(); c.beginPath(); c.moveTo(-0.2, 0.22); c.lineTo(0.2, 0.22); c.stroke(); }
  });
  const gem = (g: number) => pic(`gem${g}`, 0.8, 0.8, 0.4, 0.4, (c) => drawGem(c, g, 0, 0, 0.37));
  const glow = (hue: string) => pic(`glow${hue}`, 2, 2, 1, 1, (c) => { const e = glowCanvas(128); c.drawImage(e, -1, -1, 2, 2); c.globalCompositeOperation = "source-in"; c.fillStyle = hue; c.fillRect(-1, -1, 2, 2); });
  /** A bank of mist: round heads with light on top, solid below. */
  const cloud = () => pic("cloud", 6, 3, 0, 1.2, (c) => { for (const [dy, k, n] of [[-0.2, 0, 7], [0.25, 1, 6], [0.8, 2, 7]]) for (let i = -1; i <= n; i++) { const x = ((i + (k === 1 ? 0.5 : 0)) * 6) / n, w = 0.62 + hash((i + n) % n, k) * 0.28; for (const [o, t] of [[0, ["#B79BEA", "#8E6CCB", "#6B4DA6"][k]], [0.14, ["#9A7CD6", "#7656B4", "#5A4190"][k]]] as [number, string][]) for (const wrap of [-6, 0, 6]) { c.fillStyle = t; c.beginPath(); c.arc(x + wrap, dy + o, w, 0, 7); c.fill(); } } c.fillStyle = "#5A4190"; c.fillRect(0, 1, 6, 1); });
  const self = (face: number, blink: boolean) => pic(`me${face}${blink}`, 1.7, 1.9, 0.85, 1.6, (c) => paintFriend(c, who, face, blink));
  const little = (i: number) => pic(`kid${i % 3}`, 0.9, 0.9, 0.45, 0.75, (c) => paintLittle(c, i % 3));

  // ---- where things are on the picture ----
  const X = (x: number, row: number) => W / 2 - 0.35 + x - camX + (row - cam) * SLANT, Y = (row: number, h = 0) => FOOT - (row - cam) * DEEP - h * TALL;
  const ground = (k: number) => (k === r.GRASS || k === r.DEN ? 0.2 : k === r.RIVER || k === r.PADS ? -0.16 : k === r.VENTS ? 0.1 : 0), land = (n: number) => Math.floor(Math.max(0, n - 1) / r.DENS) % lands.length;
  const strip = (c: C, colour: string, n: number, a: number, b: number, h: number, L: number, R: number) => { const y0 = Y(n + a, h), y1 = Y(n + b, h); c.fillStyle = colour; c.fillRect(L, y1, R - L, y0 - y1 + 0.02); };
  const tone = (h: string) => (api.look.scheme.light ? mix(h, "#ffffff", 0.12) : h);

  function floor(c: C, q: r.Row, L: number, R: number) {
    const l = lands[land(q.n)], h = ground(q.k), below = r.rowAt(s, q.n - 1), hb = below ? ground(below.k) : h, n = q.n;
    if (q.k === r.GRASS || q.k === r.DEN) {
      strip(c, tone(n & 1 ? l.a : l.b), n, 0, 1, h, L, R);
      c.fillStyle = mix(l.a, "#ffffff", 0.2); c.beginPath(); for (let i = 0; i < (R - L) * 0.35; i++) { const x = X((hash(n, i) - 0.5) * (R - L + 1), n + 0.2 + hash(i, n) * 0.6), y = Y(n + 0.15 + hash(i, n) * 0.65, h); c.rect(x, y - 0.12, 0.05, 0.12); c.rect(x + 0.09, y - 0.17, 0.05, 0.17); c.rect(x + 0.18, y - 0.1, 0.05, 0.1); } c.fill();
    } else if (q.k === r.ROAD) {
      strip(c, tone(l.road), n, 0, 1, 0, L, R); const up = r.rowAt(s, n + 1);
      if (up?.k === r.ROAD) { c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); for (let x = -Math.ceil(R / 1.5) * 1.5; x < R; x += 1.5) c.rect(X(x, n + 1), Y(n + 1) - 0.035, 0.7, 0.07); c.fill(); } else strip(c, "rgba(255,255,255,.25)", n, 0.93, 0.98, 0, L, R); if (below?.k !== r.ROAD) strip(c, "rgba(255,255,255,.25)", n, 0.02, 0.07, 0, L, R);
    } else if (q.k === r.RIVER || q.k === r.PADS) {
      strip(c, tone(l.water), n, 0, 1, h, L, R); c.fillStyle = mix(l.water, "#ffffff", 0.35); const v = q.k === r.PADS ? 0.15 : q.v * q.dir;
      const w = R - L + 2; c.beginPath(); for (let i = 0; i < w * 0.5; i++) { const x = ((((hash(n, i) * w + v * s.t) % w) + w) % w) - w / 2, d = 0.15 + hash(i, n + 3) * 0.7; c.rect(X(x, n + d), Y(n + d, h), 0.35 + hash(i, n) * 0.5, 0.045); } c.fill();
    } else if (q.k === r.RAIL) {
      strip(c, tone(mix(l.road, "#8A7A70", 0.45)), n, 0, 1, 0, L, R); c.fillStyle = "#5C4030"; c.beginPath(); for (let x = -Math.ceil(R / 0.62) * 0.62; x < R; x += 0.62) c.rect(X(x, n + 0.8), Y(n + 0.84), 0.24, 0.72 * DEEP); c.fill(); for (const d of [0.22, 0.7]) { strip(c, "rgba(0,0,0,.3)", n, d - 0.07, d, 0, L, R); strip(c, "#D3DDE6", n, d, d + 0.07, 0.03, L, R); }
      const a = r.train(q, s.t); if (a < r.WARN && a > -r.PASS) { c.globalAlpha = 0.18 + 0.14 * Math.sin(clock * 16); strip(c, "#FF5040", n, 0, 1, 0, L, R); c.globalAlpha = 1; }
    } else {
      const base = mix(l.rock, "#2A2230", 0.5); strip(c, tone(base), n, 0, 1, h, L, R);
      for (let x = -7; x <= 7; x++) {
        const q2 = Math.abs(x) <= 4 ? r.vent(q, x, s.t) : -1, hot = q2 > 0 ? 1 : Math.max(0, 1 + q2 / 0.22), cx = X(x, n + 0.45), cy = Y(n + 0.45, h); if (Math.abs(x) > 4) continue;
        c.fillStyle = mix(base, "#000000", 0.35); c.beginPath(); c.ellipse(cx, cy, 0.38, 0.27, 0, 0, 7); c.fill(); c.fillStyle = hot > 0 ? mix("#3A1A14", "#FF9A3C", hot) : "#1C141C"; c.beginPath(); c.ellipse(cx, cy, 0.26, 0.17, 0, 0, 7); c.fill();
      }
    }
    // The step down to a lower row in front.
    if (h > hb) { const y0 = Y(n, h), y1 = Y(n, hb); c.fillStyle = q.k === r.VENTS ? mix(l.rock, "#000000", 0.55) : tone(l.side); c.fillRect(L, y0 - 0.01, R - L, y1 - y0 + 0.02); }
    else if (h < hb && below) { strip(c, "rgba(0,0,0,.14)", n, 0, 0.16, h, L, R); }
  }

  function wall(c: C, q: r.Row, L: number, R: number) {
    // A den: one long house with three doors, warm inside.
    const l = lands[land(q.n + 1)], n = q.n, stone = tone(mix(l.rock, "#ffffff", 0.06)), y = Y(n + 0.25, 0.2), top = Y(n + 0.25, 2.1), back = Y(n + 0.95, 2.1); c.fillStyle = stone; c.fillRect(L, top, R - L, y - top); c.fillStyle = mix(stone, "#ffffff", 0.3); c.fillRect(L, back, R - L, top - back); c.fillStyle = mix(stone, "#000000", 0.2); c.fillRect(L, top, R - L, 0.1); c.fillRect(L, y - 0.14, R - L, 0.14);
    const many = Math.ceil((R - L) / 1.15) + 2; for (let i = 0; i < many * 2; i++) { const x = X((i % many) * 1.15 - many * 0.575, n) + hash(i, 4) * 0.5, b = top + 0.2 + Math.floor(i / many) * 0.62 + hash(i, 6) * 0.2; poly(c, mix(stone, i % 3 ? "#ffffff" : "#000000", 0.1), x, b, x + 0.5, b - 0.05, x + 0.6, b + 0.28, x + 0.08, b + 0.3); }
    for (let i = 0; i < 3; i++) {
      const cx = X(i * 3 - 3, n + 0.25), g = q.gifts.length ? ramps[giftGem[q.gifts[i]]] : ramps[4]; c.fillStyle = g[2]; c.beginPath(); c.moveTo(cx - 0.62, y); c.lineTo(cx - 0.62, y - 0.8); c.arc(cx, y - 0.8, 0.62, Math.PI, 0); c.lineTo(cx + 0.62, y); c.fill(); c.fillStyle = "#3A2418"; c.beginPath(); c.moveTo(cx - 0.5, y); c.lineTo(cx - 0.5, y - 0.78); c.arc(cx, y - 0.78, 0.5, Math.PI, 0); c.lineTo(cx + 0.5, y); c.fill();
      c.globalAlpha = 0.85; put(c, glow("#FFC46A"), cx, y - 0.35, 1.5, 1.5, 0.75, 0.75); c.globalAlpha = 1; if (q.gifts.length) { const bob = api.look.calm ? 0 : Math.sin(clock * 3 + i) * 0.04; put(c, gift(q.gifts[i]), cx, top - 0.05 + bob, 1.1, 1.1, 0.55, 0.55); }
    }
  }

  function upon(c: C, q: r.Row, L: number, R: number) {
    const n = q.n, h = ground(q.k), l = land(n), far = Math.ceil((R - L) / 2) + 2, seen = (x: number, wide: number) => X(x, n) > L - wide && X(x, n) < R + wide;
    /** Draws a car or log again and again on a wide screen. */
    const along = (x: number, wide: number, draw: (x: number) => void) => { for (let k = -Math.ceil(far / q.loop); k <= Math.ceil(far / q.loop); k++) if (seen(x + k * q.loop, wide / 2 + 0.6)) draw(x + k * q.loop); };
    if (q.k === r.DEN) wall(c, q, L, R);
    if (q.k === r.GRASS) { for (let x = 4; x >= -4; x--) if (q.cells[x + 4]) put(c, plant(Math.floor(hash(n, x + 9) * 5), l), X(x, n + 0.4), Y(n + 0.3, h), 1.6, 2.1, 0.8, 1.8); for (let x = far; x >= -far; x--) if (Math.abs(x) > 4 && hash(n, x + 30) < 0.7 && seen(x, 0.8)) put(c, plant(Math.floor(hash(n, x + 9) * 5), l), X(x, n + 0.4), Y(n + 0.3, h), 1.6, 2.1, 0.8, 1.8); }
    if (q.k === r.RIVER) for (let i = 0; i < q.at.length; i++) { const w = q.len[i]; const dip = s.log === i && s.row === n && s.hop >= 1 ? 0.06 * Math.max(0, 1 - (s.real - s.stood) * 4) : 0; along(r.spot(q, i, now), w, (x) => put(c, log(q.look, w, l), X(x, n), Y(n, h - dip), w + 0.7, 1.5, w / 2 + 0.25, 1.2)); }
    if (q.k === r.PADS) for (let x = -4; x <= 4; x++) if (q.cells[x + 4]) {
      const on = s.row === n && s.hop >= 1 && Math.round(s.x) === x ? s.real - s.stood : 0, sink = Math.max(0, on - 0.5) * 0.9, shake = on > 0.7 && !api.look.calm ? Math.sin(clock * 50) * 0.03 : 0, cx = X(x, n + 0.45) + shake, cy = Y(n + 0.45, h + 0.08 - sink * 0.2), g = ramps[on > 0.7 ? 2 : 1]; c.fillStyle = "rgba(255,255,255,.2)"; c.beginPath(); c.ellipse(cx, cy + 0.08, 0.52, 0.38, 0, 0, 7); c.fill();
      c.globalAlpha = 1 - sink * 0.6; c.fillStyle = g[0]; c.beginPath(); c.ellipse(cx, cy + 0.06, 0.46, 0.33, 0, 0.5, 5.9); c.lineTo(cx, cy + 0.06); c.fill(); c.fillStyle = g[1]; c.beginPath(); c.ellipse(cx, cy, 0.46, 0.33, 0, 0.5, 5.9); c.lineTo(cx, cy); c.fill(); c.strokeStyle = g[2]; c.lineWidth = 0.04; for (const a of [1.6, 2.7, 3.8, 4.9]) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 0.36, cy + Math.sin(a) * 0.25); c.stroke(); } c.globalAlpha = 1;
    }
    if (q.k === r.ROAD) for (let i = 0; i < q.at.length; i++) { const w = q.len[i], g = carGems[q.look][Math.floor(hash(n, i) * 3)]; along(r.spot(q, i, now), w, (x) => { if (q.look === 2 && !api.look.calm) { c.globalAlpha = 0.35; c.fillStyle = ramps[g][2]; const t = X(x - (q.dir * w) / 2, n + 0.3); for (const d of [0.25, 0.5]) c.fillRect(q.dir > 0 ? t - 0.8 : t, Y(n + d, 0.3), 0.8, 0.06); c.globalAlpha = 1; } put(c, car(q.look, g, q.dir, w), X(x, n), Y(n), w + 0.8, 2.1, w / 2 + 0.3, 1.8); }); }
    if (q.k === r.VENTS) for (let x = -4; x <= 4; x++) { const v = r.vent(q, x, now); if (v <= 0) continue; const up = Math.min(1, v * 5) * Math.min(1, (1 - v) * 5), cx = X(x, n + 0.45), cy = Y(n + 0.45, h); c.fillStyle = "#FFB45E"; c.globalAlpha = 0.5; c.fillRect(cx - 0.2, cy - 1.3 * up, 0.4, 1.3 * up); for (let i = 0; i < 4; i++) { const p = (clock * 2.4 + i / 4) % 1, w = 0.2 + p * 0.3; c.globalAlpha = 0.75 * up * (1 - p * 0.6); c.fillStyle = i % 2 ? "#FFF1DC" : "#FFD3A0"; c.beginPath(); c.arc(cx + Math.sin(i * 3 + clock * 5) * 0.08, cy - p * 1.5 * up, w, 0, 7); c.fill(); } c.globalAlpha = 1; }
    if (q.k === r.RAIL) {
      const a = r.train(q, now), on = a < r.WARN && a > -r.PASS; for (const x of [-4.75, 4.75]) { const cx = X(x, n + 0.05), cy = Y(n + 0.05); c.fillStyle = "#E9EDF0"; c.fillRect(cx - 0.05, cy - 1.15, 0.1, 1.15); c.fillStyle = "#20242C"; c.beginPath(); c.roundRect(cx - 0.34, cy - 1.45, 0.68, 0.38, 0.12); c.fill(); for (const d of [-1, 1]) { const lit = on && (Math.sin(clock * 16) > 0) === d > 0; c.fillStyle = lit ? "#FF6A50" : "#5A2A28"; c.beginPath(); c.arc(cx + d * 0.16, cy - 1.26, 0.12, 0, 7); c.fill(); if (lit) put(c, glow("#FF6A50"), cx + d * 0.16, cy - 1.26, 1.1, 1.1, 0.55, 0.55); } }
      const f = r.front(q, now); if (f !== null) { const g = ramps.length - 1 - (n % 6), many = Math.floor(r.LONG / 3.1); for (let i = many - 1; i >= 0; i--) { const a0 = f - (i + 1) * 3.1, x = q.dir > 0 ? a0 : -a0 - 3.0; if (Math.abs(a0) < far + 5) put(c, waggon(i === 0, g), X(x, n), Y(n), 3.4, 2.4, 0.15, 2.15); } }
    }
    if (q.gem !== r.NONE) { const bob = api.look.calm ? 0 : Math.sin(clock * 3 + n) * 0.06, cx = X(q.gem, n + 0.45), cy = Y(n + 0.45, h); c.fillStyle = "rgba(6,8,16,.25)"; c.beginPath(); c.ellipse(cx, cy + 0.02, 0.24, 0.1, 0, 0, 7); c.fill(); put(c, gem(7), cx, cy - 0.42 - bob, 0.8, 0.8, 0.4, 0.4); }
    if (q.baby !== r.NONE) { const hop = api.look.calm ? 0 : Math.abs(Math.sin(clock * 5 + n)) * 0.16, cx = X(q.baby, n + 0.35), cy = Y(n + 0.35, h); c.globalAlpha = 0.8; put(c, glow("#FFF1B8"), cx, cy - 0.25, 1.7, 1.7, 0.85, 0.85); c.globalAlpha = 1; put(c, little(n), cx, cy - hop, 0.9, 0.9, 0.45, 0.75); c.fillStyle = "#fff"; c.beginPath(); c.roundRect(cx - 0.17, cy - 1.22, 0.34, 0.42, 0.12); c.fill(); poly(c, "#fff", cx - 0.07, cy - 0.82, cx + 0.09, cy - 0.82, cx, cy - 0.7); c.fillStyle = "#D02C4B"; c.fillRect(cx - 0.035, cy - 1.15, 0.07, 0.18); c.fillRect(cx - 0.035, cy - 0.93, 0.07, 0.07); }
  }

  function hero(c: C) {
    const k = s.hop, e = k * k * (3 - 2 * k), from = r.rowAt(s, s.fromRow), to = r.rowAt(s, s.row)!, h0 = from ? ground(from.k) + (from.k === r.RIVER ? 0.3 : from.k === r.PADS ? 0.12 : 0) : 0, h1 = ground(to.k) + (to.k === r.RIVER ? 0.3 : to.k === r.PADS ? 0.12 : 0), row = s.fromRow + (s.row - s.fromRow) * e + 0.32, x = s.fromX + (s.x - s.fromX) * e + (bump > 0 ? Math.sin(bump * 20) * 0.06 : 0);
    let h = h0 + (h1 - h0) * e, jump = k < 1 ? Math.sin(k * Math.PI) * (api.look.calm ? 0.3 : 0.62) : 0, sx = 1, sy = 1, alpha = 1, lie = 0;
    const face = s.face === 0 && idle > 0.9 ? 2 : s.face, blink = (clock % 2.7) < 0.12;
    if (s.over) { if (s.by === "road" || s.by === "train") { lie = Math.min(1, end * 9); sy = 1 - lie * 0.74; sx = 1 + lie * 0.5; } else if (s.by === "river" || s.by === "sank") { h -= Math.min(1, end * 3) * 0.9; alpha = Math.max(0, 1 - end * 2.6); } else if (s.by === "vent") { jump = end * 7; alpha = Math.max(0, 1 - end * 1.5); } else alpha = Math.max(0, 1 - end * 2); }
    else { sy = 1 - squash * 0.22 + (k < 1 ? 0.1 : 0); sx = 1 + squash * 0.16 - (k < 1 ? 0.06 : 0); if (idle > 0.2 && !api.look.calm) sy += Math.sin(clock * 5) * 0.015; }
    const cx = X(x, row), cy = Y(row, h); c.globalAlpha = 0.3 * alpha; c.fillStyle = "#06080F"; c.beginPath(); c.ellipse(cx, cy + 0.02, 0.4 * (1 - jump * 0.25), 0.17 * (1 - jump * 0.25), 0, 0, 7); c.fill(); c.globalAlpha = s.safe > 0 && Math.sin(clock * 36) > 0.2 ? 0.5 * alpha : alpha;
    c.save(); c.translate(cx, cy - jump); c.scale(sx, sy); put(c, self(face, blink), 0, 0, 1.7, 1.9, 0.85, 1.6);
    // The little ones ride on top of each other.
    for (let i = 0; i < s.babies; i++) { const lag = api.look.calm ? 0 : Math.sin(clock * 6 + i * 0.7) * 0.03 * (i + 1) + (k < 1 ? (s.fromX - s.x) * 0.1 * (i + 1) * Math.sin(k * Math.PI) : 0); put(c, little(i), lag, -0.86 - i * 0.4 - (k < 1 ? Math.sin(k * Math.PI) * 0.05 * (i + 1) : 0), 0.9, 0.9, 0.45, 0.75); } c.restore();
    if (s.bubble && !s.over) { const n = 0.82 + Math.sin(clock * 4) * 0.02; c.globalAlpha = 0.2; c.fillStyle = ramps[0][2]; c.beginPath(); c.arc(cx, cy - 0.5 - jump, n, 0, 7); c.fill(); c.globalAlpha = 0.95; c.strokeStyle = "#E7FEFF"; c.lineWidth = 0.06; c.stroke(); c.beginPath(); c.arc(cx, cy - 0.5 - jump, n * 0.75, Math.PI * 1.05, Math.PI * 1.4); c.stroke(); }
    c.globalAlpha = 1;
  }

  // ---- the clock ----
  let now = s.t;
  const puff = (x: number, row: number, h: number, n: number, hue: string, power = 1, size = 0.12) => { if (api.look.calm) return; for (let i = 0; i < n && puffs.length < 80; i++) puffs.push({ x, row, h, vx: (Math.random() - 0.5) * 3 * power, vh: (0.6 + Math.random() * 2.4) * power, t: 0, life: 0.3 + Math.random() * 0.35, hue, size: size * (0.6 + Math.random()) }); };
  /** Small words are drawn here: waking the shell's effects every second would cost too much. */
  const float = (text: string, hue: string) => { if (floats.length < 6) floats.push({ text, x: s.x, row: s.row, t: 0, hue }); };
  const here = (up = 1) => st.toHost(X(s.x, s.row + 0.4), Y(s.row + 0.4, up));
  const scale = [0, 2, 4, 7, 9];
  /** After this frame: waking the stage from inside its own step would start its loop a second time. */
  const shake = (power: number) => queueMicrotask(() => st.shake(power));
  function tell(o: r.Event) {
    const [x, y] = here(), q = r.rowAt(s, s.row);
    switch (o.e) {
      case "hop": api.tone("jump", 1.05 + Math.min(0.9, s.flow * 0.02), 0.55); idle = 0; break;
      case "land": squash = 1; if (q && (q.k === r.RIVER || q.k === r.PADS)) { api.tone("land", 1.6, 0.4); puff(s.x, s.row + 0.4, 0, 5, "#DFF6FF"); } else { puff(s.x, s.row + 0.3, 0.2, 3, "#F2E8D4", 0.6, 0.09); api.tone("land", 2.1, 0.22); } api.buzz(4); break;
      case "stuck": bump = 0.16; api.sound("blocked", 0.5); break;
      case "row": { flow = 1; const n = s.flow; if (n % 5 && n > 1) api.note(-5 + scale[(n - 1) % 5] + 12 * Math.min(2, Math.floor(n / 15)), 110, 0.3); if (o.bonus) { api.chime(Math.min(12, n / 5 + 1)); const g = Math.min(6, n / 5); float(n >= 10 ? `${n} in a row! +${o.bonus}` : `+${o.bonus}`, ramps[g][2]); puff(s.x, s.row + 0.4, 0.4, 8 + g * 2, ramps[g][2], 1.3, 0.13); if (n % 15 === 0) { api.reward(g, 1, x, y); api.burst(x, y, g, Math.min(1.4, 0.4 + n * 0.02)); } } if (s.row % r.DENS === 1 && s.row > 1) api.say(lands[land(s.row + 1)].name, ...st.toHost(W / 2, 4), lands[land(s.row + 1)].gems[0]); break; }
      case "gem": api.tone("coin", 1.1); puff(s.x, s.row + 0.4, 0.5, 10, ramps[7][2], 1.2, 0.12); float("+3", ramps[7][2]); api.buzz(8); if (s.gems % 2 === 0) api.reward(7, 1, x, y); break;
      case "baby": api.tone("power", 1.3 + o.n * 0.1, 0.7); api.say(o.n > 1 ? `${o.n} little ones` : "Hop on!", x, y - 60, 5); api.burst(x, y, 5, 0.5); api.buzz(10); break;
      case "home": api.say(`Home safe! +${o.points}`, ...st.toHost(W / 2, 4.6), 4); api.sound("surge", 0.8); api.burst(x, y, 5, Math.min(2, 0.7 + o.n * 0.25)); api.reward(5, Math.min(5, o.n), x, y); api.buzz(20); break;
      case "gift": api.tone("power"); api.say(giftName[o.k], x, y - 90, giftGem[o.k]); api.burst(x, y, giftGem[o.k], 0.9); api.reward(giftGem[o.k], 1, x, y); api.save(structuredClone(s)); break;
      case "close": api.tone("whoosh", 1.8, 1.2); float("Phew! +2", ramps[6][2]); st.slow(0.5, 110); api.buzz(12); break;
      case "saved": api.tone("bounce", 0.8, 1.4); api.tone("boom", 1.8, 0.4); api.burst(x, y, 0, 1.2); shake(0.4); api.buzz(24); break;
      case "train": api.note(9, 130, 0.35); timerBell = window.setTimeout(() => api.note(5, 180, 0.35), 150); break;
      case "sink": api.tone("hit", 0.8, 0.5); break;
      case "over": lose(); break;
    }
  }
  let timerBell = 0;
  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      if (s.over) { end += dt; return; } if (ready) return;
      out.length = 0; r.step(s, dt, out); for (const o of out) tell(o); out.length = 0;
      if ((kept += dt) > 4) { kept = 0; api.save(structuredClone(s)); }
    },
    draw(c, m, dt) {
      if (made > 160) { art = new Map(); made = 0; }
      const L = -st.left / st.scale, R = W - L, T = -st.top / st.scale, B = H - T, calm = api.look.calm; clock += dt; now = s.t + (ready || s.over ? 0 : STEP * m * (s.slow > 0 ? 0.42 : 1));
      const e = s.hop * s.hop * (3 - 2 * s.hop), row = s.fromRow + (s.row - s.fromRow) * e, x = s.fromX + (s.x - s.fromX) * e; cam += (Math.max(row, s.fog + 4.6 - 0.8) - cam) * Math.min(1, dt * 7); camX += (Math.max(-1.1, Math.min(1.1, x * 0.28)) - camX) * Math.min(1, dt * 5);
      squash = Math.max(0, squash - dt * 8); flow = Math.max(0, flow - dt * 4); bump = Math.max(0, bump - dt); if (!ready) idle += dt;
      c.save();
      const first = Math.max(s.rows[0].n, Math.floor(cam - (B - FOOT) / DEEP) - 1), last = Math.min(s.rows[s.rows.length - 1].n, Math.ceil(cam + (FOOT - T) / DEEP) + 1);
      c.fillStyle = lands[land(last)].b; c.fillRect(L, T, R - L, B - T);
      for (let n = last; n >= first; n--) floor(c, r.rowAt(s, n)!, L, R);
      // Who stands where decides what covers what.
      const mine = s.hop < 0.5 ? Math.max(s.fromRow, s.row) : s.row;
      for (let n = last; n >= first; n--) { const q = r.rowAt(s, n)!, under = n === mine && (q.k === r.RIVER || q.k === r.PADS || q.k === r.DEN); if (n === mine && !under) { hero(c); upon(c, q, L, R); } else { upon(c, q, L, R); if (under) hero(c); } if (land(n) === 4 && n % 2 === 0) { c.globalAlpha = 0.5 + 0.3 * Math.sin(clock * 2 + n); const gx = X(-4 + hash(n, 77) * 9 + Math.sin(clock + n) * 0.6, n); put(c, glow("#E8FF9A"), gx, Y(n, 0.9), 0.4, 0.4, 0.2, 0.2); c.globalAlpha = 1; } }
      for (const p of puffs) { p.t += dt; p.vh -= 7 * dt; p.x += p.vx * dt; p.h = Math.max(0, p.h + p.vh * dt); c.globalAlpha = Math.max(0, 1 - p.t / p.life) * 0.9; c.fillStyle = p.hue; c.beginPath(); c.arc(X(p.x, p.row), Y(p.row, p.h), p.size, 0, 7); c.fill(); } c.globalAlpha = 1; puffs = puffs.filter((p) => p.t < p.life);
      // On a wide screen the sides only show more of the country.
      if (R > W + 1) { c.fillStyle = "rgba(6,10,20,.34)"; const a = X(-4.75, cam), b = X(4.75, cam); c.fillRect(L, T, a - L, B - T); c.fillRect(b, T, R - b, B - T); }
      mist(c, L, R, B, calm); c.restore(); for (const q of floats) { q.t += dt * 1.3; const n = calm ? 1 : Math.min(1, 0.4 + q.t * 6); c.globalAlpha = Math.min(1, Math.max(0, (1 - q.t) * 3)); c.save(); c.translate(Math.max(2.4, Math.min(W - 2.4, X(q.x, q.row))), Y(q.row, 1.9 + q.t * 1.1)); c.scale(n, n); text(c, q.text, 0, 0, 0.85, q.hue); c.restore(); } floats = floats.filter((q) => q.t < 1); c.globalAlpha = 1; words(c, T, B);
    },
    sleep: () => ready && !s.over && !puffs.length && !floats.length && squash === 0 && Math.abs(Math.max(s.row, s.fog + 3.8) - cam) < 0.01,
    paused() { if (!over) { ready = true; if (s.real > 0) api.save(structuredClone(s)); } },
  });

  function mist(c: C, L: number, R: number, B: number, calm: boolean) {
    const y = Y(s.fog + 0.1); if (y > B + 1.6) return;
    c.globalAlpha = s.light > 0 ? 0.6 : 1; const e = cloud(), d = calm ? 0 : (clock * 0.35) % 6, up = calm ? 0 : Math.sin(clock * 1.4) * 0.07; for (let x = Math.floor(L / 6) * 6 - d; x < R; x += 6) put(c, e, x, y + 0.75 + up, 6.02, 3, 0, 1.2); c.fillStyle = "#5A4190"; if (y + 2.4 < B) c.fillRect(L, y + 2.4, R - L, B - y - 2.4);
    // Eyes in the mist when it is close.
    const near = 1 - (s.row - s.fog - 1.2) / 2.4; if (near > 0 && !ready) { c.globalAlpha = Math.min(1, near); c.fillStyle = "#FFE08A"; for (const [x, o] of [[-2.4, 0], [1.1, 1.4], [3.3, 2.6]]) { if (Math.sin(clock * 1.7 + o) < -0.85) continue; for (const d of [-0.16, 0.16]) { c.beginPath(); c.ellipse(X(x, s.fog) + d, y + 0.45, 0.07, 0.11, d, 0, 7); c.fill(); } } }
    c.globalAlpha = 1;
  }

  const written = new Map<string, { e: HTMLCanvasElement; w: number }>();
  /** Outlined words are slow to draw, so each is made once. part 1 is the outline, 2 the letters. */
  function text(c: C, t: string, x: number, y: number, n: number, colour = "#ffffff", w = 700, part = 3) {
    const u = n * px(), key = `${t}|${Math.round(u)}|${colour}|${w}|${part}`; let q = written.get(key);
    if (!q) { if (written.size > 120) written.clear(); const [e, g] = canvas(1, 1), font = `${w} ${u}px Figtree`; g.font = font; const wide = g.measureText(t).width; e.width = Math.ceil(wide + u * 0.3); e.height = Math.ceil(u * 1.4); g.font = font; g.lineJoin = "round"; g.lineWidth = u * 0.2; g.strokeStyle = "rgba(10,14,26,.66)"; if (part & 1) g.strokeText(t, u * 0.15, u * 1.05); g.fillStyle = colour; if (part & 2) g.fillText(t, u * 0.15, u * 1.05); written.set(key, (q = { e, w: wide / u })); }
    c.drawImage(q.e, x - (q.w * n) / 2 - n * 0.15, y - n * 1.05, (q.e.width / u) * n, (q.e.height / u) * n);
  }
  function number(c: C, v: string, x: number, y: number, n: number) { c.font = `700 ${n}px Figtree`; for (const part of [1, 2]) { let a = x - c.measureText(v).width / 2; for (const d of v) { const w = c.measureText(d).width; text(c, d, a + w / 2, y, n, "#ffffff", 700, part); a += w; } } }
  function words(c: C, T: number, B: number) {
    const top = Math.max(T, 0); shown += (s.points - shown) * 0.35; if (s.points - shown < 0.6) shown = s.points; number(c, `${Math.round(shown)}`, W / 2, top + 1.8, 1.65);
    // Five steps without stopping pay.
    if (!s.over && s.flow > 0 && s.since < r.CALM) { c.globalAlpha = Math.min(1, (r.CALM - s.since) * 3); for (let i = 0; i < 5; i++) { const on = i < (s.flow % 5 || 5), x = W / 2 + (i - 2) * 0.52, n = on ? 0.2 + (i === ((s.flow - 1) % 5) ? flow * 0.08 : 0) : 0.13; c.fillStyle = "rgba(10,14,26,.5)"; c.beginPath(); c.arc(x, top + 2.4, n + 0.07, 0, 7); c.fill(); c.fillStyle = on ? ramps[Math.min(6, Math.floor((s.flow - 1) / 5))][2] : "rgba(255,255,255,.5)"; c.beginPath(); c.arc(x, top + 2.4, n, 0, 7); c.fill(); } c.globalAlpha = 1; }
    let y = top + 1.1; for (const [k, left, full] of [[r.BUBBLE, s.bubble, 1], [r.SLOW, s.slow, 9], [r.LIGHT, s.light, 8]]) if (left > 0) { put(c, gift(k), 0.95, y, 1.1, 1.1, 0.55, 0.55); c.strokeStyle = "#fff"; c.lineWidth = 0.12; c.beginPath(); c.arc(0.95, y, 0.58, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * left) / full); c.stroke(); y += 1.45; }
    for (let i = 0; i < s.babies; i++) put(c, little(i), W - 0.75 - (i % 3) * 0.75, top + 1.35 + Math.floor(i / 3) * 0.75, 0.9, 0.9, 0.45, 0.75);
    if (ready && !over) text(c, s.real > 0 ? "Tap to carry on" : "Tap to start", W / 2, Math.min(B, H) - 1.1, 1.0);
  }

  // ---- touch ----
  function go(way: string) { if (over || api.paused) return; st.wake(); if (ready) { ready = false; idle = 0; if (!s.real) api.save(structuredClone(s)); if (way === "start") { api.tone("whoosh"); return; } } if (way === "start") return; r.move(s, way, out); for (const o of out) tell(o); out.length = 0; }
  let x0 = 0, y0 = 0, held = -1, done = false, woke = false;
  const down = (e: PointerEvent) => { if (e.button) return; e.preventDefault(); held = e.pointerId; x0 = e.clientX; y0 = e.clientY; done = false; woke = ready; if (ready) go("start"); else if (!over && s.hop >= 1) squash = 0.8; };
  const move = (e: PointerEvent) => { if (e.pointerId !== held || done) return; const dx = e.clientX - x0, dy = e.clientY - y0; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; done = true; go(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down"); };
  // A tap counts when the finger lifts, so a swipe is never also a hop. The touch that starts the game does not hop.
  const up = (e: PointerEvent) => { if (e.pointerId !== held) return; held = -1; if (!done && !woke && e.type === "pointerup") go("up"); };
  const keys: Record<string, string> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down", " ": "up" };
  const key = (e: KeyboardEvent) => { const w = keys[e.key]; if (!w || e.repeat || (e.target as Element).closest?.("button, input")) return; e.preventDefault(); go(ready && e.key === " " ? "start" : w); };
  st.canvas.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up); addEventListener("keydown", key);
  const tick = window.setInterval(() => { if (!ready) { api.score(s.points); api.status(`${s.top} rows`); } }, 200);

  const why: Record<string, string> = { road: "Mind the traffic", river: "Splash!", sank: "The pad sank", train: "The train won", vent: "Up you go", mist: "Lost in the mist" };
  function lose() {
    over = true; end = 0; api.score(s.points); const [x, y] = here(0.6), wet = s.by === "river" || s.by === "sank"; api.tone(wet ? "land" : s.by === "mist" ? "whoosh" : "hit", wet ? 0.7 : 1, 1.6); api.tone("lose", 1.1, 0.8); api.buzz(36); if (s.by === "road" || s.by === "train") { shake(0.6); st.slow(0.3, 200); }
    api.burst(x, y, wet ? 6 : who.gem, 1.2); puff(s.x, s.row + 0.4, 0.2, 14, wet ? "#DFF6FF" : "#F2E8D4", 1.6, 0.16);
    timer = window.setTimeout(() => api.end({ won: false, title: why[s.by] ?? "Game over", figures: [["Rows", `${s.top}`], ["Brought home", `${s.home}`]], more: { label: "Carry on, in a bubble", act: () => { r.rescue(s); over = false; ready = true; end = 0; api.save(structuredClone(s)); api.sound("surge", 0.6); st.wake(); } } }), 660);
  }
  if (s.real) { api.score(s.points); api.status(`${s.top} rows`); }

  let asked = -1, reply: Gesture | null = null;
  return {
    destroy() { clearTimeout(timer); clearTimeout(timerBell); clearInterval(tick); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); removeEventListener("keydown", key); st.destroy(); },
    resize() { art = new Map(); written.clear(); st.resize(); }, relook: st.wake,
    demo(): Gesture | null {
      const x = api.width / 2, y = api.height * 0.6; if (over) return null; if (ready) return [[x, y]]; if (s.hop < 1) return null;
      // Looking ahead takes a moment, so not on every frame.
      if (s.real - asked < 0.08 && s.real >= asked) return null; asked = s.real; const p = r.plan(s, 28, 0.26, 0.6, 0.1) ?? r.plan(s, 22, 0.12, 0); reply = null;
      if (p && p.wait < 0.04) { const d = { left: [-60, 0], right: [60, 0], up: null, down: [0, 60] }[p.way]; reply = d ? [[x, y], [x + d[0], y + d[1]]] : [[x, y]]; } return reply;
    },
  };
}

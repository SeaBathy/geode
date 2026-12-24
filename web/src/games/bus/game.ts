// Bus Bay: touch, movement and drawing. The rules run ahead at once; buses and passengers here act out what they decided.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix } from "../../art";
import { seatAt, Sprites } from "./art";
import * as r from "./rules";

interface Saved { s: r.State; log: r.State[]; undone: boolean }
type P = [number, number];
/** A bus on screen. s is how far its middle has come along its path, in pixels. */
interface Car { at: "park" | "drive" | "dock" | "leave" | "gone"; bay: number; n: number; s: number; v: number; path: P[]; len: number; roof: number; bump: number; gap: number; shake: number; hop: number; born: number; shown: boolean; lift: number; blast?: boolean }
interface Hop { c: number; b: number; seat: number; x: number; y: number; t: number }

const { min, max, floor, abs, sin, cos, PI, hypot } = Math;
const SMALL = 0.8, GAP = 0.052, AIR = 0.23;
const outBack = (t: number, k = 1.7) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };

function usable(v: any, L: r.Level): v is Saved {
  const n = L.buses.length, whole = (x: any, top: number) => Number.isInteger(x) && x >= 0 && x <= top;
  const ok = (s: any) => s && Array.isArray(s.out) && s.out.every((b: any) => whole(b, n - 1)) && new Set(s.out).size === s.out.length && whole(s.q, L.queue.length) && whole(s.left, n) && whole(s.extra, 20)
    && Array.isArray(s.bays) && s.bays.length === L.locks.length + s.extra && s.bays.every((b: any) => b === null || (b && whole(b.b, n - 1) && s.out.includes(b.b) && whole(b.n, r.seats(L.buses[b.b]) - 1)));
  return v && ok(v.s) && Array.isArray(v.log) && v.log.every(ok);
}

export function start(api: Api): Handle {
  const L = r.make(api.level, api.random), isNew = !usable(api.saved, L);
  let { s, log, undone }: Saved = isNew ? { s: r.fresh(L), log: [], undone: false } : structuredClone(api.saved);
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  let d = 1, cell = 40, ox = 0, oy = 0, bw = 40, bayY = 0, laneY = 0, roadY = 0, left = 0, right = 0, side = false, folk = 30, rows = 2, art = new Sprites(40, false), back = document.createElement("canvas");
  let frame = 0, last = 0, time = 0, over = false, card = 0, hint = -1, wait = 0, streak = 0, quiet = 0, run = 0, finale = -1;
  let cars: Car[] = [], hops: Hop[] = [], seen = s.q, shift = 0, taken: number[] = [];
  const long = max(...L.buses.map((b) => b.len));

  // ---- layout ---------------------------------------------------------------------------------

  function layout() {
    const W = api.width, H = api.height; d = min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d; side = W > H * 1.15;
    const bays = s.bays.length, deep = long * SMALL + 0.35;
    if (side) {
      cell = floor(min((H - 4) / (L.h + 0.9), (W * 0.6) / (L.w + 1.6), 74)); const pw = cell * (L.w + 1.7), room = min(W - pw - 8, 560), x0 = (W - pw - room) / 2;
      ox = floor(x0 + cell * 0.75); oy = floor((H - cell * L.h) / 2); left = x0 + pw; right = left + room;
      folk = max(26, min(44, H * 0.14)); rows = 2; const tall = folk * 2.5 + cell * (deep + 1.5), y = (H - tall) / 2;
      laneY = y + folk * 2.5 + cell * 0.2; bayY = laneY + cell * 0.2; roadY = bayY + cell * (deep + 0.55);
    } else {
      rows = H < 420 ? 1 : 2; folk = max(27, min(42, H * 0.062)); const qh = folk * (rows === 2 ? 2.35 : 1.35);
      cell = floor(min((W - 4) / (L.w + 0.95), (H - qh - 6) / (L.h + deep + 1.75), 74));
      const tall = qh + cell * (L.h + deep + 1.75), y = max(2, (H - tall) / 2); left = max(4, W / 2 - 280); right = W - left;
      laneY = y + qh + cell * 0.15; bayY = laneY + cell * 0.15; roadY = bayY + cell * (deep + 0.5); oy = floor(roadY + cell * 0.6); ox = floor((W - cell * L.w) / 2);
    }
    bw = min((right - left) / bays, cell * 1.25);
    look();
    // Anything under way carries on from the same part of its journey.
    cars.forEach((k, i) => { if (k.at !== "drive" && k.at !== "leave") return; const part = k.s / k.len; aim(k, L.buses[i]); k.s = part * k.len; });
  }
  const bayX = (i: number) => (left + right) / 2 + (i - (s.bays.length - 1) / 2) * bw;
  const size = () => min(SMALL, (bw * 0.92) / cell);
  const bayH = () => cell * (long * SMALL + 0.35);
  const dockY = (len: number) => bayY + cell * 0.12 + (len * cell * size()) / 2;
  const spot = (b: r.Bus): P => [ox + (b.x + (r.DX[b.dir] * (b.len - 1)) / 2 + 0.5) * cell, oy + (b.y + (r.DY[b.dir] * (b.len - 1)) / 2 + 0.5) * cell];
  const board = () => ({ x: ox + (cell * L.w) / 2, y: oy + (cell * L.h) / 2 });
  /** Where somebody stands, counted from the front: along to the right, then back along the row behind. */
  function stand(i: number): P {
    const w = folk * 0.66, x0 = left + w * 0.8, n = floor((right - left - w * 1.4) / w), base = laneY - folk * 0.18, up = folk * 1.08;
    if (rows === 1 || i <= n) return [x0 + i * w, base];
    if (i < n + 2) { const t = (i - n) / 2; return [x0 + (n + sin(t * PI) * 0.35) * w, base - up * t]; }
    return [x0 + (n - (i - n - 2)) * w, base - up];
  }

  function look() {
    const S = api.look.scheme;
    art = new Sprites(cell * d, api.look.colourblind);
    back = document.createElement("canvas"); back.width = canvas.width; back.height = canvas.height;
    const b = back.getContext("2d")!; b.setTransform(d, 0, 0, d, 0, 0);
    const box = (x: number, y: number, w: number, h: number, q: number, f: string) => { b.fillStyle = f; b.beginPath(); b.roundRect(x, y, w, h, q); b.fill(); };
    const tar = S.light ? "#8C9893" : mix(S.shade, S.panel, 0.45), road = S.light ? "#A3AEA8" : mix(S.panel, S.line, 0.15), paint = S.light ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.14)", pave = S.light ? "#CDD2C8" : mix(S.panel, S.line, 0.55);
    const m = cell * 0.82, pw = cell * L.w, ph = cell * L.h;
    // The road around the park and along the bays, then the park itself.
    box(ox - m, oy - cell * 0.95, pw + 2 * m, ph + cell * 0.95 + m, cell * 0.5, road);
    if (side) box(ox, roadY - cell * 0.5, right - ox, cell, cell * 0.3, road);
    const x0 = bayX(0) - bw / 2, span = bw * s.bays.length;
    box(x0 - 4, bayY - cell * 0.1, span + 8, roadY - bayY + cell * 0.1, 10, road);
    box(ox - 3, oy - 3, pw + 6, ph + 6, 10, S.light ? "#707D77" : S.line); box(ox, oy, pw, ph, 8, tar);
    b.fillStyle = paint; for (let y = 0; y <= L.h; y++) for (let x = 0; x <= L.w; x++) if (x % L.w && y % L.h) { b.fillRect(ox + x * cell - 4, oy + y * cell - 1, 8, 2); b.fillRect(ox + x * cell - 1, oy + y * cell - 4, 2, 8); }
    // The pavement where everyone waits.
    const ty = stand(99)[1] - folk * 1.02, by = laneY + folk * 0.02; box(left, ty, right - left, by - ty, 12, pave);
    b.fillStyle = S.accent; b.fillRect(left + 10, by - 3, right - left - 20, 3);
    for (let i = 0; i < s.bays.length; i++) { const x = bayX(i) - bw / 2; box(x + 2.5, bayY, bw - 5, bayH(), 8, tar); b.strokeStyle = i >= L.locks.length ? S.accent : paint; b.lineWidth = 2; b.beginPath(); b.roundRect(x + 4, bayY + 1.5, bw - 8, bayH() - 3, 7); b.stroke(); }
    wake();
  }

  // ---- paths ----------------------------------------------------------------------------------

  const total = (p: P[]) => p.reduce((t, q, i) => t + (i ? hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
  /** Cuts the corners of a line of points, so buses sweep round them. */
  function round(p: P[], k: number): P[] {
    const pts = p.filter((q, i) => !i || hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 1), out: P[] = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], o = pts[i], b = pts[i + 1], la = hypot(a[0] - o[0], a[1] - o[1]), lb = hypot(b[0] - o[0], b[1] - o[1]), q = min(k, la / 2, lb / 2);
      const s0: P = [o[0] + ((a[0] - o[0]) / la) * q, o[1] + ((a[1] - o[1]) / la) * q], s1: P = [o[0] + ((b[0] - o[0]) / lb) * q, o[1] + ((b[1] - o[1]) / lb) * q];
      for (let t = 0; t <= 6; t++) { const u = t / 6, v = 1 - u; out.push([v * v * s0[0] + 2 * v * u * o[0] + u * u * s1[0], v * v * s0[1] + 2 * v * u * o[1] + u * u * s1[1]]); }
    }
    return [...out, pts.at(-1)!];
  }
  function along(p: P[], s: number): P {
    for (let i = 1; i < p.length; i++) { const l = hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s <= l || i === p.length - 1) { const t = l ? s / l : 0; return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; } s -= l; }
    return p[0];
  }
  /** Out of the park, round the ring road the short way and up into a bay. */
  function route(b: r.Bus, bay: number): P[] {
    const [x, y] = spot(b), m = cell * 0.45, x0 = ox - m, x1 = ox + cell * L.w + m, y0 = side ? oy - m : roadY, y1 = oy + cell * L.h + m, X = bayX(bay), back = (b.len * cell) / 2;
    const exit: P = b.dir === 0 ? [x, y0] : b.dir === 1 ? [x1, y] : b.dir === 2 ? [x, y1] : [x0, y], goal: P = side ? [x1, roadY] : [min(x1, max(x0, X)), y0];
    // Distances clockwise from the top left corner of the ring.
    const w = x1 - x0, h = y1 - y0, round2 = 2 * (w + h), where = ([u, v]: P) => (abs(v - y0) < 1 ? u - x0 : abs(u - x1) < 1 ? w + v - y0 : abs(v - y1) < 1 ? w + h + x1 - u : 2 * w + h + y1 - v);
    const corners: [number, P][] = [[0, [x0, y0]], [w, [x1, y0]], [w + h, [x1, y1]], [2 * w + h, [x0, y1]]], a = where(exit), z = where(goal), right2 = (z - a + round2) % round2, cw = right2 <= round2 / 2;
    const mid = corners.map(([k, p]) => [cw ? (k - a + round2) % round2 : (a - k + round2) % round2, p] as const).filter(([k]) => k > 0 && k < (cw ? right2 : round2 - right2)).sort((p, q) => p[0] - q[0]).map(([, p]) => p);
    return round([[x - r.DX[b.dir] * back, y - r.DY[b.dir] * back], exit, ...mid, goal, [X, roadY], [X, dockY(b.len)], [X, dockY(b.len) - cell * 3]], cell * 0.55);
  }
  /** A straight hop over everything, for the crane. */
  const overhead = (b: r.Bus, bay: number): P[] => [spot(b), [bayX(bay), dockY(b.len)]];
  function away(b: r.Bus, bay: number): P[] {
    const X = bayX(bay), y = dockY(b.len), east = X > (left + right) / 2 || side, far = (east ? api.width : 0) + (east ? 1 : -1) * cell * b.len * 2;
    return round([[X, y + (b.len * cell) / 2], [X, laneY + cell * 0.2], [far, laneY + cell * 0.2]], cell * 0.6);
  }

  function aim(k: Car, b: r.Bus) { k.path = k.at === "leave" ? away(b, k.bay) : k.lift ? overhead(b, k.bay) : route(b, k.bay); k.len = total(k.path) - (k.at === "leave" || k.lift ? 0 : cell * 3); }

  // ---- what is on screen ----------------------------------------------------------------------

  const car = (): Car => ({ at: "park", bay: -1, n: 0, s: 0, v: 0, path: [], len: 0, roof: 1, bump: 0, gap: 0, shake: 0, hop: 0, born: 1, shown: false, lift: 0 });
  /** Puts everything where the rules say it is, with nothing under way. */
  function place() {
    const was = cars, f = new Set(r.free(L, s));
    cars = L.buses.map((b, i) => { const k = car(), bay = s.bays.findIndex((x) => x?.b === i); k.shown = !b.hid || f.has(i) || s.out.includes(i) || !!was[i]?.shown; if (bay >= 0) { k.at = "dock"; k.bay = bay; k.n = s.bays[bay]!.n; k.roof = 0; } else if (s.out.includes(i)) k.at = "gone"; return k; });
    hops = []; taken = []; seen = s.q; shift = 0; wake();
  }
  const busy = () => hops.length > 0 || seen < s.q || cars.some((k) => k.at === "drive" || k.at === "leave");
  const stuck = () => !over && r.lost(L, s);
  const asking = () => stuck() && api.chances > 0 && !busy();

  /** Position, heading and size of a bus now. */
  function pose(i: number): { x: number; y: number; a: number; z: number } {
    const b = L.buses[i], k = cars[i];
    if (k.at === "park") { const [x, y] = spot(b), push = k.bump > 0 ? sin(min(1, (1 - k.bump) * 1.0) * PI) * (k.gap * cell + cell * 0.1) : 0, w = k.shake > 0 ? sin(k.shake * 26) * k.shake * cell * 0.07 : 0; return { x: x + r.DX[b.dir] * push + w, y: y + r.DY[b.dir] * push, a: (b.dir * PI) / 2, z: 1 }; }
    if (k.at === "dock") return { x: bayX(k.bay), y: dockY(b.len), a: 0, z: size() };
    if (k.lift) { const t = min(1, k.s / k.len), e = t * t * (3 - 2 * t), [x, y] = along(k.path, k.len * e), turn = b.dir === 3 ? -PI / 2 : (b.dir * PI) / 2; return { x, y: y - sin(e * PI) * cell * 1.6, a: turn * (1 - e), z: 1 + (size() - 1) * e + sin(e * PI) * 0.35 }; }
    const z = k.at === "leave" ? size() : 1 + (size() - 1) * max(0, min(1, 1 - (k.len - k.s) / (cell * 3))), half = ((b.len * cell) / 2) * z * 0.8, p = along(k.path, max(0, k.s - half)), q = along(k.path, k.s + half), m = along(k.path, k.s);
    return { x: (p[0] + q[0]) / 4 + m[0] / 2, y: (p[1] + q[1]) / 4 + m[1] / 2, a: Math.atan2(q[0] - p[0], p[1] - q[1]), z };
  }

  function drawBus(i: number, dim = false) {
    const b = L.buses[i], k = cars[i], o = pose(i), g = k.shown ? b.c : -1, u = cell, born = k.born < 1 ? max(0.02, outBack(k.born)) : 1, hop = k.hop > 0 ? sin(k.hop * PI) * k.hop : 0;
    c.save(); const high = k.lift && k.at === "drive" ? sin(min(1, k.s / k.len) * PI) * cell * 1.2 : 0;
    c.translate(o.x + u * 0.05, o.y + u * 0.09 + high); c.rotate(o.a); c.scale(o.z * born, o.z * born); c.drawImage(art.shadow(b.len), -0.55 * u, -(b.len + 0.1) * u * 0.5, 1.1 * u, (b.len + 0.1) * u); c.restore();
    c.save(); c.translate(o.x, o.y); c.rotate(o.a); c.scale(o.z * born * (1 + hop * 0.1), o.z * born * (1 - hop * 0.06));
    if (dim) c.globalAlpha = 0.9;
    c.drawImage(art.bus(g, b.len), -u / 2, (-b.len * u) / 2, u, b.len * u);
    if (k.roof < 1) { const h = u * 0.4; for (let n = 0; n < k.n; n++) { const [x, y] = seatAt(b.len, n), z = h * (n === k.n - 1 ? 1 + hop * 0.5 : 1); c.drawImage(art.head(b.c), x * u - z / 2, y * u - z / 2, z, z); } }
    if (k.roof > 0) { const e = k.roof; c.globalAlpha = min(1, e * 1.6); const z = 1 + (1 - e) * 0.5; c.scale(z, z); c.drawImage(art.roof(g, b.len), -u / 2, (-b.len * u) / 2, u, b.len * u); c.globalAlpha = 1; }
    c.restore();
    if (g < 0) { c.fillStyle = "#fff"; c.strokeStyle = "#2B3239"; c.lineWidth = u * 0.09; c.lineJoin = "round"; c.font = `700 ${u * 0.56}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; const x = o.x - r.DX[b.dir] * u * 0.36, y = o.y - r.DY[b.dir] * u * 0.36 + u * 0.03; c.strokeText("?", x, y); c.fillText("?", x, y); }
    if (hint === i) { c.save(); c.translate(o.x, o.y); c.rotate(o.a); c.strokeStyle = api.look.scheme.light ? "#fff" : api.look.scheme.accent; c.lineWidth = 3.5 + (api.look.calm ? 0 : sin(time * 7) * 1.2); c.beginPath(); c.roundRect(-u * 0.46, -b.len * u * 0.5 + 1, u * 0.92, b.len * u - 2, u * 0.2); c.stroke(); c.restore(); }
  }
  const drawFolk = (g: number, x: number, y: number, h: number, sx = 1, sy = 1) => c.drawImage(art.folk(g), x - h * 0.4 * sx, y - h * 1.1 * sy, h * 0.8 * sx, h * 1.2 * sy);

  function drawLock(i: number, n: number) {
    const x = bayX(i), y = bayY + bayH() * 0.36, u = min(cell, bw) * 0.5, S = api.look.scheme;
    c.strokeStyle = S.light ? "#E9EEEA" : S.soft; c.lineWidth = u * 0.17; c.beginPath(); c.arc(x, y - u * 0.18, u * 0.28, PI, 0); c.lineTo(x + u * 0.28, y + u * 0.1); c.moveTo(x - u * 0.28, y - u * 0.18); c.lineTo(x - u * 0.28, y + u * 0.1); c.stroke();
    c.fillStyle = S.light ? "#E9EEEA" : S.soft; c.beginPath(); c.roundRect(x - u * 0.46, y, u * 0.92, u * 0.7, u * 0.14); c.fill();
    c.fillStyle = S.light ? "#fff" : S.text; c.font = "700 20px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${n}`, x, y + u * 0.7 + 16);
  }

  function button() { const b = board(), w = min(270, api.width - 50); return { x: b.x - w / 2, y: b.y + 2, w, h: 54 }; }
  function drawCard() {
    const S = api.look.scheme, b = button(), q = outBack(card, 1), x = b.x + b.w / 2;
    c.save(); c.globalAlpha = card * 0.5; c.fillStyle = S.shade; c.beginPath(); c.roundRect(ox - 3, oy - 3, cell * L.w + 6, cell * L.h + 6, 10); c.fill();
    c.globalAlpha = card; c.translate(x, b.y); c.scale(0.8 + 0.2 * q, 0.8 + 0.2 * q); c.translate(-x, -b.y);
    c.fillStyle = S.panel; c.strokeStyle = S.line; c.lineWidth = 2; c.beginPath(); c.roundRect(b.x - 16, b.y - 66, b.w + 32, 138, 20); c.fill(); c.stroke();
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "700 24px Figtree"; c.fillText("The bays are full", x, b.y - 34);
    c.fillStyle = S.accent; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 16); c.fill();
    c.fillStyle = S.onAccent; c.font = "700 20px Figtree"; c.fillText(`One more bay (${api.chances} left)`, x, b.y + b.h / 2 + 1); c.restore();
  }

  function draw() {
    const W = api.width, H = api.height;
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.drawImage(back, 0, 0, W, H);
    const opened = cars.filter((k) => k.at === "leave" || k.at === "gone").length;
    for (let i = 0; i < s.bays.length; i++) { const n = (L.locks[i] ?? 0) - opened; if (n > 0) drawLock(i, n); }
    for (const at of ["dock", "park"]) cars.forEach((k, i) => { if (k.at === at && !(k.bump > 0)) drawBus(i); });
    cars.forEach((k, i) => { if (k.at === "park" && k.bump > 0) drawBus(i); });
    // Back row first. The far end of the line fades out.
    const most = floor((right - left) / (folk * 0.66)) * (rows === 2 ? 2 : 1) + 1, n = min(most, L.queue.length - seen);
    for (let i = n - 1; i >= 0; i--) {
      const at = max(0, i + shift), [x, y] = stand(at); if (x < left + folk * 0.2 || x > right) continue;
      const bob = shift > 0.02 && !api.look.calm ? abs(sin((at + i) * 4)) * folk * 0.07 : 0, up = i === 0 && shift < 0.4 ? 1.1 : 1;
      c.globalAlpha = rows === 2 ? min(1, max(0.25, (x - left) / (folk * 1.2)) + (at < most / 2 ? 1 : 0)) : min(1, (right - x) / folk);
      drawFolk(L.queue[seen + i], x, y - bob, folk * up);
    }
    c.globalAlpha = 1;
    cars.forEach((k, i) => { if (k.at === "drive" || k.at === "leave") drawBus(i); });
    for (const h of hops) {
      const t = min(1, h.t / AIR), o = pose(h.b), b = L.buses[h.b], [u, v] = seatAt(b.len, h.seat), x1 = o.x + u * cell * o.z, y1 = o.y + v * cell * o.z + folk * 0.3, high = api.look.calm ? 0 : folk * 1.1, z = folk * (1.08 - 0.45 * t * t);
      drawFolk(h.c, h.x + (x1 - h.x) * t, h.y + (y1 - h.y) * t - sin(t * PI) * high, z, 1 - 0.18 * sin(t * PI), 1 + 0.2 * sin(t * PI));
    }
    if (card > 0) drawCard();
  }

  // ---- time -----------------------------------------------------------------------------------

  function wake() { if (!frame && !over2) { last = frameNow(); frame = requestAnimationFrame(step); } }
  let over2 = false;
  const moving = () => busy() || shift > 0.001 || finale >= 0 || card !== (asking() ? 1 : 0) || (hint >= 0 && !api.look.calm) || cars.some((k) => k.bump > 0 || k.shake > 0 || k.hop > 0 || k.born < 1);

  function step(now: number) {
    const dt = min(0.04, max(0, now - last) / 1000); last = now; frame = 0; time += dt;
    shift = shift > 0.001 ? shift * Math.exp(-dt * 24) : 0; wait -= dt; quiet += dt;
    cars.forEach((k, i) => drive(k, i, dt));
    boarding(dt);
    if (!busy()) settled(dt);
    card = asking() ? min(1, card + dt * 6) : 0;
    draw();
    if (moving()) frame ||= requestAnimationFrame(step);
  }

  function drive(k: Car, i: number, dt: number) {
    const b = L.buses[i];
    if (k.bump > 0) { const was = k.bump; k.bump = max(0, k.bump - dt / (0.2 + k.gap * 0.025)); if (was > 0.5 && k.bump <= 0.5) knock(i); }
    k.shake = max(0, k.shake - dt * 3.2); k.hop = max(0, k.hop - dt * 6); if (k.born < 1) k.born = max(0.001, min(1, k.born + dt * 4.2));
    if (k.at === "drive") {
      const held = taken[k.bay] !== undefined && taken[k.bay] !== i, stop = held ? k.len - bayH() - cell * b.len * 0.6 : k.len, fast = api.look.calm ? 90 : 30, rest = max(0, stop - k.s);
      if (k.lift) { k.s += (k.len * dt) / 0.42; if (held) k.s = min(k.s, k.len * 0.8); }
      else { k.v = min(k.v + cell * 120 * dt, cell * fast, Math.sqrt(2 * cell * 130 * rest) + cell * 1.5); k.s = min(max(k.s, stop), k.s + k.v * dt); }
      if (!held && k.s > k.len - bayH() - cell * 2) { taken[k.bay] = i; k.roof = max(0, k.roof - dt * 7); }
      if (!held && k.s >= k.len - 0.5) { k.at = "dock"; k.roof = 0; k.hop = 1; k.lift = 0; taken[k.bay] = i; api.sound("select", 0.5); api.buzz(6); }
    } else if (k.at === "dock") k.roof = k.n === r.seats(b) ? min(1, k.roof + dt * 9) : max(0, k.roof - dt * 9);
    if (k.at === "dock" && k.n === r.seats(b) && k.roof >= 1 && k.hop <= 0.2) { k.at = "leave"; aim(k, b); k.s = (b.len * cell) / 2; k.v = 0; }
    if (k.at === "leave") { k.v += cell * 95 * dt; k.s += k.v * dt; if (k.s > (b.len + 0.2) * cell && taken[k.bay] === i) delete taken[k.bay]; if (k.s >= k.len - cell) { k.at = "gone"; if (taken[k.bay] === i) delete taken[k.bay]; } }
  }

  function boarding(dt: number) {
    while (seen < s.q && wait <= 0) {
      const b = boards[seen], k = cars[b]; if (!k || k.at !== "dock") break;
      const seat = k.n + hops.filter((h) => h.b === b).length, [x, y] = stand(0);
      hops.push({ c: L.queue[seen], b, seat, x, y, t: 0 }); seen++; shift += 1; wait = max(0, wait) + GAP; api.sound("deselect", 0.16);
    }
    if (wait < 0) wait = 0;
    hops = hops.filter((h) => {
      if ((h.t += dt) < AIR) return true;
      const k = cars[h.b], b = L.buses[h.b]; k.n++; k.hop = 1;
      if (quiet > 0.5) { streak = 0; run = 0; } quiet = 0; streak++;
      const full = k.n === r.seats(b), o = pose(h.b);
      // A note for every second passenger, climbing for as long as the stream keeps flowing.
      if (streak % 2 === 1 && !full) api.chime(1 + (streak >> 1) % 8);
      if (!full) { if (streak % 2) api.buzz(5); return false; }
      run++; api.burst(o.x, o.y, b.c, min(2, 0.7 + run * 0.25 + b.len * 0.08)); sfx.trio(min(4, run - 1)); jc.ring(o.x, o.y, cell * 1.5); jc.stars(o.x, o.y, cell, 6); api.chime(min(12, 6 + run)); api.buzz(min(20, 12 + run * 2));
      api.reward(b.c, min(3, run), o.x, o.y); if (run > 1) api.say(run > 4 ? `Grand tour ×${run}` : `×${run}`, o.x, o.y - cell, b.c); if (run === 4) api.sound("surge", 0.5);
      return false;
    });
  }
  /** Which bus each passenger takes, by place in the queue. */
  let boards: number[] = [];

  function settled(dt: number) {
    if (over) { if (finale >= 0) { finale += dt; } return; }
    if (r.won(L, s)) {
      over = true; finale = 0; api.sound("surge", 0.7); const o = board();
      const n = api.look.calm ? 1 : 7; for (let i = 0; i < n; i++) setTimeout(() => { if (over2) return; api.burst(ox + cell * L.w * (0.5 + 0.36 * sin(i * 2.4)), oy + cell * L.h * (0.5 + 0.34 * cos(i * 2.4)), L.buses[i % L.buses.length].c, 1.3); api.chime(6 + i); }, i * 75);
      api.say(s.extra ? "All aboard" : "Perfect run", o.x, o.y, 4);
      setTimeout(() => { finale = -1; if (!over2) api.end({ won: true, perfect: !s.extra && !undone, figures: [["Passengers", `${L.queue.length}`], ["Buses", `${L.buses.length}`]] }); }, 800);
    } else if (r.lost(L, s) && api.chances <= 0) {
      over = true; api.sound("blocked"); cars.forEach((k) => { if (k.at === "dock") k.shake = 1; });
      setTimeout(() => { if (!over2) api.end({ won: false, title: "The bays are full", text: `${L.queue.length - s.q} still waiting. Have another go.`, more: { label: "One more bay", act: () => { over = false; widen(); } } }); }, 600);
    }
  }

  // ---- moves ----------------------------------------------------------------------------------

  const keep = () => api.save({ s, log, undone });
  function go(i: number, lifted = false) {
    const bay = r.space(L, s), b = L.buses[i], k = cars[i], before = new Set(r.free(L, s)); if (bay < 0) return;
    log = [...log, s].slice(-200); hint = -1;
    const took: number[] = [], from = s.q; s = r.send(L, s, i, took); boards.length = max(boards.length, from); took.forEach((x, n) => (boards[from + n] = x));
    k.at = "drive"; k.bay = bay; k.bump = 0; k.shown = true; k.lift = lifted ? 1 : 0; aim(k, b); k.s = lifted ? 0 : (b.len * cell) / 2; k.v = cell * 5;
    api.sound(lifted ? "surge" : "select", lifted ? 0.5 : 0.9); api.buzz(8);
    // Grey buses show their colour as soon as they can go.
    for (const j of r.free(L, s)) if (!before.has(j) && !cars[j].shown) { cars[j].shown = true; cars[j].born = 0.3; const o = pose(j); api.burst(o.x, o.y, L.buses[j].c, 0.35); api.sound("hint", 0.5); }
    keep(); bar(); wake();
  }
  const struck = new Map<number, number>();
  /** The moment a blocked bus touches the one ahead. */
  function knock(i: number) { const by = struck.get(i); if (by !== undefined && cars[by].at === "park") cars[by].shake = api.look.calm ? 0.3 : 1; api.sound("blocked"); api.buzz(10); }
  function tap(i: number) {
    if (over || stuck() || cars[i].at !== "park") return;
    if (crane) { const spend = crane; crane = null; spend(); power(); go(i, true); return; }
    const a = r.ahead(L, s.out, i);
    if (a.by < 0) { go(i); return; }
    if (!(cars[i].bump > 0)) { cars[i].bump = 1; cars[i].gap = api.look.calm ? 0 : a.gap; struck.set(i, a.by); }
    wake();
  }
  function widen() {
    s = { ...s, bays: [...s.bays, null], extra: s.extra + 1 }; log = log.map((x) => ({ ...x, bays: [...x.bays, ...Array(s.extra - x.extra).fill(null)], extra: s.extra }));
    keep(); layout(); bar(); const x = bayX(s.bays.length - 1), y = bayY + bayH() / 2; api.burst(x, y, 4, 1); api.sound("surge", 0.6); api.buzz(14);
  }
  /** The crane lifts any bus over the rest and into a bay. */
  let crane: (() => void) | null = null;
  function power() {
    api.notice(crane ? "Tap any bus to lift it out, blocked or not." : "");
    api.power({ icon: "star", label: "Crane", need: 14, armed: !!crane, act: (spend) => { if (over || stuck()) return; crane = crane ? null : spend; power(); } });
  }
  function bar() {
    const n = L.queue.length - s.q; api.status(n ? `${n} to go` : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length, act: () => { if (over || !log.length) return; const was = s; s = log.at(-1)!; log = log.slice(0, -1); undone = true; hint = -1; place(); was.out.filter((i) => !s.out.includes(i)).forEach((i) => (cars[i].born = 0.2)); s.bays.forEach((b, i) => { if (b && was.bays[i]?.b !== b.b) cars[b.b].born = 0.4; }); api.sound("undo"); keep(); bar(); wake(); } },
      { icon: "hint", label: "Hint", act: () => { if (over || stuck()) return; const p = r.solve(L, s); hint = p?.[0] ?? -1; if (p) { api.sound("hint"); api.hinted(); } else api.say("Try undo", board().x, board().y); keep(); wake(); } },
    ]);
  }

  // ---- touch ----------------------------------------------------------------------------------

  function down(e: PointerEvent) {
    const q = canvas.getBoundingClientRect(), x = e.clientX - q.x, y = e.clientY - q.y;
    if (asking()) { const b = button(); if (x >= b.x && x <= b.x + b.w && y >= b.y - 6 && y <= b.y + b.h + 6 && api.chance()) widen(); return; }
    // The nearest bus to the finger, with some slack for thin ones.
    let best = -1, near = max(8, 22 - cell / 2);
    L.buses.forEach((b, i) => { if (cars[i].at !== "park") return; const [bx, by] = spot(b), flat = b.dir % 2, w = ((flat ? b.len : 1) * cell) / 2, h = ((flat ? 1 : b.len) * cell) / 2, far = hypot(max(0, abs(x - bx) - w), max(0, abs(y - by) - h)); if (far < near) { near = far; best = i; } });
    if (best >= 0) tap(best); else if (crane) { crane = null; power(); }
  }
  canvas.addEventListener("pointerdown", down);

  place(); layout(); bar(); power();
  if (isNew && !api.look.calm) cars.forEach((k, i) => (k.born = -0.12 * ((i * 7) % 5)));

  return {
    destroy() { over2 = true; cancelAnimationFrame(frame); jc.destroy(); canvas.remove(); },
    resize: layout, relook: look,
    demo(): Gesture | null {
      if (over || cars.some((k) => k.born < 1)) return null;
      if (stuck()) { const b = button(); return asking() ? [[b.x + b.w / 2, b.y + b.h / 2]] : null; }
      if (cars.some((k) => k.at === "drive")) return null;
      const p = r.solve(L, s) ?? r.free(L, s);
      return p.length ? [spot(L.buses[p[0]])] : null;
    },
  };
}

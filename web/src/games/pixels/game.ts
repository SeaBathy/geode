// Pixel Pop: touch, movement and drawing. The rules advance in ticks; shots, pops and rolling are drawn in between.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix } from "../../art";
import { ball, block, tag } from "./art";
import { inks } from "./pictures";
import * as r from "./rules";

type Kept = Omit<r.State, "n" | "run"> & { n: string };
interface Saved { s: Kept; log: Kept[]; undone: boolean }
type P = [number, number];

const { min, max, floor, ceil, sin, PI, hypot, abs } = Math;
const outBack = (t: number, k = 1.7) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };
const smooth = (t: number) => t * t * (3 - 2 * t);
const pack = (s: r.State): Kept => ({ n: s.n.join(""), cols: s.cols, ammo: s.ammo, slots: s.slots, extra: s.extra });
const open = (k: Kept): r.State => ({ n: [...k.n].map(Number), cols: k.cols.map((c) => [...c]), ammo: [...k.ammo], slots: [...k.slots], extra: k.extra, run: [] });

function usable(v: any, L: r.Level): v is Saved {
  const many = L.blasters.length, id = (b: any) => Number.isInteger(b) && b >= 0 && b < many;
  const ok = (s: any) => {
    if (!s || typeof s.n !== "string" || s.n.length !== L.w * L.h || ![...s.n].every((k) => +k >= 0 && +k < L.pic.length) || !Array.isArray(s.cols) || s.cols.length !== L.cols.length || !s.cols.every((c: any) => Array.isArray(c) && c.every(id)) || !Array.isArray(s.ammo) || s.ammo.length !== many || !s.ammo.every((n: any, i: number) => Number.isInteger(n) && n >= 0 && n <= L.blasters[i].n)) return false;
    if (!Number.isInteger(s.extra) || s.extra < 0 || !Array.isArray(s.slots) || s.slots.length !== r.SLOTS + s.extra || !s.slots.every((b: any) => b === null || id(b))) return false;
    // The shots left must still match the blocks left.
    const need = L.use.map(() => 0); for (let i = 0; i < s.n.length; i++) for (let k = +s.n[i]; k < L.pic.length; k++) if (L.pic[k][i] >= 0) need[L.pic[k][i]]++;
    s.ammo.forEach((n: number, b: number) => (need[L.blasters[b].c] -= n)); return need.every((n) => !n);
  };
  return v && ok(v.s) && Array.isArray(v.log) && v.log.every(ok);
}

export function start(api: Api): Handle {
  const L = r.make(api.level, api.random), N = L.w * L.h, ink = L.use.map((k) => inks[k]), isNew = !usable(api.saved, L), end = r.lanes(L), rate = max(30, min(56, end / 1.75));
  let s = isNew ? r.fresh(L) : open(api.saved.s), log: Kept[] = isNew ? [] : api.saved.log, undone = !isNew && !!api.saved.undone;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!, board = document.createElement("canvas"), bc = board.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  let d = 1, u = 10, ox = 0, oy = 0, off = 20, rt = 17, rb = 24, gap = 52, pitch = 60, box = { x: 0, y: 0, w: 0, h: 0 }, slotY = 0, slotW = 56, colY = 0, mid = 0, floorY = 0;
  let back = document.createElement("canvas"), blocks: HTMLCanvasElement[] = [], balls: HTMLCanvasElement[] = [], tags: HTMLCanvasElement[] = [];
  let frame = 0, last = 0, time = 0, part = 0, over = false, dead = false, card = 0, hint = -1, rebuild = -1, shake = 0;
  /** What each cell looks like now: the rules are ahead by the shots still in the air. */
  let seen = [...s.n];
  let due: { at: number; shot: r.Shot; x: number; y: number; last: boolean }[] = [], rays: { x: number; y: number; i: number; c: number; t: number }[] = [], pops: { i: number; c: number; t: number }[] = [], bits: { x: number; y: number; vx: number; vy: number; c: number; t: number; z: number; a: number }[] = [];
  let from = new Map<number, { x: number; y: number; t0: number }>(), glide = new Map<number, { x: number; y: number; t: number }>(), kick = new Map<number, number>(), no = new Map<number, number>(), drop = s.cols.map(() => 0), born = isNew ? 0 : 1;
  let noted = 0, stream = 0, lastPop = -9, popped = 0, chain = 0, lastBurst = -9;

  // ---- layout ---------------------------------------------------------------------------------

  function layout() {
    const W = api.width, H = api.height, side = W > H * 1.1, slots = s.slots.length; d = min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d;
    const tight = min(W, H) < 340 || H < 460; rt = tight ? 15 : 18; off = rt + 3;
    const rim = 2 * (off + rt + 3);
    if (side) {
      const q = min(H - 4, W * 0.56), room = min(W - q - 12, 430); u = floor((min(q - rim, 620) / max(L.w, L.h)) * d) / d; if (u < 2) u = 2;
      const bw = u * L.w + rim, bh = u * L.h + rim, x0 = (W - bw - room - 12) / 2; box = { x: x0, y: (H - bh) / 2, w: bw, h: bh }; mid = x0 + bw + 12 + room / 2;
      slotW = min(62, room / slots); rb = min(26, slotW * 0.43); gap = rb * 2.14; const tall = slotW + 12 + gap * 4; slotY = max(slotW / 2 + 4, (H - tall) / 2 + slotW / 2); colY = slotY + slotW / 2 + 14 + rb; pitch = min(74, room / L.cols.length); floorY = H;
    } else {
      slotW = min(62, (W - 8) / slots, tight ? 48 : 62); rb = min(26, (tight ? 46 : 56) * 0.43, slotW * 0.45 + 3); gap = rb * 2.14;
      const low = slotW + gap * (tight ? 1.75 : 2.5) + 14; u = floor(min((W - rim - 2) / L.w, (H - low - rim) / L.h, 30) * d) / d; if (u < 2) u = 2;
      const bw = u * L.w + rim, bh = u * L.h + rim, tall = bh + slotW + gap * min(3.6, max(...L.cols.map((x) => x.length))) + 14, y = max(1, (H - tall) / 2.4); box = { x: (W - bw) / 2, y, w: bw, h: bh }; mid = W / 2;
      slotY = y + bh + 6 + slotW / 2; colY = slotY + slotW / 2 + 10 + rb; pitch = min(84, (W - 20) / L.cols.length); floorY = H;
    }
    ox = box.x + rim / 2; oy = box.y + rim / 2; look();
  }
  const cellX = (i: number) => ox + (i % L.w + 0.5) * u, cellY = (i: number) => oy + (floor(i / L.w) + 0.5) * u;
  const slotAt = (k: number): P => [mid + (k - (s.slots.length - 1) / 2) * slotW, slotY];
  const colAt = (k: number, j: number): P => [mid + (k - (L.cols.length - 1) / 2) * pitch, colY + j * gap];
  /** Where a blaster is after t lanes, and which way it faces. */
  function track(t: number): [x: number, y: number, a: number] {
    const x0 = ox - off, x1 = ox + u * L.w + off, y0 = oy - off, y1 = oy + u * L.h + off, T = r.TURN, sides: [number, P, P, number][] = [[L.w, [ox + u / 2, y1], [1, 0], 0], [L.h, [x1, oy + u * L.h - u / 2], [0, -1], -PI / 2], [L.w, [ox + u * L.w - u / 2, y0], [-1, 0], -PI], [L.h, [x0, oy + u / 2], [0, 1], -PI * 1.5]], corner: P[] = [[x1, y1], [x1, y0], [x0, y0]];
    for (let k = 0; k < 4; k++) {
      const [n, p, v, a] = sides[k]; if (t <= n - 1 || k === 3) return [p[0] + v[0] * u * t, p[1] + v[1] * u * t, a];
      if (t < n + T) { const q = (t - n + 1) / (T + 1), e = 1 - q, A: P = [p[0] + v[0] * u * (n - 1), p[1] + v[1] * u * (n - 1)], B = sides[k + 1][1], C = corner[k]; return [e * e * A[0] + 2 * e * q * C[0] + q * q * B[0], e * e * A[1] + 2 * e * q * C[1] + q * q * B[1], a - (q * PI) / 2]; }
      t -= n + T;
    }
    return [x0, y0, 0];
  }
  function runner(q: r.Runner): [number, number, number, number] {
    const t = q.t - 1 + part, f = from.get(q.b); if (t >= 0 || !f) return [...track(max(0, t)), rt];
    const k = max(0, min(1, (t - f.t0) / (0 - f.t0))), e = smooth(k), [x, y] = track(0); return [f.x + (x - f.x) * e, f.y + (y - f.y) * e - sin(e * PI) * 10, 0, rb + (rt - rb) * e];
  }

  function look() {
    const S = api.look.scheme, marks = api.look.colourblind;
    blocks = ink.map((k, g) => block(k, g, max(2, Math.round(u * d)), marks)); balls = ink.map((k) => ball(k, ceil(rb * 2 * d))); tags = marks ? ink.map((_, g) => tag(g, ceil(rb * d * 0.9))) : [];
    back = document.createElement("canvas"); back.width = canvas.width; back.height = canvas.height;
    const b = back.getContext("2d")!; b.setTransform(d, 0, 0, d, 0, 0);
    const rr = (x: number, y: number, w: number, h: number, q: number, f: string) => { b.fillStyle = f; b.beginPath(); b.roundRect(x, y, w, h, q); b.fill(); };
    rr(box.x, box.y, box.w, box.h, off + rt, S.light ? "#A3AEA8" : S.line); rr(box.x + 2, box.y + 2, box.w - 4, box.h - 4, off + rt - 2, S.light ? "#B7C0BA" : mix(S.panel, S.line, 0.3));
    // Studs along the belt.
    b.fillStyle = S.light ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.1)"; for (let t = 0; t < end; t += max(1, Math.round(14 / u))) { const [x, y] = track(t); b.beginPath(); b.arc(x, y, 2.2, 0, 7); b.fill(); }
    rr(ox - 5, oy - 5, u * L.w + 10, u * L.h + 10, 9, S.light ? "#7D8983" : mix(S.shade, S.panel, 0.35));
    for (let k = 0; k < s.slots.length; k++) { const [x, y] = slotAt(k), q = min(rb + 3, slotW / 2 - 2); b.beginPath(); b.arc(x, y, q, 0, 7); b.fillStyle = S.light ? "#A9B3AD" : mix(S.shade, S.panel, 0.4); b.fill(); b.strokeStyle = k >= r.SLOTS ? S.accent : S.light ? "#8C9791" : S.line; b.lineWidth = 2.5; b.stroke(); }
    board.width = max(1, Math.round(u * L.w * d)); board.height = max(1, Math.round(u * L.h * d)); for (let i = 0; i < N; i++) paint(i);
    wake();
  }
  function paint(i: number) { const q = Math.round(u * d), x = (i % L.w) * q, y = floor(i / L.w) * q, g = L.pic[seen[i]][i]; bc.clearRect(x, y, q, q); if (g >= 0) bc.drawImage(blocks[g], x, y); }

  // ---- drawing --------------------------------------------------------------------------------

  function drawBall(b: number, x: number, y: number, R: number, a = 0, n = s.ammo[b], dim = 1) {
    const g = L.blasters[b].c, t = ink[g].tone, k = kick.get(b) ?? 0, w = no.get(b) ?? 0, q = R * (1 + k * 0.1);
    x += sin(w * 24) * w * 6;
    c.globalAlpha = dim; c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.ellipse(x, y + R * 0.2, R * 0.98, R * 0.95, 0, 0, 7); c.fill();
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = t[0]; c.beginPath(); c.roundRect(-q * 0.34, -q * (1.26 - k * 0.14), q * 0.68, q * 0.5, q * 0.12); c.fill(); c.fillStyle = t[2]; c.beginPath(); c.roundRect(-q * 0.24, -q * (1.2 - k * 0.14), q * 0.48, q * 0.4, q * 0.1); c.fill();
    c.restore(); c.drawImage(balls[g], x - q * 1.3, y - q * 1.3, q * 2.6, q * 2.6);
    if (hint === b) { c.strokeStyle = api.look.scheme.light ? "#fff" : api.look.scheme.accent; c.lineWidth = 4; c.beginPath(); c.arc(x, y, q + 4 + (api.look.calm ? 0 : sin(time * 7) * 1.5), 0, 7); c.stroke(); }
    if (tags.length) c.drawImage(tags[g], x - q * 0.42, y - q * 1.02, q * 0.84, q * 0.84);
    c.font = `700 ${max(20, R * 0.92)}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.strokeStyle = t[0]; c.lineWidth = 4; const v = y + (tags.length ? q * 0.34 : 1.5); c.strokeText(`${n}`, x, v); c.fillStyle = "#fff"; c.fillText(`${n}`, x, v); c.globalAlpha = 1;
  }

  function button() { const w = min(280, api.width - 50), x = box.x + box.w / 2, y = box.y + box.h / 2; return { x: max(10, min(api.width - w - 10, x - w / 2)), y: y + 2, w, h: 54 }; }
  function drawCard() {
    const S = api.look.scheme, b = button(), q = outBack(card, 1), x = b.x + b.w / 2;
    c.save(); c.globalAlpha = card; c.translate(x, b.y); c.scale(0.8 + 0.2 * q, 0.8 + 0.2 * q); c.translate(-x, -b.y);
    c.fillStyle = S.panel; c.strokeStyle = S.line; c.lineWidth = 2; c.beginPath(); c.roundRect(b.x - 8, b.y - 66, b.w + 16, 132, 20); c.fill(); c.stroke();
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "700 24px Figtree"; c.fillText("The slots are full", x, b.y - 34);
    c.fillStyle = S.accent; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 16); c.fill(); c.fillStyle = S.onAccent; c.font = "700 20px Figtree"; c.fillText(`One more slot (${api.chances} left)`, x, b.y + b.h / 2 + 1); c.restore();
  }

  function draw() {
    const W = api.width, H = api.height; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.drawImage(back, 0, 0, W, H);
    const sx = shake ? sin(time * 70) * shake * 3 : 0, bw = board.width / d, bh = board.height / d;
    if (rebuild >= 0) drawRebuild();
    else if (born < 1) for (let i = 0; i < N; i++) { const g = L.pic[seen[i]][i]; if (g < 0) continue; const t = max(0, min(1, born * 2.2 - (i % L.w + floor(i / L.w)) / (L.w + L.h) * 1.2)); if (t > 0) { const z = u * outBack(t); c.drawImage(blocks[g], cellX(i) - z / 2, cellY(i) - z / 2, z, z); } }
    else c.drawImage(board, ox + sx, oy, bw, bh);
    // Pops swell and fade where the blocks were.
    for (const p of pops) { const t = p.t / 0.17, z = u * (1 + t * 0.75); c.globalAlpha = (1 - t) * 0.95; c.fillStyle = t < 0.3 ? "#fff" : ink[p.c].tone[2]; c.beginPath(); c.roundRect(cellX(p.i) - z / 2, cellY(p.i) - z / 2, z, z, z * 0.25); c.fill(); }
    c.lineCap = "round"; for (const q of rays) { if (q.t < 0) continue; const t = q.t / 0.085, x1 = cellX(q.i), y1 = cellY(q.i), a = max(0, t * 1.3 - 0.5), e = min(1, t * 2); c.globalAlpha = 1 - t * 0.6; for (const [w, f] of [[max(4, u * 0.42), ink[q.c].tone[2]], [max(1.6, u * 0.16), "#fff"]] as [number, string][]) { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.moveTo(q.x + (x1 - q.x) * a, q.y + (y1 - q.y) * a); c.lineTo(q.x + (x1 - q.x) * e, q.y + (y1 - q.y) * e); c.stroke(); } }
    for (const b of bits) { const t = b.t / 0.5; c.globalAlpha = 1 - t * t; c.fillStyle = ink[b.c].tone[b.z > 0.5 ? 2 : 1]; const z = u * (0.22 + b.z * 0.26) * (1 - t * 0.5); c.save(); c.translate(b.x, b.y); c.rotate(b.a + b.t * 9); c.fillRect(-z / 2, -z / 2, z, z); c.restore(); }
    c.globalAlpha = 1;
    // Columns from the back, so the front ones lie on top.
    s.cols.forEach((col, k) => { for (let j = min(col.length - 1, 7); j >= 0; j--) { const at = j + drop[k], [x, y] = colAt(k, at); if (y - rb > floorY) continue; const z = rb * (at < 1 ? 1 - at * 0.14 : 0.86); drawBall(col[j], x, y, z, 0, s.ammo[col[j]], at < 0.5 ? 1 : max(0.6, 0.95 - (at - 1) * 0.1)); } });
    const small = min(rb, slotW / 2 - 4);
    s.slots.forEach((b, k) => { if (b === null) return; const [x, y] = slotAt(k), g = glide.get(b), e = g ? smooth(min(1, g.t / 0.24)) : 1; drawBall(b, g ? g.x + (x - g.x) * e : x, g ? g.y + (y - g.y) * e : y, g ? rt + (small - rt) * e : small); });
    for (const q of s.run) { const [x, y, a, R] = runner(q); drawBall(q.b, x, y, R, a); }
    if (card > 0) drawCard();
  }
  /** The finished picture comes back together, from the middle outwards. */
  function drawRebuild() {
    const art = L.pic[L.pic.length - 2], cx = (L.w - 1) / 2, cy = (L.h - 1) / 2, far = hypot(cx, cy);
    for (let i = 0; i < N; i++) { if (art[i] < 0) continue; const x = i % L.w, y = floor(i / L.w), t = max(0, min(1, (rebuild - (hypot(x - cx, y - cy) / far) * 0.5) / 0.28)); if (t > 0) { const z = u * (api.look.calm ? 1 : outBack(t, 3)); c.drawImage(blocks[art[i]], cellX(i) - z / 2, cellY(i) - z / 2, z, z); if (t < 1) { c.globalAlpha = (1 - t) * 0.8; c.fillStyle = "#fff"; c.fillRect(cellX(i) - u / 2, cellY(i) - u / 2, u, u); c.globalAlpha = 1; } } }
  }

  // ---- time -----------------------------------------------------------------------------------

  const busy = () => s.run.length + due.length > 0;
  const asking = () => !over && !busy() && api.chances > 0 && stuck;
  let stuck = false;
  const moving = () => busy() || rays.length + pops.length + bits.length + glide.size + kick.size + no.size > 0 || born < 1 || rebuild >= 0 || shake > 0 || drop.some((x) => x > 0.005) || card !== (asking() ? 1 : 0) || (hint >= 0 && !api.look.calm);
  function wake() { if (!frame && !dead) { last = frameNow(); frame = requestAnimationFrame(step); } }
  const fade = (m: Map<number, number>, v: number) => m.forEach((x, k) => (x - v > 0 ? m.set(k, x - v) : m.delete(k)));

  function step(now: number) {
    const dt = min(0.05, max(0, now - last) / 1000); last = now; frame = 0; time += dt;
    if (born < 1) born = api.look.calm ? 1 : min(1, born + dt / 0.6);
    shake = max(0, shake - dt * 5); fade(kick, dt * 9); fade(no, dt * 3); drop = drop.map((x) => (x > 0.005 ? x * Math.exp(-dt * 16) : 0));
    glide.forEach((g, b) => { if ((g.t += dt) >= 0.24) glide.delete(b); });
    rays = rays.filter((q) => (q.t += dt) < 0.085); pops = pops.filter((p) => (p.t += dt) < 0.17); bits = bits.filter((b) => { b.t += dt; b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; return b.t < 0.5; });
    if (s.run.length) { part += dt * rate; while (part >= 1 && s.run.length) { part--; advance(); } if (!s.run.length) part = 0; }
    if (due.length) { const ready = due.filter((q) => q.at <= time); if (ready.length) { due = due.filter((q) => q.at > time); ready.forEach(hit); } }
    if (!busy()) still(dt);
    card = asking() ? min(1, card + dt * 6) : 0;
    draw(); if (moving()) frame ||= requestAnimationFrame(step);
  }

  function advance() {
    const was = new Map(s.run.map((q) => [q.b, q.t])), shots = r.tick(L, s), nth = new Map<number, number>();
    for (const q of shots) { const k = nth.get(q.b) ?? 0, [x, y, a] = track(q.t); nth.set(q.b, k + 1); const mx = x + sin(a) * rt * 1.1, my = y - Math.cos(a) * rt * 1.1; due.push({ at: time + 0.03 + k * 0.022, shot: q, x: mx, y: my, last: !s.ammo[q.b] && shots.filter((z) => z.b === q.b).at(-1) === q }); rays.push({ x: mx, y: my, i: q.i, c: q.c, t: -k * 0.022 }); kick.set(q.b, 1); }
    s.slots.forEach((b) => { if (b !== null && was.has(b)) { const [x, y] = track(end - 1); glide.set(b, { x, y, t: 0 }); api.sound("deselect", 0.5); } });
    if (shots.length) bar();
  }
  /** A shot lands. Sounds and bursts are rationed so that a long volley stays crisp. */
  function hit(q: (typeof due)[number]) {
    const { i, c: g, b } = q.shot, x = cellX(i), y = cellY(i), gem = ink[g].gem; seen[i]++; paint(i); popped++;
    pops.push({ i, c: g, t: 0 }); if (!api.look.calm && bits.length < 130) for (let k = 0; k < 3; k++) bits.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 170, c: g, t: 0, z: Math.random(), a: Math.random() * 3 });
    if (time - lastPop > 0.45) stream = 0; lastPop = time;
    if (time - noted > 0.062) { noted = time; stream++; api.chime(stream < 24 ? 1 + floor(stream / 3) : 8 + (stream % 4)); if (stream % 2) api.buzz(5); }
    if (popped % 9 === 0) api.burst(x, y, gem, 0.12);
    if (!q.last) return;
    // Spent: the blaster itself goes up.
    chain = time - lastBurst < 1.3 ? chain + 1 : 1; lastBurst = time; api.burst(q.x, q.y, gem, min(2, 0.75 + chain * 0.25)); sfx.trio(min(4, chain - 1)); jc.gem(q.x, q.y, gem, u * 1.5, 1); jc.ring(q.x, q.y, u * 3); api.chime(min(12, 5 + chain * 2)); api.buzz(min(20, 12 + chain * 2)); shake = api.look.calm ? 0 : min(1, 0.4 + chain * 0.2);
    api.reward(gem, chain > 2 ? 2 : 1, q.x, q.y); if (chain > 1) api.say(`×${chain}`, max(40, min(api.width - 40, q.x)), q.y - 20, gem); from.delete(b);
  }

  function still(dt: number) {
    if (rebuild >= 0) { rebuild += dt / 0.85; if (rebuild > 1.25 && over && !told) { told = true; rebuild = 1.25; api.end({ won: true, perfect: !s.extra && !undone, text: api.level <= 50 || L.name !== "Pattern" ? `${L.name}${L.wrapped ? ", out of its wrapping" : ""}` : undefined, figures: [["Blocks", `${L.blasters.reduce((a, b) => a + b.n, 0)}`], ["Blasters", `${L.blasters.length}`]] }); } return; }
    if (over) return;
    if (r.won(s)) {
      if (pops.length) return; over = true; rebuild = 0; api.sound("surge", 0.7); api.say(L.name === "Pattern" ? "Beautiful" : L.name, ox + (u * L.w) / 2, oy - 4, 4);
      for (let k = 0; k < (api.look.calm ? 1 : 6); k++) setTimeout(() => { if (!dead) { const g = floor(Math.random() * ink.length); api.chime(6 + k); api.burst(ox + u * L.w * (0.15 + 0.7 * Math.random()), oy + u * L.h * (0.15 + 0.7 * Math.random()), ink[g].gem, 0.9); } }, k * 95);
      return;
    }
    if (stuck && api.chances <= 0) {
      over = true; api.sound("blocked"); s.slots.forEach((b) => b !== null && no.set(b, 1));
      setTimeout(() => { if (!dead) api.end({ won: false, title: "The slots are full", text: `${r.left(s)} blocks to go. Have another go.`, more: { label: "One more slot", act: () => { over = false; widen(); } } }); }, 600);
    }
  }
  let told = false;

  // ---- moves ----------------------------------------------------------------------------------

  /** Saved as if everything on the track had already finished, so closing the app loses nothing. */
  const keep = () => { const q = r.finish(L, r.copy(s)); api.save({ s: pack(q), log, undone }); stuck = r.lost(L, q); };
  function where(b: number): P { const k = s.slots.indexOf(b); if (k >= 0) return slotAt(k); for (let i = 0; i < s.cols.length; i++) { const j = s.cols[i].indexOf(b); if (j >= 0) return colAt(i, j); } return [mid, colY]; }
  function refuse(b: number, why: string) { no.set(b, 1); api.sound("blocked"); api.buzz(10); const [x, y] = where(b); api.say(why, max(70, min(api.width - 70, x)), y - rb - 6, ink[L.blasters[b].c].gem); wake(); }
  function tap(b: number, pick = false) {
    if (over || stuck) return;
    const waiting = s.slots.includes(b), next = r.after(L, s, b);
    if (!next) { refuse(b, "No room"); return; }
    if (waiting && next.ammo[b] === s.ammo[b]) { refuse(b, "Nothing to hit"); return; }
    const [x, y] = where(b), col = s.cols.findIndex((q) => q.includes(b)), j = col >= 0 ? s.cols[col].indexOf(b) : 0;
    log = [...log, pack(r.finish(L, r.copy(s)))].slice(-12); hint = -1; glide.delete(b);
    r.launch(s, b); from.set(b, { x, y, t0: s.run.at(-1)!.t - 1 }); if (col >= 0 && !j) drop[col] += 1;
    if (s.run.length === 1) part = 0;
    api.sound(pick ? "surge" : "select", pick ? 0.5 : 0.9); api.buzz(8); keep(); bar(); wake();
  }
  function widen() { s = { ...s, slots: [...s.slots, null], extra: s.extra + 1 }; log = log.map((k) => ({ ...k, slots: [...k.slots, ...Array(s.extra - k.extra).fill(null)], extra: s.extra })); keep(); layout(); bar(); const [x, y] = slotAt(s.slots.length - 1); api.burst(x, y, 4, 1); api.sound("surge", 0.6); api.buzz(14); }
  /** The power: any blaster you can see, not only the front ones. */
  let grab: (() => void) | null = null;
  function power() {
    api.notice(grab ? "Tap any blaster, even one further back." : "");
    api.power({ icon: "bolt", label: "Jump queue", need: 12, armed: !!grab, act: (spend) => { if (over || stuck) return; grab = grab ? null : spend; power(); } });
  }
  function bar() {
    const n = r.left(s); api.status(n ? `${n} ${n === 1 ? "block" : "blocks"}` : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length, act: () => { if (over || !log.length) return; s = open(log.at(-1)!); log = log.slice(0, -1); undone = true; hint = -1; due = []; rays = []; part = 0; seen.forEach((n, i) => { if (n !== s.n[i]) pops.push({ i, c: L.pic[s.n[i]][i], t: 0 }); }); seen = [...s.n]; for (let i = 0; i < N; i++) paint(i); from.clear(); glide.clear(); api.sound("undo"); keep(); bar(); wake(); } },
      { icon: "hint", label: "Hint", act: () => { if (over || stuck || busy()) return; const p = r.solve(L, s); hint = p?.[0] ?? -1; if (p) { api.sound("hint"); api.hinted(); } else api.notice("No way to finish from here that I can see. Try undo."); keep(); wake(); } },
    ]);
  }

  // ---- touch ----------------------------------------------------------------------------------

  function down(e: PointerEvent) {
    const q = canvas.getBoundingClientRect(), x = e.clientX - q.x, y = e.clientY - q.y;
    if (asking()) { const b = button(); if (x >= b.x && x <= b.x + b.w && y >= b.y - 6 && y <= b.y + b.h + 6 && api.chance()) widen(); return; }
    if (over) return;
    for (let k = 0; k < s.slots.length; k++) { const [a, b] = slotAt(k), id = s.slots[k]; if (id !== null && abs(x - a) <= slotW / 2 && abs(y - b) <= max(24, slotW / 2)) { tap(id); return; } }
    const k = s.cols.findIndex((_, i) => abs(x - colAt(i, 0)[0]) <= min(pitch / 2, 44)); if (k < 0 || y < colY - rb - 6 || !s.cols[k].length) { if (grab) { grab = null; power(); } return; }
    const j = max(0, Math.round((y - colY) / gap));
    if (grab && j < s.cols[k].length) { const b = s.cols[k][j]; if (!r.after(L, s, b)) { refuse(b, "No room"); return; } grab(); grab = null; tap(b, true); power(); return; }
    // Anywhere in a column sends its front one.
    tap(s.cols[k][0]);
  }
  canvas.addEventListener("pointerdown", down);

  stuck = r.lost(L, s); layout(); bar(); power();

  return {
    destroy() { dead = true; cancelAnimationFrame(frame); jc.destroy(); canvas.remove(); },
    resize: layout, relook: look,
    demo(): Gesture | null {
      if (over || busy() || born < 1) return null;
      if (stuck) { const b = button(); return api.chances > 0 ? [[b.x + b.w / 2, b.y + b.h / 2]] : null; }
      const b = r.solve(L, s)?.[0] ?? r.moves(L, s)[0]; return b === undefined ? null : [where(b)];
    },
  };
}

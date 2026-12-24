// Gem Match: touch, movement and drawing. The rules run ahead one wave at a time and the pieces here chase them.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { Sprites } from "./art";
import { MOVES } from "./data";
import * as r from "./rules";

interface Saved { s: r.State; log: r.State[]; extra: number }
/** A piece on screen, in cells. y chases ty under gravity; tw is a timed slide for swaps and shuffles. */
interface Piece { p: number; x: number; y: number; ty: number; vy: number; wait: number; land: number; born: number; tw?: { x0: number; y0: number; x1: number; y1: number; t: number; d: number } }
interface Gone { v: Piece; t: number; tx?: number; ty?: number }
type Phase = "idle" | "swap" | "back" | "clear" | "fall" | "mix" | "finale" | "over";

const { min, max, floor, abs, sin, cos, PI } = Math;
const G = 78, TOP_SPEED = 26, POP = 0.2, MERGE = 0.15;
const outBack = (t: number, k = 1.5) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };
const smooth = (t: number) => t * t * (3 - 2 * t);

function usable(v: any, L: r.Level): v is Saved {
  const n = L.w * L.h, ok = (s: any) => s && Array.isArray(s.p) && s.p.length === n && s.p.every((q: any, i: number) => Number.isInteger(q) && (r.inside(L, i % L.w, floor(i / L.w)) ? q >= 0 && q <= 56 : q === r.VOID))
    && Array.isArray(s.frost) && s.frost.length === n && Array.isArray(s.need) && s.need.length === L.goals.length && [...s.frost, ...s.need, s.seed, s.moves, s.used, s.rocks].every(Number.isInteger);
  return v && ok(v.s) && Array.isArray(v.log) && v.log.every(ok) && Number.isInteger(v.extra);
}

export function start(api: Api): Handle {
  const L = r.level(api.level, api.random, MOVES), first = r.deal(L, api.random), fresh = !usable(api.saved, L);
  let { s, log, extra }: Saved = fresh ? { s: first, log: [], extra: 0 } : structuredClone(api.saved);
  const N = L.w * L.h, col = (i: number) => i % L.w, row = (i: number) => floor(i / L.w);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const j = new Juice(api.host, () => api.look.calm, canvas);
  let d = 1, cell = 40, ox = 0, oy = 0, art = new Sprites(40, false), back = document.createElement("canvas");
  let head = { x: 0, y: 0, w: 0, h: 0, tall: false };

  let phase: Phase = "idle", time = 0, frame = 0, last = 0, chain = 0, shake = 0, idleTimer = 0;
  let on: (Piece | null)[] = [], gone: Gone[] = [], now: r.Wave | null = null, due: r.Hit[] = [], notes = 0, stopAt = 0;
  let beams: (r.Beam & { t: number })[] = [], flights: { p: number; frost: boolean; n: number; x: number; y: number; t: number }[] = [];
  let shown = [...s.need], pulse = L.goals.map(() => 0), tick = 0, melt: { i: number; n: number; t: number }[] = [];
  let pair: [number, number] = [0, 0], picked = -1, hint: [number, number] | null = null, want: [number, number] | null = null, card = 0;
  let finale: number[] = [], left = 0, ice = [...s.frost], cheer: [number, number, number] | null = null;

  const piece = (i: number): Piece => ({ p: s.p[i], x: col(i), y: row(i), ty: row(i), vy: 0, wait: 0, land: 0, born: 1 });
  const place = () => { ice = [...s.frost]; on = s.p.map((q, i) => (q >= 0 ? piece(i) : null)); };
  const px = (x: number) => ox + (x + 0.5) * cell, py = (y: number) => oy + (y + 0.5) * cell;
  const out = () => phase === "idle" && s.moves <= 0 && !r.won(s) && api.chances > 0;

  // ---- layout ---------------------------------------------------------------------------------

  function layout() {
    const W = api.width, H = api.height; d = min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d;
    const side = W > H * 1.15, bar = side ? 132 : H < 440 ? 54 : 66, gap = side ? 14 : 12;
    cell = floor(min((W - 16 - (side ? bar + gap : 0)) / L.w, (H - 12 - (side ? 0 : bar + gap)) / L.h, 84));
    const bw = cell * L.w, bh = cell * L.h;
    if (side) { ox = floor((W - bw - bar - gap) / 2 + bar + gap); oy = floor((H - bh) / 2); const hh = min(bh, 74 + L.goals.length * 54); head = { x: ox - gap - bar, y: oy + (bh - hh) / 2, w: bar, h: hh, tall: true }; }
    else { const hw = max(bw, min(W - 16, 300)); ox = floor((W - bw) / 2); const y = floor((H - bh - bar - gap) / 2); oy = y + bar + gap; head = { x: (W - hw) / 2, y, w: hw, h: bar, tall: false }; }
    look();
  }
  function look() {
    const S = api.look.scheme;
    art = new Sprites(cell * d, api.look.colourblind);
    back = document.createElement("canvas"); back.width = canvas.width; back.height = canvas.height;
    const b = back.getContext("2d")!; b.setTransform(d, 0, 0, d, 0, 0);
    const each = (f: (x: number, y: number) => void) => { for (let i = 0; i < N; i++) if (r.inside(L, col(i), row(i))) f(ox + col(i) * cell, oy + row(i) * cell); };
    // The cells joined into one slab, rounded only at its outer corners.
    const slab = (g: number, q: number) => each((x, y) => { const u = Math.round((x - ox) / cell), v = Math.round((y - oy) / cell), has = (a: number, e: number) => r.inside(L, u + a, v + e), k = (a: number, e: number) => (has(a, 0) || has(0, e) ? 0 : q); b.beginPath(); b.roundRect(x - g, y - g, cell + 2 * g, cell + 2 * g, [k(-1, -1), k(1, -1), k(1, 1), k(-1, 1)]); b.fill(); });
    b.fillStyle = S.line; slab(5, 12);
    const deep = S.light ? "#8E9A94" : mix(S.shade, S.panel, 0.28), soft = S.light ? "#98A49E" : mix(S.shade, S.panel, 0.5);
    b.fillStyle = deep; slab(2, 9);
    b.fillStyle = soft; each((x, y) => { if ((floor((x - ox) / cell + 0.5) + floor((y - oy) / cell + 0.5)) % 2) { b.beginPath(); b.roundRect(x + 1, y + 1, cell - 2, cell - 2, 7); b.fill(); } });
    // Where stones leave the board.
    if (L.goals[0][0] === r.ROCK) for (let x = 0; x < L.w; x++) { const u = px(x), v = oy + (L.bot[x] + 1) * cell - 1; b.fillStyle = S.accent; b.beginPath(); b.moveTo(u - 8, v - 5); b.lineTo(u + 8, v - 5); b.lineTo(u, v + 4); b.fill(); }
    wake();
  }

  // ---- drawing --------------------------------------------------------------------------------

  const put = (e: HTMLCanvasElement, x: number, y: number, sx = 1, sy = sx) => { const w = cell * 1.2; c.drawImage(e, x - (w * sx) / 2, y - (w * sy) / 2, w * sx, w * sy); };
  const snug = () => (head.tall ? 1 : min(1, (head.w - 88) / L.goals.length / 92));
  const goalAt = (n: number): [number, number] => { const k = L.goals.length; return head.tall ? [head.x + 38, head.y + 74 + 54 * n + 20] : [head.x + 4 + (head.w - 88) * ((n + 0.5) / k) - 20 * snug(), head.y + head.h / 2]; };
  const goalArt = (g: number) => (g === r.FROST ? art.frost(1) : art.piece(g === r.ROCK ? r.STONE << 3 : g === r.WOOD ? r.CRATE << 3 : g));

  function drawHead() {
    const S = api.look.scheme, h = head;
    c.fillStyle = S.panel; c.beginPath(); c.roundRect(h.x, h.y, h.w, h.h, 16); c.fill();
    c.textAlign = "center"; c.textBaseline = "middle";
    const mx = h.tall ? h.x + h.w / 2 : h.x + h.w - 42, my = h.tall ? h.y + 28 : h.y + h.h / 2 - 8, n = `${s.moves}`;
    c.fillStyle = s.moves <= 5 ? S.accent : S.text; c.font = `700 ${30 + tick * 6}px Figtree`; c.fillText(n, mx, my);
    c.fillStyle = S.soft; c.font = "600 16px Figtree"; c.fillText(s.moves === 1 ? "move" : "moves", mx, my + (h.tall ? 25 : 23));
    c.fillStyle = S.line; if (h.tall) c.fillRect(h.x + 14, h.y + 68, h.w - 28, 1.5); else c.fillRect(h.x + h.w - 82, h.y + 12, 1.5, h.h - 24);
    L.goals.forEach(([g], k) => {
      const [x, y] = goalAt(k), u = snug(), z = 40 * u * (1 + pulse[k] * 0.28) * (g === r.FROST ? 0.95 : 1.15);
      c.drawImage(goalArt(g), x - z / 2, y - z / 2, z, z);
      if (shown[k] > 0) { c.fillStyle = S.text; c.font = `700 ${u < 1 ? 20 : 24}px Figtree`; c.textAlign = "left"; c.fillText(`${shown[k]}`, x + 25 * u - 1, y + 1); }
      else { c.strokeStyle = S.accent; c.lineWidth = 4.5; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(x + 27 * u, y + 1); c.lineTo(x + 34 * u, y + 8 * u); c.lineTo(x + 47 * u, y - 8 * u); c.stroke(); }
    });
  }

  function drawPiece(i: number, v: Piece) {
    let x = px(v.x), y = py(v.y), z = v.born < 1 ? max(0.01, outBack(v.born, 2.2)) : 1, sx = z, sy = z;
    if (v.land > 0) { const q = sin(v.land * PI) * v.land; sy *= 1 - 0.2 * q; sx *= 1 + 0.13 * q; y += cell * 0.09 * q; }
    if (i === picked) { sx *= 1.12; sy *= 1.12; }
    if (hint?.includes(i)) { const o = hint[0] === i ? hint[1] : hint[0], k = api.look.calm ? 0 : max(0, sin(time * 7)) * 0.14; x += (col(o) - col(i)) * k * cell; y += (row(o) - row(i)) * k * cell; }
    put(art.piece(v.p), x, y, sx, sy);
  }

  function drawBeam(b: r.Beam & { t: number }) {
    const q = b.t / 0.36, x = px(col(b.i)), y = py(row(b.i)), R = ramps[b.c];
    if (q <= 0 || q >= 1) return;
    const a = 1 - smooth(q);
    if (b.k === "row" || b.k === "col") {
      const go = min(1, q * 2.4) * cell * 8.5, t = cell * (0.46 * a + 0.04), X0 = b.k === "row" ? max(ox, x - go) : x, X1 = b.k === "row" ? min(ox + L.w * cell, x + go) : x, Y0 = b.k === "col" ? max(oy + L.top[col(b.i)] * cell, y - go) : y, Y1 = b.k === "col" ? min(oy + (L.bot[col(b.i)] + 1) * cell, y + go) : y;
      c.lineCap = "round";
      for (const [w, f, o] of [[1.5, R[2], 0.35], [0.85, R[2], 0.75], [0.4, "#fff", 1]] as [number, string, number][]) { c.globalAlpha = a * o; c.strokeStyle = f; c.lineWidth = t * w; c.beginPath(); c.moveTo(X0, Y0); c.lineTo(X1, Y1); c.stroke(); }
    } else if (b.k === "blast") {
      const rad = (min(b.to, 9) + 0.5) * cell * (1 - (1 - q) ** 3);
      c.globalAlpha = a * 0.42; c.fillStyle = R[2]; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
      c.globalAlpha = a; c.strokeStyle = "#fff"; c.lineWidth = cell * 0.2 * a + 1; c.stroke();
    } else {
      const u = px(col(b.to)), v = py(row(b.to)), len = Math.hypot(u - x, v - y) || 1, nx = -(v - y) / len, ny = (u - x) / len, reach = min(1, q * 4);
      c.lineJoin = "round"; c.lineCap = "round"; c.beginPath(); c.moveTo(x, y);
      for (let k = 1; k <= 6; k++) { const f = (k / 6) * reach, w = k === 6 ? 0 : sin(k * 12.9 + b.to * 7 + floor(b.t * 30) * 5) * cell * 0.2; c.lineTo(x + (u - x) * f + nx * w, y + (v - y) * f + ny * w); }
      c.globalAlpha = a * 0.8; c.strokeStyle = R[2]; c.lineWidth = 8 * a + 1; c.stroke(); c.globalAlpha = a; c.strokeStyle = "#fff"; c.lineWidth = 3 * a + 0.5; c.stroke();
    }
    c.globalAlpha = 1;
  }

  function button() { const w = min(250, api.width - 60), x = ox + (L.w * cell) / 2 - w / 2, y = oy + (L.h * cell) / 2; return { x, y: y + 2, w, h: 54 }; }
  function drawCard() {
    const S = api.look.scheme, b = button(), q = outBack(card, 1);
    c.save(); c.globalAlpha = card * 0.55; c.fillStyle = S.shade; c.beginPath(); c.roundRect(ox - 5, oy - 5, L.w * cell + 10, L.h * cell + 10, 11); c.fill();
    c.globalAlpha = card; c.translate(b.x + b.w / 2, b.y); c.scale(0.8 + 0.2 * q, 0.8 + 0.2 * q); c.translate(-b.x - b.w / 2, -b.y);
    c.fillStyle = S.panel; c.strokeStyle = S.line; c.lineWidth = 2; c.beginPath(); c.roundRect(b.x - 18, b.y - 66, b.w + 36, 138, 20); c.fill(); c.stroke();
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "700 24px Figtree"; c.fillText("Out of moves", b.x + b.w / 2, b.y - 34);
    c.fillStyle = S.accent; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 16); c.fill();
    c.fillStyle = S.onAccent; c.font = "700 20px Figtree"; c.fillText(`Five more (${api.chances} left)`, b.x + b.w / 2, b.y + b.h / 2 + 1);
    c.restore();
  }

  function draw() {
    const S = api.look.scheme, W = api.width, H = api.height;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    const jx = shake ? sin(time * 71) * shake * 7 : 0, jy = shake ? cos(time * 83) * shake * 7 : 0;
    c.setTransform(d, 0, 0, d, jx * d, jy * d);
    c.drawImage(back, 0, 0, W, H);
    for (let i = 0; i < N; i++) if (ice[i] > 0) put(art.frost(ice[i]), px(col(i)), py(row(i)));
    for (const m of melt) { c.globalAlpha = 1 - m.t; put(art.frost(m.n), px(col(m.i)), py(row(m.i)), 1 + m.t * 0.25); }
    c.globalAlpha = 1;
    if (picked >= 0) { c.strokeStyle = S.light ? "#fff" : S.accent; c.lineWidth = 3.5; c.beginPath(); c.roundRect(ox + col(picked) * cell + 2, oy + row(picked) * cell + 2, cell - 4, cell - 4, 9); c.stroke(); }
    const above: number[] = [];
    on.forEach((v, i) => { if (!v || i === picked) return; if (v.y < L.top[col(i)]) above.push(i); else drawPiece(i, v); });
    if (above.length) {
      c.save(); c.beginPath(); for (let x = 0; x < L.w; x++) c.rect(ox + x * cell, oy + L.top[x] * cell - 2, cell, L.h * cell); c.clip();
      above.forEach((i) => drawPiece(i, on[i]!)); c.restore();
    }
    for (const g of gone) {
      const x = px(g.v.x), y = py(g.v.y);
      if (g.tx !== undefined) { const q = smooth(min(1, g.t / MERGE)); put(art.piece(g.v.p), x + (px(g.tx) - x) * q, y + (py(g.ty!) - y) * q, 1 - 0.25 * q); continue; }
      const q = g.t / POP, z = q < 0.35 ? 1 + q * 0.6 : max(0.01, 1.21 * (1 - ((q - 0.35) / 0.65) ** 2));
      put(art.piece(g.v.p), x, y, z); c.globalAlpha = min(1, q * 2.6); put(art.white(g.v.p), x, y, z); c.globalAlpha = 1;
    }
    if (picked >= 0 && on[picked]) drawPiece(picked, on[picked]!);
    beams.forEach(drawBeam);
    c.setTransform(d, 0, 0, d, 0, 0);
    drawHead();
    for (const f of flights) {
      const q = f.t / 0.5; if (q <= 0) continue;
      const e = q * q * (3 - 2 * q), [gx, gy] = goalAt(f.n), bend = sin(q * PI) * (f.x < gx ? -34 : 34), z = cell * 1.2 * (0.95 + sin(q * PI) * 0.15) * (1 - e) + 46 * e;
      const x = f.x + (gx - f.x) * e + bend, y = f.y + (gy - f.y) * e;
      c.drawImage(f.frost ? art.frost(1) : art.piece(f.p), x - z / 2, y - z / 2, z, z);
    }
    if (card > 0) drawCard();
  }

  // ---- time -----------------------------------------------------------------------------------

  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  const moving = () => (phase !== "idle" && phase !== "over") || gone.length + beams.length + flights.length + melt.length > 0 || shake > 0 || tick > 0 || pulse.some((x) => x > 0) || (!!hint && !api.look.calm) || card !== (out() ? 1 : 0) || on.some((v) => v && (v.tw || v.land > 0 || v.born < 1));

  function step(at: number) {
    const dt = min(0.04, max(0, at - last) / 1000); last = at; frame = 0; time += dt;
    shake = max(0, shake - dt * 3); tick = max(0, tick - dt * 5); pulse = pulse.map((x) => max(0, x - dt * 5));
    card = out() ? min(1, card + dt * 6) : 0;
    let falling = false, sliding = false;
    for (const v of on) {
      if (!v) continue;
      if (v.born < 1) v.born = min(1, v.born + dt / 0.24);
      if (v.land > 0) v.land = max(0, v.land - dt / 0.24);
      if (v.tw) { const w = v.tw; w.t += dt / w.d; const e = phase === "mix" ? smooth(min(1, w.t)) : outBack(min(1, w.t), 0.9); v.x = w.x0 + (w.x1 - w.x0) * e; v.y = w.y0 + (w.y1 - w.y0) * e; if (w.t >= 1) { v.x = w.x1; v.y = v.ty = w.y1; v.tw = undefined; } else sliding = true; }
      else if (v.y < v.ty) {
        falling = true;
        if ((v.wait -= dt) > 0) continue;
        v.vy = min(TOP_SPEED, v.vy + G * dt); v.y += v.vy * dt;
        if (v.y >= v.ty) { v.y = v.ty; if (v.vy > 5) v.land = 1; v.vy = 0; }
      }
    }
    gone = gone.filter((g) => (g.t += dt) < (g.tx !== undefined ? MERGE : POP));
    beams = beams.filter((b) => (b.t += dt) < 0.36);
    melt = melt.filter((m) => (m.t += dt * 4) < 1);
    flights = flights.filter((f) => { f.t += dt; if (f.t < 0.5) return true; count(f.n); return false; });

    if (phase === "swap" && !sliding) go({ swap: pair });
    else if (phase === "back" && !sliding) idle();
    else if (phase === "mix" && !sliding) settle(true);
    else if (phase === "clear") clearing(dt);
    else if (phase === "fall" && !falling) go();
    else if (phase === "finale") finish(dt);
    draw();
    if (moving()) frame ||= requestAnimationFrame(step);
  }
  function count(n: number) { if (shown[n] > 0) { shown[n]--; pulse[n] = 1; } }
  const slide = (v: Piece, x1: number, y1: number, dur: number) => { v.tw = { x0: v.x, y0: v.y, x1, y1, t: 0, d: api.look.calm ? 0.09 : dur }; };

  // ---- waves ----------------------------------------------------------------------------------

  function go(by: Parameters<typeof r.wave>[2] = {}) {
    now = stopAt && chain > stopAt ? null : r.wave(L, s, by);
    if (!now) { settle(); return; }
    chain++; notes = 0; phase = "clear"; due = [...now.hits].sort((a, b) => a.at - b.at); clock = 0;
    beams.push(...now.beams.map((b) => ({ ...b, t: -b.at })));
    const n = now.hits.length, mx = now.hits.reduce((t, h) => t + col(h.i), 0) / n, my = now.hits.reduce((t, h) => t + row(h.i), 0) / n, big = now.hits.find((x) => r.colour(x.p) >= 0) ?? now.hits[0], g = big.p >= 32 ? 4 : big.p & 7;
    api.chime(chain + now.matches - (now.matches ? 1 : 0)); api.buzz(min(20, 6 + n)); sfx.burst(chain - 1); if (chain >= 4) { sfx.combo(); j.shake(6); }
    if (chain > 1 && left >= 0 && !finale.length) api.say(`×${chain}`, px(mx), py(my), g);
    else if (n >= 26 && !finale.length) cheer = [px(mx), py(my), g];
    api.reward(big.p >> 3 === r.STONE ? 3 : g, n > 12 ? 3 : n > 4 ? 2 : 1, px(mx), py(my));
  }
  let clock = 0;
  function clearing(dt: number) {
    const w = now!; clock += dt;
    for (const t of w.turned) if (clock >= t.at && on[t.i] && on[t.i]!.p !== t.p) { const v = on[t.i]!; v.p = t.p; v.born = 0.3; api.burst(px(v.x), py(v.y), t.p & 7, 0.15); if (notes++ % 2 === 0) api.chime(min(12, 2 + (notes >> 1))); }
    while (due.length && due[0].at <= clock) {
      const h = due.shift()!, v = on[h.i] ?? piece(h.i), x = px(col(h.i)), y = py(row(h.i)), k = r.kind(h.p); v.p = h.p; v.x = col(h.i); v.y = row(h.i); on[h.i] = null;
      if (h.into !== undefined) gone.push({ v, t: 0, tx: col(h.into), ty: row(h.into) });
      else { gone.push({ v, t: 0 }); api.burst(x, y, k === r.STONE ? 3 : k === r.PRISM ? 7 : r.crate(h.p) ? 4 : h.p & 7, k === r.STONE ? 1.2 : k ? 0.9 : w.hits.length > 20 ? 0.18 : 0.32); }
      if (h.into === undefined && w.hits.length <= 30) j.gem(x, y, k === r.STONE ? 3 : r.crate(h.p) ? 4 : h.p & 7, cell * 0.55, k ? 1.3 : 0.8);
      if (k === r.ROW || k === r.COL) { sfx.rocket(); j.flash(x, y, cell * 1.6); }
      if (k === r.BLAST) { sfx.bomb(); j.ring(x, y, cell * 2.2); j.smoke(x, y, cell, 8); j.shake(7); }
      if (k === r.PRISM) { sfx.orb(); j.flash(x, y, cell * 3); j.ring(x, y, cell * 4, "rgba(255,255,255,1)"); j.shake(8); }
      if (k === r.STONE) j.stars(x, y, cell, 8);
      if (r.crate(h.p)) { sfx.crate(k === r.CRATE); j.splinters(x, y, cell); }
      if (k > r.PLAIN && k < r.STONE) { if (!api.look.calm) shake = min(1, shake + (k === r.BLAST ? 0.6 : 0.35)); api.chime(min(12, chain + ++notes)); api.buzz(18); if (k === r.PRISM) api.sound("surge", 0.5); }
      if (k === r.STONE) { api.sound("diamond", 0.7); api.buzz(20); }
      if (r.crate(h.p)) { api.sound("deal", 0.5); api.buzz(12); }
      if (h.frost) melt.push({ i: h.i, n: ice[h.i]--, t: 0 });
      L.goals.forEach(([g], n) => {
        const ice = g === r.FROST && !!h.frost;
        if (!(ice || (g === r.ROCK && k === r.STONE) || (g === r.WOOD && r.crate(h.p)) || g === r.colour(h.p)) || shown[n] <= flights.filter((f) => f.n === n).length) return;
        if (api.look.calm) count(n); else flights.push({ p: g === r.ROCK || g === r.WOOD ? h.p : h.p & 7, frost: ice, n, x, y, t: -0.02 * (flights.length % 8) });
      });
    }
    if (due.length || clock < (w.hits.at(-1)?.at ?? 0) + 0.05) return;
    // New gems appear as the old ones arrive, then everything drops.
    const end = max(...w.hits.map((h) => h.at)) + (w.made.length ? MERGE : POP * 0.65);
    if (clock < end) return;
    if (cheer) { api.say("Spectacular", ...cheer); cheer = null; }
    for (const m of w.made) { on[m.i] = { ...piece(m.i), p: m.p, born: 0 }; api.burst(px(col(m.i)), py(row(m.i)), m.p >= 32 ? 7 : m.p & 7, 0.5); sfx.made(); j.stars(px(col(m.i)), py(row(m.i)), cell, 7); j.ring(px(col(m.i)), py(row(m.i)), cell * 0.8); if (m.p >= 32) api.sound("diamond", 0.5); }
    const drops = r.fall(L, s), order = Array(L.w).fill(0);
    for (const f of drops) {
      const v: Piece = f.fresh ? { p: f.p, x: f.x, y: f.from, ty: f.to, vy: 0, wait: 0, land: 0, born: 1 } : on[f.from * L.w + f.x]!;
      if (!f.fresh) on[f.from * L.w + f.x] = null;
      v.ty = f.to; v.wait = order[f.x]++ * 0.014; on[f.to * L.w + f.x] = v;
      if (api.look.calm) { v.y = f.to; if (f.fresh) v.born = 0.4; }
    }
    phase = "fall";
  }

  function mixUp() {
    const from = r.shuffle(L, s), was = on; phase = "mix";
    on = s.p.map((q, i) => { if (q < 0) return null; const v = was[from[i]]!; v.p = q; slide(v, col(i), row(i), 0.4); return v; });
    api.sound("shuffle"); wake();
  }
  function settle(mixed = false) {
    if (finale.length) { phase = "over"; sfx.win(); j.confetti(api.width / 2, oy, api.width); api.end({ won: true, perfect: !extra, figures: [["Moves used", `${s.used}`]] }); return; }
    if (r.won(s)) { left = min(s.moves, 7); finale = [-1]; stopAt = 0; phase = "finale"; clock = 0; return; }
    if (!mixed && !r.moves(L, s).length) { mixUp(); api.say("Shuffle", px((L.w - 1) / 2), py((L.h - 1) / 2), 7); return; }
    idle();
  }
  function idle() {
    phase = "idle"; chain = 0;
    if (!flights.length) shown = [...s.need];
    bar();
    if (want) { const [a, b] = want; want = null; if (s.moves > 0 && r.legal(L, s.p, a, b)) swap(a, b); }
    if (s.moves === 0 && !r.won(s)) api.sound("hint", 0.6);
    lost();
  }
  /** Unused moves become line and blast gems, then all go off together. */
  function finish(dt: number) {
    clock += dt;
    if (flights.length) return;
    if (clock < 0.12) return;
    clock = 0;
    const plain = s.p.flatMap((q, i) => (q >= 0 && r.kind(q) === r.PLAIN ? [i] : []));
    if (left > 0 && plain.length && !api.look.calm) {
      const i = plain[floor(Math.random() * plain.length)], n = finale.length; left--; s.moves--; tick = 1;
      s.p[i] += 8 * [r.ROW, r.COL, r.BLAST][n % 3]; on[i]!.p = s.p[i]; on[i]!.born = 0; finale.push(i);
      api.burst(px(col(i)), py(row(i)), s.p[i] & 7, 0.4); api.chime(n); return;
    }
    const set = s.p.flatMap((q, i) => (q >= 0 && r.kind(q) > r.PLAIN && r.kind(q) < r.STONE ? [i] : []));
    chain = 0; stopAt = 2;
    if (set.length) go({ set }); else { stopAt = 0; clock = 0; phase = "over"; sfx.win(); j.confetti(api.width / 2, oy, api.width); setTimeout(() => api.end({ won: true, perfect: !extra, figures: [["Moves used", `${s.used}`]] }), 450); }
  }

  // ---- moves ----------------------------------------------------------------------------------

  const snap = (): r.State => ({ ...s, p: [...s.p], frost: [...s.frost], need: [...s.need] });
  function swap(a: number, b: number) {
    picked = -1; hint = null;
    const va = on[a], vb = on[b];
    if (!va || !vb) return;
    const ok = r.legal(L, s.p, a, b);
    if (!ok) {
      // Lean towards each other and spring home.
      sfx.nope(); api.buzz(8); phase = "back";
      va.x += (col(b) - va.x) * 0.45; va.y += (row(b) - va.y) * 0.45; vb.x += (col(a) - vb.x) * 0.45; vb.y += (row(a) - vb.y) * 0.45;
      slide(va, col(a), row(a), 0.22); slide(vb, col(b), row(b), 0.22); wake(); return;
    }
    log = [...log, snap()].slice(-120); pair = [a, b];
    // Saved as already finished, so closing the app in the middle of a cascade loses nothing.
    api.save({ s: r.play(L, s, a, b), log, extra });
    s.moves--; s.used++; tick = 1; [s.p[a], s.p[b]] = [s.p[b], s.p[a]]; on[a] = vb; on[b] = va;
    slide(va, col(b), row(b), 0.16); slide(vb, col(a), row(a), 0.16);
    phase = "swap"; chain = 0; sfx.swap(); api.buzz(6); bar(); wake();
  }
  /** Blast: sets off everything within a cell and a half of the gem you tap, without using a move. */
  let fuse: (() => void) | null = null;
  function power() {
    api.notice(fuse ? "Tap a gem to blast everything around it." : "");
    api.power({ icon: "bolt", label: "Blast", need: 14, armed: !!fuse, act: (spend) => { if (phase === "over" || phase === "finale" || out()) return; fuse = fuse ? null : spend; power(); } });
  }
  function blast(i: number) {
    const set = s.p.flatMap((q, j) => (q >= 0 && r.kind(q) !== r.STONE && Math.hypot(col(j) - col(i), row(j) - row(i)) < 1.5 ? [j] : []));
    if (!set.length) return;
    log = [...log, snap()].slice(-120); picked = -1; hint = null; chain = 0;
    // Saved as already finished, like a swap.
    api.save({ s: r.boom(L, s, set), log, extra });
    api.burst(px(col(i)), py(row(i)), 4, 1.8); if (!api.look.calm) shake = 0.6;
    fuse!(); fuse = null; power(); go({ set }); wake();
  }
  /** No moves and no second chances: the level is lost. */
  function lost() { if (s.moves > 0 || r.won(s) || api.chances > 0 || phase === "over") return; phase = "over"; sfx.lose(); setTimeout(() => api.end({ won: false, title: "Out of moves", text: "So close. Have another go.", more: { label: "Five more moves", act: () => { phase = "idle"; five(); } } }), 700); }
  function more() { if (api.chance()) five(); }
  function five() { s.moves += 5; extra += 5; tick = 1; api.save({ s, log, extra }); api.sound("surge", 0.6); api.buzz(12); bar(); wake(); }

  function bar() {
    const free = () => phase === "idle";
    api.status("");
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length, act: () => { if (!free() || !log.length) return; s = log.at(-1)!; log = log.slice(0, -1); hint = null; picked = -1; s.moves = max(s.moves, 1); shown = [...s.need]; flights = []; place(); on.forEach((v) => v && (v.born = api.look.calm ? 1 : 0.55)); api.sound("undo"); api.save({ s, log, extra }); bar(); wake(); } },
      { icon: "hint", label: "Hint", act: () => { if (!free() || out()) return; hint = r.best(L, s); picked = -1; api.sound("hint"); api.hinted(); clearTimeout(idleTimer); idleTimer = window.setTimeout(() => { hint = null; wake(); }, 4000); wake(); } },
      { icon: "shuffle", label: "Shuffle", act: () => { if (!free() || out()) return; log = [...log, snap()].slice(-120); hint = null; picked = -1; mixUp(); api.save({ s, log, extra }); bar(); } },
    ]);
  }

  // ---- touch ----------------------------------------------------------------------------------

  let drag: { i: number; x: number; y: number; was: number; id: number } | null = null;
  const spot = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  const cellAt = (x: number, y: number) => { const u = floor((x - ox) / cell), v = floor((y - oy) / cell); return r.inside(L, u, v) ? v * L.w + u : -1; };
  const aim = (i: number, dx: number, dy: number) => { const u = col(i) + (abs(dx) >= abs(dy) ? Math.sign(dx) : 0), v = row(i) + (abs(dx) >= abs(dy) ? 0 : Math.sign(dy)); return r.inside(L, u, v) ? v * L.w + u : -1; };
  const home = (soft = true) => on.forEach((v, i) => { if (v && !v.tw && phase === "idle" && (v.x !== col(i) || v.y !== row(i))) { if (soft) slide(v, col(i), row(i), 0.14); else { v.x = col(i); v.y = row(i); } } });
  function down(e: PointerEvent) {
    const [x, y] = spot(e);
    if (out()) { const b = button(); if (x >= b.x && x <= b.x + b.w && y >= b.y - 6 && y <= b.y + b.h + 6) more(); return; }
    if (phase === "over" || phase === "finale") return;
    const i = cellAt(x, y);
    if (fuse) { if (i < 0) { fuse = null; power(); } else if (phase === "idle") blast(i); return; }
    if (i < 0) { picked = -1; wake(); return; }
    canvas.setPointerCapture(e.pointerId);
    drag = { i, x, y, was: picked, id: e.pointerId }; hint = null;
    if (phase === "idle" && !(picked >= 0 && r.near(L, picked, i))) { picked = i; api.sound("select", 0.4); api.buzz(4); }
    wake();
  }
  function move(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = spot(e), dx = (x - drag.x) / cell, dy = (y - drag.y) / cell, far = max(abs(dx), abs(dy)), j = aim(drag.i, dx, dy), i = drag.i;
    if (phase !== "idle") { if (far > 0.4 && j >= 0) { want = [i, j]; drag = null; } return; }
    home(false);
    if (j < 0 || far < 0.06) { wake(); return; }
    picked = i;
    const a = on[i]!, b = on[j]!, k = min(0.5, far);
    a.x += (col(j) - col(i)) * k; a.y += (row(j) - row(i)) * k; b.x -= (col(j) - col(i)) * k; b.y -= (row(j) - row(i)) * k;
    if (far > 0.4) { drag = null; swap(i, j); }
    wake();
  }
  function up(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    const { i, was } = drag; drag = null;
    if (phase === "idle") { home(); if (was === i) { picked = -1; api.sound("deselect", 0.5); } else if (was >= 0 && r.near(L, was, i)) swap(was, i); }
    wake();
  }
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

  place(); layout(); bar(); power(); lost();
  if (r.won(s)) settle();
  else if (fresh && !api.look.calm) { on.forEach((v, i) => { if (v) { v.y -= L.h + 1; v.wait = (L.h - row(i)) * 0.03 + col(i) * 0.025; } }); phase = "fall"; }

  return {
    destroy() { cancelAnimationFrame(frame); frame = -1; clearTimeout(idleTimer); j.destroy(); canvas.remove(); },
    resize: layout, relook: look,
    demo(): Gesture | null {
      if (phase !== "idle" || drag) return null;
      if (out()) { const b = button(); return [[b.x + b.w / 2, b.y + b.h / 2]]; }
      const m = r.best(L, s);
      return m && m.map((i): [number, number] => [px(col(i)), py(row(i))]);
    },
  };
}

// Gem Hole: touch, movement and drawing.
import { evenly, frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { TIME } from "./data";
import * as r from "./rules";
import { THEMES, THINGS } from "./things";

const { atan2, ceil, cos, exp, floor, hypot, max, min, PI, sin } = Math;
const outBack = (t: number, k = 1.7) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };
const num = (x: any) => typeof x === "number" && Number.isFinite(x);
const good = (q: any, L: r.Level): q is r.Plain => q && Array.isArray(q.items) && q.items.length <= L.items.length && q.items.every((t: any) => Array.isArray(t) && t.length === 4 && t.every(num) && Number.isInteger(t[0]) && t[0] >= 0 && t[0] < L.kinds.length)
  && Array.isArray(q.got) && q.got.length === L.goals.length && q.got.every((n: any, i: number) => Number.isInteger(n) && n >= 0 && n <= L.goals[i].need) && L.goals.every((g, i) => q.items.filter((t: any) => t[0] === g.k).length >= g.need - q.got[i])
  && [q.x, q.y, q.tx, q.ty, q.eaten, q.time, q.pull].every((x) => num(x) && x >= 0) && Number.isInteger(q.stage) && q.stage >= 0 && q.stage < r.SIZES.length && typeof q.begun === "boolean";
/** The hole moves a little further than the finger, so the finger need not cover it. */
const GAIN = 1.35, MORE = 20;

export function start(api: Api): Handle {
  const pick = api.daily ? { n: 15 + floor(api.random() * 90), flip: api.random() < 0.5 } : r.which(api.level, TIME.length), L = r.make(pick.n, THEMES, (id) => THINGS[id].r, pick.flip), allowed = TIME[pick.n - 1], theme = THEMES[L.theme], things = L.kinds.map((k) => THINGS[k.id]);
  const ok = good(api.saved, L), t = new r.Table(L, allowed, tell, ok ? api.saved : undefined);
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  let d = 1, wide = false, full = 30, u = 40, left = 0, top = 0, vw = 100, vh = 100, cx = r.W / 2, cy = r.H / 2, frame = 0, timer = 0, last = 0, acc = 0, time = 0, dead = false, over = false, card = 0, saved = performance.now();
  let sprites: HTMLCanvasElement[] = [], pit: HTMLCanvasElement;
  /** Time stands still until the player touches the table. */
  let waiting = true, pointer = -1, px = 0, py = 0, shownR = t.R, ring = t.part, late = false, finale = -1, streak = 0, streakAt = 0, sounded = 0, eaten = 0, saidBig = 0, gulp = 0, second = 99, hint: r.Item | null = null, hintT = 0;
  let falls: { k: number; dx: number; dy: number; a: number; spin: number; t: number }[] = [], flies: { k: number; x: number; y: number; goal: number; t: number }[] = [], waves: number[] = [], swept = new Set<r.Item>();
  const hop = L.kinds.map(() => 0), bump = L.goals.map(() => 0), shown = t.goals.map((g) => g.got), timers: number[] = [];

  const P = (x: number, y: number): [number, number] => (wide ? [left + vw / 2 + (y - cy) * u, top + vh / 2 + (x - cx) * u] : [left + vw / 2 + (x - cx) * u, top + vh / 2 + (y - cy) * u]);
  const covered = () => document.hidden || !!api.host.closest("[inert]"), out = () => late && !over && api.chances > 0;
  function save() { if (!t.won) { api.save(t.plain()); saved = performance.now(); } }

  function layout() {
    const w = api.width, h = api.height; d = min(devicePixelRatio || 1, 2); canvas.width = w * d; canvas.height = h * d; wide = w > h * 1.15;
    // Wanted things go in a strip above the table, or beside it when the screen lies on its side.
    if (wide) { left = 112; top = 4; vw = w - left - 6; vh = h - 8; } else { left = 4; top = 76; vw = w - 8; vh = h - top - 4; }
    const a = wide ? r.H : r.W, b = wide ? r.W : r.H; full = min(min(vw / a, vh / b), 52); u = full * zoom(); camera(1);
    // The frame never needs to be larger than the table.
    const tw = min(vw, a * full), th = min(vh, b * full); left += (vw - tw) / 2; top += (vh - th) / 2; vw = tw; vh = th; look();
  }
  /** Close up at first; the larger the hole, the more of the table there is to see. */
  const zoom = () => 1.5 - 0.5 * min(1, t.stage / 5);
  function camera(k: number) {
    const aw = (wide ? vh : vw) / u / 2, ah = (wide ? vw : vh) / u / 2, to = (v: number, half: number, size: number) => (half * 2 >= size ? size / 2 : min(size - half, max(half, v)));
    const [sx, sy] = hole(); cx += (to(sx, aw, r.W) - cx) * k; cy += (to(sy, ah, r.H) - cy) * k; cx = to(cx, aw, r.W); cy = to(cy, ah, r.H);
  }
  function look() {
    const make = (z: number, f: (b: CanvasRenderingContext2D) => void) => { const e = document.createElement("canvas"); e.width = e.height = ceil(z); f(e.getContext("2d")!); return e; };
    sprites = things.map((k) => { const z = max(40, k.r * 2.3 * full * 1.5 * d), flat = make(z, (b) => { b.translate(z / 2, z / 2); b.scale(z / 2.3, z / 2.3); k.draw(b); }); return make(z, (b) => { b.shadowColor = "rgba(0,0,0,.45)"; b.shadowBlur = z * 0.04; b.shadowOffsetY = z * 0.022; b.drawImage(flat, 0, 0); }); });
    pit = make(320, (b) => { // a geode seen from above, its crystal walls going down into the dark
      b.translate(160, 160); b.scale(160, 160); const disc = (q: number, f: string) => { b.fillStyle = f; b.beginPath(); b.arc(0, 0, q, 0, 7); b.fill(); }; disc(1, "#E9DCFF"); disc(0.95, ramps[3][0]); b.save(); b.beginPath(); b.arc(0, 0, 0.95, 0, 7); b.clip();
      for (const [n, a, e, f] of [[18, 0.97, 0.7, 0], [14, 0.82, 0.5, 0.45], [10, 0.62, 0.34, 0.75]]) for (let i = 0; i < n; i++) { const q = (i * 2 * PI) / n + n, w = (PI / n) * 1.06, tip = e + 0.07 * sin(i * 4.7); for (const m of [-1, 1]) { b.fillStyle = mix(m < 0 ? ramps[3][1] : mix(ramps[3][1], ramps[3][2], 0.55), "#0B0517", f + 0.12 * (1 + sin(q))); b.beginPath(); b.lineTo(cos(q + w * m) * a, sin(q + w * m) * a); b.lineTo(cos(q) * tip, sin(q) * tip); b.lineTo(cos(q) * a * 1.04, sin(q) * a * 1.04); b.fill(); } }
      b.restore(); disc(0.36, "#07030F");
    });
    wake();
  }

  // ---- drawing --------------------------------------------------------------------------------

  function put(k: number, x: number, y: number, turn: number, z = 1, lean = 0, way = 0) {
    const q = things[k].r * 2.3 * u * z; c.save(); c.translate(x, y); if (lean) { c.rotate(way); c.scale(1 - lean, 1); c.rotate(-way); } c.rotate(turn); c.drawImage(sprites[k], -q / 2, -q / 2, q, q); c.restore();
  }
  function ground() {
    const S = api.look.scheme, base = S.light ? mix(theme.top, "#FFFFFF", 0.42) : mix(theme.top, S.shade, 0.4), line = S.light ? mix(theme.line, "#FFFFFF", 0.36) : mix(theme.line, S.shade, 0.45), [x0, y0] = P(0, 0), [x1, y1] = P(r.W, r.H);
    c.fillStyle = base; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.strokeStyle = c.fillStyle = line; c.lineWidth = max(2, u * 0.06); c.beginPath();
    if (L.theme === 1 || L.theme === 3) { for (let i = 0; i < 70; i++) { const [x, y] = P((i * 5.13 + 0.7) % r.W, (i * 3.77 + 1.1) % r.H), z = u * 0.16; if (L.theme === 1) { c.moveTo(x - z, y - z); c.lineTo(x, y); c.lineTo(x + z, y - z); } else { c.moveTo(x - z * 1.6, y); c.lineTo(x, y - z); c.lineTo(x + z * 1.8, y + z * 0.4); } } c.stroke(); }
    else if (L.theme === 4) { for (let i = 0; i < 6; i++) { const [x, y] = P(r.W / 2, r.H / 2), z = (1.3 + i * 1.5) * u; c.moveTo(x + z, y); c.arc(x, y, z, 0, 2 * PI); } c.stroke(); }
    else { for (let i = 1; i < 8; i++) { c.moveTo(...P((i * r.W) / 8, 0)); c.lineTo(...P((i * r.W) / 8, r.H)); for (let k = 0; k < 2; k++) { const y = ((i * 7.3 + k * 9) % r.H); c.moveTo(...P((i * r.W) / 8, y)); c.lineTo(...P(((i + 1) * r.W) / 8, y)); } } c.stroke(); }
  }
  function chip(i: number): [number, number, number] {
    const n = t.goals.length;
    if (wide) { const h = min(62, (api.height - 58) / n); return [36, 54 + h * (i + 0.5), min(21, h * 0.42)]; }
    const w = min(72, (api.width - 92) / n); return [10 + w * (i + 0.5), 26, min(20, w * 0.42)];
  }
  const clock = () => { const s = ceil(t.time - 1e-6); return `${floor(s / 60)}:${`${s % 60}`.padStart(2, "0")}`; };
  function strip() {
    const S = api.look.scheme; c.textBaseline = "middle"; c.fillStyle = S.light ? "rgba(255,255,255,.55)" : S.panel; c.beginPath(); if (wide) c.roundRect(4, 4, 102, api.height - 8, 14); else c.roundRect(4, 3, api.width - 8, 67, 14); c.fill();
    t.goals.forEach((g, i) => {
      const [x, y, z] = chip(i), rest = g.need - shown[i], q = z * (1 + 0.35 * sin(bump[i] * PI)); c.globalAlpha = rest ? 1 : 0.45; c.drawImage(sprites[g.k], x - q * 1.15, y - q * 1.15, q * 2.3, q * 2.3); c.globalAlpha = 1;
      const a = wide ? x + 40 : x, b = wide ? y : y + 31; if (rest > 0) { c.fillStyle = S.text; c.textAlign = "center"; c.font = "800 20px Figtree"; c.fillText(`${rest}`, a, b + 1); } else { c.strokeStyle = S.light ? ramps[1][1] : ramps[1][2]; c.lineWidth = 4; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(a - 8, b); c.lineTo(a - 2, b + 6); c.lineTo(a + 9, b - 6); c.stroke(); }
    });
    const short = t.time <= 10 && t.begun, x = wide ? 55 : api.width - 46, y = wide ? 28 : 37, z = short && !api.look.calm && !waiting ? 1 + 0.12 * max(0, 1 - (ceil(t.time) - t.time) * 3) : 1;
    c.save(); c.translate(x, y); c.scale(z, z); c.textAlign = "center"; c.fillStyle = short ? (S.light ? "#B3262F" : "#FF8A92") : S.text; c.font = "800 26px Figtree"; c.fillText(clock(), 0, 1); c.restore();
  }
  function button() { const w = min(270, api.width - 60); return { x: api.width / 2 - w / 2, y: api.height / 2 - 4, w, h: 54 }; }

  function draw() {
    const S = api.look.scheme, calm = api.look.calm, [hx, hy] = P(...hole()), R = shownR * u * (1 + 0.07 * sin(gulp * PI));
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, api.width, api.height); c.save(); c.beginPath(); c.roundRect(left, top, vw, vh, 12); c.clip(); ground();
    c.fillStyle = "rgba(0,0,0,.22)"; c.beginPath(); c.arc(hx, hy + u * 0.04, R + u * 0.2, 0, 7); c.fill(); c.drawImage(pit, hx - R, hy - R, R * 2, R * 2);
    // Tipping over the rim first, then out of sight below it.
    const sunk = (q: typeof falls[number]) => { const e = q.t * q.t, k = 1 - 0.62 * e - 0.1 * q.t, [x, y] = wide ? [q.dy, q.dx] : [q.dx, q.dy], m = 1 - 0.75 * min(1, q.t * 1.5); c.globalAlpha = q.t > 0.65 ? (1 - q.t) / 0.35 : 1; put(q.k, hx + x * u * m, hy + y * u * m, q.a + q.spin * q.t, k, 0.3 * sin(min(1, q.t * 1.6) * PI), atan2(y, x)); c.globalAlpha = 1; };
    c.save(); c.beginPath(); c.arc(hx, hy, R * 0.97, 0, 7); c.clip(); for (const q of falls) if (q.t >= 0.3) sunk(q); c.restore();
    for (const q of falls) if (q.t < 0.3) sunk(q);
    const bar = R + u * 0.13, wd = max(5, u * 0.13); c.lineWidth = wd; c.strokeStyle = "rgba(15,8,30,.55)"; c.beginPath(); c.arc(hx, hy, bar, 0, 7); c.stroke(); c.strokeStyle = ramps[4][2]; c.lineCap = "round"; if (ring > 0.01) { c.beginPath(); c.arc(hx, hy, bar, -PI / 2, -PI / 2 + ring * 2 * PI); c.stroke(); }
    for (const w of waves) { const q = 1 - w; c.globalAlpha = w < 0.2 ? w * 5 : 1; c.globalAlpha *= 0.6; c.strokeStyle = ramps[6][2]; c.lineWidth = 3 + 5 * w; c.beginPath(); c.arc(hx, hy, R + q * r.REACH * u * 0.9, 0, 7); c.stroke(); c.globalAlpha = 1; }

    const mx = vw / 2 + u * 1.7, my = vh / 2 + u * 1.7, ox = left + vw / 2, oy = top + vh / 2;
    for (let k = L.kinds.length - 1; k >= 0; k--) for (const q of t.items) {
      if (q.k !== k || swept.has(q)) continue; let [x, y] = P(q.x, q.y); if (finale < 0 && (Math.abs(x - ox) > mx || Math.abs(y - oy) > my)) continue;
      const size = L.kinds[k].r; let lean = 0, z = 1 + 0.16 * sin(hop[k] * PI), way = 0, turn = q.a;
      if (finale >= 0) { const far = hypot(q.x - t.x, q.y - t.y), p = min(1, max(0, (finale - far * 0.045) / 0.5)), e = p * p, a = atan2(y - hy, x - hx) + (calm ? 0 : e * 1.6), l = hypot(x - hx, y - hy) * (1 - e); x = hx + cos(a) * l; y = hy + sin(a) * l; z = 1 - 0.75 * e; turn += e * 3; if (p >= 1) { swept.add(q); gone(q, x, y); continue; } }
      else { const a = t.x - q.x, b = t.y - q.y, far = hypot(a, b), over = t.R + size * 0.75 - far; if (over > 0) { if (t.fits(q)) { lean = min(0.24, over * 0.4); way = wide ? atan2(a, b) : atan2(b, a); x += cos(way) * lean * u * 0.3; y += sin(way) * lean * u * 0.3; } else if (!calm && !t.still) turn += sin(time * 26) * 0.035; } }
      put(k, x, y, turn, z, lean, way);
    }
    if (hint && t.items.includes(hint)) { const [x, y] = P(hint.x, hint.y), z = (L.kinds[hint.k].r + 0.18 + (calm ? 0 : 0.08 * sin(time * 6))) * u; c.strokeStyle = "#fff"; c.lineWidth = 7; c.beginPath(); c.arc(x, y, z, 0, 7); c.stroke(); c.strokeStyle = ramps[4][1]; c.lineWidth = 4; c.stroke(); const a = atan2(y - hy, x - hx), l = hypot(x - hx, y - hy) - z; c.fillStyle = "#fff"; c.beginPath(); for (let f = bar + 14; f < l - 6; f += 16) { c.moveTo(hx + cos(a) * f + 3.5, hy + sin(a) * f); c.arc(hx + cos(a) * f, hy + sin(a) * f, 3.5, 0, 7); } c.fill(); }
    c.restore(); c.strokeStyle = S.light ? mix(theme.line, "#000000", 0.1) : mix(theme.line, "#FFFFFF", 0.12); c.lineWidth = 3; c.beginPath(); c.roundRect(left, top, vw, vh, 12); c.stroke();

    strip();
    for (const f of flies) { const [x, y, z] = chip(f.goal), q = f.t, e = q * q * (3 - 2 * q), s = (things[f.k].r * u * (1 - e) + z * e) * 1.15 * (1 + 0.3 * sin(q * PI)); c.drawImage(sprites[f.k], f.x + (x - f.x) * e - s, f.y + (y - f.y) * e - sin(q * PI) * 46 - s, s * 2, s * 2); }
    c.textAlign = "center"; c.textBaseline = "middle";
    if (waiting && !late && finale < 0) { const text = t.begun ? "Paused. Drag to carry on" : "Drag anywhere to move the hole"; c.font = "700 18px Figtree"; const w = c.measureText(text).width + 36, x = min(max(hx, left + w / 2 + 8), left + vw - w / 2 - 8), y = hy - R - u * 0.4 - 30; c.fillStyle = S.panel; c.strokeStyle = S.accent; c.lineWidth = 2; c.beginPath(); c.roundRect(x - w / 2, y - 21, w, 42, 21); c.fill(); c.stroke(); c.fillStyle = S.text; c.fillText(text, x, y + 1); }
    if (card > 0) {
      const b = button(), q = 0.8 + 0.2 * outBack(card, 1);
      c.save(); c.globalAlpha = card; c.translate(b.x + b.w / 2, b.y); c.scale(q, q); c.translate(-b.x - b.w / 2, -b.y);
      c.fillStyle = S.panel; c.strokeStyle = S.line; c.lineWidth = 2; c.beginPath(); c.roundRect(b.x - 18, b.y - 66, b.w + 36, 138, 20); c.fill(); c.stroke();
      c.fillStyle = S.text; c.font = "700 24px Figtree"; c.fillText("Out of time", b.x + b.w / 2, b.y - 34); c.fillStyle = S.accent; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 16); c.fill(); c.fillStyle = S.onAccent; c.font = "700 20px Figtree"; c.fillText(`${MORE} more seconds (${api.chances} left)`, b.x + b.w / 2, b.y + b.h / 2 + 1); c.restore();
    }
  }

  // ---- time -----------------------------------------------------------------------------------

  function wake() { if (!frame && !dead) { clearTimeout(timer); last = frameNow(); frame = requestAnimationFrame(step); } }
  /** Where the hole is drawn: between its last two steps, so that it glides on fast screens too. */
  let ox = t.x, oy = t.y; const hole = (): [number, number] => { const f = Math.min(1, acc / r.TICK), far = hypot(t.x - ox, t.y - oy) > 1; return far ? [t.x, t.y] : [ox + (t.x - ox) * f, oy + (t.y - oy) * f]; };
  function step(now: number) {
    const dt = min(0.1, max(0, now - last) / 1000), calm = api.look.calm; last = now; frame = 0; time += dt;
    if (covered() && !over && !waiting && !late && finale < 0) { waiting = true; pointer = -1; save(); }
    if (!waiting && !late && finale < 0) { acc += evenly(dt, r.TICK / 2); while (acc > r.TICK - 1e-6 && !t.done) { acc -= r.TICK; ox = t.x; oy = t.y; t.step(); } if (t.done) acc = 0; }
    if (!waiting && t.time <= 5 && t.time > 0 && ceil(t.time) < second) { second = ceil(t.time); api.sound("select", 0.4); }
    const slow = 1 - exp(-dt * 6), want = t.R * (finale >= 0 ? 1 + 0.5 * min(1, finale * 2) : 1);
    shownR += (want - shownR) * min(1, dt * 11); const zu = full * zoom(); u += (zu - u) * (calm ? 1 : slow); if (Math.abs(zu - u) < 0.02) u = zu; camera(calm ? 1 : 1 - exp(-dt * 9));
    ring += (t.part - ring) * min(1, dt * 14); gulp = max(0, gulp - dt * 5); hintT = max(0, hintT - dt); if (!hintT) hint = null;
    for (let i = 0; i < hop.length; i++) hop[i] = max(0, hop[i] - dt * 2.6); for (let i = 0; i < bump.length; i++) bump[i] = max(0, bump[i] - dt * 4);
    falls = falls.filter((q) => (q.t += dt / (calm ? 0.2 : 0.42)) < 1); waves = waves.map((w) => w - dt * 1.4).filter((w) => w > 0); if (t.pull > 0 && !waiting && !calm && (!waves.length || waves[waves.length - 1] < 0.7)) waves.push(1);
    flies = flies.filter((f) => { f.t += dt / (calm ? 0.12 : 0.45); if (f.t < 1) return true; shown[f.goal]++; bump[f.goal] = 1; if (shown[f.goal] >= t.goals[f.goal].need) { const [x, y] = chip(f.goal); api.burst(x, y, things[f.k].gem, 0.9); api.sound("diamond", 0.6); } return false; });
    if (finale >= 0) finish(dt);
    if (!waiting && !late && finale < 0 && now - saved > 3000) save();
    card = out() ? min(1, card + dt * 6) : 0; draw();
    const moving = falls.length || flies.length || waves.length || gulp || hint || hop.some((x) => x) || bump.some((x) => x) || Math.abs(want - shownR) > 0.003 || u !== zu || Math.abs(ring - t.part) > 0.004;
    if ((!waiting && !late && !over) || (finale >= 0 && !over) || moving || card !== (out() ? 1 : 0)) wake();
  }

  function note(big: number) { const now = performance.now(); if (now - sounded < 70) return; sounded = now; api.sound("deselect", 0.55); api.chime(min(12, 1 + floor(streak / 2.5) + big)); }
  function tell(e: r.Event) {
    const [hx, hy] = P(...hole());
    if (e.t === "in") {
      const k = e.item.k, size = L.kinds[k].r, now = performance.now(); streak = now - streakAt < 1300 ? streak + 1 : 0; streakAt = now; eaten++; gulp = 1; hint = hint === e.item ? null : hint;
      falls.push({ k, dx: e.dx, dy: e.dy, a: e.item.a, spin: (e.dx > 0 ? 1 : -1) * (0.6 + (eaten % 3) * 0.5), t: 0 }); note(size > 1 ? 4 : size > 0.6 ? 2 : 0); api.buzz(size > 0.7 ? 18 : 5);
      if (size > 0.55) { api.burst(hx, hy, things[k].gem, min(2, size * 1.2)); jc.gem(hx, hy, things[k].gem, u * size, 1); jc.ring(hx, hy, shownR * u * 1.3); if (size > 0.9) { sfx.crate(true); jc.shake(4); } if (size > 0.75) api.reward(things[k].gem, 1, hx, hy); } else if (streak % 4 === 3) api.burst(hx, hy, things[k].gem, 0.35);
      if (e.goal >= 0) flies.push({ k, x: hx, y: hy, goal: e.goal, t: flies.length > 14 ? 0.6 : 0 }); if (e.done) api.reward(things[k].gem, 2, hx, hy); else if (eaten % 8 === 0) api.reward(things[k].gem, 1, hx, hy);
      if (streak && (streak + 1) % 10 === 0) api.say(`×${streak + 1}`, hx, hy - shownR * u - 20, things[k].gem);
    } else if (e.t === "grow") { ring = 0; shownR *= 0.96; api.say("Bigger", hx, hy - shownR * u - 26, 4); api.burst(hx, hy, 3, 1.5); api.sound("surge", 0.6); sfx.magic(3); jc.ring(hx, hy, shownR * u * 2.5); jc.stars(hx, hy, u, 10); api.buzz(16); L.kinds.forEach((q, k) => { if (q.r <= t.R && q.r > r.SIZES[t.stage - 1]) hop[k] = 1; }); }
    else if (e.t === "big") { const now = performance.now(); if (now - saidBig > 4000) { if (!saidBig) api.say("Too big yet", hx, hy - shownR * u - 26, 7); saidBig = now; sfx.nope(); } }
    else if (e.t === "late") { late = true; pointer = -1; save(); settled(); }
    else if (e.t === "won") { finale = 0; pointer = -1; hint = null; api.say("All yours", hx, hy - shownR * u - 40, 4); api.sound("surge", 0.8); sfx.win(); jc.confetti(api.width / 2, api.height * 0.3, api.width); api.buzz(20); }
  }
  /** At the end the hole drinks up the whole table. */
  function gone(q: r.Item, x: number, y: number) { streak++; gulp = 1; if (swept.size % 6 === 0) api.burst(x, y, things[q.k].gem, 0.6); const now = performance.now(); if (now - sounded > 75) { sounded = now; api.chime(min(12, 1 + floor(swept.size / max(1, t.items.length / 12)))); } }
  function finish(dt: number) {
    finale += dt; if (over || finale < 1.9) return; over = true; flies.forEach((f) => { shown[f.goal]++; }); flies = [];
    api.burst(...P(t.x, t.y), 4, 2); const s = floor(t.time); api.end({ won: true, perfect: t.time >= allowed * 0.25 && api.chances === 2, figures: [["Time left", `${floor(s / 60)}:${`${s % 60}`.padStart(2, "0")}`], ["For three stars", `${floor(allowed * 0.25 / 60)}:${`${floor(allowed * 0.25) % 60}`.padStart(2, "0")}`]] });
  }
  function settled() {
    if (api.chances) { api.sound("hint", 0.6); wake(); return; }
    if (over) return; over = true; sfx.lose(); const n = t.goals.reduce((a, g) => a + g.need - g.got, 0);
    timers.push(window.setTimeout(() => api.end({ won: false, title: "Out of time", text: `${n === 1 ? "One thing was" : `${n} things were`} still wanted. Have another go.`, more: { label: `${MORE} more seconds`, act: more } }), 600));
  }
  function more() { over = false; late = false; second = 99; t.more(MORE); waiting = true; api.sound("surge", 0.6); api.buzz(12); save(); wake(); }

  // ---- play -----------------------------------------------------------------------------------

  function go() { waiting = false; t.begun = true; wake(); }
  const free = () => !late && !over && finale < 0;
  api.status(theme.name);
  api.tools([{ icon: "hint", label: "Hint", act: () => { if (!free()) return; hint = t.best(); hintT = 3; api.sound("hint"); api.hinted(); wake(); } }]);
  api.power({ icon: "star", label: "Magnet", need: 12, act: (spend) => { if (!free() || t.pull > 0) return; spend(); t.pull = r.PULL; go(); save(); } });

  function down(e: PointerEvent) {
    if (over || pointer >= 0) return; const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    if (out()) { const q = button(); if (x >= q.x && x <= q.x + q.w && y >= q.y - 6 && y <= q.y + q.h + 6 && api.chance()) more(); return; }
    if (!free()) return; pointer = e.pointerId; canvas.setPointerCapture(pointer); px = x; py = y; t.aim(t.x, t.y); go();
  }
  function move(e: PointerEvent) {
    if (e.pointerId !== pointer || !free()) return; const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y, a = ((x - px) / u) * GAIN, q = ((y - py) / u) * GAIN; px = x; py = y;
    if (wide) t.aim(t.tx + q, t.ty + a); else t.aim(t.tx + a, t.ty + q);
  }
  function up(e: PointerEvent) { if (e.pointerId !== pointer) return; pointer = -1; if (free()) save(); }
  const hide = () => { if (document.hidden && free() && !waiting) { waiting = true; pointer = -1; } wake(); };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); document.addEventListener("visibilitychange", hide);

  layout(); if (ok && t.time <= 0) { late = t.done = true; settled(); }

  return {
    destroy() { dead = true; cancelAnimationFrame(frame); clearTimeout(timer); timers.forEach(clearTimeout); document.removeEventListener("visibilitychange", hide); jc.destroy(); canvas.remove(); },
    resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || pointer >= 0 || finale >= 0) return null;
      if (out()) { const b = button(); return [[b.x + b.w / 2, b.y + b.h / 2]]; }
      if (late || (!waiting && !t.still)) return null;
      const q = t.best(); if (!q) return null;
      let a = ((q.x - t.x) * u) / GAIN, b = ((q.y - t.y) * u) / GAIN; if (wide) [a, b] = [b, a];
      const k = min(1, (vw * 0.9) / max(1, Math.abs(a)), (vh * 0.9) / max(1, Math.abs(b))), x = left + vw / 2, y = top + vh / 2; a *= k / 2; b *= k / 2;
      return [[x - a, y - b], [x + a, y + b]];
    },
  };
}

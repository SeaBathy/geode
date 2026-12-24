// Cavern Links: drawing, sound and the pull-back stroke. The rules are in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, gemCanvas, mix, ramps } from "../../art";
import { cave, ground, ZONES } from "./art";
import { HOLES } from "./data";
import * as r from "./rules";
import { GolfScene } from "./scene";

const { atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
type C = CanvasRenderingContext2D;
interface Saved { ball: r.Ball; strokes: number; limit: number; t: number; gem: boolean }
interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number; colour: string }
const COUNT = HOLES.length / 2, VIEW_W = 10.9, VIEW_H = 17.6;

/** Levels beyond the list are later ones again, seen in a mirror every other time. */
export function course(level: number): { hole: r.Hole; par: number } {
  const from = Math.min(100, floor(COUNT / 2)), k = level - COUNT - 1, n = level <= COUNT ? level : from + (k % (COUNT - from)) + 1, turned = level > COUNT && floor(k / (COUNT - from)) % 2 === 0, hole = r.make(n * 1000 + HOLES[n * 2 - 2], n)!;
  return { hole: turned ? r.mirror(hole) : hole, par: HOLES[n * 2 - 1] };
}

export function start(api: Api): Handle {
  const level = api.daily ? Math.min(COUNT, 18 + floor(api.random() * 140)) : api.level, { hole: h, par } = course(level), zone = floor((level - 1) / 10), Z = ZONES[zone % 6], first = par + (level < 10 ? 4 : 3);
  const v: any = api.saved, good = v && r.okBall(v.ball) && Number.isInteger(v.strokes) && v.strokes >= 0 && Number.isInteger(v.limit) && v.limit >= v.strokes && v.limit < 99 && Number.isFinite(v.t);
  const s: Saved = good ? structuredClone(v) : { ball: r.tee(h), strokes: 0, limit: first, t: 0, gem: false }, b = s.ball;
  /** Nothing moves until a touch. */
  let wait = true, over = false, timer = 0, clock = 0, sink = -1, finger = -1, aim: { angle: number; pull: number } | null = null, ox = 0, oy = 0, notch = 0, flag = 0, hop = 1, backKey = "", bits: Bit[] = [], rings: { x: number; y: number; t: number; colour: string; size: number }[] = [], trail: number[] = [], slowed = false;
  const [under, uc] = canvas(1, 1), gem = gemCanvas(level % 7, 96), moving = h.bars.length + h.hands.length + h.strips.length + h.portals.length > 0;
  // The course fills the screen: short holes are shown larger.
  const xs = h.cells.map((c) => (c % r.COLS) * 2), ys = h.cells.map((c) => floor(c / r.COLS) * 2), x0 = min(...xs), x1 = max(...xs) + 2, y0 = min(...ys), y1 = max(...ys) + 2; let zoom = 1, left = 0, top = 0;
  const host = (x: number, y: number) => st.toHost(left + x * zoom, top + y * zoom);
  const save = () => { if (!over && (s.strokes || s.t)) api.save(structuredClone(s)); };
  const burst = (x: number, y: number, colour: string, n: number, v = 4) => { for (let i = 0; i < (api.look.calm ? n / 3 : n) && bits.length < 120; i++) { const a = Math.random() * 2 * PI, q = v * (0.25 + Math.random()); bits.push({ x, y, vx: cos(a) * q, vy: sin(a) * q, t: 0, life: 0.3 + Math.random() * 0.4, size: 0.05 + Math.random() * 0.1, colour }); } };
  const ring = (x: number, y: number, colour: string, size: number) => { rings.push({ x, y, t: 0, colour, size }); };
  const show = () => api.status(`Par ${par}  ·  ${s.limit - s.strokes === 1 ? "last stroke" : `${s.limit - s.strokes} left`}`);

  const emit: r.Emit = (what, x, y, n) => {
    switch (what) {
      case "wall": api.tone("bounce", 0.8 + b.hits * 0.06, min(1, n / 8)); burst(x, y, ramps[Z.edge][2], min(8, n), 2.5); if (n > 6) api.buzz(6); break;
      case "post": api.tone("bounce", 1.7, min(1, 0.3 + n / 8)); ring(x, y, ramps[2][2], 0.7); api.buzz(8); break;
      case "bar": api.tone("hit", 0.9, min(1, n / 6)); burst(x, y, ramps[2][2], 6); api.buzz(8); break;
      case "water": api.tone("whoosh", 0.6, 2); api.tone("land", 0.8); burst(x, y, ramps[6][2], 22, 4); ring(x, y, ramps[6][3], 1.1); api.say("Splash", ...host(x, y - 0.8), 6); api.buzz(20); hop = 0; trail = []; stopped(); break;
      case "portal": api.tone("power", 1.5, 0.7); { const g = h.portals[h.portals[n].to]; for (const p of [h.portals[n], g]) ring(p.x, p.y, ramps[3][2], 1); burst(g.x, g.y, ramps[5][2], 12); } trail = []; break;
      case "strip": api.tone("jump", 1.2); burst(x, y, ramps[4][2], 8); break;
      case "gem": s.gem = true; api.reward(level % 7, 2, ...host(x, y)); api.tone("coin"); burst(x, y, ramps[level % 7][2], 12); break;
      case "lip": if (clock - flag > 0.4) { api.tone("hit", 1.6, 0.6); flag = clock; api.say("Too fast", ...host(x, y - 0.8), 7); } break;
      case "rest": stopped(); break;
      case "cup": win(); break;
    }
  };
  /** The ball lies still, with strokes left or without. */
  function stopped() { slowed = false; if (s.strokes < s.limit) { save(); show(); return; } lose(); }

  const st = stage(api, {
    reach: false,
    width: VIEW_W, height: VIEW_H,
    step(dt) {
      clock += dt; hop = min(1, hop + dt * 3.5); if (sink >= 0) sink += dt;
      if (bits.length) { for (const q of bits) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 3 * dt; q.vy *= 1 - 3 * dt; } bits = bits.filter((q) => q.t < q.life); } for (const q of rings) q.t += dt * 2.6; rings = rings.filter((q) => q.t < 1);
      if (trail.length && !b.rolling) trail.splice(0, 2); if (wait || over) return;
      s.t += dt; if (b.rolling || h.hands.length) r.roll(h, b, s.t, dt, emit);
      if (b.rolling) { trail.push(b.x, b.y); if (trail.length > 60) trail.splice(0, 2); const far = hypot(h.cup[0] - b.x, h.cup[1] - b.y), v = hypot(b.vx, b.vy), to = (b.vx * (h.cup[0] - b.x) + b.vy * (h.cup[1] - b.y)) / (v * far || 1); if (!slowed && far < 1.3 && v < 8 && to > 0.94) { slowed = true; st.slow(0.45, 420); } }
    },
    draw,
    sleep: () => !bits.length && !rings.length && !trail.length && hop === 1 && !aim && (wait || over || (!b.rolling && !moving)) && (sink < 0 || sink > 1.6),
    paused() { finger = -1; aim = null; if (!over) { wait = true; save(); } },
  });

  // ---- drawing --------------------------------------------------------------------------------

  /** Height of the dots for the strokes. */
  const dots = () => VIEW_H - 0.55 + min(st.top / st.scale, 1.3) * 0.75;
  function sizeUp() {
    const d = min(devicePixelRatio || 1, 2.5), up = st.top / st.scale, side = st.left / st.scale, low = dots() - 0.55, key = `${api.width} ${api.height} ${d} ${st.scale} ${st.left} ${st.top}`; if (key === backKey) return; backKey = key;
    zoom = clamp(min((VIEW_W + min(side, 3) * 2 - 0.9) / (x1 - x0), (low + up - 1.9) / (y1 - y0)), 0.85, 1.45); left = VIEW_W / 2 - ((x0 + x1) / 2) * zoom; top = (low - up) / 2 + 0.1 - ((y0 + y1) / 2) * zoom;
    under.width = api.width * d; under.height = api.height * d; const k = st.scale * d * zoom; uc.setTransform(k, 0, 0, k, (st.left + left * st.scale) * d, (st.top + top * st.scale) * d); const a = (-side - left) / zoom, e = (-up - top) / zoom; uc.beginPath(); uc.roundRect(a, e, (VIEW_W + side * 2) / zoom, (VIEW_H + up * 2) / zoom, 14 / (st.scale * zoom)); uc.clip(); cave(uc, zone, level, a, e, a + (VIEW_W + side * 2) / zoom, e + (VIEW_H + up * 2) / zoom); ground(uc, h, zone, level);
  }
  let sc: GolfScene | null = null;
  function draw(c: C) {
    sizeUp();
    if (sc) { const k = sink < 0 ? 1 : Math.max(0, 1 - sink / 0.3), up = hop < 1 ? sin(hop * PI) * 0.5 : 0, far0 = hypot(h.cup[0] - b.x, h.cup[1] - b.y); sc.draw({ scale: st.scale * zoom, left: st.left + left * st.scale, top: st.top + top * st.scale }, api.width, api.height, h, s.t, { x: b.x + (aim ? -cos(aim.angle) * aim.pull * 0.12 : 0), y: b.y + (aim ? -sin(aim.angle) * aim.pull * 0.12 : 0), size: r.R * (0.45 + 0.55 * k) * (1 + up * 0.5), up, seen: sink < 0 || sink < 0.3 ? k : 0, rolling: b.rolling, vx: b.vx, vy: b.vy }, sink >= 0 ? 1 : clamp((1.5 - far0) * 2, 0, 1)); } const calm = api.look.calm; c.save(); c.translate(left, top); c.scale(zoom, zoom); c.lineCap = "round";
    for (const w of h.water) { c.strokeStyle = "rgba(231,254,255,.55)"; c.lineWidth = 0.045; for (let i = 0; i < 4; i++) { const a = (i * 0.618 + 0.2) % 1, e = (i * 0.37 + 0.15) % 1, x = w.x + 0.15 + (w.w - 0.4) * a, y = w.y + 0.25 + (w.h - 0.45) * e, k = calm ? 0.12 : 0.08 + 0.07 * sin(s.t * 2 + i * 2); c.beginPath(); c.moveTo(x - k * 0.4, y); c.quadraticCurveTo(x + k * 0.5, y - 0.07, x + k * 1.4, y); c.stroke(); } }
    for (const q of h.strips) { c.save(); c.translate(q.x + 0.5, q.y + 0.5); c.rotate(atan2(q.ay, q.ax)); for (let i = 0; i < 3; i++) { const k = calm ? i / 3 + 0.17 : (s.t * 1.6 + i / 3) % 1, x = -0.42 + k * 0.8; c.globalAlpha = sin(k * PI); c.strokeStyle = ramps[4][2]; c.lineWidth = 0.12; c.lineJoin = "round"; c.beginPath(); c.moveTo(x - 0.1, -0.27); c.lineTo(x + 0.12, 0); c.lineTo(x - 0.1, 0.27); c.stroke(); } c.globalAlpha = 1; c.restore(); }
    h.portals.forEach((g, i) => { const q = ramps[i ? 5 : 3]; c.fillStyle = mix(q[0], "#070B14", 0.4); c.beginPath(); c.arc(g.x, g.y, 0.46, 0, 7); c.fill(); for (let k = 0; k < 3; k++) { const a = (calm ? 0 : s.t * (2 + k)) + k * 2.1; c.strokeStyle = q[k === 1 ? 3 : 2]; c.lineWidth = 0.09 - k * 0.015; c.beginPath(); c.arc(g.x, g.y, 0.44 - k * 0.13, a, a + 4); c.stroke(); } c.fillStyle = q[2]; c.save(); c.translate(g.x + g.dx * 0.72, g.y + g.dy * 0.72); c.rotate(atan2(g.dy, g.dx)); c.beginPath(); c.moveTo(0.14, 0); c.lineTo(-0.08, -0.14); c.lineTo(-0.08, 0.14); c.fill(); c.restore(); });
    if (h.gem && !b.gem) { const y = h.gem[1] + (calm ? 0 : sin(s.t * 3) * 0.05); c.fillStyle = "rgba(0,0,12,.35)"; c.beginPath(); c.ellipse(h.gem[0], h.gem[1] + 0.3, 0.2, 0.07, 0, 0, 7); c.fill(); c.drawImage(gem, h.gem[0] - 0.31, y - 0.31, 0.62, 0.62); }
    if (trail.length > 4 && !calm) { c.strokeStyle = "#ffffff"; c.lineJoin = "round"; for (const [from, a, w] of [[0, 0.1, 0.16], [0.5, 0.16, 0.26]]) { c.globalAlpha = a; c.lineWidth = w; c.beginPath(); for (let i = floor((trail.length * from) / 2) * 2; i < trail.length; i += 2) c.lineTo(trail[i], trail[i + 1]); c.stroke(); } c.globalAlpha = 1; }
    if (aim) guide(c);
    const far = hypot(h.cup[0] - b.x, h.cup[1] - b.y);
    if (!sc && (sink < 0 || sink < 0.3)) { const k = sink < 0 ? 1 : 1 - sink / 0.3, up = hop < 1 ? sin(hop * PI) * 0.5 : 0; ball(c, b.x + (aim ? -cos(aim.angle) * aim.pull * 0.12 : 0), b.y + (aim ? -sin(aim.angle) * aim.pull * 0.12 : 0), r.R * (0.45 + 0.55 * k) * (1 + up * 0.5), up, k); }
    if (!sc) for (const g of h.bars) { const [x, y] = r.barAt(g, s.t); bar(c, x - g.dx * g.len, y - g.dy * g.len, x + g.dx * g.len, y + g.dy * g.len, 0.24); }
    if (!sc) for (const g of h.hands) { const a = g.v * s.t + g.p, x = cos(a) * g.len, y = sin(a) * g.len; bar(c, g.x - x, g.y - y, g.x + x, g.y + y, 0.2); c.fillStyle = ramps[4][0]; c.beginPath(); c.arc(g.x, g.y, 0.17, 0, 7); c.fill(); c.fillStyle = ramps[4][2]; c.beginPath(); c.arc(g.x - 0.02, g.y - 0.03, 0.1, 0, 7); c.fill(); }
    if (!sc) pole(c, sink >= 0 ? 1 : clamp((1.5 - far) * 2, 0, 1));
    for (const q of rings) { c.globalAlpha = 1 - q.t; c.strokeStyle = q.colour; c.lineWidth = 0.12 * (1 - q.t * 0.7); c.beginPath(); c.arc(q.x, q.y, q.size * (0.35 + 0.65 * (1 - (1 - q.t) ** 3)), 0, 7); c.stroke(); } for (const q of bits) { c.globalAlpha = min(1, (1 - q.t / q.life) * 2); c.fillStyle = q.colour; const a = q.t * 8 + q.size * 70, u = cos(a) * q.size, w = sin(a) * q.size; c.beginPath(); c.moveTo(q.x + u * 1.5, q.y + w * 1.5); c.lineTo(q.x - w * 0.6, q.y + u * 0.6); c.lineTo(q.x - u, q.y - w); c.fill(); }
    c.globalAlpha = 1; c.restore(); hud(c);
  }
  function ball(c: C, x: number, y: number, q: number, up: number, a: number) { c.globalAlpha = 0.45 * a; c.fillStyle = "#00000C"; c.beginPath(); c.arc(x + 0.07 + up * 0.5, y + 0.1 + up * 0.8, q, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = mix("#26304A", "#C9D5E8", a); c.beginPath(); c.arc(x, y - up, q, 0, 7); c.fill(); c.fillStyle = mix("#46506A", "#FFFFFF", a); c.beginPath(); c.arc(x - q * 0.14, y - up - q * 0.18, q * 0.76, 0, 7); c.fill(); }
  function bar(c: C, ax: number, ay: number, bx: number, by: number, w: number) { const l = (colour: string, k: number, dx = 0, dy = 0) => { c.strokeStyle = colour; c.lineWidth = k; c.beginPath(); c.moveTo(ax + dx, ay + dy); c.lineTo(bx + dx, by + dy); c.stroke(); }; l("rgba(0,0,12,.4)", w, 0.1, 0.16); l(ramps[2][0], w); l(ramps[2][1], w * 0.72, -0.01, -0.02); l(ramps[2][2], w * 0.25, -0.02, -0.05); }
  /** The flag leans out of the way when the ball comes near. */
  function pole(c: C, lift: number) { const [x, y] = h.cup, up = lift * 0.5, a = 1 - lift * 0.75; c.globalAlpha = a; c.strokeStyle = "rgba(0,0,12,.35)"; c.lineWidth = 0.06; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.75, y + 0.35); c.stroke(); c.strokeStyle = "#F4F7FC"; c.lineWidth = 0.075; c.beginPath(); c.moveTo(x, y - up); c.lineTo(x, y - 1.5 - up); c.stroke(); const w = api.look.calm ? 0 : sin(s.t * 4) * 0.06; c.fillStyle = ramps[2][1]; c.beginPath(); c.moveTo(x, y - 1.5 - up); c.quadraticCurveTo(x + 0.4, y - 1.5 - up + w, x + 0.78, y - 1.24 - up - w); c.quadraticCurveTo(x + 0.4, y - 1.08 - up + w, x, y - 0.96 - up); c.fill(); c.fillStyle = ramps[2][2]; c.beginPath(); c.moveTo(x, y - 1.5 - up); c.quadraticCurveTo(x + 0.4, y - 1.5 - up + w, x + 0.78, y - 1.24 - up - w); c.lineTo(x, y - 1.26 - up); c.fill(); c.globalAlpha = 1; }
  /** Dots along the first part of the real way the ball will take. */
  function guide(c: C) {
    const a = aim!, q = { ...b }, tint = a.pull > 0.8 ? ramps[2][2] : a.pull > 0.45 ? ramps[4][2] : ramps[1][2], reach = 2 + a.pull * (level < 60 ? 5 : 3.6); if (a.pull > 0.03) { r.strike(q, a.angle, a.pull); let gone = 0, next = 0.45, t = s.t; c.fillStyle = "#ffffff"; for (let i = 0; i < 500 && gone < reach; i++) { const x = q.x, y = q.y; t += 1 / 120; if (!r.roll(h, q, t, 1 / 120, () => {})) break; const l = hypot(q.x - x, q.y - y); gone += l > 0.5 ? 0.5 : l; if (gone > next) { next += 0.36; c.globalAlpha = 0.95 * (1 - gone / (reach + 0.4)); c.beginPath(); c.arc(q.x, q.y, 0.075, 0, 7); c.fill(); } } c.globalAlpha = 1; }
    const l = 0.5 + a.pull * 2.2, ex = b.x - cos(a.angle) * l, ey = b.y - sin(a.angle) * l; c.strokeStyle = "rgba(0,0,12,.45)"; c.lineWidth = 0.3; c.beginPath(); c.moveTo(b.x - cos(a.angle) * 0.36, b.y - sin(a.angle) * 0.36); c.lineTo(ex, ey); c.stroke(); c.strokeStyle = tint; c.lineWidth = 0.18; c.stroke(); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 0.06; c.beginPath(); c.arc(b.x, b.y, 0.34, 0, 7); c.stroke();
  }
  function hud(c: C) {
    const n = s.limit, y = dots(), gap = min(0.62, 8 / n), x = VIEW_W / 2 - ((n - 1) * gap) / 2; // strokes: those up to par are gold
    c.fillStyle = "rgba(4,7,16,.55)"; c.beginPath(); c.roundRect(x - 0.42, y - 0.38, (n - 1) * gap + 0.84, 0.76, 0.38); c.fill();
    for (let i = 0; i < n; i++) { const done = i < s.strokes; c.fillStyle = done ? "rgba(255,255,255,.2)" : i < par ? ramps[4][2] : "#E9EEF7"; c.beginPath(); c.arc(x + i * gap, y, done ? 0.12 : 0.2, 0, 7); c.fill(); }
    const text = over ? "" : wait && (s.strokes || s.t) ? "Touch to carry on" : !s.strokes && !aim && level < 4 ? "Pull back and let go" : ""; if (text) { c.font = "700 0.66px Figtree"; c.textAlign = "center"; c.lineJoin = "round"; c.strokeStyle = "rgba(4,7,16,.85)"; c.lineWidth = 0.2; c.strokeText(text, VIEW_W / 2, y - 0.65); c.fillStyle = "#ffffff"; c.fillText(text, VIEW_W / 2, y - 0.65); }
  }

  // ---- the stroke -----------------------------------------------------------------------------

  /** A full stroke, in pixels. */
  const full = () => clamp(min(api.width, api.height) * 0.42, 110, 210);
  const down = (e: PointerEvent) => { if (e.button > 0 || api.paused || over || finger >= 0) return; st.wake(); const was = wait; wait = false; if (b.rolling) { if (was) api.sound("select", 0.5); return; } finger = e.pointerId; st.canvas.setPointerCapture(finger); ox = e.clientX; oy = e.clientY; aim = null; notch = 0; api.sound("select", 0.4); };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== finger) return; const dx = ox - e.clientX, dy = oy - e.clientY, l = hypot(dx, dy); st.wake(); if (l < 12 || b.rolling) { aim = null; return; }
    aim = { angle: atan2(dy, dx), pull: clamp((l - 8) / full(), 0.02, 1) }; const k = floor(aim.pull * 10); if (k !== notch) { notch = k; api.tone("shoot", 0.5 + k * 0.08, 0.35); api.buzz(4); }
  };
  const lift = (e: PointerEvent) => { if (e.pointerId !== finger) return; finger = -1; const a = aim; aim = null; st.wake(); if (!a || e.type === "pointercancel" || over || b.rolling || api.paused) return; s.strokes++; r.strike(b, a.angle, a.pull); trail = []; slowed = false; api.tone("land", 1.6 - a.pull * 0.5, 0.6 + a.pull * 0.8); api.tone("whoosh", 1 + a.pull * 0.5, a.pull * 1.5); api.buzz(8 + a.pull * 10); burst(b.x, b.y, ramps[Z.turf][2], 4 + a.pull * 8, 2 + a.pull * 2); show(); save(); };
  under.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"; st.canvas.style.position = "relative"; api.host.prepend(under);
  // Walls, posts, moving bars, the ball and the flag in real 3D where the phone can draw them.
  sc = GolfScene.make(api.host, st.canvas, VIEW_W, VIEW_H, h);
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointermove", move); st.canvas.addEventListener("pointerup", lift); st.canvas.addEventListener("pointercancel", lift);

  function win() {
    over = true; sink = 0; const n = s.strokes - par, [x, y] = h.cup, word = s.strokes === 1 ? "Hole in one!" : n < -1 ? `${-n} under par!` : n === -1 ? "Under par!" : n === 0 ? "Par" : `${n} over par`;
    api.tone("land", 0.7, 1.2); api.tone("coin", 0.8); api.chime(n < 0 ? 12 : n === 0 ? 9 : 5); api.buzz(24); ring(x, y, ramps[4][2], 1.6); ring(x, y, "#ffffff", 0.9); burst(x, y, ramps[4][2], n <= 0 ? 34 : 14, 6); api.burst(...host(x, y), n <= 0 ? 4 : Z.turf, n < 0 ? 2 : n === 0 ? 1.4 : 0.7); api.say(word, ...host(clamp(x, 2.5, r.W - 2.5), y - 1.9), n <= 0 ? 4 : 7); if (n <= 0) api.reward(4, s.strokes === 1 ? 5 : n < 0 ? 3 : 2, ...host(x, y)); if (s.strokes === 1) { api.sound("surge"); st.shake(0.4); }
    timer = window.setTimeout(() => api.end({ won: true, perfect: n <= 0, title: s.strokes === 1 ? "Hole in one" : undefined, figures: [["Strokes", `${s.strokes}`], ["Par", `${par}`]] }), 1050);
  }
  function lose() {
    over = true; api.tone("lose"); api.buzz(24); const l = hypot(h.cup[0] - b.x, h.cup[1] - b.y);
    timer = window.setTimeout(() => api.end({ won: false, title: "Out of strokes", text: l < 1.5 ? "So close to the cup." : undefined, figures: [["Strokes", `${s.strokes}`], ["Par", `${par}`]], more: { label: "Three more strokes", act: () => { s.limit += 3; over = false; wait = false; save(); show(); api.sound("surge", 0.6); st.wake(); } } }), 450);
  }
  show();

  // For the tests: a stroke worth making, as the drag that makes it.
  let far: Float32Array | null = null, plan: { n: number; angle: number; pull: number; at: number } | null = null;
  function drag(most: number): Gesture | null {
    if (over || b.rolling || api.paused || finger >= 0 || hop < 1) return null; far ??= r.field(h); const ahead = s.t + 0.05;
    if (!plan || plan.n !== s.strokes) { const [angle, pull] = r.best(h, far, b, ahead, 70, r.seeded(s.strokes * 99 + level), most); plan = { n: s.strokes, angle, pull, at: clock + 2.5 }; }
    // With moving things, waits for a good moment, but not for ever.
    if (h.bars.length + h.hands.length && clock < plan.at && !wait && r.look(h, far, b, plan.angle, plan.pull, ahead) > 1 + r.farFrom(far, b.x, b.y) / 5.5 - 0.6) return null;
    const l = plan.pull * full() + 8, x = api.width / 2 + cos(plan.angle) * l * 0.5, y = api.height / 2 + sin(plan.angle) * l * 0.5; return [[x, y], [x - cos(plan.angle) * l, y - sin(plan.angle) * l]];
  }
  let act: Gesture | null = null, i = 0;
  return {
    destroy() { clearTimeout(timer); under.remove(); sc?.destroy(); st.destroy(); }, resize: st.resize, relook: st.wake,
    pilot() { if (act) { if (i < act.length) return act[i++]; act = null; return null; } if (wait && b.rolling) return [api.width / 2, api.height / 2]; act = drag(1); i = 0; return null; },
    /** A careful player who goes round in short strokes: a full one could end the hole at once, with nothing left to test. */
    demo: () => (wait && b.rolling && !over ? [[api.width / 2, api.height / 2]] : drag(0.3)),
  };
}

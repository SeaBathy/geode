// Marble Loop: touch, movement and drawing.
import { evenly, frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import { SPEED } from "./data";
import * as r from "./rules";
import { COURSES } from "./tracks";

const { abs, atan2, ceil, cos, floor, hypot, max, min, PI, sin } = Math;
const outBack = (t: number, k = 1.5) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };
const num = (x: any) => typeof x === "number" && Number.isFinite(x), colour = (c: any) => Number.isInteger(c) && c >= 0 && c < 8;
const good = (q: any): q is r.Plain => q && Array.isArray(q.m) && q.m.length > 0 && q.m.length < 400 && q.m.every((b: any) => Array.isArray(b) && colour(b[0]) && [0, 1, 2, 3].includes(b[1]) && num(b[2]) && num(b[3]) && b[3] > 0 && b[3] <= 1)
  && colour(q.now) && colour(q.next) && [q.draws, q.slow, q.back, q.retreat, q.fired].every((x) => num(x) && x >= 0) && typeof q.rolled === "boolean" && typeof q.scared === "boolean" && Array.isArray(q.shots) && q.shots.every((b: any) => b && [b.x, b.y, b.dx, b.dy].every(num) && colour(b.c) && typeof b.bolt === "boolean");

export function start(api: Api): Handle {
  const pick = api.daily ? { n: 20 + floor(api.random() * 80), turn: floor(api.random() * 4) } : r.which(api.level, SPEED.length), L = r.level(pick.n, COURSES.length, SPEED[pick.n - 1]), track = new r.Track(COURSES[L.course], L.flip ^ pick.turn);
  const ok = good(api.saved), g = new r.Game(L, track, tell, ok ? { ...api.saved, shots: api.saved.shots.filter((q: r.Shot) => !q.bolt) } : undefined);
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!, ground = document.createElement("canvas");
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  let d = 1, u = 40, ox = 0, oy = 0, wide = false, frame = 0, timer = 0, last = 0, acc = 0, time = 0, dead = false, over = false, card = 0, shake = 0, saved = performance.now();
  let balls: HTMLCanvasElement[] = [], gems: HTMLCanvasElement[] = [], shine: HTMLCanvasElement, marks: HTMLCanvasElement[] = [];
  /** Nothing moves until the player touches the board: after a reload, a hidden tab, or the chain rolling in. */
  let waiting = ok, pointer = -1, aim: number | null = null, angle = -PI / 2, load = 1, trade = 1, drain = 0, lost = false, finale = -1, finalFrom = 0, sparks = 0, warned = g.scared;
  let bolt: (() => void) | null = null, flying: (() => void) | null = null, flash: { c: number; t: number; from: [number, number][] } | null = null;
  let pops: { c: number; k: number; x: number; y: number; t: number; n: number; chain: number }[] = []; const timers: number[] = [];

  const P = (x: number, y: number): [number, number] => (wide ? [ox + y * u, oy + x * u] : [ox + x * u, oy + y * u]);
  const back = (x: number, y: number): [number, number] => (wide ? [(y - oy) / u, (x - ox) / u] : [(x - ox) / u, (y - oy) / u]);
  const W = () => (wide ? 15 : 10), H = () => (wide ? 10 : 15);
  const covered = () => document.hidden || !!api.host.closest("[inert]"), out = () => lost && !over && drain >= 1 && api.chances > 0;
  function save() { if (g.m.length) { api.save(g.plain()); saved = performance.now(); } }

  function layout() {
    const w = api.width, h = api.height; d = min(devicePixelRatio || 1, 3); canvas.width = ground.width = w * d; canvas.height = ground.height = h * d;
    const tall = min((w - 8) / 10.3, (h - 8) / 15.2), flat = min((w - 8) / 15.2, (h - 8) / 10.3); wide = flat > tall; u = min(max(tall, flat), 58); ox = (w - u * W()) / 2; oy = (h - u * H()) / 2; look();
  }
  function look() {
    const z = ceil(u * r.D * d), cb = api.look.colourblind, make = (f: (b: CanvasRenderingContext2D) => void) => { const e = document.createElement("canvas"); e.width = e.height = z; const b = e.getContext("2d")!; b.scale(z, z); f(b); return e; };
    const disc = (b: CanvasRenderingContext2D, x: number, y: number, t: number, f: string) => { b.fillStyle = f; b.beginPath(); b.arc(x, y, t, 0, 7); b.fill(); };
    balls = ramps.map((q, i) => make((b) => { disc(b, 0.5, 0.5, 0.495, mix(q[0], q[1], 0.15)); disc(b, 0.5, 0.48, 0.455, q[1]); b.beginPath(); b.arc(0.5, 0.48, 0.455, 0, 7); b.clip(); disc(b, 0.42, 0.36, 0.4, mix(q[1], q[2], i === 7 ? 0.2 : 0.4)); }));
    gems = ramps.map((_, i) => make((b) => drawGem(b, i, 0.5, 0.5, cb ? 0.37 : 0.3)));
    shine = make((b) => { b.strokeStyle = "rgba(255,255,255,.9)"; b.lineWidth = 0.06; b.lineCap = "round"; b.beginPath(); b.arc(0.5, 0.5, 0.385, PI * 1.08, PI * 1.38); b.stroke(); disc(b, 0.5 + 0.385 * cos(PI * 1.5), 0.5 + 0.385 * sin(PI * 1.5), 0.033, "#fff"); });
    marks = [0, r.SLOW, r.BACK, r.BOMB].map((k) => make((b) => {
      disc(b, 0.5, 0.5, 0.34, "rgba(255,255,255,.95)"); b.strokeStyle = b.fillStyle = "#1F2440"; b.lineWidth = 0.07; b.lineCap = b.lineJoin = "round"; b.beginPath();
      if (k === r.SLOW) { b.moveTo(0.35, 0.3); b.lineTo(0.65, 0.3); b.lineTo(0.35, 0.7); b.lineTo(0.65, 0.7); b.closePath(); b.stroke(); b.beginPath(); b.moveTo(0.4, 0.68); b.lineTo(0.6, 0.68); b.lineTo(0.5, 0.55); b.fill(); }
      else if (k === r.BACK) { for (const x of [0.33, 0.52]) { b.moveTo(x + 0.15, 0.34); b.lineTo(x, 0.5); b.lineTo(x + 0.15, 0.66); } b.stroke(); }
      else if (k === r.BOMB) { for (let i = 0; i < 16; i++) { const a = (i * PI) / 8, q = i % 2 ? 0.13 : 0.28; b.lineTo(0.5 + q * cos(a), 0.5 + q * sin(a)); } b.fill(); }
    }));
    paint(); wake();
  }
  /** The table and the groove never change, so they are drawn once. */
  function paint() {
    const S = api.look.scheme, b = ground.getContext("2d")!, line = (from: number, w: number, f: string) => { b.strokeStyle = f; b.lineWidth = w * u; b.beginPath(); for (let s = from; s <= track.length; s += 0.1) b.lineTo(...P(...track.at(s))); b.stroke(); };
    b.setTransform(d, 0, 0, d, 0, 0); b.clearRect(0, 0, api.width, api.height); b.lineCap = "round"; b.lineJoin = "round";
    const felt = S.light ? "#EDEFE8" : mix(S.panel, S.bottom, 0.55), red = S.light ? "#C4555F" : "#8E3A48"; b.save(); b.beginPath(); b.roundRect(ox - 0.12 * u, oy - 0.08 * u, (W() + 0.24) * u, (H() + 0.16) * u, 18); b.fillStyle = felt; b.fill(); b.clip();
    line(0, 1.2, S.light ? "#A7AFA2" : mix(S.line, S.panel, 0.2)); line(0, 1.06, S.light ? "#C3C9BD" : mix(S.shade, S.bottom, 0.3)); line(0, 0.5, S.light ? "#CFD5CA" : mix(S.shade, S.bottom, 0.55));
    line(track.length * r.DANGER, 1.06, mix(red, S.light ? "#FFFFFF" : S.shade, 0.55)); line(track.length * r.DANGER, 0.5, mix(red, S.light ? "#FFFFFF" : S.shade, 0.35));
    // Small arrows show which way it rolls.
    b.strokeStyle = S.light ? "rgba(60,75,65,.4)" : "rgba(255,255,255,.2)"; b.lineWidth = 2.5; for (let s = 3; s < track.length - 2; s += 3.2) { const w = track.way(s), [x, y] = track.at(s); b.beginPath(); for (const m of [-1, 0, 1]) { const a = m ? 0.17 : 0, e = m * 0.2; b.lineTo(...P(x - cos(w) * a - sin(w) * e, y - sin(w) * a + cos(w) * e)); } b.stroke(); }
    b.restore(); b.strokeStyle = S.line; b.lineWidth = 2.5; b.beginPath(); b.roundRect(ox - 0.12 * u, oy - 0.08 * u, (W() + 0.24) * u, (H() + 0.16) * u, 18); b.stroke();
  }

  // ---- drawing --------------------------------------------------------------------------------

  function marble(col: number, k: number, x: number, y: number, z: number, turn: number) {
    const q = u * r.D * z; c.drawImage(balls[col], x - q / 2, y - q / 2, q, q);
    if (k) c.drawImage(marks[k], x - q / 2, y - q / 2, q, q);
    else if (api.look.colourblind) c.drawImage(gems[col], x - q / 2, y - q / 2, q, q);
    else { const a = cos(turn) * d, b = sin(turn) * d; c.setTransform(a, b, -b, a, x * d, y * d); c.drawImage(gems[col], -q / 2, -q / 2, q, q); c.setTransform(d, 0, 0, d, 0, 0); }
    c.drawImage(shine, x - q / 2, y - q / 2, q, q);
  }
  function hole() {
    const S = api.look.scheme, [x, y] = P(...track.at(track.length)), f = g.rolled ? max(0, min(1, (g.front - 0.6) / 0.4)) : 0, z = u * (0.78 + 0.16 * f + (f > 0.45 && !api.look.calm ? 0.05 * sin(time * 7) : 0)), rock = f > 0.45 ? 2 : 3;
    // A cracked geode: a ring of crystal teeth round the dark.
    for (let i = 0; i < 12; i++) { const a = (i * PI) / 6 + 0.2, l = z * (1.12 + 0.1 * sin(i * 5)), p = (t: number, q: number) => c.lineTo(x + cos(a + t) * q, y + sin(a + t) * q); c.fillStyle = ramps[rock][i % 2 ? 1 : 2]; c.beginPath(); p(-0.26, z * 0.8); p(0, l); p(0.26, z * 0.8); c.fill(); }
    c.fillStyle = ramps[rock][0]; c.beginPath(); c.arc(x, y, z * 0.88, 0, 7); c.fill(); c.fillStyle = S.light ? "#1B1726" : "#07060D"; c.beginPath(); c.arc(x, y, z * 0.74, 0, 7); c.fill();
  }
  function button() { const w = min(260, api.width - 60); return { x: api.width / 2 - w / 2, y: api.height / 2 - 4, w, h: 54 }; }
  const spot = (): [number, number] => P(...track.from);
  function launcher() {
    const S = api.look.scheme, [x, y] = spot(), z = u * 1.12, [tx, ty] = [cos(angle), sin(angle)], q = outBack(min(1, load), 1.2), t = trade < 1 ? 1 - (1 - trade) ** 3 : 1;
    c.save(); c.translate(x, y); c.rotate(angle); c.fillStyle = S.light ? "#8E988A" : mix(S.line, S.text, 0.12); c.beginPath(); c.arc(0, 0, z, 0.5, 2 * PI - 0.5); c.lineTo(z * 1.18, -z * 0.36); c.lineTo(z * 1.18, z * 0.36); c.closePath(); c.fill();
    c.fillStyle = S.light ? "#F7F8F4" : mix(S.panel, S.shade, 0.35); c.beginPath(); c.arc(0, 0, z * 0.86, 0, 7); c.fill(); c.restore();
    if (g.m.length) {
      const front = [x + tx * u * 0.34, y + ty * u * 0.34], rear = [x - tx * u * 0.56, y - ty * u * 0.56], at = (k: number, side: number): [number, number] => { const b = sin(k * PI) * side * u * 0.5; return [rear[0] + (front[0] - rear[0]) * k - ty * b, rear[1] + (front[1] - rear[1]) * k + tx * b]; };
      const a = trade < 1 ? t : q, w = trade < 1 ? 1 - t : 0;
      marble(g.next, 0, ...at(w, 1), trade < 1 ? 0.58 + 0.42 * w : 0.58 * min(1, max(0.01, load * 1.5 - 0.5)), 0);
      if (bolt) { const e = u * r.D; c.drawImage(balls[7], front[0] - e / 2, front[1] - e / 2, e, e); zap(front[0], front[1], u * 0.3); } else marble(g.now, 0, ...at(a, -1), 0.58 + 0.42 * min(1, a), 0);
    }
  }
  const zap = (x: number, y: number, z: number) => { c.fillStyle = "#8A4A06"; c.beginPath(); [[0.15, -1], [-0.6, 0.15], [-0.05, 0.15], [-0.2, 1], [0.6, -0.2], [0.08, -0.2]].forEach(([a, b]) => c.lineTo(x + a * z, y + b * z)); c.fill(); };

  function draw() {
    const S = api.look.scheme, calm = api.look.calm;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); const sx = shake > 0 && !calm ? sin(time * 70) * shake * 5 * d : 0; c.drawImage(ground, sx, 0); c.setTransform(d, 0, 0, d, 0, 0);
    hole(); c.save(); c.beginPath(); c.roundRect(ox - 0.12 * u, oy - 0.08 * u, (W() + 0.24) * u, (H() + 0.16) * u, 18); c.clip();
    if (aim !== null && !lost) { // where it would land
      const h = g.look(aim), [x, y] = track.from, far = h ? hypot(h.x - x, h.y - y) : 14, col = bolt ? 7 : g.now; c.fillStyle = S.light ? ramps[col][0] : ramps[col][3]; c.globalAlpha = 0.8; c.beginPath();
      for (let f = 1.6 + (calm ? 0 : (time * 1.4) % 0.45); f < far - 0.2; f += 0.45) { const [a, b] = P(x + cos(aim) * f, y + sin(aim) * f); c.moveTo(a + 2.6, b); c.arc(a, b, 2.6, 0, 7); } c.fill();
      if (h) { c.strokeStyle = c.fillStyle; c.lineWidth = 2.5; c.beginPath(); c.arc(...P(h.x, h.y), u * r.D * 0.46, 0, 7); c.stroke(); } c.globalAlpha = 1;
    }
    const sink = drain * drain * track.length * 1.1, shown: [number, number, r.Marble, number][] = [];
    for (const m of g.m) { const s = m.s + sink; if (s < -0.6) break; if (s >= track.length && lost) continue; shown.push([...P(...track.at(s)), m, s]); }
    c.fillStyle = "rgba(0,0,0,.28)"; c.beginPath(); for (const [x, y, m] of shown) { c.moveTo(x + u * 0.43, y + u * 0.07); c.arc(x, y + u * 0.07, u * r.D * 0.5 * m.w, 0, 7); } c.fill();
    for (const [x, y, m, s] of shown) marble(m.c, m.k, x, y, s > track.length - 0.5 ? max(0.3, 1 - (s - track.length + 0.5)) : 0.35 + 0.65 * m.w, s * 1.6);
    for (const q of g.shots) { const [x, y] = P(q.x, q.y); if (!calm) for (let i = 4; i > 0; i--) { c.globalAlpha = 0.1 * (5 - i); const [a, b] = P(q.x - q.dx * i * 0.28, q.y - q.dy * i * 0.28), z = u * r.D * (1 - i * 0.13); c.drawImage(balls[q.bolt ? 7 : q.c], a - z / 2, b - z / 2, z, z); } c.globalAlpha = 1; if (q.bolt) { const e = u * r.D; c.drawImage(balls[7], x - e / 2, y - e / 2, e, e); zap(x, y, u * 0.3); } else marble(q.c, 0, x, y, 1, time * 9); }
    for (const p of pops) { const [x, y] = P(p.x, p.y); if (p.t < 0) { marble(p.c, p.k, x, y, 1 + max(0, 1 + p.t * 8) * 0.12, 0); continue; } const q = p.t / 0.2, z = 1 + q * 0.55; c.globalAlpha = 1 - q; const e = u * r.D * z; c.drawImage(balls[p.c], x - e / 2, y - e / 2, e, e); c.globalAlpha = (1 - q) * 0.75; c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, e / 2, 0, 7); c.fill(); c.globalAlpha = 1; }
    c.restore();
    if (flash) { // lightning jumps from the launcher to each marble
      const [x, y] = spot(); c.globalAlpha = 1 - flash.t / 0.35; c.lineJoin = "round"; for (const [w, f] of [[7, ramps[flash.c][1]], [2.5, "#fff"]] as [number, string][]) { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); for (const [a, b] of flash.from) { const [e, f] = P(a, b); c.moveTo(x, y); for (let i = 1; i < 6; i++) { const t = i / 6, j = sin(i * 12.9 + a * 7 + floor(flash.t * 20) * 3) * 9; c.lineTo(x + (e - x) * t + j, y + (f - y) * t - j); } c.lineTo(e, f); } c.stroke(); } c.globalAlpha = 1;
    }
    if (finale < 0) launcher();
    c.textAlign = "center"; c.textBaseline = "middle";
    if (waiting && g.rolled && !lost && aim === null && finale < 0) {
      const text = g.fired ? "Paused. Tap to carry on" : "Tap where you want to fire", [x, y] = spot(); c.font = "700 18px Figtree"; const w = c.measureText(text).width + 36, px = min(max(x, w / 2 + 8), api.width - w / 2 - 8), py = y + u * 2.1 > oy + H() * u - 20 ? y - u * 2 : y + u * 2.1;
      c.fillStyle = S.panel; c.strokeStyle = S.accent; c.lineWidth = 2; c.beginPath(); c.roundRect(px - w / 2, py - 21, w, 42, 21); c.fill(); c.stroke(); c.fillStyle = S.text; c.fillText(text, px, py + 1);
    } else if (g.slow > 0 || g.back > 0) { const [x, y] = spot(), k = g.back > 0 ? g.back / 2.2 : g.slow / 7; c.strokeStyle = S.light ? ramps[g.back > 0 ? 3 : 0][1] : ramps[g.back > 0 ? 3 : 6][2]; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.arc(x, y, u * 1.42, -PI / 2, -PI / 2 + min(1, k) * 2 * PI); c.stroke(); }
    if (card > 0) {
      const b = button(), q = 0.8 + 0.2 * outBack(card, 1);
      c.save(); c.globalAlpha = card; c.translate(b.x + b.w / 2, b.y); c.scale(q, q); c.translate(-b.x - b.w / 2, -b.y);
      c.fillStyle = S.panel; c.strokeStyle = S.line; c.lineWidth = 2; c.beginPath(); c.roundRect(b.x - 18, b.y - 66, b.w + 36, 138, 20); c.fill(); c.stroke();
      c.fillStyle = S.text; c.font = "700 24px Figtree"; c.fillText("Down the hole", b.x + b.w / 2, b.y - 34); c.fillStyle = S.accent; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 16); c.fill(); c.fillStyle = S.onAccent; c.font = "700 20px Figtree"; c.fillText(`Roll them back (${api.chances} left)`, b.x + b.w / 2, b.y + b.h / 2 + 1); c.restore();
    }
  }

  // ---- time -----------------------------------------------------------------------------------

  function wake() { if (!frame && !dead) { clearTimeout(timer); last = frameNow(); frame = requestAnimationFrame(step); } }
  const still = () => waiting && g.rolled && !lost;
  function step(now: number) {
    const dt = min(0.1, max(0, now - last) / 1000); last = now; frame = 0;
    if (covered() && !over) { if (g.fired && !waiting && !lost) { waiting = true; aim = null; save(); } if (!g.rolled || lost || finale >= 0) { draw(); timer = window.setTimeout(wake, 150); return; } }
    time += dt;
    if (!still() && !lost && finale < 0) { acc += evenly(dt, r.TICK); while (acc > r.TICK - 1e-6 && !g.done) { acc -= r.TICK; const was = g.rolled; g.step(); if (!was && g.rolled && !g.fired) { waiting = true; acc = 0; break; } } if (g.done) acc = 0; }
    if (lost && drain < 1) { drain = min(1, drain + dt / (api.look.calm ? 0.2 : 0.8)); if (drain >= 1) fallen(); } else if (!lost && drain > 0) drain = max(0, drain - dt * 2.5);
    if (load < 1) load = min(1, load + dt / 0.16); if (trade < 1) trade = min(1, trade + dt / 0.18); shake = max(0, shake - dt * 3);
    if (flash && (flash.t += dt) > 0.35) flash = null;
    pops = pops.filter((p) => { const was = p.t; p.t += dt; if (was < 0 && p.t >= 0) { const [x, y] = P(p.x, p.y); api.burst(x, y, p.c, 0.4); jc.gem(x, y, p.c, u * 0.5, 0.7); if (p.n < 12) api.chime(min(12, p.chain * 2 - 1 + p.n)); } return p.t < 0.2; });
    if (g.front > r.DANGER && g.rolled && !warned && !lost) { warned = true; const [x, y] = P(...track.at(track.length)); api.say("Careful", x, y - u, 2); api.sound("hint", 0.7); api.buzz(20); } else if (g.front < r.DANGER - 0.12) warned = false;
    if (finale >= 0) finish(dt);
    if (!waiting && !lost && g.fired && finale < 0 && now - saved > 3000) save();
    card = out() ? min(1, card + dt * 6) : 0; draw();
    if ((!still() && !(lost && drain >= 1) && !(over && finale < 0)) || pops.length || flash || load < 1 || trade < 1 || drain % 1 > 0 || finale >= 0 || (aim !== null && !api.look.calm) || card !== (out() ? 1 : 0)) wake();
  }

  function tell(e: r.Event) {
    if (e.t === "in") { api.sound("select", 0.5); api.buzz(4); save(); }
    else if (e.t === "meet") { sfx.land(); api.buzz(6); }
    else if (e.t === "miss") { if (e.bolt) { bolt = flying; flying = null; power(); } }
    else if (e.t === "bolt") { flying?.(); flying = null; power(); flash = { c: e.c, t: 0, from: g.m.filter((m) => m.c === e.c && m.s > 0).map((m) => track.at(m.s)) }; shake = 1; }
    else if (e.t === "pop") {
      const n = e.list.length, [x, y] = P(e.x, e.y), calm = api.look.calm; pops.push(...e.list.map((q, i) => ({ ...q, t: calm ? -0.001 : -0.03 - i * 0.035, n: i, chain: e.chain })));
      api.reward(e.list[0].c, min(5, (n > 5 ? 2 : 1) + max(0, e.chain - 1)), x, y); sfx.burst(min(9, n - 3 + e.chain * 2)); jc.ring(x, y, u * (1 + n * 0.2)); api.buzz(min(20, 6 + n + e.chain * 3));
      for (const q of e.list) if (q.k) { const [a, b] = P(q.x, q.y); if (q.k === r.BOMB) { api.burst(a, b, 4, 1.8); shake = 1; sfx.bomb(); jc.smoke(a, b, u, 8); jc.ring(a, b, u * 2.5); } else { api.say(q.k === r.SLOW ? "Slow" : "Roll back", a, b - u, q.k === r.SLOW ? 6 : 3); api.sound("diamond", 0.6); } }
      if (e.chain > 1) { sfx.combo(); api.say(`Chain ×${e.chain}`, x, y - u * 0.4, e.list[0].c); api.burst(x, y, e.list[0].c, min(2, 0.6 + e.chain * 0.3)); if (e.chain > 2) shake = 1; } else if (n > 4) api.say(`${n} at once`, x, y - u * 0.4, e.list[0].c);
      save(); bar();
    } else if (e.t === "lost") { lost = true; drain = 0; aim = null; sfx.lose(); api.buzz(20); save(); }
    else if (e.t === "won") { finale = 0; finalFrom = 0; api.say("All clear", ...P(5, 4.5), 4); api.sound("surge", 0.8); sfx.win(); jc.confetti(api.width / 2, api.height * 0.3, api.width); }
  }
  /** The empty track lights up from start to hole. */
  function finish(dt: number) {
    finale += dt; const to = min(1, finale / 1.1);
    while (finalFrom < to) { finalFrom += 1 / 14; const [x, y] = P(...track.at(min(1, finalFrom) * track.length)); api.burst(x, y, sparks % 7, 0.9); api.chime(min(12, 1 + sparks++)); }
    if (finale > 1.5 && !over) { over = true; finale = -1; api.end({ won: true, perfect: !g.scared && api.chances === 2, text: g.scared ? "Keep the chain out of the red stretch for three stars." : undefined, figures: [["Shots", `${g.fired}`]] }); }
  }
  function fallen() {
    if (api.chances) { api.sound("hint", 0.6); return; }
    if (over) return; over = true; timers.push(window.setTimeout(() => api.end({ won: false, title: "Down the hole", text: `${g.m.length} marbles were left. Have another go.`, more: { label: "Roll them back", act: rescue } }), 350));
  }
  function rescue() { over = false; lost = false; waiting = false; g.rescue(); api.sound("surge", 0.7); api.buzz(16); save(); wake(); }

  // ---- play -----------------------------------------------------------------------------------

  function bar() { api.status(`${g.m.length} left`); api.tools([{ icon: "swap", label: "Swap", act: swap }]); }
  function power() { api.power({ icon: "bolt", label: "Lightning", need: 14, armed: !!bolt, act: (spend) => { if (lost || over || flying || finale >= 0) return; bolt = bolt ? null : spend; api.sound("select"); power(); wake(); } }); }
  function swap() { if (lost || over || finale >= 0 || !g.m.length) return; g.swap(); trade = 0; load = 1; api.sound("select"); api.buzz(5); save(); wake(); }
  /** Angles are kept as on the track; the picture may lie on its side. */
  function point(x: number, y: number) { const [a, b] = back(x, y), [e, f] = track.from; aim = atan2(b - f, a - e); angle = wide ? atan2(cos(aim), sin(aim)) : aim; }
  function down(e: PointerEvent) {
    if (over || pointer >= 0 || finale >= 0) return; const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    if (out()) { const q = button(); if (x >= q.x && x <= q.x + q.w && y >= q.y - 6 && y <= q.y + q.h + 6 && api.chance()) rescue(); return; }
    if (lost || !g.rolled) return;
    const [lx, ly] = spot(); if (hypot(x - lx, y - ly) < max(u * 1.1, 26)) { swap(); return; }
    pointer = e.pointerId; canvas.setPointerCapture(pointer); point(x, y); wake();
  }
  function move(e: PointerEvent) { if (e.pointerId !== pointer || aim === null) return; const b = canvas.getBoundingClientRect(); point(e.clientX - b.x, e.clientY - b.y); wake(); }
  function up(e: PointerEvent) {
    if (e.pointerId !== pointer) return; pointer = -1; const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y, [lx, ly] = spot();
    if (e.type === "pointerup" && aim !== null && !lost && !over && finale < 0 && g.shots.length < 3 && hypot(x - lx, y - ly) > u * 0.9) {
      point(x, y); waiting = false; g.fire(aim, !!bolt); if (bolt) { flying = bolt; bolt = null; power(); } load = 0; trade = 1; sfx.swap(); api.buzz(6); save();
    }
    aim = null; wake();
  }
  const hide = () => { if (document.hidden && g.fired && !lost && finale < 0) waiting = true; else wake(); };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); document.addEventListener("visibilitychange", hide);

  layout(); bar(); power(); if (ok && g.m[0].s >= track.length && !g.retreat) { lost = true; drain = 1; g.done = true; fallen(); }

  return {
    destroy() { dead = true; cancelAnimationFrame(frame); clearTimeout(timer); timers.forEach(clearTimeout); document.removeEventListener("visibilitychange", hide); jc.destroy(); canvas.remove(); },
    resize: layout, relook: look,
    demo(): Gesture | null {
      if (over || pointer >= 0 || finale >= 0 || !g.rolled || g.retreat || g.shots.length || load < 1 || trade < 1) return null;
      if (out()) { const b = button(); return [[b.x + b.w / 2, b.y + b.h / 2]]; }
      if (lost || g.m.some((m) => m.w < 1 || m.p > 0)) return null;
      const b = g.best(); if (!b) return null;
      if (b.swap && !bolt) return [spot()];
      const [x, y] = track.from; for (let f = 4; f > 1.3; f -= 0.2) { const [a, e] = P(x + cos(b.angle) * f, y + sin(b.angle) * f); if (a > 3 && e > 3 && a < api.width - 3 && e < api.height - 3 && abs(a) >= 0) return [[a, e]]; }
      return null;
    },
  };
}

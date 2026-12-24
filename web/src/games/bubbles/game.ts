// Bubble Pop: touch, movement and drawing.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import { SHOTS } from "./data";
import * as r from "./rules";

interface Saved { s: r.State; log: r.State[] }
const { min, max, floor, hypot, sin, cos, atan2, PI } = Math;
const outBack = (t: number, k = 1.7) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };
const TALL = r.FROM[1] + 0.95;

const good = (s: any): s is r.State => s && Array.isArray(s.g) && s.g.length === r.W * r.ROWS && s.g.every((c: any) => Number.isInteger(c) && c >= -1 && c < 8) && [s.now, s.next].every((c) => Number.isInteger(c) && c >= 0 && c < 8) && [s.seed, s.shots, s.used].every(Number.isInteger);

export function start(api: Api): Handle {
  const first = r.make(api.level, api.random, SHOTS), ok = api.saved && good(api.saved.s) && Array.isArray(api.saved.log) && api.saved.log.every(good);
  let { s, log }: Saved = ok ? api.saved : { s: first, log: [] };
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const j = new Juice(api.host, () => api.look.calm, canvas);

  let d = 1, u = 40, ox = 0, oy = 0, balls: HTMLCanvasElement[] = [], frame = 0, last = 0, time = 0, over = false, card = 0;
  /** What is on screen. Cells leave it one by one as their pop comes due. */
  let seen = [...s.g], aim: { angle: number; path: [number, number][]; to: number } | null = null, pointer = -1, hint = false, dots = 0;
  let shot: { c: number; path: [number, number][]; far: number; to: number; done: ReturnType<typeof r.fire>; trail: [number, number][] } | null = null;
  let pops: { i: number; c: number; t: number; n: number }[] = [], falls: { c: number; x: number; y: number; vx: number; vy: number; wait: number; n: number }[] = [];
  const push: { i: number; x: number; y: number; t: number }[] = [];
  let load = 1, trade = 1, arrive = ok ? 1 : 0, streak = 0, finale = -1, left = 0, timers: number[] = [];

  const X = (x: number) => ox + x * u, Y = (y: number) => oy + y * u;
  const NEXT: [number, number] = [r.FROM[0] + 2.1, r.FROM[1] + 0.12];
  let held = 0, stuck = 0;
  const busy = () => !!shot || pops.length > 0 || falls.length > 0 || finale >= 0;
  const out = () => !busy() && !over && s.shots <= 0 && !r.won(s) && api.chances > 0;

  function layout() {
    const w = api.width, h = api.height; d = min(devicePixelRatio || 1, 3);
    canvas.width = w * d; canvas.height = h * d;
    u = min((w - 16) / r.W, (h - 14) / TALL, 62); ox = (w - u * r.W) / 2; oy = max(8, (h - u * TALL) / 2);
    look();
  }
  function look() {
    const z = Math.ceil(u * d);
    balls = ramps.map((q, g) => {
      const e = document.createElement("canvas"); e.width = e.height = z; const b = e.getContext("2d")!; b.scale(z, z);
      const disc = (x: number, y: number, t: number, f: string) => { b.fillStyle = f; b.beginPath(); b.arc(x, y, t, 0, 7); b.fill(); };
      disc(0.5, 0.5, 0.49, mix(q[0], q[1], 0.25)); disc(0.5, 0.485, 0.455, q[1]); b.save(); b.beginPath(); b.arc(0.5, 0.485, 0.455, 0, 7); b.clip(); disc(0.44, 0.4, 0.43, mix(q[1], q[2], g === 7 ? 0.2 : 0.32)); b.restore();
      // The colour's own gem sits inside, so no bubble is known by colour alone.
      b.globalAlpha = api.look.colourblind ? 1 : 0.92; drawGem(b, g, 0.5, 0.5, api.look.colourblind ? 0.34 : 0.27); b.globalAlpha = 1;
      b.strokeStyle = "rgba(255,255,255,.85)"; b.lineWidth = 0.055; b.lineCap = "round"; b.beginPath(); b.arc(0.5, 0.5, 0.385, PI * 1.08, PI * 1.36); b.stroke(); disc(0.5 + 0.385 * cos(PI * 1.47), 0.5 + 0.385 * sin(PI * 1.47), 0.028, "#fff");
      return e;
    });
    wake();
  }

  // ---- drawing --------------------------------------------------------------------------------

  const ball = (g: number, x: number, y: number, z = 1, sy = z) => c.drawImage(balls[g], X(x) - (u * z) / 2, Y(y) - (u * sy) / 2, u * z, u * sy);
  /** A point some way along a path. */
  function along(path: [number, number][], far: number): [number, number] | null {
    for (let i = 1; i < path.length; i++) { const [a, b] = path[i - 1], [x, y] = path[i], l = hypot(x - a, y - b); if (far <= l) return [a + ((x - a) * far) / l, b + ((y - b) * far) / l]; far -= l; }
    return null;
  }
  function button() { const w = min(250, api.width - 60); return { x: api.width / 2 - w / 2, y: Y(r.ROWS * r.STEP * 0.55), w, h: 54 }; }

  function draw() {
    const S = api.look.scheme;
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, api.width, api.height);
    c.fillStyle = S.light ? "rgba(255,255,255,.4)" : mix(S.shade, S.bottom, 0.4); c.beginPath(); c.roundRect(X(0) - 5, Y(0) - 5, r.W * u + 10, TALL * u + 10, 14); c.fill();
    c.strokeStyle = S.line; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = S.line; c.beginPath(); c.roundRect(X(0) - 5, Y(0) - 6, r.W * u + 10, 7, [14, 14, 0, 0]); c.fill();

    if (aim) {
      const dot = S.light ? ramps[s.now][0] : ramps[s.now][3];
      for (let f = 0.75 + dots; ; f += 0.42) { const p = along(aim.path, f); if (!p) break; c.globalAlpha = 0.85; c.fillStyle = dot; c.beginPath(); c.arc(X(p[0]), Y(p[1]), max(2.2, u * 0.065), 0, 7); c.fill(); }
      if (aim.to >= 0) { const [x, y] = r.at(aim.to); c.globalAlpha = 0.3; ball(s.now, x, y); c.globalAlpha = 1; c.strokeStyle = dot; c.lineWidth = 2.5; c.beginPath(); c.arc(X(x), Y(y), u * 0.45, 0, 7); c.stroke(); }
      c.globalAlpha = 1;
    }
    seen.forEach((g, i) => {
      if (g < 0) return;
      let [x, y] = r.at(i);
      if (arrive < 1) { const q = min(1, max(0, arrive * 2 - 1 + (r.ROWS - floor(i / r.W)) / r.ROWS)); y -= (1 - outBack(q, 0.8)) * 9; if (y < 0.2) return; }
      for (const p of push) if (p.i === i) { const k = sin(p.t * PI * 2) * (1 - p.t) * 0.16; x += p.x * k; y += p.y * k; }
      ball(g, x, y);
    });
    for (const p of pops) { if (p.t < 0) continue; const q = p.t / 0.17, [x, y] = r.at(p.i), z = 1 + q * 0.35; c.globalAlpha = 1 - q * q; ball(p.c, x, y, z); c.globalAlpha = (1 - q) * 0.7; c.fillStyle = "#fff"; c.beginPath(); c.arc(X(x), Y(y), u * 0.5 * z, 0, 7); c.fill(); c.globalAlpha = 1; }
    for (const f of falls) ball(f.c, f.x, f.y);

    // The launcher: an arrow that follows the aim, the bubble in it, the one waiting, and the count.
    const [fx, fy] = r.FROM, a = aim?.angle ?? PI / 2;
    c.save(); c.translate(X(fx), Y(fy)); c.rotate(PI / 2 - a); c.fillStyle = S.line; c.beginPath(); c.arc(0, 0, u * 0.68, 0, 7); c.fill(); c.beginPath(); c.moveTo(-u * 0.34, -u * 0.56); c.lineTo(0, -u * 0.95); c.lineTo(u * 0.34, -u * 0.56); c.fill(); c.restore();
    c.fillStyle = S.light ? "#EEF0EA" : S.panel; c.beginPath(); c.arc(X(fx), Y(fy), u * 0.58, 0, 7); c.fill();
    c.strokeStyle = S.line; c.lineWidth = 2.5; c.beginPath(); c.arc(X(NEXT[0]), Y(NEXT[1]), u * 0.47, 0, 7); c.stroke();
    if (finale < 0 && !r.won(s)) {
      const q = outBack(min(1, load), 1.1), t = trade < 1 ? 1 - (1 - trade) ** 3 : 1;
      // After a shot the waiting bubble rolls in; a swap moves both at once.
      const roll = (k: number, side: number): [number, number] => [NEXT[0] + (fx - NEXT[0]) * k, NEXT[1] + (fy - NEXT[1]) * k + sin(k * PI) * 0.5 * side];
      if (s.shots > 1) { if (trade < 1) ball(s.next, ...roll(1 - t, 1), 0.8 + 0.2 * (1 - t)); else ball(s.next, ...NEXT, 0.8 * max(0.01, min(1, load * 1.6 - 0.6))); }
      if (s.shots > 0 && !shot) ball(s.now, ...(trade < 1 ? roll(t, -1) : roll(q, -1)), 0.8 + 0.2 * min(1, trade < 1 ? t : q));
    }
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = s.shots <= 3 ? S.accent : S.text; c.font = "700 26px Figtree"; c.fillText(`${s.shots}`, X(fx - 2.6), Y(fy) - 8); c.fillStyle = S.soft; c.font = "600 16px Figtree"; c.fillText(s.shots === 1 ? "shot" : "shots", X(fx - 2.6), Y(fy) + 13);
    if (shot) { shot.trail.forEach(([x, y], i) => { c.globalAlpha = (i + 1) / shot!.trail.length / 3.5; ball(shot!.c, x, y, 0.5 + (0.45 * i) / shot!.trail.length); }); c.globalAlpha = 1; const p = along(shot.path, shot.far); if (p) ball(shot.c, ...p); }

    if (card > 0) {
      const b = button(), q = 0.8 + 0.2 * outBack(card, 1);
      c.save(); c.globalAlpha = card; c.translate(b.x + b.w / 2, b.y); c.scale(q, q); c.translate(-b.x - b.w / 2, -b.y);
      c.fillStyle = S.panel; c.strokeStyle = S.line; c.lineWidth = 2; c.beginPath(); c.roundRect(b.x - 18, b.y - 66, b.w + 36, 138, 20); c.fill(); c.stroke();
      c.fillStyle = S.text; c.font = "700 24px Figtree"; c.fillText("Out of shots", b.x + b.w / 2, b.y - 34); c.fillStyle = S.accent; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 16); c.fill(); c.fillStyle = S.onAccent; c.font = "700 20px Figtree"; c.fillText(`Five more (${api.chances} left)`, b.x + b.w / 2, b.y + b.h / 2 + 1); c.restore();
    }
  }

  // ---- time -----------------------------------------------------------------------------------

  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = min(0.04, max(0, now - last) / 1000), calm = api.look.calm; last = now; frame = 0; time += dt;
    const was = busy();
    if (arrive < 1) arrive = calm ? 1 : min(1, arrive + dt / 0.7);
    if (load < 1) load = min(1, load + dt / 0.2);
    if (trade < 1) trade = min(1, trade + dt / 0.2);
    if (aim && pointer >= 0 && !calm) dots = (dots + dt * 0.9) % 0.42;
    if (shot) {
      const p = along(shot.path, shot.far); if (p && !calm) { shot.trail.push(p); if (shot.trail.length > 7) shot.trail.shift(); }
      shot.far += dt * (calm ? 60 : 30);
      if (!along(shot.path, shot.far)) arrived();
    }
    for (let i = push.length - 1; i >= 0; i--) if ((push[i].t += dt / 0.32) >= 1) push.splice(i, 1);
    pops = pops.filter((p) => {
      const before = p.t; p.t += dt;
      if (before < 0 && p.t >= 0) { const [x, y] = r.at(p.i); seen[p.i] = -1; api.burst(X(x), Y(y), p.c, 0.35); j.gem(X(x), Y(y), p.c, 22, 0.7); if (p.n < 12) api.chime(min(12, p.n + 1)); }
      return p.t < 0.17;
    });
    falls = falls.filter((f) => {
      if ((f.wait -= dt) > 0) return true;
      f.vy += 34 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.x < 0.5 || f.x > r.W - 0.5) { f.vx = -f.vx; f.x = min(max(f.x, 0.5), r.W - 0.5); }
      if (f.y < TALL - 0.5 && !calm) return true;
      api.burst(X(f.x), Y(min(f.y, TALL - 0.5)), f.c, 0.3); j.gem(X(f.x), Y(min(f.y, TALL - 0.5)), f.c, 18, 0.6); if (f.n % 2 === 0) api.chime(min(12, 4 + f.n / 2)); return false;
    });
    if (finale >= 0) finish(dt);
    else if (was && !busy()) settled();
    card = out() ? min(1, card + dt * 6) : 0;
    // Never stuck: an animation that will not finish is cut short, and an empty launcher always leads to the card or the end.
    held = busy() ? held + dt : 0;
    if (held > 6) { held = 0; shot = null; pops = []; falls = []; push.length = 0; if (finale >= 0) finale = 0.71; else settled(); }
    stuck = !busy() && !over && s.shots <= 0 && !r.won(s) && !out() ? stuck + dt : 0;
    if (stuck > 0.8) { stuck = 0; settled(); if (!over && s.shots <= 0) { over = true; api.end({ won: false, title: "Out of shots", text: "So close. Have another go.", more: { label: "Five more shots", act: five } }); } }
    draw();
    if (stuck > 0 || busy() || (aim && pointer >= 0 && !calm) || push.length || load < 1 || trade < 1 || arrive < 1 || card !== (out() ? 1 : 0)) wake();
  }

  function arrived() {
    const { c: g, to, done: { pop, drop }, path } = shot!, end = path[path.length - 1]; shot = null;
    if (to < 0) { api.burst(X(end[0]), Y(end[1]), g, 0.5); sfx.land(); return; }
    seen[to] = g; const [x, y] = r.at(to);
    if (!api.look.calm) for (const j of r.around[to]) { const [a, b] = r.at(j); if (seen[j] >= 0 && !pop.includes(j)) push.push({ i: j, x: a - x, y: b - y, t: 0 }); for (const k of r.around[j]) if (seen[k] >= 0 && k !== to && !r.around[to].includes(k) && !pop.includes(k) && !push.some((p) => p.i === k)) { const [e, f] = r.at(k); push.push({ i: k, x: (e - x) * 0.25, y: (f - y) * 0.25, t: 0 }); } }
    if (!pop.length) { streak = 0; sfx.land(); api.buzz(7); return; }
    streak++; api.buzz(min(20, 8 + pop.length + drop.length));
    pops = pop.map((i, n) => ({ i, c: seen[i], t: -n * (api.look.calm ? 0 : 0.035) - 0.001, n }));
    falls = drop.map((i, n) => { const [a, b] = r.at(i), q = seen[i]; seen[i] = -1; return { c: q, x: a, y: b, vx: (a - x) * 0.5 + sin(i * 9) * 1.2, vy: -2.5, wait: 0.08 + pop.length * 0.02 + (n % 9) * 0.015, n }; });
    const all = pop.length + drop.length; api.reward(g, all > 14 ? 4 : all > 6 ? 2 : 1, X(x), Y(y));
    if (drop.length > 2) api.say(`${all} at once`, X(x), Y(y), g); else if (streak > 1) api.say(`×${streak}`, X(x), Y(y), g);
  }
  function five() { over = false; s = { ...s, shots: s.shots + 5 }; load = 0; api.save({ s, log }); api.sound("surge", 0.6); api.buzz(12); bar(); wake(); }
  function settled() {
    if (r.won(s)) { finale = 0; left = min(s.shots, 8); api.say("All clear", X(r.W / 2), Y(4), 4); api.sound("surge", 0.7); sfx.win(); j.confetti(api.width / 2, Y(1), api.width); }
    else if (s.shots <= 0 && api.chances) api.sound("hint", 0.6);
    else if (s.shots <= 0 && !over) { over = true; sfx.lose(); timers.push(window.setTimeout(() => api.end({ won: false, title: "Out of shots", text: "So close. Have another go.", more: { label: "Five more shots", act: five } }), 700)); }
    bar();
  }
  /** Shots to spare go up as fireworks. */
  function finish(dt: number) {
    const was = finale; finale += dt;
    if (!over && left > 0 && floor(finale / 0.11) > floor(was / 0.11)) { const n = 8 - left--; s = { ...s, shots: s.shots - 1 }; api.burst(X(1 + ((n * 3.7) % 7)), Y(1.5 + ((n * 2.3) % 5)), r.COLOURS[n % 6], 1.1); api.chime(min(12, n + 4)); }
    if (!over && left <= 0 && finale > 0.7) { over = true; timers.push(window.setTimeout(() => api.end({ won: true, figures: [["Shots used", `${s.used}`]] }), 420)); }
    if (over) finale = -1;
  }

  // ---- play -----------------------------------------------------------------------------------

  function bar() {
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length, act: () => { if (busy() || over || !log.length) return; s = log.at(-1)!; log = log.slice(0, -1); if (s.shots <= 0) s = { ...s, shots: 1 }; seen = [...s.g]; aim = null; streak = 0; load = 0.3; api.sound("undo"); api.save({ s, log }); bar(); wake(); } },
      { icon: "hint", label: "Hint", act: () => { if (busy() || over || out()) return; const b = r.best(s); if (!b) return; if (b.swap) swap(); aim = { angle: b.angle, ...r.fly(s.g, b.angle) }; hint = true; api.sound("hint"); api.hinted(); wake(); } },
      { icon: "swap", label: "Swap", act: swap },
    ]);
  }
  const power = () => api.power({ icon: "star", label: "Burst", need: 10, act: (spend) => {
    if (busy() || over || out() || r.won(s)) return;
    const g = s.now, q = r.burst(s);
    if (!q.pop.length) { api.sound("blocked"); return; }
    log = [...log, s].slice(-120); s = q.s; aim = null; hint = false; load = 0;
    pops = q.pop.map((i, n) => ({ i, c: seen[i], t: -n * (api.look.calm ? 0 : 0.03) - 0.001, n }));
    falls = q.drop.map((i, n) => { const [a, b] = r.at(i), k = seen[i]; seen[i] = -1; return { c: k, x: a, y: b, vx: sin(i * 9) * 2, vy: -2.5, wait: 0.1 + (n % 9) * 0.015, n }; });
    api.say(`${q.pop.length + q.drop.length} at once`, X(r.W / 2), Y(4), g); spend(); api.save({ s, log }); bar(); wake();
  } });
  function swap() {
    if (busy() || over || s.shots < 2) return;
    s = { ...s, now: s.next, next: s.now }; trade = 0; load = 1; api.sound("select"); api.buzz(5); api.save({ s, log }); wake();
  }
  function fire(a: NonNullable<typeof aim>) {
    const done = r.fire(s, a.to); log = [...log, s].slice(-120);
    shot = { c: s.now, path: a.path, far: 0, to: a.to, done, trail: [] }; s = done.s; load = 0; trade = 1;
    api.save({ s, log }); sfx.swap(); api.buzz(8); bar(); wake();
  }
  const spot = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  /** Points the launcher at the finger. Below the launcher there is nothing to aim at, so letting go there cancels. */
  function point(x: number, y: number) {
    const a = atan2(Y(r.FROM[1]) - y, x - X(r.FROM[0]));
    if (y > Y(r.FROM[1]) - u * 0.35) { aim = null; return; }
    const angle = min(PI - r.LOW, max(r.LOW, a)); aim = { angle, ...r.fly(s.g, angle) };
  }
  function down(e: PointerEvent) {
    if (over || pointer >= 0) return;
    const [x, y] = spot(e);
    if (out()) { const b = button(); if (x >= b.x && x <= b.x + b.w && y >= b.y - 6 && y <= b.y + b.h + 6 && api.chance()) five(); return; }
    if (r.won(s)) return;
    const z = max(u * 0.7, 26);
    if (hypot(x - X(NEXT[0]), y - Y(NEXT[1])) < z || hypot(x - X(r.FROM[0]), y - Y(r.FROM[1])) < z * 0.8) { swap(); return; }
    pointer = e.pointerId; canvas.setPointerCapture(pointer); hint = false;
    if (!busy()) point(x, y);
    wake();
  }
  // A finger already down while the last shot lands starts aiming as soon as it moves.
  function move(e: PointerEvent) { if (e.pointerId !== pointer || busy() || s.shots <= 0) return; const [x, y] = spot(e), to = aim?.to; point(x, y); if (aim && aim.to !== to) api.buzz(2); wake(); }
  function up(e: PointerEvent) {
    if (e.pointerId !== pointer) return;
    pointer = -1; if (hint) return;
    if (e.type === "pointerup" && !busy() && s.shots > 0) { const [x, y] = spot(e); if (aim) point(x, y); if (aim) fire(aim); }
    aim = null; wake();
  }
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

  layout(); bar(); power(); if (r.won(s) || (s.shots <= 0 && !api.chances)) settled();

  return {
    destroy() { cancelAnimationFrame(frame); frame = -1; timers.forEach(clearTimeout); j.destroy(); canvas.remove(); },
    resize: layout, relook: look,
    demo(): Gesture | null {
      if (busy() || over || pointer >= 0 || trade < 1 || load < 1 || arrive < 1 || r.won(s)) return null;
      if (out()) { const b = button(); return [[b.x + b.w / 2, b.y + b.h / 2]]; }
      const b = r.best(s);
      if (!b) return null;
      if (b.swap && s.shots > 1) return [[X(NEXT[0]), Y(NEXT[1])]];
      const [fx, fy] = r.FROM, dx = cos(b.angle), dy = sin(b.angle), far = min((r.W / 2 - 0.1) / max(0.01, Math.abs(dx)), (fy - 0.3) / dy), on = (k: number, t = 0): [number, number] => [X(fx + dx * far * k + t), Y(fy - dy * far * k)];
      return [on(0.8, b.angle > PI / 2 ? 0.5 : -0.5), on(1)];
    },
  };
}

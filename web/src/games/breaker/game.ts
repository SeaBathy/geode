// Lantern Break: drawing, sound and touch. The rules are in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, drawGem, glowCanvas, mix, ramps } from "../../art";
import { Art, cave, type Sprite } from "./art";
import { PICTURES } from "./pictures";
import * as r from "./rules";

const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
/** The thumb moves the paddle a little further than itself. */
const GAIN = 1.35, TUNE = [0, 2, 4, 7, 9];
const NAMES = ["More lights", "Wide paddle", "Burning light", "Beams", "Catch and aim", "Safety net"];
interface Bit { x: number; y: number; vx: number; vy: number; a: number; spin: number; size: number; t: number; life: number; g: number }
interface Ring { x: number; y: number; t: number; size: number; g: number }

export function start(api: Api): Handle {
  const endless = api.variant === "deep", level = endless ? 1 : api.level;
  let s: r.State = r.ok(api.saved, endless, level) ? structuredClone(api.saved) : endless ? r.endless(floor(api.random() * 2 ** 31), PICTURES) : r.make(level, api.random, PICTURES);
  /** Nothing moves until a touch: at the start, after a pause and after a rescue. */
  let wait = true, warm = 1, over = false, timer = 0, want = s.px, finger = -1, lastX = 0, saveIn = 3, keys = 0, hidden = 0;
  let art = new Art(60), lit: HTMLCanvasElement | null = null, backKey = "", lifeArt: Sprite | null = null;
  let bits: Bit[] = [], rings: Ring[] = [], zaps: { x: number; y: number; u: number; v: number; t: number }[] = [], squash = 0, wide = r.width(s), clock = 0, finale = 0, hue = s.hue, shown = -1;
  const trails = new WeakMap<r.Ball, number[]>(), [under, uc] = canvas(1, 1), [lamp, lc] = canvas(160, 160), mask = glowCanvas(160), halo = glowCanvas(128);

  const at = (x: number, y: number) => st.toHost(x + 0.25, y);
  const burst = (x: number, y: number, g: number, n: number, v = 5) => { for (let i = 0; i < (api.look.calm ? n / 3 : n) && bits.length < 130; i++) { const a = Math.random() * 2 * PI, q = v * (0.3 + Math.random()); bits.push({ x, y, vx: cos(a) * q, vy: sin(a) * q - 2, a: Math.random() * 6, spin: (Math.random() - 0.5) * 14, size: 0.07 + Math.random() * 0.15, t: 0, life: 0.45 + Math.random() * 0.4, g }); } };

  const emit: r.Emit = (what, x, y, n, g) => {
    const note = (k: number) => api.note(TUNE[k % 5] + 12 * floor(k / 5) - 5, 220, 0.5);
    switch (what) {
      case "wall": api.tone("bounce", 0.7, 0.25); break;
      case "stone": api.tone("hit", 1.6, 0.4); burst(x, y, 7, 3, 3); break;
      case "bumper": api.tone("bounce", 1.6, 0.9); rings.push({ x, y, t: 0, size: 1.3, g }); api.buzz(6); break;
      case "hurt": note(min(17, n)); api.tone("hit", 1.2, 0.35); burst(x, y, g, 4, 3); break;
      case "break": {
        const b = s.bricks[g], big = b.k === r.CORE; note(min(17, n)); burst(x, y, b.k === r.KEY ? 4 : b.g, big ? 50 : 8 + min(8, n), big ? 10 : 5); if (big) { rings.push({ x, y, t: 0, size: 6, g: b.g }); api.burst(...at(x, y), b.g, 2); api.tone("boom"); st.shake(0.8); st.slow(0.25, 450); api.buzz(30); api.reward(b.g, 3, ...at(x, y)); }
        if (b.k === r.GEM) { api.reward(b.g, 1, ...at(x, y)); api.tone("coin"); }
        if (b.k === r.GHOST || b.k === r.KEY) api.tone("coin", 0.8, 0.7);
        if (n === 8 || n === 15 || (n > 15 && n % 10 === 0)) { api.say(`×${n}`, ...at(x, y), b.g); api.burst(...at(x, y), b.g, min(1.4, n / 18)); api.buzz(10); if (n > 8) api.reward(b.g, 1, ...at(x, y)); }
        break;
      }
      case "gate": burst(x, y, g, 5, 4); api.tone("hit", 0.7, 0.8); break;
      case "paddle": squash = 1; if (g) api.tone("land", 1.6); else api.tone("bounce", 1 + min(0.5, s.rally * 0.02), 0.9); api.buzz(6); burst(x, y - 0.1, 4, 3, 3); break;
      case "boom": rings.push({ x, y, t: 0, size: 2.4, g: 4 }); burst(x, y, 4, 14, 9); api.tone("boom", 1.1, 0.8); st.shake(0.35); api.buzz(12); break;
      case "drop": api.tone("whoosh", n === r.THORN ? 0.7 : 1.4); break;
      case "split": api.tone("power", 1.5, 0.6); rings.push({ x, y, t: 0, size: 1.6, g: 6 }); break;
      case "take": api.tone("power"); api.buzz(14); api.say(NAMES[n], ...at(clamp(x, 2.5, r.W - 2.5), y - 1.2), art.hueOf(n)); rings.push({ x, y, t: 0, size: 1.8, g: art.hueOf(n) }); burst(x, y, art.hueOf(n), 12); break;
      case "thorn": api.tone("hit", 0.6); api.buzz(24); st.shake(0.4); burst(x, y, 3, 14); break;
      case "shot": api.tone("shoot", 1, 0.6); break;
      case "zap": zaps.push({ x, y, u: n, v: g, t: 0 }); api.tone("shoot", 1.7); break;
      case "saved": api.tone("jump", 0.8); api.buzz(16); rings.push({ x, y, t: 0, size: 2.4, g: 6 }); api.say("Saved!", ...at(clamp(x, 2, 8), y - 2), 6); break;
      case "lost": burst(x, y, 4, 14, 6); if (n > 1) api.tone("hit", 0.7, 0.5); break;
      case "crush": api.tone("boom", 0.8); st.shake(0.8); api.say("Too low!", ...at(x, y - 1), 2); break;
      case "out": wait = true; warm = 1; api.tone("lose", n ? 1.25 : 1); api.buzz(30); if (n) { want = s.px; save(); } else lose(); break;
      case "win": win(); break;
    }
  };
  const save = () => { if (s.t > 0 && !s.over) api.save(structuredClone(s)); };

  const st = stage(api, {
    reach: false,
    width: r.W + 0.5, height: r.H,
    step(dt) {
      clock += dt; squash = max(0, squash - dt * 7); wide += (r.width(s) - wide) * min(1, dt * 14);
      if (bits.length) { for (const b of bits) { b.t += dt; b.vy += 16 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; } bits = bits.filter((b) => b.t < b.life); }
      if (over) { finale += dt; return; }
      const half = r.width(s) / 2; want = clamp(want + keys * 15 * dt, half, r.W - half);
      if (wait) { if (s.ready) r.step(s, 0, want, emit); else s.px = want; return; }
      warm = min(1, warm + dt * 1.2);
      if (endless) r.grow(s, PICTURES);
      r.step(s, dt * warm, want, emit);
      for (const b of s.balls) { let t = trails.get(b); if (!t) trails.set(b, (t = [])); if (b.hold > 0) t.length = 0; else { t.push(b.x, b.y); if (t.length > 44) t.splice(0, 2); } }
      if ((saveIn -= dt) < 0) { saveIn = 3; save(); }
      const left = endless ? floor(s.scroll * 2) : s.bricks.reduce((n, b) => n + (r.breakable(b) ? 1 : 0), 0);
      if (left !== shown) { shown = left; api.status(endless ? `${left} m deep` : left === 1 ? "1 crystal left" : `${left} crystals left`); }
      api.score(s.score);
    },
    draw,
    sleep: () => (wait || over) && !bits.length && !rings.length && !zaps.length && squash === 0 && !keys && abs(wide - r.width(s)) < 0.002 && (!over || finale > 1.5) && abs(want - s.px) < 0.001,
    paused() { if (!over) { wait = true; warm = 0.3; save(); } },
  });

  // ---- drawing --------------------------------------------------------------------------------

  const put = (c: CanvasRenderingContext2D, q: Sprite, x: number, y: number, k = 1) => c.drawImage(q.e, x - (q.w * k) / 2, y - (q.h * k) / 2, q.w * k, q.h * k);
  const light = (c: CanvasRenderingContext2D, g: number, x: number, y: number, size: number, a: number) => { c.globalAlpha = a; const q = art.glow(g); c.drawImage(q.e, x - size, y - size, size * 2, size * 2); };
  /** The cave in the dark lies on a canvas of its own below, and is only drawn when it changes. */
  function sizeUp() {
    const S = api.look.scheme, d = min(devicePixelRatio || 1, 2.5), px = st.scale * d, up = min(st.top / st.scale, 2.2), key = `${px} ${hue} ${up} ${st.left} ${api.width} ${!!S.light}`;
    if (key === backKey) return up;
    if (backKey.split(" ")[0] !== `${px}`) { art = new Art(px); lifeArt = null; } backKey = key;
    const tall = r.H + up * 2, k = px * 0.6, q = ramps[r.HUES[hue % 8][0]], dark = cave(r.W, tall, k, hue, up, false), c = uc; lit = cave(r.W, tall, k, hue, up, true);
    under.width = api.width * d; under.height = api.height * d; c.setTransform(px, 0, 0, px, (st.left + 0.25 * st.scale) * d, st.top * d);
    c.beginPath(); c.roundRect(-0.16, -up + 0.05, r.W + 0.32, tall - 0.1, 0.5); c.fillStyle = mix(q[0], "#070912", 0.35); c.fill(); c.strokeStyle = S.light ? mix(q[0], "#000000", 0.2) : mix(q[1], "#070912", 0.35); c.lineWidth = 0.07; c.stroke();
    c.save(); c.beginPath(); c.roundRect(0, -up + 0.05, r.W, tall - 0.1, 0.36); c.clip(); c.drawImage(dark, 0, -up, r.W, tall);
    // Above the ceiling only the tips of hanging crystals show.
    if (up > 0.15) { c.fillStyle = "rgba(3,4,10,.45)"; c.fillRect(0, -up, r.W, up); c.fillStyle = mix(q[1], "#070912", 0.3); c.fillRect(0, -0.07, r.W, 0.07); } c.restore(); return up;
  }

  function draw(c: CanvasRenderingContext2D, _: number, dt: number) {
    const calm = api.look.calm; if (endless) hue = floor(s.scroll / 9) % 8;
    const up = sizeUp(); hidden = up; c.translate(0.25, 0); c.save(); c.beginPath(); c.rect(0, -0.05, r.W, r.H + up); c.clip();

    // The light shows the cave around it.
    const lamps = s.balls.slice(0, 4), hot = s.fire > 0;
    if (!over) for (const b of lamps.slice(0, 3)) {
      const size = 3.4, k = lit!.width / r.W; lc.globalCompositeOperation = "source-over"; lc.clearRect(0, 0, 160, 160); lc.drawImage(lit!, (b.x - size) * k, (b.y + up - size) * k, size * 2 * k, size * 2 * k, 0, 0, 160, 160); lc.globalCompositeOperation = "destination-in"; lc.drawImage(mask, 0, 0, 160, 160);
      c.globalAlpha = 0.95; c.drawImage(lamp, b.x - size, b.y - size, size * 2, size * 2);
    }
    c.globalAlpha = 1;
    if (endless) { const near = s.bricks.some((b) => r.by(s, b) > r.LINE - 1.6 && r.breakable(b)); c.strokeStyle = near ? ramps[2][2] : "rgba(255,255,255,.28)"; c.lineWidth = near ? 0.09 : 0.05; c.setLineDash([0.3, 0.25]); c.beginPath(); c.moveTo(0, r.LINE); c.lineTo(r.W, r.LINE); c.stroke(); c.setLineDash([]); }

    for (const b of s.bricks) {
      const x = r.bx(s, b), y = r.by(s, b); if (y < -up - 1) continue;
      let near = 0; for (const l of lamps) near = max(near, 1 - hypot(l.x - x, l.y - y) / 3.6);
      const hurt = max(0, 1 - (s.t - b.hurt) * 5), there = r.solid(s, b), z = b.k === r.CORE && !calm ? 1 + sin(clock * 3) * 0.02 + hurt * 0.06 : 1 + hurt * 0.07;
      c.globalAlpha = there ? 1 : 0.22; put(c, art.brick(b, 0), x, y, z);
      const a = min(1, near * 0.85 + hurt); if (a > 0.03 && there) { c.globalAlpha = a; put(c, art.brick(b, 1), x, y, z); }
      if (b.k === r.CORE) { c.globalAlpha = 1; c.lineCap = "round"; c.lineWidth = 0.13; c.strokeStyle = "rgba(0,0,0,.5)"; c.beginPath(); c.ellipse(x, y, b.w / 2 + 0.16, b.h / 2 + 0.16, 0, 0, 7); c.stroke(); c.strokeStyle = ramps[b.g][3]; c.beginPath(); c.ellipse(x, y, b.w / 2 + 0.16, b.h / 2 + 0.16, 0, -PI / 2, -PI / 2 + (2 * PI * b.hp) / b.max); c.stroke(); }
    }
    c.globalAlpha = 1;
    if (s.shield) { c.strokeStyle = ramps[6][2]; c.lineWidth = 0.09; c.beginPath(); for (let x = 0; x <= r.W; x += 0.5) c.lineTo(x, r.PY + 1.35 + (x % 1 ? 0.07 : -0.07)); c.stroke(); light(c, 6, 5, r.PY + 1.35, 3, 0.16); c.globalAlpha = 1; }

    // Twin gifts hang on one thread.
    for (const d of s.drops) if (d.pair) { const o = s.drops.find((e) => e.pair === d.pair && e !== d); if (o && o.x > d.x) { c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 0.04; c.beginPath(); c.moveTo(d.x + 0.5, d.y); c.quadraticCurveTo((d.x + o.x) / 2, d.y + 0.35, o.x - 0.5, o.y); c.stroke(); } }
    for (const d of s.drops) { if (d.k !== r.THORN) light(c, art.hueOf(d.k), d.x, d.y, 1.1, 0.4); c.globalAlpha = 1; put(c, art.gift(d.k), d.x, d.y); }
    if (s.shots.length) { c.strokeStyle = ramps[2][3]; c.lineWidth = 0.1; c.lineCap = "round"; c.beginPath(); for (const h of s.shots) { c.moveTo(h.x, h.y); c.lineTo(h.x, h.y + 0.5); } c.stroke(); }

    paddle(c);
    for (const b of s.balls) {
      if (over && !s.won) break; const t = trails.get(b) ?? [], g = hot ? 2 : 4;
      if (!calm) for (const [part, a, colour] of [[1, 0.28, hot ? ramps[2][1] : ramps[4][1]], [0.55, 0.5, hot ? ramps[4][1] : ramps[4][2]]] as const) comet(c, t, floor((t.length / 2) * (1 - part)) * 2, hot ? 1.25 : 0.95, a, colour);
      light(c, g, b.x, b.y, hot ? 1.5 : 1.1, 0.75); c.globalAlpha = 1; c.fillStyle = hot ? ramps[4][2] : "#FFF8E2"; c.beginPath(); c.arc(b.x, b.y, r.R, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(b.x - 0.04, b.y - 0.05, r.R * 0.55, 0, 7); c.fill();
    }
    for (const z of zaps) { z.t += dt * 4; c.globalAlpha = max(0, 1 - z.t); c.strokeStyle = ramps[4][3]; c.lineWidth = 0.1; c.beginPath(); c.moveTo(z.u, z.v); for (let i = 1; i < 6; i++) c.lineTo(z.u + ((z.x - z.u) * i) / 6 + sin(i * 9 + z.x * 7) * 0.22, z.v + ((z.y - z.v) * i) / 6 + cos(i * 7 + z.y * 5) * 0.22); c.lineTo(z.x, z.y); c.stroke(); } zaps = zaps.filter((z) => z.t < 1);
    for (const o of rings) { o.t += dt * 2.6; const k = 1 - (1 - min(1, o.t)) ** 3; c.globalAlpha = max(0, 1 - o.t); c.strokeStyle = ramps[o.g][2]; c.lineWidth = 0.22 * (1 - o.t * 0.8); c.beginPath(); c.arc(o.x, o.y, o.size * k, 0, 7); c.stroke(); } rings = rings.filter((o) => o.t < 1);
    for (const b of bits) { c.globalAlpha = min(1, (1 - b.t / b.life) * 2); c.fillStyle = ramps[b.g][b.spin > 0 ? 2 : 1]; const u = cos(b.a) * b.size, v = sin(b.a) * b.size; c.beginPath(); c.moveTo(b.x + u * 1.5, b.y + v * 1.5); c.lineTo(b.x - v * 0.6, b.y + u * 0.6); c.lineTo(b.x - u, b.y - v); c.fill(); }
    c.globalAlpha = 1; hud(c); c.restore();
  }

  /** One tapering tail through the last places of a ball. */
  function comet(c: CanvasRenderingContext2D, t: number[], from: number, size: number, a: number, colour: string) {
    const n = t.length - 2; if (n - from < 6) return; const side: number[] = [];
    c.globalAlpha = a; c.fillStyle = colour; c.beginPath(); c.moveTo(t[from], t[from + 1]);
    for (let i = from + 4; i <= n; i += 4) { const x = t[i] - t[i - 4], y = t[i + 1] - t[i - 3], l = (hypot(x, y) || 1) / (r.R * size * ((i - from) / (n - from))); c.lineTo(t[i] - y / l, t[i + 1] + x / l); side.push(t[i] + y / l, t[i + 1] - x / l); }
    for (let i = side.length - 2; i >= 0; i -= 2) c.lineTo(side[i], side[i + 1]); c.fill();
  }
  function paddle(c: CanvasRenderingContext2D) {
    const w = wide, h = r.PH, x = s.px, y = r.PY + squash * 0.1, g = s.thin > 0 ? 3 : s.catching > 0 ? 1 : s.laser > 0 ? 2 : 4, q = ramps[g], L = x - w / 2, E = x + w / 2, f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
    light(c, g, x, y + 0.2, w * 0.8, 0.22 + squash * 0.3); c.globalAlpha = 1;
    if (s.laser > 0) for (const m of [-1, 1]) { c.fillStyle = ramps[7][1]; c.beginPath(); c.roundRect(x + m * w * 0.4 - 0.11, y - 0.24, 0.22, 0.4, 0.06); c.fill(); }
    f(q[0], L + 0.12, y, E - 0.12, y, E, y + h * 0.45, E - 0.35, y + h, L + 0.35, y + h, L, y + h * 0.45);
    f(q[1], L + 0.3, y + 0.1, E - 0.3, y + 0.1, E - 0.5, y + h - 0.1, L + 0.5, y + h - 0.1); f(q[2], L + 0.12, y, E - 0.12, y, E - 0.3, y + 0.12, L + 0.3, y + 0.12); f(mix(q[1], q[2], 0.5), L, y + h * 0.45, L + 0.12, y, L + 0.3, y + 0.12, L + 0.5, y + h - 0.1);
    f(mix(q[2], q[3], 0.6), L + 0.5, y + 0.12, L + 0.5 + w * 0.22, y + 0.12, L + 0.4 + w * 0.16, y + h - 0.12, L + 0.6, y + h - 0.12);
    drawGem(c, s.catching > 0 ? 6 : 2, x, y + h / 2 + 0.02, 0.25);
    if (s.catching > 0) { c.strokeStyle = ramps[1][3]; c.lineWidth = 0.07; c.setLineDash([0.1, 0.13]); c.beginPath(); c.moveTo(L + 0.2, y - 0.04); c.lineTo(E - 0.2, y - 0.04); c.stroke(); c.setLineDash([]); }
  }
  function hud(c: CanvasRenderingContext2D) {
    const y = r.H - 0.62 + min(hidden, 0.6);
    if (!lifeArt) { const k = st.scale * min(devicePixelRatio || 1, 2.5), [e, d] = canvas(k, k); d.scale(k, k); d.drawImage(halo, 0, 0, 1, 1); d.globalCompositeOperation = "source-in"; d.fillStyle = ramps[4][1]; d.fillRect(0, 0, 1, 1); d.globalCompositeOperation = "source-over"; d.fillStyle = "#FFF6DA"; d.beginPath(); d.arc(0.5, 0.5, 0.18, 0, 7); d.fill(); lifeArt = { e, w: 1, h: 1 }; }
    for (let i = 0; i < s.lives - 1; i++) put(c, lifeArt, 0.6 + i * 0.62, y);
    let x = r.W - 0.65; for (const [k, t, full] of [[r.WIDE, s.wide, 16], [r.FIRE, s.fire, 6.5], [r.LASER, s.laser, 7], [r.CATCH, s.catching, 14], [r.THORN, s.thin, 7]] as const) if (t > 0) { put(c, art.gift(k), x, y, 0.72); c.strokeStyle = "#fff"; c.lineWidth = 0.08; c.beginPath(); c.arc(x, y, 0.45, -PI / 2, -PI / 2 + (2 * PI * t) / full); c.stroke(); x -= 1.15; }
    if (wait && !over) { c.textAlign = "center"; c.font = "700 0.62px Figtree"; c.fillStyle = "#fff"; const text = s.t === 0 ? "Touch to start, drag to move" : s.ready ? (s.lives === 1 ? "Last light. Touch to go" : "Touch to go") : "Touch to carry on"; c.fillText(text, r.W / 2, r.PY - 1.5); }
  }

  // ---- touch ----------------------------------------------------------------------------------

  function go(x: number, y: number) {
    if (!wait || over) return; wait = false; st.wake(); api.tone("whoosh");
    // Touch above the paddle to send the light there.
    if (s.ready) r.launch(s, y < r.PY - 2 ? atan2(x - s.px, r.PY - y) : (s.lives % 2 ? 1 : -1) * 0.38);
  }
  const spot = (e: PointerEvent): [number, number] => { const [x, y] = st.toWorld(e); return [x - 0.25, y]; };
  function down(e: PointerEvent) { if (e.button > 0 || api.paused || over || finger >= 0) return; finger = e.pointerId; const [x, y] = spot(e); lastX = x; st.canvas.setPointerCapture(finger); if (e.pointerType === "mouse" && !wait) want = x; go(x, y); st.wake(); }
  function move(e: PointerEvent) {
    if (api.paused || over) return; const [x] = spot(e);
    if (e.pointerType === "mouse") { if (finger >= 0 || !wait || s.ready) want = clamp(x, 0, r.W); }
    else if (e.pointerId === finger) { const half = r.width(s) / 2; want = clamp(want + (x - lastX) * GAIN, half, r.W - half); }
    lastX = x; st.wake();
  }
  const lift = (e: PointerEvent) => { if (e.pointerId === finger) { finger = -1; r.release(s); } };
  const key = (e: KeyboardEvent) => {
    const way = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0, on = e.type === "keydown"; if (api.paused || over) { keys = 0; return; }
    if (way) { e.preventDefault(); keys = on ? way : keys === way ? 0 : keys; st.wake(); } else if (e.key === " " && on && !e.repeat && !(e.target as Element).closest?.("button")) { e.preventDefault(); if (wait) go(0, 99); else r.release(s); }
  };
  under.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"; st.canvas.style.position = "relative"; api.host.prepend(under);
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointermove", move); st.canvas.addEventListener("pointerup", lift); st.canvas.addEventListener("pointercancel", lift); addEventListener("keydown", key); addEventListener("keyup", key);

  // ---- endings --------------------------------------------------------------------------------

  function win() {
    over = true; finale = 0; st.slow(0.2, 350); api.tone("power", 0.8); api.sound("surge", 0.7); api.buzz(30);
    s.bricks.forEach((b, i) => setTimeout(() => { if (st.canvas.isConnected) { burst(b.x, b.y, 7, 6); s.bricks = s.bricks.filter((q) => q !== b); st.wake(); } }, 60 + i * 25));
    for (const [i, x] of [2, 8, 5].entries()) setTimeout(() => { if (st.canvas.isConnected) { api.burst(...at(x, 4 + i), r.HUES[hue % 8][i], 1.5); api.chime(8 + i * 2); } }, 150 + i * 170);
    timer = window.setTimeout(() => api.end({ won: true, perfect: s.lost === 0, text: s.lost === 0 ? "The light never fell." : undefined, figures: [["Longest chain", `${s.best}`]] }), 950);
  }
  function lose() {
    over = true; finale = 0; st.shake(0.5);
    timer = window.setTimeout(() => api.end({ won: false, title: "The light went out", text: endless ? undefined : `${s.bricks.filter(r.breakable).length} crystals were left.`, figures: [["Longest chain", `${s.best}`], ["Broken", `${s.broken}`]], more: { label: "One more light", act: () => { r.rescue(s); over = false; wait = true; warm = 1; want = s.px; save(); api.sound("surge", 0.6); st.wake(); } } }), 600);
  }
  if (s.t > 0) api.score(s.score);

  /** Where a good player would hold the paddle now. */
  function target() {
    const half = r.width(s) / 2, v = r.pace(s); let x: number | null = null, soon = 1e9;
    for (const b of s.balls) if (b.hold <= 0 && b.dy > 0 && b.y < r.PY) { const t = (r.PY - r.R - b.y) / (b.dy * v); if (t < soon) { soon = t; const span = r.W - 2 * r.R; let q = (b.x - r.R + b.dx * v * t) % (2 * span); if (q < 0) q += 2 * span; x = r.R + (q > span ? 2 * span - q : q); } }
    const gift = s.drops.filter((d) => d.k !== r.THORN && d.y > 5).sort((a, b) => b.y - a.y)[0]; if (gift && (x === null || soon > (r.PY - gift.y) / 3.1 + 0.3)) return clamp(gift.x, half, r.W - half);
    const to = s.bricks.filter(r.breakable).sort((a, b) => r.by(s, b) - r.by(s, a))[floor(s.t) % 3]; if (x !== null) x -= clamp(to ? atan2(r.bx(s, to) - x, r.PY - r.by(s, to)) : 0.3, -0.6, 0.6) * half;
    return clamp(x ?? s.balls[0]?.x ?? 5, half, r.W - half);
  }
  /** A finger position for a place of the paddle, such that the whole way stays on the screen. */
  const thumb = (x: number): [number, number] => at(5 + (x - 5) / GAIN, r.PY + 0.9);
  return {
    destroy() { clearTimeout(timer); removeEventListener("keydown", key); removeEventListener("keyup", key); under.remove(); st.destroy(); }, resize: () => { st.resize(); }, relook: st.wake,
    pilot: () => (over || s.balls.some((b) => b.hold > 0 && b.hold < 1.2) ? null : finger < 0 ? thumb(s.px) : thumb(target())),
    demo(): Gesture | null {
      if (over || api.paused) return null;
      if (wait) return [at(5, s.ready ? 9 : r.PY + 0.9)];
      const from = at(s.px, r.PY + 0.9); return [from, at(target(), r.PY + 0.9)];
    },
  };
}

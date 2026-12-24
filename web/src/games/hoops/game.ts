// Hoop Streak: drawing, sound and the flick. The rules are in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { canvas, mix, ramps } from "../../art";
import { at, H, METRE, pictures, RISE, type Set as Pictures, sign, size, view, W, ZONES } from "./art";
import * as r from "./rules";

const { abs, cos, floor, hypot, log, max, min, PI, sin } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v)), ease = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
type C = CanvasRenderingContext2D;
interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number; g: number; flame: boolean }
/** How a hoop looks right now, while it glides to its place. */
interface Seen { x: number; y: number; z: number; r: number; a: number }
/** The part of a flick that counts is what the finger did in its last moments. */
const LAST = 160;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? structuredClone(api.saved) : r.begin(floor(api.random() * 2 ** 31));
  /** Nothing moves until a touch: at the start, after a pause and after a rescue. */
  let wait = true, over = false, timer = 0, clock = 0, art: Pictures | null = null, seen: Seen[] = [], from: Seen[] = [], bits: Bit[] = [], rings: { x: number; y: number; t: number; g: number; size: number }[] = [];
  let spark = 0, hide = 0, net = 9, rattle = 0, used = 0, usedAt = -9, trail: number[] = [], points: { x: number; y: number; t: number }[] = [], finger = -1, pull: [number, number] = [0, 0], queued: { across: number; length: number; t: number } | null = null, zone = -1, backKey = "", tip = "", tipTime = 0, grow = 1;
  const unders = [canvas(1, 1), canvas(1, 1)]; let top = 0;
  const host = (x: number, y: number) => st.toHost(x, y), zoneNow = () => floor(s.made / 10);
  const burst = (x: number, y: number, g: number, n: number, v = 6) => { for (let i = 0; i < (api.look.calm ? n / 3 : n) && bits.length < 140; i++) { const a = Math.random() * 2 * PI, q = v * (0.3 + Math.random()); bits.push({ x, y, vx: cos(a) * q, vy: sin(a) * q - 2, t: 0, life: 0.4 + Math.random() * 0.4, size: 0.07 + Math.random() * 0.14, g, flame: false }); } };
  const tell = (text: string) => { tip = text; tipTime = 1.4; };
  const save = () => { if (s.thrown && !s.over) api.save(structuredClone(s)); };

  const emit: r.Emit = (what, x, y, z, n, news) => {
    const [px, py] = at(x, y, z), k = size(z) / METRE;
    switch (what) {
      case "rim": api.tone("bounce", 1.5, min(1, n / 3)); rattle = min(1, n / 2.5); api.buzz(6); break;
      case "board": api.tone("hit", 0.9, min(0.9, n / 4)); rattle = max(rattle, 0.5); burst(px, py, 7, 4, 3); break;
      case "block": api.tone("hit", 0.6); burst(px, py, ZONES[zone % 7]?.near ?? 3, 12); api.buzz(14); break;
      case "floor": api.tone("land", 1.2, min(0.5, n / 8)); break;
      case "basket": {
        const b = news!, hot = s.fire > 0; net = 0; api.tone("whoosh", 1.7, 1.6); api.chime(min(12, 1 + s.streak)); api.buzz(b.clean ? 14 : 9);
        burst(px, py + 0.5 * k, b.gold ? 4 : b.clean ? 6 : 7, b.clean ? 16 : 7); rings.push({ x: px, y: py, t: 0, g: b.gold ? 4 : 6, size: b.clean ? 2.4 : 1.5 }); if (b.clean && s.clean > 1) st.slow(0.35, 130);
        api.say(`${b.gold ? "Gold" : b.clean ? (s.clean > 1 ? `Clean ×${s.clean}` : "Clean") : b.bank ? "Off the glass" : "In"} +${b.points}`, ...host(px, py - 1.9), b.gold ? 4 : b.clean ? 6 : 7);
        if (b.gold) { api.reward(4, 1, ...host(px, py)); api.burst(...host(px, py), 4, 1); } else if (s.streak % 5 === 0) api.reward(hot ? 2 : 6, 1, ...host(px, py)); break;
      }
      case "fire": api.sound("surge", 0.8); api.tone("power", 1.1); api.say("On fire ×2", ...host(W / 2, 11), 2); api.reward(2, 1, ...host(px, py)); st.shake(0.35); api.burst(...host(W / 2, 15), 2, 1.4); break;
      case "life": api.say("Life back", ...host(W / 2, 12.6), 5); break;
      case "cold": api.tone("whoosh", 0.5); break;
      case "next": { from = seen.map((q) => ({ ...q })); if (s.made % 10 === 0 && s.made) { api.sound("surge", 0.5); } if (s.hoops[0].kind === 2) { tell("Pick one: throw it in"); } else if (s.block) { if (s.made < 24) tell("Mind the slab"); } else if (s.wind && s.made < 34) tell("The wind is up"); save(); break; }
      case "pick": net = 0; api.tone("power"); api.say(r.PERKS[n], ...host(W / 2, py - 2.4), 4); api.burst(...host(px, py), 4, 1.2); api.buzz(18); break;
      case "miss": case "free": { const h = s.hoops[0], off = x - r.hx(s, h); tell(what === "free" ? `Warm-up. ${why(n, off)}` : why(n, off)); api.tone("hit", 0.5, 0.8); if (what === "miss") { api.buzz(22); st.shake(0.3); if (s.lives) save(); } break; }
      case "over": lose(); break;
    }
  };
  const why = (far: number, side: number) => (abs(side) > 0.32 && abs(side) > abs(far) * 0.8 ? (side < 0 ? "Too far left" : "Too far right") : used > 0 && used < r.lengthFor(r.needed(s.hoops[0].z)) ? "Too short: flick further" : "Too long: flick less");

  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      clock += dt; net += dt; rattle = max(0, rattle - dt * 3); tipTime = max(0, tipTime - dt); grow = min(1, grow + dt * 5);
      if (bits.length) { for (const b of bits) { b.t += dt; b.vy += (b.flame ? -5 : 14) * dt; b.x += b.vx * dt; b.y += b.vy * dt; } bits = bits.filter((b) => b.t < b.life); }
      for (const q of rings) q.t += dt * 2.4; rings = rings.filter((q) => q.t < 1);
      const flying = !!s.ball; if (!over && !wait) r.step(s, dt, emit); if (flying && !s.ball) { grow = 0; trail = []; }
      if (s.ball) { const [x, y] = at(s.ball.x, s.ball.y, s.ball.z); trail.push(x, y, size(s.ball.z) * r.R); if (trail.length > 60) trail.splice(0, 3); }
      if (s.fire > 0 && !api.look.calm && !over && !wait && bits.length < 120 && (spark += dt) > 0.036) { spark = 0; const b = s.ball, [x, y] = b ? at(b.x, b.y, b.z) : [W / 2 + pull[0], at(0, r.START.y, 0)[1] + pull[1]], q = (b ? size(b.z) : size(0)) * r.R, a = Math.random() * 2 * PI; bits.push({ x: x + cos(a) * q * 0.8, y: y + sin(a) * q * 0.7, vx: (Math.random() - 0.5) * 1.5, vy: -1 - Math.random() * 2, t: 0, life: 0.3 + Math.random() * 0.35, size: q * (0.4 + Math.random() * 0.45), g: Math.random() < 0.5 ? 2 : 4, flame: true }); }
      if (queued && !s.ball && !over) { if (clock - queued.t < 0.45) toss(queued.across, queued.length); queued = null; }
      const n = r.choiceIn(s); api.status(s.hoops[0].kind === 2 ? "Pick one" : s.made < r.WARM ? "Warm-up: misses are free" : `Choice in ${n}`); if (s.thrown) api.score(s.score);
    },
    draw,
    sleep: () => !bits.length && !rings.length && tipTime === 0 && net > 1 && rattle === 0 && grow === 1 && (over || wait || (r.still(s) && !s.ball && !s.old.length && s.fire <= 0 && s.age > 1 && !s.wind)),
    paused() { finger = -1; pull = [0, 0]; points = []; queued = null; if (!over) { wait = true; save(); } },
  });

  // ---- drawing --------------------------------------------------------------------------------

  /** The view lies on two canvases below: a new zone fades in over the old one. */
  function sizeUp() {
    const d = min(devicePixelRatio || 1, 2), px = st.scale * d, key = `${api.width} ${api.height} ${px} ${st.left} ${st.top}`, z = zoneNow(); if (key === backKey && z === zone) return;
    if (art?.px !== px) art = pictures(px); const fade = key === backKey; if (fade) top = 1 - top; const k = d * (px > 60 ? 0.75 : 1);
    (fade ? [top] : [0, 1]).forEach((i) => { const [e, c] = unders[i]; e.width = api.width * k; e.height = api.height * k; c.setTransform(st.scale * k, 0, 0, st.scale * k, st.left * k, st.top * k); c.save(); c.beginPath(); c.roundRect(-st.left / st.scale, -st.top / st.scale, api.width / st.scale, api.height / st.scale, 14 / st.scale); c.clip(); view(c, z, st.top / st.scale + 0.1, st.left / st.scale + 0.1); c.restore(); });
    backKey = key; zone = z; unders.forEach(([e], i) => { e.style.display = "block"; void e.offsetWidth; e.style.opacity = i === top ? "1" : "0"; }); clearTimeout(hide); hide = window.setTimeout(() => { unders[1 - top][0].style.display = "none"; }, 1000);
  }
  const glow = (c: C, g: number, x: number, y: number, q: number, a: number) => { c.globalAlpha = clamp(a, 0, 1); c.drawImage(art!.glows[g], x - q, y - q, q * 2, q * 2); c.globalAlpha = 1; };
  /** Words with a dark edge are slow to draw, so each is drawn once. */
  const words = new Map<string, { e: HTMLCanvasElement; w: number }>();
  function label(c: C, text: string, x: number, y: number, size: number) {
    const key = `${text} ${size} ${art!.px}`; let q = words.get(key);
    if (!q) { const px = art!.px, f = canvas(1, 1), font = `700 ${size * px}px Figtree`; f[1].font = font; const w = f[1].measureText(text).width / px + 0.5; f[0].width = w * px; f[0].height = size * 1.7 * px; const d = f[1]; d.font = font; d.textAlign = "center"; d.lineJoin = "round"; d.strokeStyle = "rgba(5,8,22,.85)"; d.lineWidth = size * 0.3 * px; d.strokeText(text, (w * px) / 2, size * 1.2 * px); d.fillStyle = "#ffffff"; d.fillText(text, (w * px) / 2, size * 1.2 * px); if (words.size > 30) words.clear(); words.set(key, (q = { e: f[0], w })); }
    c.drawImage(q.e, x - q.w / 2, y - size * 1.2, q.w, size * 1.7);
  }
  const ringPath = (c: C, h: Seen, a0: number, a1: number, rr = h.r, dy = 0) => { c.beginPath(); for (let i = 0; i <= 18; i++) { const a = a0 + ((a1 - a0) * i) / 18; c.lineTo(...at(h.x + rr * cos(a), h.y + dy, h.z + rr * sin(a))); } };

  /** Board, rim and net are drawn once for each hoop and copied, as long as the net hangs still. */
  const parts = new Map<string, HTMLCanvasElement>();
  function copy(c: C, h: Seen, q: r.Hoop, i: number, rear: boolean) {
    const [PW, PH, PY] = rear && q.board ? [5.8, 6.3, 4] : [3.9, 2.9, 0.55], PX = PW / 2, swings = i === 0 && net < 0.8, px = art!.px, key = `${rear} ${swings} ${q.z.toFixed(2)} ${q.r.toFixed(3)} ${q.kind} ${q.board} ${q.kind === 2 ? q.perk : 0} ${px}`, [x, y] = at(h.x, h.y, h.z), k = (size(h.z) / size(q.z)) * (q.board ? 1 : h.r / q.r); let e = parts.get(key);
    if (!e) { const f = canvas(PW * px, PH * px), o: Seen = { x: 0, y: r.RIM, z: q.z, r: q.r, a: 1 }, [ox, oy] = at(0, r.RIM, q.z); e = f[0]; f[1].scale(px, px); f[1].translate(PX - ox, PY - oy); (rear ? behind : front)(f[1], o, q); if (!swings) mesh(f[1], o, 0, rear); if (parts.size > 24) parts.clear(); parts.set(key, e); }
    c.globalAlpha = h.a; c.drawImage(e, x - PX * k, y - PY * k, PW * k, PH * k); if (swings) mesh(c, h, sin(net * 14) * (1 - net / 0.8), rear); c.globalAlpha = 1;
  }
  function pole(c: C, h: Seen, q: r.Hoop) {
    if (q.kind === 1) glow(c, 4, ...at(h.x, h.y, h.z), 2.1, (0.55 + 0.2 * sin(clock * 4)) * h.a); if (!q.board) return; c.globalAlpha = h.a; const z = h.z + h.r + 0.1;
    const [px, py] = at(h.x, h.y, z + 0.12), [, foot] = at(h.x, 0, z + 0.12); c.fillStyle = mix(ramps[ZONES[zone % 7].near][0], "#0A0A18", 0.3); c.fillRect(px - 0.17, py - 1.2, 0.34, foot - py + 1.2); c.fillStyle = mix(ramps[ZONES[zone % 7].near][2], "#0A0A18", 0.3); c.fillRect(px - 0.17, py - 1.2, 0.1, foot - py + 1.2); c.fillStyle = "rgba(0,0,0,.4)"; c.beginPath(); c.ellipse(px, foot, 1.1, 0.24, 0, 0, 7); c.fill();
    c.globalAlpha = 1;
  }
  function behind(c: C, h: Seen, q: r.Hoop) {
    const k = size(h.z + h.r), g = q.kind === 1 ? 4 : q.kind === 2 ? 1 : 6, z = h.z + h.r + 0.1, S = ramps[q.kind === 2 ? 1 : 0];
    if (q.board) {
      const [l, t] = at(h.x - 0.56, h.y + 0.78, z), [e, b] = at(h.x + 0.56, h.y - 0.06, z), n = 0.35; c.beginPath(); c.moveTo(l + n, t); c.lineTo(e - n, t); c.lineTo(e, t + n); c.lineTo(e, b - n); c.lineTo(e - n, b); c.lineTo(l + n, b); c.lineTo(l, b - n); c.lineTo(l, t + n); c.closePath(); c.fillStyle = q.kind === 2 ? "rgba(6,60,46,.82)" : "rgba(190,225,255,.3)"; c.fill(); c.strokeStyle = S[3]; c.lineWidth = 0.11; c.stroke();
      c.fillStyle = "rgba(255,255,255,.16)"; c.beginPath(); c.moveTo(l + n, t); c.lineTo(l + 1.9, t); c.lineTo(l + 0.6, b); c.lineTo(l, b - n); c.lineTo(l, t + n); c.fill();
      if (q.kind === 2) sign(c, q.perk, (l + e) / 2, (t + b) / 2 - 0.2); else { const [x0, y0] = at(h.x - 0.2, h.y + 0.42, z), [x1, y1] = at(h.x + 0.2, h.y + 0.1, z); c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 0.09; c.strokeRect(x0, y0, x1 - x0, y1 - y0); }
    }
    ringPath(c, h, 0, PI); c.strokeStyle = ramps[g][0]; c.lineWidth = 0.05 * k; c.lineCap = "round"; c.stroke(); c.strokeStyle = ramps[g][1]; c.lineWidth = 0.03 * k; c.stroke(); 
  }
  function front(c: C, h: Seen, q: r.Hoop) { const k = size(h.z - h.r), g = q.kind === 1 ? 4 : q.kind === 2 ? 1 : 6; ringPath(c, h, PI, 2 * PI); c.lineCap = "round"; c.strokeStyle = ramps[g][0]; c.lineWidth = 0.062 * k; c.stroke(); c.strokeStyle = ramps[g][2]; c.lineWidth = 0.034 * k; c.stroke(); c.strokeStyle = "#ffffff"; c.lineWidth = 0.01 * k; ringPath(c, h, PI * 1.15, PI * 1.5); c.stroke(); }
  /** The net swings out as the ball falls through it. */
  function mesh(c: C, h: Seen, hit: number, rear: boolean) {
    const deep = h.r * (1.25 + hit * 0.35), n = 6, a0 = rear ? 0 : PI, row = (k: number) => h.r * (1 - 0.42 * k + (k > 0.3 && k < 0.9 ? hit * 0.16 : 0)); c.strokeStyle = rear ? "rgba(220,240,255,.4)" : "rgba(240,250,255,.85)"; c.lineWidth = 0.05; c.beginPath();
    for (let j = 0; j <= n; j++) for (const way of [-1, 1]) { for (let k = 0; k <= 3; k++) { const a = a0 + (clamp(j + way * k * 0.5, 0, n) * PI) / n, q = row(k / 3), p = at(h.x + q * cos(a), h.y - (deep * k) / 3, h.z + q * sin(a)); if (k) c.lineTo(...p); else c.moveTo(...p); } } c.stroke();
  }
  /** The seams look the same again after a quarter turn. */
  function ball(c: C, x: number, y: number, q: number, spin: number, hot: boolean) { const n = art!.ball.length, i = floor(((((spin % (PI / 2)) + PI / 2) % (PI / 2)) / (PI / 2)) * n) % n; c.drawImage((hot ? art!.hot : art!.ball)[i], x - q, y - q, q * 2, q * 2); }
  const shadow = (c: C, b: { x: number; y: number; z: number }) => { const [x, y] = at(b.x, 0, b.z), k = size(b.z) * r.R * (1 + b.y * 0.25); c.globalAlpha = 0.4 / (1 + b.y * 0.5); c.fillStyle = "#000010"; c.beginPath(); c.ellipse(x, y, k * 1.1, k * 0.32, 0, 0, 7); c.fill(); c.globalAlpha = 1; };

  function draw(c: C) {
    sizeUp(); const calm = api.look.calm, t = calm ? 1 : ease((s.age - 0.18) / 0.36), near = ZONES[zone % 7].near;
    seen = s.hoops.map((h, i) => { const x = r.hx(s, h), y = r.hy(s, h), o = from[i]; return o && t < 1 ? { x: o.x + (x - o.x) * t, y: o.y + (y - o.y) * t, z: o.z + (h.z - o.z) * t, r: o.r + (h.r - o.r) * t, a: 1 } : { x, y, z: h.z, r: h.r * (o || !from.length ? 1 : 0.4 + 0.6 * t), a: o || !from.length ? 1 : t }; });
    const flames = () => {
      if (s.fire <= 0) return; const [x, y] = s.ball ? at(s.ball.x, s.ball.y, s.ball.z) : [W / 2 + pull[0], at(0, r.START.y, 0)[1] + pull[1]], q = (s.ball ? size(s.ball.z) : size(0)) * r.R; glow(c, 2, x, y, q * 2.3, 0.95);
      c.globalCompositeOperation = "lighter"; for (const b of bits) if (b.flame) { const k = 1 - b.t / b.life; glow(c, b.g, b.x, b.y, b.size * 2 * (0.4 + 0.6 * k), k); } c.globalCompositeOperation = "source-over";
    };
    for (const b of s.old) shadow(c, b); if (s.ball) shadow(c, s.ball);
    const balls = [...s.old, ...(s.ball ? [s.ball] : [])], put = (b: r.Ball) => { if (b === s.ball) flames(); const [x, y] = at(b.x, b.y, b.z); c.globalAlpha = clamp((3.4 - b.t) * 2, 0, 1); ball(c, x, y, size(b.z) * r.R, b.spin, s.fire > 0 && b === s.ball); c.globalAlpha = 1; };
    /** 0 behind the board, 1 inside or under the rim, 2 in front of everything. */
    const layer = (b: r.Ball) => { const h = seen[0]; if (b.z > h.z + h.r + 0.1) return 0; return b.z > h.z - h.r * 1.1 && b.y < h.y + 0.04 ? 1 : b.in >= 0 && b.in < 9 ? 1 : 2; };
    for (const b of balls) if (layer(b) === 0) put(b);
    seen.forEach((h, i) => { pole(c, h, s.hoops[i]); copy(c, h, s.hoops[i], i, true); }); for (const b of balls) if (layer(b) === 1) put(b); seen.forEach((h, i) => copy(c, h, s.hoops[i], i, false));
    if (s.hoops[0].kind === 2) seen.forEach((h, i) => { const [x, y] = at(h.x, h.y - 0.62, h.z), w = r.PERKS[s.hoops[i].perk].split(" "), m = Math.ceil(w.length / 2); c.globalAlpha = h.a; label(c, w.slice(0, m).join(" "), x, y, 0.5); label(c, w.slice(m).join(" "), x, y + 0.58, 0.5); c.globalAlpha = 1; });

    if (s.ball && trail.length > 6 && !calm) { const hot = s.fire > 0; c.lineCap = "round"; for (let i = 6; i < trail.length; i += 6) { const k = i / trail.length; c.globalAlpha = k * (hot ? 0.5 : 0.25); c.strokeStyle = hot ? mix(ramps[2][1], ramps[4][2], k) : "#ffffff"; c.lineWidth = trail[i + 2] * 1.5 * k; c.beginPath(); c.moveTo(trail[i - 6], trail[i - 5]); c.lineTo(trail[i], trail[i + 1]); c.stroke(); } c.globalAlpha = 1; }
    if (s.ball && s.ball.z > 2.6 && layer(s.ball) === 2) put(s.ball);
    if (s.block) slab(c, s.block, near, t);
    for (const b of balls) if (layer(b) === 2 && (b !== s.ball || b.z <= 2.6)) put(b);
    if (s.wind) gusts(c, t);
    for (const q of rings) { c.globalAlpha = (1 - q.t) * 0.9; c.strokeStyle = ramps[q.g][2]; c.lineWidth = 0.16 * (1 - q.t); c.beginPath(); c.ellipse(q.x, q.y, q.size * (0.5 + q.t * 0.6), q.size * 0.4 * (0.5 + q.t * 0.6), 0, 0, 7); c.stroke(); } c.globalAlpha = 1;

    const [bx, by] = at(0, r.START.y, 0), q = size(0) * r.R;
    for (const b of bits) if (!b.flame) { c.globalAlpha = min(1, (1 - b.t / b.life) * 1.6); c.fillStyle = ramps[b.g][2]; const a = b.t * 9 + b.size * 60, u = cos(a) * b.size, v = sin(a) * b.size; c.beginPath(); c.moveTo(b.x + u * 1.6, b.y + v * 1.6); c.lineTo(b.x - v * 0.6, b.y + u * 0.6); c.lineTo(b.x - u, b.y - v); c.fill(); } c.globalAlpha = 1;
    if (!s.ball && !over) { c.globalAlpha = 0.4; c.fillStyle = "#000010"; c.beginPath(); c.ellipse(bx, by + q * 1.35, q * 0.9, q * 0.2, 0, 0, 7); c.fill(); c.globalAlpha = 1; flames(); ball(c, bx + pull[0], by + pull[1] + (1 - ease(grow)) * 2.5, q, 0.5, s.fire > 0); if (s.fire > 0) { c.strokeStyle = ramps[4][2]; c.lineWidth = 0.12; c.lineCap = "round"; c.beginPath(); c.arc(bx + pull[0], by + pull[1], q * 1.28, -PI / 2, -PI / 2 + 2 * PI * (s.fire / r.BURN)); c.stroke(); } }
    hud(c);
  }
  function slab(c: C, k: r.Block, g: number, t: number) {
    const x = r.blockX(s, k), z = k.z, p = (dx: number, dy: number) => at(x + dx * k.w, k.y + dy * k.h, z), q = ramps[g], f = (colour: string, ...v: [number, number][]) => { c.fillStyle = colour; c.beginPath(); for (const o of v) c.lineTo(...o); c.closePath(); c.fill(); }; c.globalAlpha = 0.86 * t;
    const a = p(-0.5, 0.5), b = p(0.5, 0.5), d = p(0.5, -0.36), e = p(0.1, -0.5), h = p(-0.5, -0.32), m = p(-0.12, 0.5), n = p(-0.08, -0.3); f(mix(q[1], q[2], 0.5), a, m, n, h); f(q[1], m, b, d, n); f(q[2], h, n, e); f(q[0], n, d, e); c.globalAlpha = t; c.strokeStyle = q[3]; c.lineWidth = 0.08; c.lineJoin = "round"; c.beginPath(); for (const o of [a, b, d, e, h]) c.lineTo(...o); c.closePath(); c.stroke(); const [cx, cy] = p(0, 0.5); c.strokeStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.moveTo(cx, cy); c.lineTo(W / 2 + (cx - W / 2) * 0.8, -3); c.stroke(); c.globalAlpha = 1;
  }
  function gusts(c: C, t: number) {
    const way = Math.sign(s.wind), n = abs(s.wind) > 1 ? 3 : abs(s.wind) > 0.65 ? 2 : 1; c.strokeStyle = "#ffffff"; c.lineCap = "round";
    if (!api.look.calm) for (let i = 0; i < 9; i++) { const u = ((clock * (0.35 + abs(s.wind) * 0.35) * (0.8 + (i % 3) * 0.2) + i * 0.37) % 1.2) - 0.1, x = (way > 0 ? u : 1 - u) * W, y = 4.6 + ((i * 2.3) % 8.4); c.globalAlpha = 0.4 * t * min(1, min(u, 1 - u) * 5 + 0.1); c.lineWidth = 0.05; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - way * 0.7, y + 0.12 * sin(clock * 3 + i), x - way * 1.5, y); c.stroke(); }
    c.globalAlpha = t; c.lineWidth = 0.17; for (let i = 0; i < n; i++) { const x = W / 2 + way * (i - (n - 1) / 2) * 0.55, y = 11.1; c.beginPath(); c.moveTo(x - way * 0.16, y - 0.3); c.lineTo(x + way * 0.16, y); c.lineTo(x - way * 0.16, y + 0.3); c.stroke(); } c.globalAlpha = 1;
  }
  function hud(c: C) {
    for (let i = 0; i < s.lives; i++) c.drawImage(art!.life, 0.35 + (i % 3) * 0.72, H - 1 - floor(i / 3) * 0.75, 0.68, 0.68);
    // How long the flick must be for this hoop, and how long the last one was.
    const x = W - 0.62, y0 = H - 0.6, y1 = H - 5.4, up = (l: number) => y0 + (y1 - y0) * clamp((log(l) - log(0.08)) / (log(0.8) - log(0.08)), 0, 1), want = r.lengthFor(r.needed(s.hoops[0].z)); c.lineCap = "round"; c.strokeStyle = "rgba(5,8,22,.55)"; c.lineWidth = 0.36; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); c.strokeStyle = ramps[6][2]; c.lineWidth = 0.2; c.lineCap = "butt"; c.beginPath(); c.moveTo(x, up(want / 1.28)); c.lineTo(x, up(want * 1.3)); c.stroke();
    if (clock - usedAt < 2.5 || s.ball) { const y = up(used); c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(x - 0.24, y); c.lineTo(x - 0.66, y - 0.22); c.lineTo(x - 0.66, y + 0.22); c.fill(); c.fillRect(x - 0.24, y - 0.05, 0.48, 0.1); }
    const text = over ? "" : tipTime > 0 && !wait ? tip : wait ? (s.thrown ? "Touch to carry on" : "Flick the ball at the hoop") : ""; if (text) label(c, text, W / 2, 13.1, 0.62);
    if (!s.thrown && !s.ball) { c.globalAlpha = 0.8; c.strokeStyle = "#ffffff"; c.lineWidth = 0.1; c.setLineDash([0.22, 0.2]); c.beginPath(); c.moveTo(W / 2, 12.3); c.lineTo(W / 2, 9.8); c.stroke(); c.setLineDash([]); c.beginPath(); c.moveTo(W / 2 - 0.28, 10.1); c.lineTo(W / 2, 9.7); c.lineTo(W / 2 + 0.28, 10.1); c.stroke(); c.globalAlpha = 1; }
  }

  // ---- the flick ------------------------------------------------------------------------------

  function toss(across: number, length: number) { used = length; usedAt = clock; r.launch(s, across, length); trail = []; pull = [0, 0]; api.tone("jump", s.fire > 0 ? 0.75 : 1, 0.8); if (s.fire > 0) api.tone("whoosh", 0.8); api.buzz(8); st.wake(); }
  const down = (e: PointerEvent) => { if (e.button > 0 || api.paused || over || finger >= 0) return; finger = e.pointerId; st.canvas.setPointerCapture(finger); points = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }]; if (wait) { wait = false; api.sound("select", 0.5); } st.wake(); };
  const move = (e: PointerEvent) => { if (e.pointerId !== finger) return; points.push({ x: e.clientX, y: e.clientY, t: e.timeStamp }); if (points.length > 60) points.shift(); const a = points[0]; pull = [clamp((e.clientX - a.x) / st.scale, -2, 2) * 0.35, clamp((e.clientY - a.y) / st.scale, -2.5, 1.2) * 0.35]; st.wake(); };
  const lift = (e: PointerEvent) => {
    if (e.pointerId !== finger) return; finger = -1; pull = [0, 0]; points.push({ x: e.clientX, y: e.clientY, t: e.timeStamp }); st.wake(); if (api.paused || over) return;
    // Back from the end to where the finger was a moment ago, or at least a few places.
    const end = points[points.length - 1]; let i = points.length - 1; while (i > 0 && (end.t - points[i - 1].t <= LAST || points.length - i < 4)) i--;
    const dx = end.x - points[i].x, dy = points[i].y - end.y, length = hypot(dx, dy) / api.height; points = []; if (dy < api.height * 0.03 || abs(dx) > dy * 2.2) return;
    const across = clamp(((dx / dy) * RISE) / METRE, -1.8, 1.8); if (s.ball) queued = { across, length, t: clock }; else toss(across, length);
  };
  for (const [e] of unders) { e.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity .9s"; } st.canvas.style.position = "relative"; api.host.prepend(unders[0][0], unders[1][0]);
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointermove", move); st.canvas.addEventListener("pointerup", lift); st.canvas.addEventListener("pointercancel", lift);

  function lose() {
    over = true; api.tone("lose"); api.buzz(30);
    timer = window.setTimeout(() => api.end({ won: false, title: "Out of lives", text: tip ? `${tip.replace(/:.*/, "")} on the last one.` : undefined, figures: [["Baskets", `${s.made}`], ["Best streak", `${s.best}`]], more: { label: "Two more lives", act: () => { r.rescue(s); from = []; over = false; wait = true; tipTime = 0; save(); api.sound("surge", 0.6); st.wake(); } } }), 650);
  }
  if (s.thrown) api.score(s.score);

  /** The flick a good player would make now, or null if it is better to wait. */
  function plan(ahead: number): Gesture | null {
    if (over || s.ball || api.paused || (s.thrown && s.age < 0.5)) return null; const [x, l] = r.ideal(s, 0, ahead); if (r.blocked(s, x, l, ahead)) return null;
    const len = l * api.height, a = Math.atan((x * METRE) / RISE), y = api.height * 0.86; return [[api.width / 2, y], [api.width / 2 + sin(a) * len, y - cos(a) * len]];
  }
  let act: Gesture | null = null, at2 = 0, rest = 0;
  return {
    destroy() { clearTimeout(timer); clearTimeout(hide); unders.forEach(([e]) => e.remove()); st.destroy(); }, resize: st.resize, relook() { backKey = ""; st.wake(); },
    pilot() { if (act) { if (at2 < act.length) return act[at2++]; act = null; rest = clock + 0.35; return null; } if (clock < rest) return null; if (wait && s.thrown && !over) { act = [[api.width / 2, api.height * 0.8]]; at2 = 0; return null; } act = plan(0.03); at2 = 0; return null; },
    demo: () => (wait && s.thrown && !over && !api.paused ? [[api.width / 2, api.height * 0.8]] : plan(0.06)),
  };
}

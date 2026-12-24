// Starhook: hold to hook onto a star ahead and swing, let go to fly. Rules are in rules.ts.
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type C, Prints, TAU, linear, radial, seeded, shape, star, words } from "../../arcade/paint";
import { mix, ramps } from "../../art";
import * as r from "./rules";

const W = 13, H = 21, BACK = 4;
/** Sky colours by zone, top and bottom, and the gem of its stars. */
const SKIES: [string, string, number][] = [["#231C78", "#B45CB0", 4], ["#0B3A6E", "#2FB0B4", 1], ["#4A1450", "#F0685A", 2], ["#0C2E4E", "#46B884", 7], ["#4A2420", "#EEA03C", 6]];

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let ready = true, over = false, held = false, timer = 0, cam = s.x, trail: [number, number][] = [], flash = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];
  const sky = new Map<string, HTMLCanvasElement>();
  const fresh = () => !s.score && !s.got;

  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 9 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      flash = Math.max(0, flash - dt * 2.5);
      if (ready || over) return;
      const ev: r.Event[] = []; r.step(s, dt, ev); handle(ev);
      cam += (s.x - cam) * Math.min(1, dt * 6);
      trail.push([s.x, s.y]); if (trail.length > 26) trail.shift();
      if (Math.floor(s.t * 2) !== Math.floor((s.t - dt) * 2)) api.score(s.score);
    },
    draw,
    sleep: () => (ready || over) && !bits.length && flash === 0,
    paused() { if (!over && !fresh()) { ready = true; held = false; api.save(s); } },
  });

  const host = (x: number, y: number) => st.toHost(x - cam + BACK, H - 1 - y);
  function burst(x: number, y: number, g: number, n: number) { for (let k = 0; k < n && bits.length < 120; k++) { const a = Math.random() * 6.3, v = 1.5 + Math.random() * 3; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1, life: 0.4 + Math.random() * 0.3, g }); } }
  function handle(ev: r.Event[]) {
    for (const e of ev) {
      if (e.type === "hook") { api.tone("jump", 1.3, 0.25); api.buzz(6); }
      else if (e.type === "let") { if (e.exact) { api.tone("whoosh", 1 + Math.min(1, e.chain * 0.12), 0.9); api.chime(Math.min(12, e.chain + 1)); if (e.chain >= 3) { const [x, y] = host(s.x, s.y); api.say(`Clean ×${e.chain}`, x, y - 40, 1); } } }
      else if (e.type === "flight") { const [x, y] = host(s.x, s.y); api.say(`Flight +${e.worth}`, x, y - 30, 4); api.tone("coin", 1.2); if (e.secs > 1.6) { api.reward(4, 1, x, y); st.slow(0.5, 120); } }
      else if (e.type === "gem") { burst(e.x, e.y, e.big ? 6 : 4, e.big ? 12 : 4); api.tone("coin", e.big ? 0.8 : 1.4 + Math.random() * 0.2, 0.6); if (e.big) { const [x, y] = host(e.x, e.y); api.reward(6, 1, x, y); api.burst(x, y, 6, 0.8); } }
      else if (e.type === "snap") { burst(e.x, e.y, 7, 10); api.tone("hit", 1.6); api.buzz(14); }
      else if (e.type === "zone") { flash = 1; const [x, y] = host(s.x, s.y + 2); api.say(["", "Deep sea sky", "Ember sky", "Aurora", "Dune sky"][e.n % 5] || `Sky ${e.n + 1}`, x, y, SKIES[e.n % 5][2]); api.sound("surge", 0.6); api.reward(SKIES[e.n % 5][2], 2, x, y); }
      else if (e.type === "bounce") { api.tone("bounce", 0.8); api.buzz(8); }
      else if (e.type === "lost") lose();
    }
  }
  function lose() {
    over = true; held = false; api.score(s.score); api.tone("lose"); api.buzz(30); st.shake(0.5); burst(s.x, 0.5, 3, 16);
    timer = window.setTimeout(() => api.end({ won: false, title: "Down in the thorns", figures: [["Score", `${s.score}`], ["Distance", `${Math.floor(s.far)} m`], ["Best chain", `${s.best}`]], more: { label: "Back on a line", act: () => { r.rescue(s); over = false; ready = true; trail = []; cam = s.x; api.save(s); st.wake(); } } }), 650);
  }

  const prints = new Prints(), LAND = 26;
  /** Sky, moon and clouds of a zone, over the whole screen. */
  function back(z: number, A: number, B: number) {
    const key = `${z} ${scenic()} ${st.scale} ${A} ${B}`; let e = sky.get(key); if (e) return e; if (sky.size > 3) sky.clear();
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))), [top, low, g] = SKIES[z % 5]; e = document.createElement("canvas"); e.width = (W + A * 2) * u; e.height = (H + B * 2) * u; const c = e.getContext("2d")!; c.scale(u, u); c.translate(A, B); const rnd = seeded(z * 31 + 7), WW = W + A * 2;
    c.fillStyle = linear(c, 0, -B, 0, H, [0, scenic() ? top + "00" : top], [0.14, top], [0.55, mix(top, low, 0.55)], [1, low]); c.fillRect(-A, -B, WW, H + B * 2);
    for (let i = 0; i < 70; i++) { c.globalAlpha = 0.35 + rnd() * 0.6; c.fillStyle = i % 4 ? "#fff" : ramps[g][3]; const q = 0.03 + rnd() * 0.05; c.beginPath(); c.arc(rnd() * WW - A, 1 + rnd() * H * 0.6, q, 0, 7); c.fill(); } c.globalAlpha = 1;
    // The moon, with a halo and soft bands of cloud across it.
    const mx = W * 0.72, my = 7, R = 2.1, pale = mix(ramps[g][3], "#FFF6DC", 0.6); c.fillStyle = radial(c, mx, my, R * 0.8, R * 3, [0, pale + "77"], [1, pale + "00"]); c.fillRect(mx - R * 3, my - R * 3, R * 6, R * 6); c.fillStyle = radial(c, mx - 0.6, my - 0.7, 0.2, R * 1.2, [0, "#FFFFFF"], [0.6, pale], [1, mix(pale, low, 0.45)]); c.beginPath(); c.arc(mx, my, R, 0, 7); c.fill(); c.fillStyle = mix(pale, low, 0.3) + "88"; for (const [x, y, q] of [[-0.7, 0.3, 0.42], [0.6, -0.6, 0.3], [0.5, 0.9, 0.36], [-0.3, -1.1, 0.2]]) { c.beginPath(); c.arc(mx + x, my + y, q, 0, 7); c.fill(); }
    for (let i = 0; i < 6 * (WW / W); i++) { const x = rnd() * WW - A, y = 5 + rnd() * 9, w = 1.6 + rnd() * 2.2; c.fillStyle = mix(low, "#ffffff", 0.4) + "3C"; c.beginPath(); for (const [a, b, q] of [[-0.6, 0.12, 0.2], [-0.15, -0.05, 0.3], [0.35, 0, 0.24], [0.7, 0.14, 0.15]]) { c.moveTo(x + (a + q) * w, y + b * w); c.ellipse(x + a * w, y + b * w, q * w, q * w * 0.62, 0, 0, TAU); } c.roundRect(x - w * 0.8, y + w * 0.06, w * 1.6, w * 0.15, w * 0.07); c.fill(); }
    sky.set(key, e); return e;
  }
  /** One turn of a layer of hills with trees on it: the end meets the beginning, so it can be laid again and again. */
  function hills(g: C, z: number, layer: number) {
    const [top, low, gem] = SKIES[z % 5], rnd = seeded(layer * 9 + z + 2), col = mix(mix(top, low, [0.72, 0.42, 0.14][layer]), "#0C0622", [0.12, 0.34, 0.5][layer]), base = [1.5, 2.2, 3.1][layer], ay = [1.1, 0.8, 0.5][layer], k = TAU / LAND, y = (x: number) => base - ay * (Math.sin(x * k * (2 + layer) + layer) + Math.sin(x * k * (5 + layer)) * 0.4); g.translate(-LAND / 2, -4);
    for (let i = 0, n = [26, 20, 15][layer]; i < n; i++) { const x = ((i + rnd() * 0.7) / n) * LAND, h = (0.7 + rnd() * 0.9) * [0.8, 1.15, 1.6][layer]; for (const X of [x, x - LAND, x + LAND]) { const Y = y(X) + 0.12; if (i % 5 === 2) { const q = ramps[[gem, 5, 0][i % 3]]; shape(g, [[X - h * 0.16, Y], [X - h * 0.2, Y - h * 0.6], [X, Y - h * 0.95], [X, Y]]); g.fillStyle = mix(q[2], col, 0.25 + (2 - layer) * 0.2); g.fill(); shape(g, [[X, Y], [X, Y - h * 0.95], [X + h * 0.2, Y - h * 0.55], [X + h * 0.16, Y]]); g.fillStyle = mix(q[0], col, 0.25 + (2 - layer) * 0.2); g.fill(); continue; } g.fillStyle = mix(col, "#0C0622", 0.25); g.fillRect(X - h * 0.045, Y - h * 0.4, h * 0.09, h * 0.45); for (let t = 0; t < 3; t++) { const w = h * (0.36 - t * 0.085), ty = Y - h * (0.2 + t * 0.27); shape(g, [[X - w, ty], [X, ty - h * 0.45], [X + w, ty]]); g.fillStyle = mix(col, "#0C0622", 0.18); g.fill(); shape(g, [[X - w, ty], [X, ty - h * 0.45], [X - w * 0.1, ty]]); g.fillStyle = mix(col, low, 0.42); g.fill(); } } }
    g.fillStyle = linear(g, 0, base - 1, 0, 8, [0, mix(col, low, 0.3)], [0.5, col], [1, mix(col, "#0C0622", 0.4)]); g.beginPath(); g.moveTo(-0.1, 8); for (let x = -0.1; x <= LAND + 0.1; x += 0.2) g.lineTo(x, y(x)); g.lineTo(LAND + 0.1, 8); g.fill(); g.strokeStyle = mix(low, "#ffffff", 0.35) + "88"; g.lineWidth = 0.06; g.beginPath(); for (let x = -0.1; x <= LAND + 0.1; x += 0.2) g.lineTo(x, y(x)); g.stroke();
  }
  /** Three units of ground: a tangle of briars, or soft moss with flowers at the start. */
  function floor(g: C, safe: boolean) {
    g.translate(-1.5, -1.5); g.fillStyle = linear(g, 0, 1, 0, 3, safe ? [0, "#3FAE6A"] : [0, "#5A1B4E"], safe ? [1, "#0E3A3A"] : [1, "#1C0626"]); g.fillRect(-0.1, 1, 3.2, 2);
    if (safe) { for (let x = -0.15; x < 3.1; x += 0.15) { g.fillStyle = Math.round(x / 0.15) % 2 ? "#7BE08A" : "#4CC274"; shape(g, [[x, 1.05], [x + 0.07, 0.72], [x + 0.15, 1.05]]); g.fill(); } for (const [x, col] of [[0.5, "#FFD3E6"], [1.6, "#FFE27A"], [2.5, "#C8E4FF"]] as const) { g.strokeStyle = "#2E8E50"; g.lineWidth = 0.05; g.beginPath(); g.moveTo(x, 1); g.lineTo(x, 0.55); g.stroke(); g.fillStyle = col; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos((k / 5) * TAU) * 0.1, 0.5 + Math.sin((k / 5) * TAU) * 0.1, 0.075, 0, 7); g.fill(); } g.fillStyle = "#F0902A"; g.beginPath(); g.arc(x, 0.5, 0.06, 0, 7); g.fill(); } return; }
    g.lineCap = "round"; for (const [dy, w, col, hi] of [[0.24, 0.26, "#3A0F38", "#7A2A60"], [0, 0.2, "#7E2458", "#D85A8E"]] as const) { const y = (x: number) => 1.02 + dy - Math.abs(Math.sin((x / 3) * TAU + (dy ? 1.2 : 0))) * 0.34; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let x = -0.2; x <= 3.2; x += 0.1) g.lineTo(x, y(x)); g.stroke(); g.strokeStyle = hi; g.lineWidth = w * 0.3; g.beginPath(); for (let x = -0.2; x <= 3.2; x += 0.1) g.lineTo(x, y(x) - w * 0.22); g.stroke(); for (let k = 0; k < 8; k++) { const x = (k + 0.5) * 0.375, Y = y(x) - w * 0.3, h = 0.34 + (k % 3) * 0.1, t = (k % 2 ? 0.1 : -0.08); shape(g, [[x - 0.09, Y], [x + t, Y - h], [x + 0.09, Y]]); g.fillStyle = dy ? "#8E2F5E" : "#FF5A78"; g.fill(); shape(g, [[x - 0.09, Y], [x + t, Y - h], [x - 0.02, Y]]); g.fillStyle = dy ? "#B8527C" : "#FFC0C8"; g.fill(); } }
  }
  /** The moon hare: long ears, a scarf and a round tail, facing right. */
  function hare(g: C) {
    g.scale(0.78, 0.78); g.lineJoin = g.lineCap = "round"; const fur = linear(g, -0.4, -0.7, 0.4, 0.7, [0, "#FFFFFF"], [0.6, "#EFE6FA"], [1, "#B3A0D6"]), ink = "#3A2A66", blob = (x: number, y: number, a: number, b: number, t: number, col: string | CanvasGradient = fur) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); }, all = (d: number, col?: string) => { blob(-0.62, 0.2, 0.17 + d, 0.17 + d, 0, col); blob(-0.12, 0.2, 0.48 + d, 0.36 + d, -0.15, col); blob(-0.34, 0.5, 0.25 + d, 0.11 + d, 0.3, col); blob(0.26, 0.48, 0.2 + d, 0.09 + d, 0.2, col); blob(0.02, -0.72, 0.12 + d, 0.42 + d, -0.42, col); blob(0.26, -0.76, 0.12 + d, 0.42 + d, -0.12, col); blob(0.32, -0.16, 0.36 + d, 0.32 + d, 0, col); };
    all(0.055, ink); all(0); blob(0.26, -0.76, 0.055, 0.29, -0.12, "#FF9FBE"); blob(0.02, -0.72, 0.05, 0.27, -0.42, "#E58AB0"); g.fillStyle = "#E83F5B"; g.beginPath(); g.moveTo(-0.04, 0.02); g.quadraticCurveTo(0.28, 0.26, 0.58, 0.08); g.lineTo(0.6, 0.2); g.quadraticCurveTo(0.28, 0.42, -0.08, 0.16); g.fill(); g.beginPath(); g.moveTo(-0.02, 0.08); g.quadraticCurveTo(-0.5, -0.12, -0.86, 0.02); g.lineTo(-0.78, 0.2); g.quadraticCurveTo(-0.4, 0.08, -0.04, 0.2); g.fill(); g.fillStyle = "#FFC23C"; g.beginPath(); g.moveTo(-0.72, -0.02); g.lineTo(-0.86, 0.02); g.lineTo(-0.78, 0.2); g.lineTo(-0.66, 0.15); g.fill();
    blob(0.44, -0.2, 0.075, 0.1, 0, "#2A1C4C"); blob(0.465, -0.235, 0.028, 0.034, 0, "#fff"); blob(0.34, -0.04, 0.08, 0.05, 0, "rgba(255,120,160,.55)"); blob(0.665, -0.13, 0.05, 0.036, 0, "#FF6F9A"); g.strokeStyle = ink; g.lineWidth = 0.03; g.beginPath(); g.moveTo(0.64, -0.08); g.quadraticCurveTo(0.58, 0, 0.52, -0.03); g.stroke();
  }
  /** What the hare hooks on to: a cut gold star on a ring of light. */
  function hook(g: C, col: string[]) { g.lineJoin = "round"; star(g, 0, 0.05, 0.58, 0.52); g.fillStyle = g.strokeStyle = mix(col[0], "#12062E", 0.45); g.lineWidth = 0.12; g.fill(); g.stroke(); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU - Math.PI / 2, tip: [number, number] = [Math.cos(a) * 0.58, Math.sin(a) * 0.58], at = (d: number): [number, number] => [Math.cos(a + d) * 0.3, Math.sin(a + d) * 0.3]; shape(g, [[0, 0], at(-Math.PI / 5), tip]); g.fillStyle = Math.cos(a) < 0.4 ? col[3] : col[2]; g.fill(); shape(g, [[0, 0], tip, at(Math.PI / 5)]); g.fillStyle = Math.sin(a) > 0 ? col[0] : col[1]; g.fill(); } }
  function draw(c: CanvasRenderingContext2D) {
    const z = r.zoneOf(s.x), X = (x: number) => x - cam + BACK, Y = (y: number) => H - 1 - y, A = Math.ceil(st.left / st.scale), B = Math.ceil(st.top / st.scale); prints.at(st.scale * Math.min(devicePixelRatio || 1, 2)); c.drawImage(back(z, A, B), -A, -B, W + A * 2, H + B * 2);
    // Three layers of hills, slower the further off they are, then the ground.
    for (const [layer, k, y] of [[0, 0.1, H - 5.4], [1, 0.22, H - 3.6], [2, 0.42, H - 1.9]] as const) { const e = prints.get(`hills${z % 5} ${layer}`, LAND, 8, (g) => hills(g, z, layer)), off = (((cam * k) % LAND) + LAND) % LAND; for (let x = -off - LAND * Math.ceil(A / LAND); x < W + A; x += LAND) if (x > -A - LAND) c.drawImage(e, x, y - 2, LAND + 0.03, 8); }
    if (B > 0) { c.fillStyle = "#1C0626"; c.fillRect(-A, H + 0.4, W + A * 2, B + 1); }
    for (let x = Math.floor((cam - BACK - A) / 3) * 3; x < cam - BACK + W + A; x += 3) { const safe = x + 1.5 < r.SAFE_TO; prints.put(c, safe ? "moss" : "briar", X(x) + 1.5, Y(0) + 0.5, 3.1, 3, (g) => floor(g, safe)); }
    if (flash) { c.fillStyle = `rgba(255,255,255,${flash * 0.25})`; c.fillRect(-A, -B, W + A * 2, H + B * 2); }
    const aim = !over && s.hook < 0 ? r.target(s) : -1;
    s.hooks.forEach((h, i) => {
      if (h.gone) return; const hx = X(r.hookX(h, s.t)), hy = Y(r.hookY(h, s.t)); if (hx < -1 - A || hx > W + A + 1) return;
      const g = h.kind === 1 ? 4 : h.kind === 2 ? 7 : h.kind === 3 ? 5 : SKIES[z % 5][2], big = i === aim ? 1.12 + 0.08 * Math.sin(s.t * 10) : 1;
      prints.glow(c, ramps[g][2], hx, hy, 1.35); if (i === aim) { c.beginPath(); c.arc(hx, hy, 0.92, 0, 7); c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 0.08; c.setLineDash([0.3, 0.2]); c.lineDashOffset = -s.t; c.stroke(); c.setLineDash([]); }
      prints.put(c, `hook${g}`, hx, hy, 1.6, 1.6, (e) => hook(e, ramps[g]), Math.sin(s.t * 1.4 + i) * 0.3, big);
      if (h.kind === 2) { c.strokeStyle = "#fff"; c.lineWidth = 0.09; c.beginPath(); c.arc(hx, hy, 0.75, 0, 7 * Math.max(0.05, 1 - h.held / 1.1)); c.stroke(); }
    });
    for (const g of s.gems) { const gx = X(g.x), k = g.big ? 6 : 4; if (gx > -1 - A && gx < W + A + 1) { prints.glow(c, ramps[k][2], gx, Y(g.y), g.big ? 0.95 : 0.55); prints.gem(c, k, gx, Y(g.y), g.big ? 0.52 : 0.31); } }
    if (trail.length > 2) for (let i = 0; i < trail.length - 1; i += 2) { const [x, y] = trail[i]; c.globalAlpha = (i / trail.length) * 0.55; prints.glow(c, "#FFE9C8", X(x), Y(y), 0.2 + (i / trail.length) * 0.35); } c.globalAlpha = 1;
    if (s.hook >= 0) { const h = s.hooks[s.hook], x1 = X(s.x), y1 = Y(s.y), x2 = X(r.hookX(h, s.t)), y2 = Y(r.hookY(h, s.t)); c.lineCap = "round"; for (const [w, col] of [[0.34, "rgba(255,226,140,.22)"], [0.15, "#D98A1C"], [0.08, "#FFF2B8"]] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); } }
    if (!over) prints.put(c, "hare", X(s.x), Y(s.y), 2.2, 2.4, hare, s.hook >= 0 ? Math.atan2(s.vx, -s.vy) * 0.6 : Math.atan2(-s.vy, s.vx) * 0.5);
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 3); prints.glow(c, ramps[b.g][2], X(b.x), Y(b.y), 0.28); } c.globalAlpha = 1;
    const edge = "rgba(22,6,52,.8)"; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.font = "700 1.4px Figtree"; words(c, `${s.score}`, W / 2, 2, "#fff", edge, 0.36);
    if (r.times(s) > 1) { c.font = "700 0.8px Figtree"; words(c, `×${r.times(s)}`, W / 2, 3.1, ramps[1][3], edge, 0.26); }
    if (ready && !over) { c.font = "700 0.7px Figtree"; words(c, fresh() ? "Hold to hook a star, let go to fly" : "Hold to carry on", W / 2, H * 0.62, "#fff", edge, 0.24); if (fresh()) { c.font = "700 0.56px Figtree"; words(c, "Let go on the way up to fly far", W / 2, H * 0.62 + 1, "#FFE27A", edge, 0.22); } }
  }
  const down = (e: PointerEvent) => { if (over || api.paused || e.button > 0) return; st.canvas.setPointerCapture?.(e.pointerId); held = true; if (ready) { ready = false; api.tone("whoosh"); } const ev: r.Event[] = []; r.press(s, true, ev); handle(ev); st.wake(); };
  const up = () => { if (!held) return; held = false; if (over || ready) return; const ev: r.Event[] = []; r.press(s, false, ev); handle(ev); api.save(s); };
  // A held finger catches the next star by itself once it comes in reach.
  const keepHold = window.setInterval(() => { if (held && !over && !ready && s.hook < 0 && r.target(s) >= 0) { const ev: r.Event[] = []; r.press(s, true, ev); handle(ev); } }, 30);
  const key = (e: KeyboardEvent) => { if (e.key !== " " || (e.target as Element).closest?.("button")) return; e.preventDefault(); if (e.type === "keydown" && !e.repeat) down(new PointerEvent("pointerdown")); else if (e.type === "keyup") up(); };
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", up); addEventListener("keydown", key); addEventListener("keyup", key);
  if (s.score) api.score(s.score);

  const spot = (): [number, number] => [api.width / 2, api.height * 0.6];
  return {
    destroy() { clearTimeout(timer); clearInterval(keepHold); removeEventListener("keydown", key); removeEventListener("keyup", key); st.destroy(); }, resize() { sky.clear(); prints.clear(); st.resize(); }, relook() { sky.clear(); st.wake(); },
    pilot: () => (over ? null : ready || r.want(s) ? spot() : null),
    demo(): Gesture | null { return over ? null : ready ? [spot()] : null; },
  };
}

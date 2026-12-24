// Snakes and Ladders for two to four players on one phone, or against the computer.
import { frameNow } from "../../arcade/clock";
import { runKey, runOf } from "../../arcade/arcade";
import { Dice3D } from "../../arcade/dice3d";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import { slab } from "../../arcade/solid";
import { type C, Prints, linear, radial, wood, words } from "../../arcade/paint";
import * as r from "./rules";

interface Saved { seed: number; first: number; moves: number[] }
const GEM = [0, 2, 1, 4], NAME = ["Sapphire", "Ruby", "Emerald", "Citrine"];
const PIPS: number[][][] = [[], [[1, 1]], [[0, 0], [2, 2]], [[0, 0], [1, 1], [2, 2]], [[0, 0], [2, 0], [0, 2], [2, 2]], [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]];

export function start(api: Api): Handle {
  const v = api.variant, P = v === "friend" ? 2 : v === "party" ? 4 : v === "three" ? 3 : 4, people = v === "friend" ? 2 : v === "party" ? 4 : 1;
  const human = (p: number) => p < people, versus = people === 1, who = (p: number) => (versus ? (p ? NAME[p] : "You") : NAME[p]);
  const fresh = (): Saved => ({ seed: Math.floor(api.random() * 2 ** 31), first: runOf(runKey("ladders", v)).plays % P, moves: [] });
  const kept = api.saved as Saved | undefined;
  let k: Saved = kept && Number.isInteger(kept.seed) && Number.isInteger(kept.first) && kept.first >= 0 && kept.first < P ? kept : fresh();
  let B = r.board(k.seed), s = r.replay(B, P, k.seed, k.first, k.moves); if (!s || r.winner(s) >= 0) { k = fresh(); B = r.board(k.seed); s = r.replay(B, P, k.seed, k.first, k.moves)!; }
  let st: r.State = s, over = false, thinking = 0, timer = 0, loaded = true, frame = 0, last = 0, t = 0, spin = 0, rolls = 0;
  let hop: { p: number; path: number[]; k: number } | null = null;
  const shown = st.pos.slice();

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const d3 = Dice3D.make(api.host);
  let W = 360, H = 600, dpr = 1, u = 34, ox = 0, oy = 0, panelY = 500, midX = 180, flat = false, base: HTMLCanvasElement | null = null;
  const prints = new Prints();
  function layout() { queueMicrotask(() => d3?.resize(api.width, api.height)); W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; base = null; flat = W > H * 1.25; u = flat ? Math.min((H - 28) / 10, (W - 330) / 10, 70) : Math.min((W - 26) / 10, (H - 172) / 10, 64); ox = flat ? (W - u * 10 - 310) / 2 : (W - u * 10) / 2; oy = flat ? (H - u * 10) / 2 : Math.max(14, (H - 158 - u * 10) / 2 + 6); panelY = flat ? H / 2 - 62 : oy + u * 10 + 34; midX = flat ? ox + u * 10 + 170 : W / 2; wake(); }
  /** Centre of square n (1-100), rows going back and forth from the bottom. */
  function at(n: number): [number, number] { if (n <= 0) return [ox - u * 0.2, oy + u * 10 - u * 0.5]; const i = n - 1, row = Math.floor(i / 10), col = row % 2 ? 9 - (i % 10) : i % 10; return [ox + (col + 0.5) * u, oy + (9 - row + 0.5) * u]; }
  const mine = () => !over && !thinking && !timer && !hop && human(st.turn) && r.winner(st) < 0;
  function buttons(): { label: string; m: number; x: number; w: number }[] {
    if (!mine()) return [];
    if (!st.roll) return [{ label: "Roll", m: r.ROLL, x: midX - 80, w: 160 }];
    if (r.legal(st, r.AGAIN)) return [{ label: `Move ${st.roll}`, m: r.KEEP, x: midX - 148, w: 142 }, { label: `Roll again (${st.tokens[st.turn]})`, m: r.AGAIN, x: midX + 6, w: 142 }];
    return [];
  }
  const snakePath = (a: number, b: number, f: number): [number, number] => { const [x1, y1] = at(a), [x2, y2] = at(b), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), waves = Math.max(2, Math.round(len / (u * 2.4))), w = Math.sin(f * Math.PI * waves) * u * 0.34 * Math.min(1, f * 6, (1 - f) * 3); return [x1 + dx * f - (dy / len) * w, y1 + dy * f + (dx / len) * w]; };
  function ladder(g: C, a: number, b: number) {
    const [x1, y1] = at(a), [x2, y2] = at(b), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), half = u * 0.25, w = u * 0.13; g.save(); g.translate(x1, y1); g.rotate(Math.atan2(dy, dx)); g.lineCap = "round";
    const L = len + u * 0.18, x0 = -u * 0.14, n = Math.max(2, Math.round(len / (u * 0.42)));
    const parts = (ox2: number, oy2: number, rail: string | CanvasGradient, rung: string, shine: boolean) => { g.save(); g.translate(ox2, oy2); for (let q = 0; q < n; q++) { const x = ((q + 0.5) / n) * len; g.strokeStyle = rung; g.lineWidth = w * 0.9; g.beginPath(); g.moveTo(x, -half); g.lineTo(x, half); g.stroke(); if (shine) { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = w * 0.22; g.beginPath(); g.moveTo(x - w * 0.2, -half); g.lineTo(x - w * 0.2, half); g.stroke(); } } for (const s2 of [-1, 1]) { g.strokeStyle = rail; g.lineWidth = w * 1.25; g.beginPath(); g.moveTo(x0, s2 * half); g.lineTo(L, s2 * half); g.stroke(); if (shine) { g.strokeStyle = "rgba(255,246,220,.75)"; g.lineWidth = w * 0.28; g.beginPath(); g.moveTo(x0, s2 * half - w * 0.25); g.lineTo(L, s2 * half - w * 0.25); g.stroke(); } } g.restore(); };
    const s1 = Math.sin(Math.atan2(dy, dx)), c1 = Math.cos(Math.atan2(dy, dx)), sh = u * 0.09; parts(sh * (c1 * 0.6 + s1), sh * (c1 - s1 * 0.6), "rgba(40,20,60,.28)", "rgba(40,20,60,.28)", false); g.lineCap = "round"; parts(0, 0, "#3A2440", "#3A2440", false); const [rail, rung] = [["#2F7FD6", "#8CC4FF"], ["#D9482E", "#FFB08A"], ["#E39A1E", "#FFDC7A"], ["#2E9E58", "#9BE3A8"]][(a + b) % 4]; parts(0, -w * 0.12, rail, rung, true); g.restore();
  }
  function snake(g: C, a: number, b: number) {
    const [x1, y1] = at(a), [x2, y2] = at(b), q = ramps[[1, 5, 2, 3][(a + b) % 4]], steps = Math.round(Math.hypot(x2 - x1, y2 - y1) / u * 9), R = u * 0.2, wide = (f: number) => R * (f < 0.12 ? 0.75 + f * 2 : f > 0.55 ? Math.max(0.16, 1 - ((f - 0.55) / 0.45) * 0.84) : 1);
    const run = (ox2: number, oy2: number, k: number, col: (i: number) => string) => { for (let i = steps; i >= 0; i--) { const [x, y] = snakePath(a, b, i / steps); g.fillStyle = col(i); g.beginPath(); g.arc(x + ox2, y + oy2, wide(i / steps) * k, 0, 7); g.fill(); } };
    run(u * 0.07, u * 0.12, 1, () => "rgba(40,20,60,.09)"); run(0, 0, 1.18, () => mix(q[0], "#000000", 0.2)); run(0, 0, 1, () => q[1]); run(-R * 0.12, -R * 0.2, 0.62, (i) => (i % 8 < 4 ? q[2] : mix(q[1], q[2], 0.45))); for (let i = 5; i < steps * 0.8; i += 8) { const [x, y] = snakePath(a, b, i / steps); g.fillStyle = "#FFE27A"; g.beginPath(); g.arc(x, y, wide(i / steps) * 0.4, 0, 7); g.fill(); }
    // The head: tongue, cheeks, big eyes.
    const [hx, hy] = snakePath(a, b, 0), [nx, ny] = snakePath(a, b, 0.06), t = Math.atan2(hy - ny, hx - nx), H2 = u * 0.27; g.save(); g.translate(hx, hy); g.rotate(t); if (Math.cos(t) < 0) g.scale(1, -1); g.strokeStyle = "#E0213F"; g.lineWidth = u * 0.05; g.lineCap = "round"; g.beginPath(); g.moveTo(H2 * 0.8, H2 * 0.12); g.lineTo(H2 * 1.55, H2 * 0.12); g.lineTo(H2 * 1.8, -H2 * 0.08); g.moveTo(H2 * 1.55, H2 * 0.12); g.lineTo(H2 * 1.8, H2 * 0.34); g.stroke();
    g.fillStyle = mix(q[0], "#000000", 0.2); g.beginPath(); g.ellipse(0, 0, H2 * 1.24, H2 * 1.02, 0, 0, 7); g.fill(); g.fillStyle = radial(g, -H2 * 0.2, -H2 * 0.4, 0, H2 * 1.4, [0, q[2]], [0.6, q[1]], [1, q[0]]); g.beginPath(); g.ellipse(0, 0, H2 * 1.12, H2 * 0.9, 0, 0, 7); g.fill(); for (const e of [-1, 1]) { g.fillStyle = "#fff"; g.beginPath(); g.arc(H2 * 0.26, e * H2 * 0.44 - H2 * 0.12, H2 * 0.34, 0, 7); g.fill(); g.fillStyle = "#1A1230"; g.beginPath(); g.arc(H2 * 0.38, e * H2 * 0.44 - H2 * 0.12, H2 * 0.18, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(H2 * 0.32, e * H2 * 0.44 - H2 * 0.2, H2 * 0.07, 0, 7); g.fill(); } g.restore();
  }
  /** The board: bright enamel squares in a painted wooden frame, with its ladders and snakes. Painted once per size. */
  function board() {
    if (base) return base; base = document.createElement("canvas"); base.width = W * dpr; base.height = H * dpr; const g = base.getContext("2d")!, n = u * 10, m = 11; g.scale(dpr, dpr); g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = "rgba(10,30,70,.5)"; g.shadowBlur = 16 * dpr; g.shadowOffsetY = 6 * dpr; g.fillStyle = "#8A3A14"; g.beginPath(); g.roundRect(ox - m, oy - m + 5, n + m * 2, n + m * 2, 14); g.fill(); g.shadowColor = "transparent"; g.save(); g.beginPath(); g.roundRect(ox - m, oy - m, n + m * 2, n + m * 2, 14); g.clip(); wood(g, ox - m, oy - m, n + m * 2, n + m * 2, "#E58A32", 1.2, 6); g.fillStyle = linear(g, ox, oy, ox + n * 0.5, oy + n, [0, "rgba(255,240,200,.45)"], [0.4, "rgba(255,240,200,0)"], [1, "rgba(90,20,0,.3)"]); g.fillRect(ox - m, oy - m, n + m * 2, n + m * 2); g.restore();
    const tint = ["#FFF4D2", "#FFD98A", "#BDEBC2", "#A9DCF5", "#FFC3CB"];
    for (let k = 1; k <= 100; k++) {
      const [x, y] = at(k), end = k === 100, col = end ? "#FFD23F" : k === 1 ? "#7FDB8A" : tint[(k * 3 + Math.floor((k - 1) / 10) * 2) % 5], z = u - 1.4; g.fillStyle = mix(col, "#5A3A20", 0.35); g.beginPath(); g.roundRect(x - z / 2, y - z / 2, z, z, u * 0.09); g.fill(); g.fillStyle = linear(g, 0, y - z / 2, 0, y + z / 2, [0, mix(col, "#ffffff", 0.4)], [0.25, col], [1, mix(col, "#8A5A30", 0.1)]); g.beginPath(); g.roundRect(x - z / 2, y - z / 2, z, z - u * 0.05, u * 0.09); g.fill();
      if (end) { g.fillStyle = "#C2362B"; g.fillRect(x + u * 0.02, y - u * 0.22, u * 0.05, u * 0.6); g.beginPath(); g.moveTo(x + u * 0.07, y - u * 0.22); g.lineTo(x + u * 0.42, y - u * 0.07); g.lineTo(x + u * 0.07, y + u * 0.08); g.fill(); }
      g.fillStyle = "#4A3424"; g.font = `700 ${Math.max(8, u * 0.27)}px Figtree`; g.textAlign = "left"; g.fillText(`${k}`, x - u * 0.43, y - u * 0.27); g.textAlign = "center";
      if (B.gems.includes(k)) { g.fillStyle = "#fff"; g.beginPath(); g.arc(x + u * 0.12, y + u * 0.14, u * 0.28, 0, 7); g.fill(); g.fillStyle = "#F0B32E"; g.beginPath(); g.arc(x + u * 0.12, y + u * 0.14, u * 0.25, 0, 7); g.fill(); drawGem(g, 5, x + u * 0.12, y + u * 0.15, u * 0.2); }
    }
    // The players' panel hangs under the board, or beside it.
    const pw = Math.min(W - 6, flat ? 316 : 476), px = midX - pw / 2, py = panelY - 23; g.shadowColor = "rgba(10,30,70,.5)"; g.shadowBlur = 14 * dpr; g.shadowOffsetY = 5 * dpr; g.fillStyle = "#8A3A14"; g.beginPath(); g.roundRect(px, py + 4, pw, 144, 14); g.fill(); g.shadowColor = "transparent"; g.save(); g.beginPath(); g.roundRect(px, py, pw, 144, 14); g.clip(); wood(g, px, py, pw, 144, "#E58A32", 1.2, 9); g.restore(); g.fillStyle = linear(g, 0, py, 0, py + 144, [0, "#FFF6DC"], [1, "#F4DDA8"]); g.beginPath(); g.roundRect(px + 7, py + 7, pw - 14, 130, 9); g.fill(); g.strokeStyle = "rgba(110,60,20,.45)"; g.lineWidth = 1.5; g.stroke();
    for (const [a, b] of B.links) if (b > a) ladder(g, a, b); for (const [a, b] of B.links) if (b < a) snake(g, a, b); return base;
  }
  /** A turned wooden pawn with the player's gem for a head. */
  function pawn(p: number, x: number, y: number, k: number) {
    const q = ramps[GEM[p]], w = u * 1.1, h = u * 1.4; prints.put(c, `pawn${p}`, x, y - u * 0.36 * k, w, h, (g) => { g.translate(0, u * 0.42); g.fillStyle = "rgba(40,20,60,.35)"; g.beginPath(); g.ellipse(u * 0.05, u * 0.06, u * 0.32, u * 0.12, 0, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = u * 0.09; g.lineJoin = "round"; const body = () => { g.beginPath(); g.moveTo(-u * 0.27, 0); g.bezierCurveTo(-u * 0.27, -u * 0.14, -u * 0.1, -u * 0.16, -u * 0.09, -u * 0.44); g.lineTo(u * 0.09, -u * 0.44); g.bezierCurveTo(u * 0.1, -u * 0.16, u * 0.27, -u * 0.14, u * 0.27, 0); g.quadraticCurveTo(0, u * 0.12, -u * 0.27, 0); }; body(); g.stroke(); g.beginPath(); g.arc(0, -u * 0.55, u * 0.26, 0, 7); g.stroke(); body(); g.fillStyle = linear(g, -u * 0.27, 0, u * 0.27, 0, [0, q[2]], [0.45, q[1]], [1, q[0]]); g.fill(); g.fillStyle = q[0]; g.beginPath(); g.arc(0, -u * 0.55, u * 0.26, 0, 7); g.fill(); drawGem(g, GEM[p], 0, -u * 0.55, u * 0.26); }, 0, k);
  }
  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); prints.at(dpr); c.drawImage(board(), 0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    // Players: several on one square sit side by side. Whoever moves is drawn last, on top.
    for (const p of [...Array(P).keys()].sort((a, b) => +(st.turn === a) - +(st.turn === b))) {
      let [x, y] = at(shown[p]); let lift = 0; if (shown[p] <= 0) x = ox + u * 0.2;
      if (hop && hop.p === p) { const i = Math.min(hop.path.length - 1, Math.floor(hop.k)), f = hop.k - i, a = at(i ? hop.path[i - 1] : shown[p]), b = at(hop.path[i]); x = a[0] + (b[0] - a[0]) * Math.min(1, f); y = a[1] + (b[1] - a[1]) * Math.min(1, f); lift = Math.sin(Math.min(1, f) * Math.PI) * u * 0.3; }
      const same = [...Array(P).keys()].filter((q) => shown[q] === shown[p] && !(hop && hop.p === q)), idx = same.indexOf(p), off = same.length > 1 && idx >= 0 ? (idx - (same.length - 1) / 2) * u * 0.27 : 0;
      pawn(p, x + off, y - lift + u * 0.24, st.turn === p && !over ? 1.12 : 0.95);
    }
    // Who's playing, tokens, the die and buttons, on their own painted board.
    const py = panelY, pw = Math.min(W - 12, flat ? 310 : 470), gap = Math.min(112, (pw - 14) / P);
    for (let p = 0; p < P; p++) { const x = midX + (p - (P - 1) / 2) * gap, on = st.turn === p && !over; if (on) { c.fillStyle = "#FFD23F"; c.beginPath(); c.roundRect(x - gap / 2 + 2, py - 13, gap - 4, 27, 9); c.fill(); } c.font = "700 14px Figtree"; c.fillStyle = on ? "#3A2400" : ["#1F56B0", "#A81F3C", "#0E6E49", "#9A5C00"][p]; c.fillText(who(p), x + (st.tokens[p] ? -8 : 0), py + 1, gap - 12); if (st.tokens[p]) { prints.gem(c, 5, x + gap / 2 - 12, py - 3, 7); c.font = "700 10px Figtree"; c.fillText(`${st.tokens[p]}`, x + gap / 2 - 12, py + 9); } }
    const ds = 38, dx2 = midX, dy2 = py + 44, face = spin > 0 ? 1 + Math.floor(t * 20) % 6 : st.roll;
    d3?.show([{ x: dx2, y: dy2, size: ds * 0.9, value: st.roll || 1, hidden: !st.roll }], rolls, [dx2 - 60, dy2 - 50], api.look.calm, 0.4);
    if (face && !d3) { c.fillStyle = "#FBF6EA"; c.beginPath(); c.roundRect(dx2 - ds / 2, dy2 - ds / 2, ds, ds, 7); c.fill(); c.fillStyle = "#23304F"; for (const [px2, py2] of PIPS[face]) { c.beginPath(); c.arc(dx2 - ds / 2 + ds * (0.25 + px2 * 0.25), dy2 - ds / 2 + ds * (0.25 + py2 * 0.25), ds * 0.08, 0, 7); c.fill(); } }
    for (const b of buttons()) { const y = buttonY(b.m); slab(c, b.x, y, b.w, 42, 13, b.m === r.AGAIN ? "#E2568A" : "#F59A1E", 1); c.font = "700 19px Figtree"; words(c, b.label, b.x + b.w / 2, y + 21, "#fff", "rgba(90,30,0,.65)", 3.5); }
    if (thinking) { c.font = "700 15px Figtree"; c.fillStyle = "#4A3424"; c.fillText(`${who(st.turn)} is rolling…`, midX, dy2 + 48); }
  }
  /** Top of a button: Roll stands in the middle of the panel, the choice after a roll sits under the die. */
  const buttonY = (m: number) => (m === r.ROLL ? panelY + 40 : panelY + 72);
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; t += dt; spin = Math.max(0, spin - dt);
    if (hop) { const before = Math.floor(hop.k); hop.k += dt * (human(hop.p) ? 7 : 11); if (Math.floor(hop.k) > before && Math.floor(hop.k) < hop.path.length) api.tone("click", 1.4, 0.15); if (hop.k >= hop.path.length) { shown[hop.p] = hop.path[hop.path.length - 1]; hop = null; next(); } }
    draw(); if ((hop || spin > 0) && !frame) frame = requestAnimationFrame(tick);
  }
  function act(m: number) {
    if (!r.legal(st, m)) return;
    const before = st, p = st.turn; st = r.play(B, st, m); k.moves.push(m); api.save(k);
    if (m === r.ROLL || m === r.AGAIN) { spin = 0.45; rolls++; api.tone("pluck", 0.7 + Math.random() * 0.2, 0.4); timer = window.setTimeout(() => { timer = 0; next(); }, human(p) ? 480 : 300); wake(); return; }
    // Walk square by square, then slide along a ladder or snake.
    const { square, end } = r.land(B, before.pos[p], before.roll), path: number[] = [];
    for (let i = 1; i <= before.roll; i++) { const q = before.pos[p] + i; path.push(q > 100 ? 200 - q : q); }
    if (end !== square) path.push(end);
    hop = { p, path, k: 0 }; wake();
    const [x, y] = at(end);
    if (end > square) { api.tone("rise", 1.1, 0.6); api.say("Up a ladder!", x, y - 20, 1); if (human(p) && versus) api.reward(4, 1, x, y); }
    else if (end < square) { api.tone("lose", 1.3, 0.5); api.buzz(16); api.say("Down a snake!", x, y - 20, 2); }
    if (st.tokens[p] > before.tokens[p]) { api.tone("sparkle", 1.2, 0.5); api.say("Roll-again token!", x, y - 40, 5); }
    if (m === r.KEEP && before.roll === 6 && end !== 100) api.say("Six: roll again", midX, panelY - 10, 4);
  }
  function next() {
    bar(); wake();
    if (r.winner(st) >= 0) { finish(); return; }
    if (hop) return;
    if (!human(st.turn)) { thinking = window.setTimeout(() => { thinking = 0; act(r.choose(B, st)); }, (api.look.calm ? 150 : st.roll ? 250 : 350) + (loaded ? 1200 : 0)); loaded = false; return; }
    loaded = false;
    // A roll with no token to spend moves by itself.
    if (st.roll && !r.legal(st, r.AGAIN)) timer = window.setTimeout(() => { timer = 0; act(r.KEEP); }, 350);
  }
  function finish() {
    over = true; bar(); const w = r.winner(st), [x, y] = at(100); api.sound("surge"); api.burst(x, y, GEM[w], 1.5);
    const figures: [string, string][] = Array.from({ length: P }, (_, p) => [who(p), p === w ? "100" : `${st.pos[p]}`]);
    if (versus && w === 0) { api.reward(4, 2, W / 2, H / 2); timer = window.setTimeout(() => api.end({ won: true, title: "You reached 100!", figures }), 1300); }
    else timer = window.setTimeout(() => api.end({ won: false, title: `${who(w)} wins!`, figures }), 1300);
  }
  function bar() { api.status(""); api.tools([]); }
  canvas.addEventListener("pointerdown", (e) => {
    if (!mine() || api.paused) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    for (const q of buttons()) { const by2 = buttonY(q.m); if (x >= q.x && x <= q.x + q.w && y >= by2 && y <= by2 + 42) { act(q.m); return; } }
  });
  layout(); next();

  return {
    destroy() { d3?.destroy(); cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook() { prints.clear(); wake(); },
    demo(): Gesture | null {
      if (!mine()) return null; const want = r.choose(B, st), q = buttons().find((b2) => b2.m === want); if (!q) return null;
      const y = buttonY(q.m); return [[q.x + q.w / 2, y + 20]];
    },
  };
}

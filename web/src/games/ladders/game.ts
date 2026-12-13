// Snakes and Ladders for two to four players on one phone, or against the computer.
import { runKey, runOf } from "../../arcade/arcade";
import { Dice3D } from "../../arcade/dice3d";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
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
  let W = 360, H = 600, dpr = 1, u = 34, ox = 0, oy = 0, panelY = 500;
  function layout() { queueMicrotask(() => d3?.resize(api.width, api.height)); W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; u = Math.min((W - 8) / 10, (H - 150) / 10, 64); ox = (W - u * 10) / 2; oy = Math.max(26, (H - 150 - u * 10) / 2 + 20); panelY = oy + u * 10 + 14; wake(); }
  /** Centre of square n (1-100), rows going back and forth from the bottom. */
  function at(n: number): [number, number] { if (n <= 0) return [ox - u * 0.2, oy + u * 10 - u * 0.5]; const i = n - 1, row = Math.floor(i / 10), col = row % 2 ? 9 - (i % 10) : i % 10; return [ox + (col + 0.5) * u, oy + (9 - row + 0.5) * u]; }
  const mine = () => !over && !thinking && !timer && !hop && human(st.turn) && r.winner(st) < 0;
  function buttons(): { label: string; m: number; x: number; w: number }[] {
    if (!mine()) return [];
    if (!st.roll) return [{ label: "Roll", m: r.ROLL, x: W / 2 - 70, w: 140 }];
    if (r.legal(st, r.AGAIN)) return [{ label: `Move ${st.roll}`, m: r.KEEP, x: W / 2 - 150, w: 140 }, { label: `Roll again (${st.tokens[st.turn]})`, m: r.AGAIN, x: W / 2 + 10, w: 140 }];
    return [];
  }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    for (let n = 1; n <= 100; n++) {
      const [x, y] = at(n), dark = (Math.floor((n - 1) / 10) + (n - 1)) % 2;
      c.fillStyle = n === 100 ? mix(S.panel, ramps[4][1], 0.5) : dark ? mix(S.panel, "#fff", S.light ? 0.25 : 0.04) : S.panel; c.fillRect(x - u / 2, y - u / 2, u, u);
      c.fillStyle = S.soft; c.font = `600 ${u * 0.24}px Figtree`; c.fillText(`${n}`, x - u * 0.28, y - u * 0.3);
      if (B.gems.includes(n)) { c.globalAlpha = 0.85; drawGem(c, 5, x, y + u * 0.06, u * 0.2); c.globalAlpha = 1; }
    }
    // Ladders, then snakes.
    for (const [a, b] of B.links) {
      const [x1, y1] = at(a), [x2, y2] = at(b), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), nx = -dy / len * u * 0.16, ny = dx / len * u * 0.16;
      if (b > a) {
        c.strokeStyle = S.light ? "#8A5A35" : "#C9A06A"; c.lineWidth = Math.max(2.5, u * 0.07); c.lineCap = "round";
        for (const sgn of [1, -1]) { c.beginPath(); c.moveTo(x1 + nx * sgn, y1 + ny * sgn); c.lineTo(x2 + nx * sgn, y2 + ny * sgn); c.stroke(); }
        const rungs = Math.max(2, Math.floor(len / (u * 0.45))); c.lineWidth = Math.max(2, u * 0.05); for (let q = 1; q < rungs; q++) { const f = q / rungs; c.beginPath(); c.moveTo(x1 + dx * f + nx, y1 + dy * f + ny); c.lineTo(x1 + dx * f - nx, y1 + dy * f - ny); c.stroke(); }
      } else {
        const g = [1, 5, 2, 3][(a + b) % 4], steps = 24; c.strokeStyle = ramps[g][1]; c.lineWidth = u * 0.22; c.lineCap = "round"; c.beginPath();
        for (let q = 0; q <= steps; q++) { const f = q / steps, w = Math.sin(f * Math.PI * 3) * u * 0.35 * (1 - f * 0.5); const px = x1 + dx * f + (-dy / len) * w, py = y1 + dy * f + (dx / len) * w; if (q) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke();
        c.strokeStyle = ramps[g][2]; c.lineWidth = u * 0.06; c.stroke();
        c.fillStyle = ramps[g][0]; c.beginPath(); c.arc(x1, y1, u * 0.2, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x1 - u * 0.07, y1 - u * 0.04, u * 0.05, 0, 7); c.arc(x1 + u * 0.07, y1 - u * 0.04, u * 0.05, 0, 7); c.fill();
      }
    }
    // Players: several on one square sit side by side.
    for (let p = 0; p < P; p++) {
      let [x, y] = at(shown[p]); let lift = 0;
      if (hop && hop.p === p) { const i = Math.min(hop.path.length - 1, Math.floor(hop.k)), f = hop.k - i, a = at(i ? hop.path[i - 1] : shown[p]), b = at(hop.path[i]); x = a[0] + (b[0] - a[0]) * Math.min(1, f); y = a[1] + (b[1] - a[1]) * Math.min(1, f); lift = Math.sin(Math.min(1, f) * Math.PI) * u * 0.25; }
      const same = [...Array(P).keys()].filter((q) => shown[q] === shown[p] && !(hop && hop.p === q)), idx = same.indexOf(p), off = same.length > 1 && idx >= 0 ? (idx - (same.length - 1) / 2) * u * 0.22 : 0;
      c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.ellipse(x + off, y + u * 0.3, u * 0.2, u * 0.07, 0, 0, 7); c.fill();
      drawGem(c, GEM[p], x + off, y - lift, u * (st.turn === p && !over ? 0.34 : 0.28));
    }
    // Who's playing, tokens, the die and buttons.
    const py = panelY; c.font = "700 14px Figtree";
    for (let p = 0; p < P; p++) { const x = W / 2 + (p - (P - 1) / 2) * Math.min(96, W / P); c.fillStyle = st.turn === p && !over ? ramps[GEM[p]][2] : S.soft; c.fillText(`${who(p)}${st.tokens[p] ? "  " + "◆".repeat(st.tokens[p]) : ""}`, x, py); }
    const ds = 38, dx2 = W / 2, dy2 = py + 40, face = spin > 0 ? 1 + Math.floor(t * 20) % 6 : st.roll;
    d3?.show([{ x: dx2, y: dy2, size: ds * 0.9, value: st.roll || 1, hidden: !st.roll }], rolls, [dx2 - 60, dy2 - 50], api.look.calm, 0.4);
    if (face && !d3) { c.fillStyle = "#FBF6EA"; c.beginPath(); c.roundRect(dx2 - ds / 2, dy2 - ds / 2, ds, ds, 7); c.fill(); c.fillStyle = "#23304F"; for (const [px2, py2] of PIPS[face]) { c.beginPath(); c.arc(dx2 - ds / 2 + ds * (0.25 + px2 * 0.25), dy2 - ds / 2 + ds * (0.25 + py2 * 0.25), ds * 0.08, 0, 7); c.fill(); } }
    for (const b of buttons()) { const y = face && b.m !== r.ROLL ? dy2 + 30 : dy2 - 20; c.fillStyle = mix(S.panel, ramps[GEM[st.turn]][1], b.m === r.AGAIN ? 0.25 : 0.45); c.beginPath(); c.roundRect(b.x, y, b.w, 40, 10); c.fill(); c.fillStyle = S.text; c.font = "700 15px Figtree"; c.fillText(b.label, b.x + b.w / 2, y + 20); }
    if (thinking) { c.font = "600 13px Figtree"; c.fillStyle = S.soft; c.fillText(`${who(st.turn)} is rolling…`, W / 2, dy2 + 34); }
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0; t += dt; spin = Math.max(0, spin - dt);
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
    if (m === r.KEEP && before.roll === 6 && end !== 100) api.say("Six: roll again", W / 2, panelY - 10, 4);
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
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y, face = st.roll, dy2 = panelY + 40;
    for (const q of buttons()) { const by2 = face && q.m !== r.ROLL ? dy2 + 30 : dy2 - 20; if (x >= q.x && x <= q.x + q.w && y >= by2 && y <= by2 + 40) { act(q.m); return; } }
  });
  layout(); next();

  return {
    destroy() { d3?.destroy(); cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (!mine()) return null; const want = r.choose(B, st), q = buttons().find((b2) => b2.m === want); if (!q) return null;
      const dy2 = panelY + 40, y = st.roll && q.m !== r.ROLL ? dy2 + 30 : dy2 - 20; return [[q.x + q.w / 2, y + 20]];
    },
  };
}

// Light Trails: turn left or right, never touch a wall of light. Up to four people on one phone, or against computer riders.
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type C, Prints, TAU, linear, radial, shape, words } from "../../arcade/paint";
import { mix, ramps } from "../../art";
import * as r from "./rules";

const { GW, GH } = r, M = 3, W = GW + M * 2, H = GH + M * 2, GEM = [0, 2, 1, 4], NAME = ["Sapphire", "Ruby", "Emerald", "Citrine"];

export function start(api: Api): Handle {
  const v = api.variant, people = v === "friend" ? 2 : v === "party" ? 4 : 1, versus = people === 1;
  const bots = [0, 1, 2, 3].filter((p) => p >= people).map((p) => ({ p, skill: (v === "hard" ? "hard" : "easy") as r.Skill }));
  const who = (p: number) => (versus ? (p ? NAME[p] : "You") : NAME[p]);
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let ready = true, over = false, timer = 0, banner = "", bannerT = 0, flash = 0, painted = -1, paintRound = -1;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];
  const trail = document.createElement("canvas"), tc = trail.getContext("2d")!;

  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      bannerT = Math.max(0, bannerT - dt); flash = Math.max(0, flash - dt * 3);
      if (ready || over) return;
      const ev: r.Event[] = []; r.step(s, dt, bots, Math.random, ev);
      for (const e of ev) {
        if (e.type === "crash") { flash = 0.6; api.tone("boom", 1.4 + e.p * 0.1, 0.45); api.buzz(e.p < people ? 30 : 8); for (let k = 0; k < 18; k++) { const a = Math.random() * 6.3, sp = 2 + Math.random() * 8; bits.push({ x: e.x + M + 0.5, y: e.y + M + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6, g: GEM[e.p] }); } }
        else if (e.type === "round") { banner = e.winner < 0 ? "Nobody survived!" : `${who(e.winner)} win${versus && e.winner === 0 ? "" : "s"} the round`; bannerT = 1.6; api.tone(e.winner < 0 ? "lose" : "sparkle", 1, 0.6); if (versus && e.winner === 0) { api.chime(8); api.reward(4, 1, api.width / 2, api.height / 2); } api.save(s); }
        else if (e.type === "match") finish(e.winner);
      }
    },
    draw,
    sleep: () => (ready || over) && !bits.length && bannerT === 0 && flash === 0,
    paused() { if (!over) { ready = true; api.save(s); } },
  });
  function finish(w: number) {
    over = true; api.sound("surge"); const figures: [string, string][] = [0, 1, 2, 3].map((p) => [who(p), `${s.wins[p]} round${s.wins[p] === 1 ? "" : "s"}`]);
    if (versus && w === 0) { api.reward(4, v === "hard" ? 6 : 3, api.width / 2, api.height / 2); timer = window.setTimeout(() => api.end({ won: true, title: "You won the match!", figures, perfect: s.wins.every((x, p) => !p || x === 0) }), 1200); }
    else timer = window.setTimeout(() => api.end({ won: false, title: `${who(w)} wins the match!`, text: versus ? "Leave yourself room: a long open stretch beats a quick cut." : "", figures }), 1200);
  }
  const prints = new Prints(), px = () => Math.max(4, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); let laid: number[] = [];
  /** The walls of light. Only cells that are new are painted, joined to their own colour next to them. */
  function paint() {
    const u = px(), n = s.grid.reduce((a, v2) => a + (v2 ? 1 : 0), 0);
    if (trail.width !== GW * u || paintRound !== s.round || painted > n) { trail.width = GW * u; trail.height = GH * u; laid = Array(GW * GH).fill(0); painted = -1; paintRound = s.round; }
    if (n === painted) return trail; painted = n; tc.setTransform(u, 0, 0, u, 0, 0);
    s.grid.forEach((v2, i) => {
      if (!v2 || laid[i]) return; laid[i] = v2; const x = i % GW, y = Math.floor(i / GW), q = ramps[GEM[v2 - 1]], by = [x > 0 && laid[i - 1] === v2, x < GW - 1 && laid[i + 1] === v2, laid[i - GW] === v2, laid[i + GW] === v2];
      const bar = (a: number, col: string) => { tc.fillStyle = col; const b = 1 - a * 2; tc.fillRect(x + a, y + a, b, b); if (by[0]) tc.fillRect(x - a, y + a, a * 2, b); if (by[1]) tc.fillRect(x + 1 - a, y + a, a * 2, b); if (by[2]) tc.fillRect(x + a, y - a, b, a * 2); if (by[3]) tc.fillRect(x + a, y + 1 - a, b, a * 2); };
      bar(0.06, q[0]); bar(0.17, q[1]); bar(0.33, q[3]); tc.globalCompositeOperation = "destination-over"; tc.fillStyle = q[1] + "38"; tc.fillRect(x - 0.45, y - 0.45, 1.9, 1.9); tc.globalCompositeOperation = "source-over";
    });
    return trail;
  }
  /** The arena, painted once: lit floor panels, a ring in the middle and a glowing wall with posts. */
  let back: HTMLCanvasElement | null = null, backPx = 0, backOn = false;
  function backdrop() {
    const u = px(); if (back && u === backPx && backOn === scenic()) return back; backPx = u; backOn = scenic(); back = document.createElement("canvas"); back.width = W * u; back.height = H * u; const b = back.getContext("2d")!; b.setTransform(u, 0, 0, u, 0, 0);
    b.fillStyle = linear(b, 0, 0, 0, H, [0, "#2B1068"], [0.5, "#180A44"], [1, "#0B2A5C"]); if (!scenic()) b.fillRect(0, 0, W, H); b.fillStyle = "#070320"; b.fillRect(M, M, GW, GH);
    for (let y = 0; y < GH; y += 2) for (let x = 0; x < GW; x += 2) { const d = Math.hypot(x + 1 - GW / 2, (y + 1 - GH / 2) * 0.72) / 18, v2 = Math.max(0, 0.75 - d * 0.62) + ((x * 7 + y * 5) % 4) * 0.045; b.fillStyle = mix("#0D0832", (x + y) % 4 ? "#3B2C9C" : "#4A35B4", Math.min(1, v2)); b.fillRect(M + x + 0.07, M + y + 0.07, 1.86, 1.86); b.fillStyle = "rgba(170,190,255,.09)"; b.fillRect(M + x + 0.07, M + y + 0.07, 1.86, 0.14); }
    const neon = (col: string, w: number, path: () => void) => { for (const [k, al] of [[5, "1C"], [2.8, "44"], [1, "FF"]] as const) { b.strokeStyle = col + al; b.lineWidth = w * k; b.beginPath(); path(); b.stroke(); } b.strokeStyle = "rgba(255,255,255,.8)"; b.lineWidth = w * 0.3; b.beginPath(); path(); b.stroke(); };
    const cx = W / 2, cy = H / 2; b.globalAlpha = 0.5; neon("#7F5CFF", 0.16, () => b.arc(cx, cy, 6, 0, TAU)); neon("#38D8FF", 0.12, () => b.arc(cx, cy, 4.9, 0, TAU)); shape(b, [[cx, cy - 3.6], [cx + 3, cy], [cx, cy + 3.6], [cx - 3, cy]]); b.fillStyle = "rgba(120,100,255,.35)"; b.fill(); shape(b, [[cx, cy - 3.6], [cx + 1, cy], [cx, cy + 3.6], [cx - 3, cy]]); b.fillStyle = "rgba(160,220,255,.28)"; b.fill(); b.globalAlpha = 1;
    // The wall: metal kerb, light on its inside edge, a coloured post in each corner.
    b.lineJoin = "miter"; b.strokeStyle = "#0A0428"; b.lineWidth = 1.5; b.strokeRect(M - 0.6, M - 0.6, GW + 1.2, GH + 1.2); b.strokeStyle = "#7C74C8"; b.lineWidth = 0.95; b.strokeRect(M - 0.65, M - 0.65, GW + 1.3, GH + 1.3); b.strokeStyle = "#C9C4FF"; b.lineWidth = 0.2; b.strokeRect(M - 1, M - 1, GW + 2, GH + 2); neon("#38D8FF", 0.2, () => b.rect(M - 0.1, M - 0.1, GW + 0.2, GH + 0.2));
    for (const [x, y, k] of [[M - 0.6, M - 0.6, 2], [M + GW + 0.6, M - 0.6, 4], [M - 0.6, M + GH + 0.6, 0], [M + GW + 0.6, M + GH + 0.6, 1]]) { b.fillStyle = "#0A0428"; b.beginPath(); b.arc(x, y, 1.15, 0, 7); b.fill(); b.fillStyle = radial(b, x - 0.3, y - 0.3, 0, 1.1, [0, ramps[k][3]], [0.5, ramps[k][1]], [1, ramps[k][0]]); b.beginPath(); b.arc(x, y, 0.95, 0, 7); b.fill(); }
    return back;
  }
  /** A racing bike seen from above, pointing up. */
  function bike(g: C, q: string[]) {
    g.fillStyle = linear(g, 0, -4.4, 0, -1.2, [0, "rgba(255,255,255,0)"], [1, q[3] + "AA"]); shape(g, [[-1.5, -4.4], [1.5, -4.4], [0.35, -1.2], [-0.35, -1.2]]); g.fill(); g.fillStyle = "rgba(0,0,20,.6)"; g.beginPath(); g.ellipse(0.15, 0.25, 0.95, 1.75, 0, 0, 7); g.fill();
    g.fillStyle = "#11131F"; g.beginPath(); g.roundRect(-0.32, -1.6, 0.64, 1.1, 0.3); g.fill(); g.beginPath(); g.roundRect(-0.4, 0.6, 0.8, 1.05, 0.34); g.fill(); g.fillStyle = q[3]; g.fillRect(-0.12, -1.5, 0.24, 0.8); g.fillRect(-0.15, 0.8, 0.3, 0.75);
    g.beginPath(); g.moveTo(0, -1.25); g.bezierCurveTo(0.75, -0.9, 0.85, 0.2, 0.62, 1.15); g.lineTo(-0.62, 1.15); g.bezierCurveTo(-0.85, 0.2, -0.75, -0.9, 0, -1.25); g.fillStyle = linear(g, -0.8, 0, 0.8, 0, [0, q[3]], [0.35, q[1]], [1, q[0]]); g.fill(); g.strokeStyle = "#FFFFFF"; g.lineWidth = 0.09; g.stroke(); g.fillStyle = "#1A1C30"; g.beginPath(); g.ellipse(0, -0.05, 0.36, 0.6, 0, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(-0.12, -0.28, 0.1, 0.22, 0.2, 0, 7); g.fill();
  }
  /** Where a turn arrow is drawn: in the corners, clear of the arena, or in the middle of its own button. */
  function mark(p: number, way: -1 | 1): [number, number] { if (people > 2) { const [x, y, w, h] = zone(p, way); return [x + w / 2, y + h / 2]; } const left = (p === 0) === (way < 0), y = p === 0 ? H - 1.5 : 1.5; return [left ? (people === 2 && p ? 7 : 5) : W - (people === 2 && p ? 7 : 5), y]; }
  function draw(c: CanvasRenderingContext2D) {
    prints.at(st.scale * Math.min(devicePixelRatio || 1, 2.5)); if (!scenic()) { c.fillStyle = "#180A44"; c.fillRect(-W * 3, -H, W * 7, H * 3); } c.drawImage(backdrop(), 0, 0, W, H); c.drawImage(paint(), M, M, GW, GH);
    for (let p = 0; p < 4; p++) { const q = s.riders[p], g = GEM[p]; if (!q.alive) continue; const k = ready || over || s.pause > 0 ? 0 : Math.min(1, s.step) - 1, x = M + q.x + 0.5 + r.DIRS[q.dir][0] * k, y = M + q.y + 0.5 + r.DIRS[q.dir][1] * k; prints.glow(c, ramps[g][2], x, y, 2.6); prints.put(c, `bike${g}`, x, y, 3.4, 9, (e) => bike(e, ramps[g]), (q.dir * Math.PI) / 2); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); prints.gem(c, b.g, b.x, b.y, 0.36); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(255,255,255,${flash * 0.1})`; c.fillRect(0, 0, W, H); }
    // Turn arrows for each person, on their own side, and the score.
    c.textAlign = "center"; c.textBaseline = "middle";
    for (let p = 0; p < people; p++) for (const way of [-1, 1] as const) {
      const [x, y] = mark(p, way), q = ramps[GEM[p]]; if (people > 2) { const [zx, zy, w, h] = zone(p, way); prints.put(c, `zone${p} ${way}`, zx + w / 2, zy + h / 2, w, h, (g) => { g.fillStyle = mix(q[0], "#12083A", 0.35) + "B0"; g.beginPath(); g.roundRect(-w / 2 + 0.25, -h / 2 + 0.25, w - 0.5, h - 0.5, 0.8); g.fill(); g.strokeStyle = q[1]; g.lineWidth = 0.18; g.stroke(); }); }
      prints.put(c, `turn${p} ${way}`, x, y, 4, 4, (g) => { g.fillStyle = q[0]; g.beginPath(); g.arc(0, 0.12, 1.32, 0, 7); g.fill(); g.fillStyle = linear(g, 0, -1.3, 0, 1.3, [0, q[2]], [1, q[1]]); g.beginPath(); g.arc(0, 0, 1.28, 0, 7); g.fill(); g.rotate([0, Math.PI, Math.PI / 2, -Math.PI / 2][p]); g.scale(way, 1); g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = 0.32; g.beginPath(); g.arc(0.1, 0.35, 0.62, Math.PI, Math.PI * 1.7); g.stroke(); shape(g, [[0.15, -0.72], [0.95, -0.2], [0.18, 0.28]]); g.fill(); });
    }
    if (people !== 4) for (let p = 0; p < 4; p++) { const x = W / 2 + (p - 1.5) * 4, live = s.riders[p].alive, y = 1.45; c.globalAlpha = live ? 1 : 0.4; prints.gem(c, GEM[p], x - 0.8, y, 0.85); c.font = "700 1.7px Figtree"; words(c, `${s.wins[p]}`, x + 0.85, y + 0.08, "#fff", "rgba(10,0,40,.8)", 0.4); c.globalAlpha = 1; }
    else for (let p = 0; p < 4; p++) { const x = W / 2 + (p - 1.5) * 4; prints.gem(c, GEM[p], x - 0.8, M + 4.6, 0.85); c.font = "700 1.7px Figtree"; words(c, `${s.wins[p]}`, x + 0.85, M + 4.7, "#fff", "rgba(10,0,40,.8)", 0.4); }
    if (bannerT > 0) { c.globalAlpha = Math.min(1, bannerT * 2); c.font = "800 2.4px Figtree"; words(c, banner, W / 2, H * 0.45, "#fff", "rgba(10,0,40,.85)", 0.6); c.globalAlpha = 1; }
    if (s.pause > 0 && !ready && !over && bannerT <= 0) { c.font = "800 7px Figtree"; words(c, `${Math.ceil(s.pause)}`, W / 2, H / 2, "#FFE27A", "rgba(10,0,40,.85)", 1); }
    if (ready && !over) { const text = s.round > 1 || s.t ? "Touch to carry on" : versus ? "Tap the left or right side to turn" : "Each player turns with their own two buttons"; prints.put(c, "plate", W / 2, H * 0.4 + 1.1, W - 6, 6.4, (g) => { g.fillStyle = "rgba(12,4,46,.9)"; g.beginPath(); g.roundRect(-W / 2 + 3.4, -3, W - 6.8, 6, 1.2); g.fill(); g.strokeStyle = "#7F5CFF"; g.lineWidth = 0.18; g.stroke(); }); c.fillStyle = "#fff"; c.font = "700 1.6px Figtree"; c.fillText(text, W / 2, H * 0.4, W - 9); c.fillStyle = "#BFD4FF"; c.font = "600 1.35px Figtree"; c.fillText(`First to ${r.WIN} rounds`, W / 2, H * 0.4 + 2.4); }
  }
  /** Where player p's turn button sits, in world units. With one person, each half of the screen is a button. */
  function zone(p: number, way: -1 | 1): [number, number, number, number] {
    // Alone, each half of the screen turns, apart from the score strip along the top.
    if (versus) return way < 0 ? [0, M, W / 2, H - M] : [W / 2, M, W / 2, H - M];
    if (people === 2) { const left = (p === 0) === (way < 0); return [left ? 0 : W / 2, p === 0 ? H / 2 : 0, W / 2, H / 2]; }
    const strip = M + 3;
    if (p === 0) return [way < 0 ? 0 : W / 2, H - strip, W / 2, strip];
    if (p === 1) return [way < 0 ? W / 2 : 0, 0, W / 2, strip];
    if (p === 2) return [0, way < 0 ? strip : H / 2, strip, H / 2 - strip];
    return [W - strip, way < 0 ? H / 2 : strip, strip, H / 2 - strip];
  }
  st.canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused || e.button > 0) return; st.wake();
    if (ready) { ready = false; return; }
    const [x, y] = st.toWorld(e);
    for (let p = 0; p < people; p++) for (const way of [-1, 1] as const) { const [zx, zy, zw, zh] = zone(p, way); if (x >= zx && x <= zx + zw && y >= zy && y <= zy + zh) { r.turn(s, p, way); api.tone("click", way < 0 ? 1.1 : 1.3, 0.25); return; } }
  });
  api.score(0);

  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize: st.resize, relook: st.wake,
    demo(): Gesture | null {
      if (over) return null;
      if (ready) return [st.toHost(W / 2, H / 2)];
      // Going straight on, or out of the round: a tap on the score strip, which does nothing.
      const wait: Gesture = [st.toHost(W / 2, M / 2)];
      if (s.pause > 0 || !s.riders[0].alive || s.riders[0].turns.length) return wait;
      const w = r.think(s, 0, "hard", () => 0.5); if (!w) return wait;
      const [x, y, zw, zh] = zone(0, w); return [st.toHost(x + zw / 2, y + zh / 2)];
    },
  };
}

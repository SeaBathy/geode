// Light Trails: turn left or right, never touch a wall of light. Up to four people on one phone, or against computer riders.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { ramps } from "../../art";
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
  /** The trails, painted cell by cell as they grow rather than all again each frame. */
  function paint() {
    const px = Math.max(4, Math.round(st.scale * Math.min(2, devicePixelRatio || 1)));
    if (trail.width !== GW * px || paintRound !== s.round || painted > s.grid.filter(Boolean).length) { trail.width = GW * px; trail.height = GH * px; painted = -1; paintRound = s.round; }
    const n = s.grid.filter(Boolean).length; if (n === painted) return trail;
    tc.setTransform(px, 0, 0, px, 0, 0); if (painted < 0) tc.clearRect(0, 0, GW, GH);
    s.grid.forEach((c, i) => { if (c) { tc.fillStyle = ramps[GEM[c - 1]][1]; tc.fillRect(i % GW + 0.12, Math.floor(i / GW) + 0.12, 0.76, 0.76); } });
    painted = n; return trail;
  }
  /** The dark floor, its grid and the edge, drawn once. */
  let back: HTMLCanvasElement | null = null, backPx = 0;
  function backdrop() {
    const px = Math.max(4, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); if (back && px === backPx) return back; backPx = px;
    back = document.createElement("canvas"); back.width = W * px; back.height = H * px; const b = back.getContext("2d")!; b.setTransform(px, 0, 0, px, 0, 0);
    const deep = b.createRadialGradient(W / 2, H / 2, 1, W / 2, H / 2, Math.max(W, H) * 0.7); deep.addColorStop(0, "#0E1530"); deep.addColorStop(1, "#04060E"); b.fillStyle = deep; b.fillRect(0, 0, W, H);
    b.strokeStyle = "rgba(90,140,255,.08)"; b.lineWidth = 0.04; for (let x = 0; x <= GW; x += 2) { b.beginPath(); b.moveTo(M + x, M); b.lineTo(M + x, M + GH); b.stroke(); } for (let y = 0; y <= GH; y += 2) { b.beginPath(); b.moveTo(M, M + y); b.lineTo(M + GW, M + y); b.stroke(); }
    b.strokeStyle = "rgba(140,190,255,.5)"; b.lineWidth = 0.15; b.strokeRect(M, M, GW, GH); return back;
  }
  function draw(c: CanvasRenderingContext2D) {
    c.drawImage(backdrop(), 0, 0, W, H);
    c.drawImage(paint(), M, M, GW, GH);
    for (let p = 0; p < 4; p++) { const q = s.riders[p]; if (!q.alive) continue; const hx = M + q.x + 0.5, hy = M + q.y + 0.5, halo = c.createRadialGradient(hx, hy, 0.1, hx, hy, 1.8); halo.addColorStop(0, ramps[GEM[p]][2] + "AA"); halo.addColorStop(1, ramps[GEM[p]][2] + "00"); c.fillStyle = halo; c.fillRect(hx - 1.8, hy - 1.8, 3.6, 3.6); }
    for (let p = 0; p < 4; p++) { const q = s.riders[p]; if (!q.alive) continue; c.fillStyle = "#fff"; c.shadowColor = ramps[GEM[p]][2]; c.shadowBlur = 0; c.beginPath(); c.arc(M + q.x + 0.5, M + q.y + 0.5, 0.55, 0, 7); c.fill(); c.fillStyle = ramps[GEM[p]][2]; c.beginPath(); c.arc(M + q.x + 0.5, M + q.y + 0.5, 0.35, 0, 7); c.fill(); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.15, b.y - 0.15, 0.3, 0.3); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(255,255,255,${flash * 0.1})`; c.fillRect(0, 0, W, H); }
    // Turn buttons for each person, on their own side, and the score.
    c.textAlign = "center"; c.textBaseline = "middle";
    for (let p = 0; p < people; p++) for (const way of [-1, 1] as const) { const [x, y, w, h] = zone(p, way); c.fillStyle = `rgba(255,255,255,${ready ? 0.1 : 0.05})`; c.beginPath(); c.roundRect(x + 0.2, y + 0.2, w - 0.4, h - 0.4, 0.6); c.fill(); c.save(); c.translate(x + w / 2, y + h / 2); c.rotate([0, Math.PI, Math.PI / 2, -Math.PI / 2][p]); c.fillStyle = ramps[GEM[p]][2]; c.font = "700 1.6px Figtree"; c.fillText(way < 0 ? "↺" : "↻", 0, 0.1); c.restore(); }
    c.font = "700 0.9px Figtree"; for (let p = 0; p < 4; p++) { c.fillStyle = s.riders[p].alive ? ramps[GEM[p]][2] : "rgba(255,255,255,.3)"; c.fillText(`${s.wins[p]}`, W / 2 + (p - 1.5) * 2.2, M / 2); }
    if (bannerT > 0) { c.globalAlpha = Math.min(1, bannerT * 2); c.font = "800 1.4px Figtree"; c.fillStyle = "#fff"; c.fillText(banner, W / 2, H * 0.45); c.globalAlpha = 1; }
    if (s.pause > 0 && !ready && !over && bannerT <= 0) { c.font = "800 2.4px Figtree"; c.fillStyle = "#fff"; c.fillText(`${Math.ceil(s.pause)}`, W / 2, H / 2); }
    if (ready && !over) { c.font = "700 0.8px Figtree"; c.fillStyle = "#fff"; c.fillText(s.round > 1 || s.t ? "Touch to carry on" : versus ? "Tap the left or right side to turn" : "Each player turns with their own two buttons", W / 2, H * 0.4); c.font = "600 0.6px Figtree"; c.fillText(`First to ${r.WIN} rounds`, W / 2, H * 0.4 + 1.2); }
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

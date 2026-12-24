// Gem Archery: pull back anywhere and let go to shoot at the crystal target. Rules are in rules.ts.
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { ramps } from "../../art";
import * as r from "./rules";
import { ArcheryScene } from "./scene";

const { W, H } = r;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let pull: { x0: number; y0: number; dx: number; dy: number } | null = null, ready = true, over = false, timer = 0, sky: HTMLCanvasElement | null = null, skyKey = "", ring = -1, ringT = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];

  const st = stage(api, {
    reach: "down",
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 6 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      ringT = Math.max(0, ringT - dt);
      if (ready || over) return;
      const ev: r.Event[] = []; r.step(s, dt, ev);
      for (const e of ev) {
        if (e.type === "hit") {
          ring = e.ring; ringT = 1; const g = [4, 2, 1, 0, 5][e.ring], [x, y] = st.toHost(e.x, e.y);
          for (let k = 0; k < 10 + (4 - e.ring) * 4; k++) { const a = Math.random() * 6.3, v = 1 + Math.random() * 4; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6, g }); }
          api.tone(e.ring === 0 ? "sparkle" : "thud", e.ring === 0 ? 1 + Math.min(1, e.streak * 0.1) : 1.6, 0.6); api.buzz(e.ring === 0 ? 18 : 8);
          if (e.ring === 0) { api.say(e.streak > 1 ? `Bullseye ×${e.streak}` : "Bullseye!", x, y - 30, 4); api.chime(Math.min(12, 4 + e.streak)); if (e.streak % 2 === 0) api.reward(4, 1, x, y); st.slow(0.4, 160); }
          else api.say(`+${e.points}`, x, y - 24, g);
          api.score(s.score); api.save(s);
        } else if (e.type === "miss") { api.tone("whoosh", 0.7, 0.4); api.buzz(10); api.save(s); }
        else if (e.type === "lost") lose();
      }
    },
    draw,
    sleep: () => (ready || over) && !bits.length && ringT === 0 && !s.arrows.some((a) => a.flying) && !pull,
    paused() { if (!over) { pull = null; ready = true; api.save(s); } },
  });
  // The target, arrows and bow in real 3D where the phone can draw them.
  const sc = ArcheryScene.make(api.host, st.canvas);
  function lose() {
    over = true; api.tone("lose"); api.buzz(30);
    timer = window.setTimeout(() => api.end({ won: false, title: "Out of hearts", figures: [["Score", `${s.score}`], ["Arrows", `${s.shots}`]], more: { label: "Two more hearts", act: () => { r.rescue(s); over = false; ready = true; api.save(s); st.wake(); } } }), 600);
  }
  function back() {
    const key = `${st.scale} ${api.look.scheme.light}`; if (sky && key === skyKey) return sky; skyKey = key;
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); sky = document.createElement("canvas"); sky.width = W * u; sky.height = H * u; const c = sky.getContext("2d")!; c.scale(u, u);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, api.look.scheme.light ? "#A8D4EE" : "#1B2D4F"); g.addColorStop(1, api.look.scheme.light ? "#E7F2D6" : "#2E4A3A"); c.fillStyle = g; if (!scenic()) c.fillRect(0, 0, W, H);
    for (const [x, h] of [[1, 3], [4, 4.5], [8, 3.5], [11, 5]]) { c.fillStyle = api.look.scheme.light ? "#9CC6A0" : "#243B2F"; c.beginPath(); c.moveTo(x - 3, H); c.lineTo(x, H - h - 1.5); c.lineTo(x + 3, H); c.fill(); }
    c.fillStyle = api.look.scheme.light ? "#7DAA6B" : "#1B2E22"; c.fillRect(0, 17.3, W, H - 17.3);
    return sky;
  }
  function draw(c: CanvasRenderingContext2D) {
    if (sc) { const d0 = pull ? Math.min(r.MAXPULL, Math.hypot(pull.dx, pull.dy)) : 0; sc.draw(st, api.width, api.height, back(), s, d0, pull && d0 > 0.1 ? Math.atan2(-pull.dy, -pull.dx) : -0.6); }
    else c.drawImage(back(), 0, 0, W, H);
    // The target: rings of gem colours on a stand.
    const tx = s.target.x, ty = r.targetY(s), tr = s.target.r;
    if (!sc) c.fillStyle = "#6B4E2E", c.fillRect(tx + 0.05, ty, 0.12, H - ty);
    if (!sc) [5, 0, 1, 2, 4].forEach((g, i) => { const k = (5 - i) / 5; c.fillStyle = ramps[g][i % 2 ? 2 : 1]; c.beginPath(); c.ellipse(tx, ty, tr * 0.32 * k, tr * k, 0, 0, 7); c.fill(); });
    if (ringT > 0 && ring >= 0) { c.strokeStyle = `rgba(255,255,255,${ringT})`; c.lineWidth = 0.08; c.beginPath(); c.ellipse(tx, ty, tr * 0.4 * (1 + (1 - ringT)), tr * (1 + (1 - ringT)), 0, 0, 7); c.stroke(); }
    // Wind.
    if (s.wind) { c.fillStyle = "rgba(255,255,255,.75)"; c.font = "600 0.5px Figtree"; c.textAlign = "center"; c.fillText(`Wind ${s.wind > 0 ? "→" : "←"} ${Math.abs(s.wind).toFixed(1)}`, W / 2, 3.3); }
    if (!sc) for (const a of s.arrows) { const ang = Math.atan2(a.vy, a.vx); c.save(); c.translate(a.x, a.y); c.rotate(a.flying ? ang : 0.2); c.fillStyle = "#E9DCC0"; c.fillRect(-0.9, -0.04, 0.9, 0.08); c.fillStyle = ramps[1][2]; c.beginPath(); c.moveTo(0.18, 0); c.lineTo(0, -0.12); c.lineTo(0, 0.12); c.fill(); c.fillStyle = ramps[2][1]; c.fillRect(-0.95, -0.12, 0.22, 0.24); c.restore(); }
    // The bow, bending with the pull, and the path the arrow would take.
    const [bx, by] = r.BOW, d = pull ? Math.min(r.MAXPULL, Math.hypot(pull.dx, pull.dy)) : 0, ang = pull && d > 0.1 ? Math.atan2(-pull.dy, -pull.dx) : -0.6;
    if (!sc) { c.save(); c.translate(bx, by); c.rotate(ang);
    c.strokeStyle = "#8A5A35"; c.lineWidth = 0.14; c.beginPath(); c.arc(0.2, 0, 1, -1.15, 1.15); c.stroke();
    c.strokeStyle = "#F1EFE6"; c.lineWidth = 0.03; c.beginPath(); c.moveTo(0.2 + Math.cos(-1.15), Math.sin(-1.15)); c.lineTo(-d * 0.35, 0); c.lineTo(0.2 + Math.cos(1.15), Math.sin(1.15)); c.stroke();
    c.restore(); }
    if (pull && d > 0.3) {
      const v = r.SPEED * (d / r.MAXPULL) + 2; let x = bx, y = by, vx = Math.cos(ang) * v, vy = Math.sin(ang) * v;
      c.fillStyle = "rgba(255,255,255,.7)"; for (let k = 0; k < 14; k++) { for (let j = 0; j < 6; j++) { vy += r.G / 60; vx += s.wind / 60; x += vx / 60; y += vy / 60; } c.beginPath(); c.arc(x, y, 0.07 * (1 - k / 16), 0, 7); c.fill(); }
    }
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = "700 1.2px Figtree"; c.fillText(`${s.score}`, W / 2, 1.4);
    for (let k = 0; k < 3; k++) { c.fillStyle = k < s.hearts ? "#FF6B8B" : "rgba(255,255,255,.2)"; c.beginPath(); const hx = W / 2 - 0.8 + k * 0.8, hy = 2.4; c.moveTo(hx, hy + 0.2); c.bezierCurveTo(hx - 0.35, hy - 0.05, hx - 0.15, hy - 0.35, hx, hy - 0.12); c.bezierCurveTo(hx + 0.15, hy - 0.35, hx + 0.35, hy - 0.05, hx, hy + 0.2); c.fill(); }
    if (s.streak >= 2) { c.font = "700 0.55px Figtree"; c.fillStyle = "#FFE27A"; c.fillText(`${s.streak} bullseyes in a row`, W / 2, 4); }
    if (ready && !over) { c.font = "700 0.65px Figtree"; c.fillStyle = "#fff"; c.fillText(s.shots ? "Touch to carry on" : "Pull back anywhere, then let go", W / 2, H * 0.3); }
  }
  st.canvas.addEventListener("pointerdown", (e) => { if (over || api.paused) return; st.wake(); if (ready) { ready = false; return; } if (s.arrows.some((a) => a.flying)) return; const [x, y] = st.toWorld(e); pull = { x0: x, y0: y, dx: 0, dy: 0 }; });
  st.canvas.addEventListener("pointermove", (e) => { if (!pull) return; const [x, y] = st.toWorld(e); pull.dx = x - pull.x0; pull.dy = y - pull.y0; st.wake(); });
  const up = () => { if (!pull) return; const p = pull; pull = null; if (r.loose(s, p.dx, p.dy)) { api.tone("pluck", 0.6, 0.8); api.buzz(6); } st.wake(); };
  st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", () => { pull = null; });
  api.score(s.score);

  return {
    destroy() { clearTimeout(timer); sc?.destroy(); st.destroy(); }, resize() { sky = null; st.resize(); }, relook() { sky = null; st.wake(); },
    demo(): Gesture | null {
      const from = st.toHost(W / 2, H * 0.6);
      if (!over && ready) return [from];
      if (over || s.arrows.some((a) => a.flying)) return null;
      const [dx, dy] = r.aim(s), to = st.toHost(W / 2 + dx, H * 0.6 + dy);
      return [from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], to];
    },
  };
}

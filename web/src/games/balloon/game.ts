// Balloon Rise: drag the shield to push crystals away from the balloon as it floats up. Rules are in rules.ts.
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

const { W, H, BX, BY, BR, SR } = r;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let finger: [number, number] | null = null, ready = true, over = false, timer = 0, saveT = 0, pushT = 0, best = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];
  const clouds = Array.from({ length: 7 }, (_, i) => [(i * 3.7) % W, (i * 2.9) % H, 0.6 + (i % 3) * 0.4]);

  const st = stage(api, {
    reach: "down",
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 9 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      pushT = Math.max(0, pushT - dt);
      if (ready || over) return;
      const ev: r.Event[] = []; r.step(s, dt, ev, finger?.[0], finger?.[1]);
      for (const q of clouds) { q[1] += r.climb(s) * dt * 0.35 * q[2]; if (q[1] > H + 1) { q[1] = -1; q[0] = Math.random() * W; } }
      for (const e of ev) {
        if (e.type === "push" && pushT <= 0) { pushT = 0.08; api.tone("pluck", 0.8 + Math.min(0.8, e.hard * 0.05), 0.35); api.buzz(4); }
        else if (e.type === "pop" || e.type === "lost") { if (e.type === "lost") lose(); else { api.tone("hit", 1, 0.6); api.buzz(30); st.shake(0.4); } }
      }
      const sc = r.score(s);
      if (Math.floor(sc / 100) > Math.floor(best / 100)) { const [x, y] = st.toHost(BX, BY - 1.5); api.say(`${Math.floor(sc / 100) * 100} high!`, x, y, 4); api.chime(Math.min(12, 3 + sc / 100)); api.reward(4, 1, x, y); }
      best = Math.max(best, sc); api.score(sc);
      saveT += dt; if (saveT > 2) { saveT = 0; api.save(s); }
    },
    draw,
    sleep: () => (ready || over) && !bits.length,
    paused() { if (!over) { finger = null; ready = true; api.save(s); } },
  });
  function lose() {
    over = true; api.tone("boom", 1.6, 0.7); st.shake(0.6);
    for (let k = 0; k < 30; k++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 6; bits.push({ x: BX, y: BY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8, g: 2 }); }
    timer = window.setTimeout(() => api.end({ won: false, title: "Pop!", figures: [["Height", `${Math.floor(s.h)}`], ["Score", `${r.score(s)}`]], more: { label: "One more balloon", act: () => { r.rescue(s); over = false; ready = true; api.save(s); st.wake(); } } }), 900);
  }
  let shieldFill: CanvasGradient | null = null;
  function draw(c: CanvasRenderingContext2D) {
    const k = Math.min(1, s.h / 800), g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `hsl(${215 - k * 40},${55 + k * 10}%,${62 - k * 40}%)`); g.addColorStop(1, `hsl(${200 - k * 30},60%,${80 - k * 45}%)`); c.fillStyle = g; if (!scenic()) c.fillRect(0, 0, W, H);
    // Stars come out as the sky thins.
    if (k > 0.3) { for (let i = 0; i < 50; i++) { const sx = (i * 7.31) % W, sy = (i * 3.77 + s.h * 0.002 * (1 + (i % 3))) % H; c.globalAlpha = (k - 0.3) * (0.4 + ((i * 13) % 7) / 10); c.fillStyle = "#fff"; c.fillRect(sx, sy, 0.05, 0.05); } c.globalAlpha = 1; }
    // Puffy clouds: a shaded base under bright tops.
    for (const [x, y, z] of clouds) {
      const a = 0.75 - k * 0.5; if (a <= 0) continue;
      const puff = (list: number[][], dy: number) => { c.beginPath(); for (const [dx, oy, rr] of list) { c.moveTo(x + dx * z + rr * z, y + oy * z + dy); c.arc(x + dx * z, y + oy * z + dy, rr * z, 0, 7); } c.fill(); };
      c.fillStyle = `rgba(190,205,235,${a * 0.8})`; puff([[-0.9, 0.1, 0.55], [0, 0.05, 0.7], [0.9, 0.1, 0.5]], 0.12 * z);
      c.fillStyle = `rgba(255,255,255,${a})`; puff([[-0.9, 0.1, 0.5], [-0.3, -0.25, 0.6], [0.4, -0.15, 0.55], [0.95, 0.1, 0.42]], 0);
    }
    for (const o of s.orbs) drawGem(c, o.g, o.x, o.y, o.r * 1.05);
    // The balloon on its string.
    if (!over) {
      const blink = s.safe > 0 && Math.floor(s.safe * 8) % 2 === 0;
      if (!blink) {
        c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 0.04; c.beginPath(); c.moveTo(BX, BY + BR); c.quadraticCurveTo(BX + Math.sin(s.t * 2) * 0.2, BY + BR + 0.6, BX, BY + BR + 1.3); c.stroke();
        const bg = c.createRadialGradient(BX - 0.18, BY - 0.2, 0.05, BX, BY, BR * 1.1); bg.addColorStop(0, "#FFB3C0"); bg.addColorStop(0.6, ramps[2][1]); bg.addColorStop(1, ramps[2][0]);
        c.fillStyle = bg; c.beginPath(); c.ellipse(BX, BY, BR * 0.9, BR, 0, 0, 7); c.fill();
        c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.ellipse(BX - BR * 0.35, BY - BR * 0.4, BR * 0.16, BR * 0.28, -0.5, 0, 7); c.fill(); c.strokeStyle = "rgba(0,0,0,.12)"; c.lineWidth = 0.03; for (const m of [-0.45, 0.45]) { c.beginPath(); c.ellipse(BX, BY, BR * 0.9 * Math.abs(m), BR, 0, m > 0 ? -1.4 : 1.7, m > 0 ? 1.4 : 4.6); c.stroke(); } c.fillStyle = ramps[2][0]; c.beginPath(); c.moveTo(BX - 0.1, BY + BR + 0.08); c.lineTo(BX + 0.1, BY + BR + 0.08); c.lineTo(BX, BY + BR - 0.04); c.fill();
      }
    }
    // The shield.
    shieldFill ??= (() => { const sg = c.createRadialGradient(-SR * 0.3, -SR * 0.35, SR * 0.1, 0, 0, SR); sg.addColorStop(0, "rgba(230,250,255,.55)"); sg.addColorStop(0.7, "rgba(160,230,255,.22)"); sg.addColorStop(1, "rgba(120,210,255,.45)"); return sg; })();
    c.save(); c.translate(s.sx, s.sy); c.fillStyle = shieldFill; c.strokeStyle = "rgba(200,245,255,.95)"; c.lineWidth = 0.08; c.beginPath(); c.arc(0, 0, SR, 0, 7); c.fill(); c.stroke(); c.restore();
    c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 0.06; c.beginPath(); c.arc(s.sx, s.sy, SR * 0.75, 3.6, 4.5); c.stroke();
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.07, b.y - 0.07, 0.14, 0.14); } c.globalAlpha = 1;
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = "700 0.8px Figtree"; c.fillText(`${Math.floor(s.h)}`, W / 2, 0.8);
    if (ready && !over) { c.font = "700 0.5px Figtree"; c.fillText(s.t ? "Touch to carry on" : "Drag the shield. Keep the crystals off the balloon.", W / 2, H * 0.3); }
  }
  st.canvas.addEventListener("pointerdown", (e) => { if (over || api.paused || e.button > 0) return; st.wake(); ready = false; finger = st.toWorld(e); });
  st.canvas.addEventListener("pointermove", (e) => { if (finger) finger = st.toWorld(e); });
  const up = () => { finger = null; }; st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", up);
  api.score(r.score(s));

  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize: st.resize, relook: st.wake,
    pilot() { if (over || ready) return null; return st.toHost(...r.pilot(s)); },
    demo(): Gesture | null { if (over) return null; if (ready) return [st.toHost(s.sx, s.sy)]; const [x, y] = r.pilot(s); return [st.toHost(s.sx, s.sy), st.toHost(x, y)]; },
  };
}

// Moon Lander: hold to fire the engine, slide to tilt, and set down gently on the pad. Rules are in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import * as r from "./rules";

const { W, H } = r;

export function start(api: Api): Handle {
  const l = r.make(api.daily ? 14 : api.level, Math.floor(api.random() * 1e9));
  let s = r.ok(api.saved) && !api.saved.done ? api.saved as r.State : r.begin(l), ready = true, over = false, burn = false, tilt = 0, timer = 0, flame = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [], sky: HTMLCanvasElement | null = null, skyKey = "";
  const planet = [[5, 6], [1, 7], [3, 2], [4, 0]][api.level % 4];

  const st = stage(api, {
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 3 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      flame += ((burn && s.fuel > 0 && !s.done ? 1 : 0) - flame) * Math.min(1, dt * 14);
      if (ready || over) return;
      const ev: r.Event[] = []; r.step(l, s, dt, tilt, burn, ev);
      if (burn && s.fuel > 0 && Math.random() < 0.6) bits.push({ x: s.x - Math.sin(s.a) * 0.5, y: s.y + Math.cos(s.a) * 0.5, vx: -Math.sin(s.a) * 3 + (Math.random() - 0.5), vy: Math.cos(s.a) * 3, life: 0.3, g: 4 });
      if (burn && s.fuel > 0 && Math.random() < 0.15) api.tone("whoosh", 0.6, 0.25);
      for (const e of ev) {
        if (e.type === "landed") {
          over = true; const [x, y] = st.toHost(s.x, s.y), left = s.fuel / l.fuel, perfect = e.soft > 0.5 && left > 0.4;
          api.sound("surge"); api.chime(10); api.burst(x, y, planet[0], 1.4); api.reward(planet[0], 1 + Math.round(left * 3), x, y); api.say(perfect ? "Feather landing!" : "Landed", x, y - 40, 4);
          timer = window.setTimeout(() => api.end({ won: true, figures: [["Fuel left", `${Math.round(left * 100)}%`], ["Time", `${s.t.toFixed(1)} s`]], perfect }), 1200);
        } else {
          over = true; api.tone("boom", 0.8, 0.9); api.buzz(40); st.shake(0.8);
          for (let k = 0; k < 30; k++) { const a = Math.random() * 6.3, v = 1 + Math.random() * 4; bits.push({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 0.9, g: 2 }); }
          timer = window.setTimeout(() => api.end({ won: false, title: "Too hard a landing", text: "Come down straight, slowly, on the lit pad.", more: { label: "Try again", act: () => { s = r.begin(l); over = false; ready = true; burn = false; api.save(s); st.wake(); } } }), 900);
        }
      }
    },
    draw,
    sleep: () => (ready || over) && !bits.length && flame < 0.01,
    paused() { if (!over) { burn = false; ready = true; api.save(s); } },
  });
  function back() {
    const key = `${st.scale}`; if (sky && key === skyKey) return sky; skyKey = key;
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); sky = document.createElement("canvas"); sky.width = W * u; sky.height = H * u; const c = sky.getContext("2d")!; c.scale(u, u);
    c.fillStyle = "#070A18"; c.fillRect(0, 0, W, H);
    let k = 11; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 90; i++) { c.globalAlpha = 0.3 + rnd() * 0.7; c.fillStyle = "#fff"; c.fillRect(rnd() * W, rnd() * H * 0.7, 0.05, 0.05); }
    c.globalAlpha = 0.85; c.fillStyle = ramps[planet[1]][1]; c.beginPath(); c.arc(W * 0.8, 3, 1.4, 0, 7); c.fill(); c.globalAlpha = 1;
    c.fillStyle = mix(ramps[planet[0]][0], "#000", 0.35); c.beginPath(); c.moveTo(0, H); l.ground.forEach((g, i) => c.lineTo(i / 2, g)); c.lineTo(W, H); c.fill();
    c.strokeStyle = ramps[planet[0]][1]; c.lineWidth = 0.08; c.beginPath(); l.ground.forEach((g, i) => c.lineTo(i / 2, g)); c.stroke();
    return sky;
  }
  function draw(c: CanvasRenderingContext2D) {
    c.drawImage(back(), 0, 0, W, H);
    const py = r.groundAt(l, (l.pad[0] + l.pad[1]) / 2), glow = 0.6 + 0.4 * Math.sin(performance.now() / 200);
    c.fillStyle = `rgba(255,226,122,${glow})`; c.fillRect(l.pad[0], py - 0.1, l.pad[1] - l.pad[0], 0.14);
    for (const x of [l.pad[0], l.pad[1]]) { c.fillStyle = "#FF6B6B"; c.fillRect(x - 0.05, py - 0.5, 0.1, 0.5); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 3); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.06, b.y - 0.06, 0.12, 0.12); } c.globalAlpha = 1;
    if (!(over && s.done === "crashed")) {
      c.save(); c.translate(s.x, s.y); c.rotate(s.a);
      if (flame > 0.05) { c.fillStyle = "#FFB347"; c.beginPath(); c.moveTo(-0.16, 0.32); c.lineTo(0, 0.32 + flame * (0.6 + Math.random() * 0.3)); c.lineTo(0.16, 0.32); c.fill(); }
      c.strokeStyle = "#C9D3E6"; c.lineWidth = 0.06; c.beginPath(); c.moveTo(-0.22, 0.1); c.lineTo(-0.34, 0.42); c.moveTo(0.22, 0.1); c.lineTo(0.34, 0.42); c.stroke();
      c.fillStyle = "#E9F0FA"; c.beginPath(); c.roundRect(-0.3, -0.3, 0.6, 0.5, 0.12); c.fill(); c.fillStyle = ramps[1][2]; c.beginPath(); c.arc(0, -0.08, 0.12, 0, 7); c.fill();
      c.restore();
    }
    // Fuel, and whether the speed is safe to land.
    const safe = s.vy < 2.3 && Math.abs(s.vx) < 1.2 && Math.abs(s.a) < 0.3;
    c.fillStyle = "rgba(255,255,255,.15)"; c.fillRect(0.6, 0.6, 3, 0.28); c.fillStyle = s.fuel / l.fuel < 0.2 ? "#FF6B6B" : ramps[4][2]; c.fillRect(0.6, 0.6, 3 * (s.fuel / l.fuel), 0.28);
    c.font = "600 0.45px Figtree"; c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.fillText("Fuel", 0.6, 1.25);
    c.textAlign = "right"; c.fillStyle = safe ? "#7CF29C" : "#FF9A9A"; c.fillText(`Down ${s.vy.toFixed(1)}  Across ${Math.abs(s.vx).toFixed(1)}`, W - 0.5, 0.75);
    if (ready && !over) { c.textAlign = "center"; c.font = "700 0.65px Figtree"; c.fillStyle = "#fff"; c.fillText(s.t ? "Touch to carry on" : "Hold to fire, slide left or right to tilt", W / 2, H * 0.42, W - 0.6); if (!s.t) { c.font = "600 0.5px Figtree"; c.fillText("Land slowly and straight on the lit pad", W / 2, H * 0.42 + 0.8); } }
  }
  const aim = (e: PointerEvent) => { const [x] = st.toWorld(e); tilt = (x - W / 2) / (W / 2) * 1.2; };
  st.canvas.addEventListener("pointerdown", (e) => { if (over || api.paused) return; st.wake(); if (ready) ready = false; burn = true; aim(e); });
  st.canvas.addEventListener("pointermove", (e) => { if (burn) aim(e); });
  const lift = () => { burn = false; st.wake(); }; st.canvas.addEventListener("pointerup", lift); st.canvas.addEventListener("pointercancel", lift);
  api.status(`Pull ${l.gravity.toFixed(1)}${l.wind ? `  ·  wind ${l.wind > 0 ? "→" : "←"}` : ""}`);

  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize() { sky = null; st.resize(); }, relook() { sky = null; st.wake(); },
    // The careful pilot tilts by sliding and burns by holding: held when burning, lifted otherwise.
    pilot() { if (over) return null; if (ready) return st.toHost(W / 2, H / 2); const [t, b] = r.pilot(l, s); return b ? st.toHost(W / 2 + (t / 1.2) * (W / 2), H / 2) : null; },
    demo(): Gesture | null { return over ? null : [st.toHost(W / 2, H / 2)]; },
  };
}

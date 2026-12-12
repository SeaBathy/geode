// Gem Tap: tap the gems as they pop out of their holes. Leave the spiky rocks. Rules are in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

const { W, H } = r;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let ready = true, over = false, timer = 0, flash = 0, flashColour = "255,255,255", back: HTMLCanvasElement | null = null, backKey = "";
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [], rings: { x: number; y: number; t: number; g: number }[] = [];

  const st = stage(api, {
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 14 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      for (const q of rings) q.t += dt; rings = rings.filter((q) => q.t < 0.45);
      flash = Math.max(0, flash - dt * 3);
      if (ready || over) return;
      const ev: r.Event[] = []; r.step(s, dt, ev); handle(ev);
    },
    draw,
    sleep: () => (ready || over) && !bits.length && !rings.length && flash === 0,
    paused() { if (!over) { ready = true; api.save(s); } },
  });
  function shatter(x: number, y: number, g: number, n: number) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 5; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, life: 0.5 + Math.random() * 0.3, g }); } }
  function handle(ev: r.Event[]) {
    for (const e of ev) {
      if (e.type === "got") {
        const [x, y] = r.holeAt(e.hole), [hx, hy] = st.toHost(x, y - 0.6), h = s.holes[e.hole];
        rings.push({ x, y: y - 0.6, t: 0, g: h?.g ?? 4 });
        if (e.kind === "heart") { api.tone("power", 1.1, 0.6); api.say("+1 heart", hx, hy - 20, 1); shatter(x, y - 0.6, 1, 12); }
        else if (e.kind === "clock") { api.tone("whoosh", 0.6, 0.6); api.say("Slow time", hx, hy - 20, 2); flash = 1; flashColour = "120,190,255"; shatter(x, y - 0.6, 2, 12); }
        else {
          const g = e.kind === "gold" ? 4 : h?.g ?? 0;
          shatter(x, y - 0.6, g, e.kind === "gold" ? 18 : 8);
          api.tone(e.kind === "gold" ? "coin" : "pop", 0.9 + Math.min(0.7, e.streak * 0.025), 0.55); api.buzz(e.kind === "gold" ? 14 : 5);
          if (e.points > 1) api.say(`+${e.points}`, hx, hy - 16, g);
          if (e.streak && e.streak % 10 === 0) { api.say(`×${1 + e.streak / 10} streak!`, api.width / 2, api.height * 0.2, 4); api.chime(Math.min(12, 3 + e.streak / 10)); }
          if (e.kind === "gold") api.reward(4, 1, hx, hy);
          api.score(s.score);
        }
      } else if (e.type === "crack") { const [x, y] = r.holeAt(e.hole); api.tone("thud", 1.6, 0.5); api.buzz(6); shatter(x, y - 0.6, s.holes[e.hole]?.g ?? 0, 4); }
      else if (e.type === "rock") { const [x, y] = r.holeAt(e.hole); api.tone("hit", 0.7, 0.7); api.buzz(30); st.shake(0.35); flash = 1; flashColour = "255,80,100"; for (let k = 0; k < 10; k++) bits.push({ x, y: y - 0.6, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 5, life: 0.6, g: -1 }); }
      else if (e.type === "missed") { api.tone("lose", 1.6, 0.35); api.buzz(16); flash = 0.7; flashColour = "255,80,100"; }
      else if (e.type === "empty") api.tone("click", 0.6, 0.25);
      else if (e.type === "rush") { api.sound("surge"); api.say("Gem rush!", api.width / 2, api.height * 0.25, 4); flash = 1; flashColour = "255,215,121"; }
      else if (e.type === "lost") lose();
    }
    if (ev.some((e) => e.type !== "empty")) api.save(s);
  }
  function lose() {
    over = true; api.tone("boom", 1.3, 0.5); st.shake(0.5);
    timer = window.setTimeout(() => api.end({ won: false, title: "Out of hearts", figures: [["Score", `${s.score}`], ["Best streak", `${s.best}`], ["Time", `${Math.round(s.t)} s`]], more: { label: "Two more hearts", act: () => { r.rescue(s); over = false; ready = true; api.save(s); st.wake(); } } }), 800);
  }
  function backdrop() {
    const key = `${st.scale} ${api.look.scheme.light}`; if (back && key === backKey) return back; backKey = key;
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); back = document.createElement("canvas"); back.width = W * u; back.height = H * u; const c = back.getContext("2d")!; c.scale(u, u);
    const light = api.look.scheme.light, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, light ? "#E9DCC6" : "#2A1F3D"); g.addColorStop(1, light ? "#C9B293" : "#140F22"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // Little crystals in the rock wall.
    let q = 7; const rand = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let k = 0; k < 40; k++) { c.globalAlpha = 0.15 + rand() * 0.2; drawGem(c, Math.floor(rand() * 6), rand() * W, 2.5 + rand() * (H - 2.5), 0.08 + rand() * 0.12); } c.globalAlpha = 1;
    for (let i = 0; i < r.COLS * r.ROWS; i++) {
      const [x, y] = r.holeAt(i);
      c.fillStyle = light ? "#8E7558" : "#3A2D52"; c.beginPath(); c.ellipse(x, y + 0.08, 1.2, 0.46, 0, 0, 7); c.fill();
      c.fillStyle = light ? "#2E2218" : "#07050C"; c.beginPath(); c.ellipse(x, y, 1.05, 0.36, 0, 0, 7); c.fill();
    }
    return back;
  }
  function rock(c: CanvasRenderingContext2D, x: number, y: number, R: number) {
    c.fillStyle = "#6C6F7A"; c.beginPath();
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, d = k % 2 ? R * 0.7 : R * 1.15; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.fill();
    c.fillStyle = "#9095A2"; c.beginPath(); c.arc(x - R * 0.2, y - R * 0.2, R * 0.45, 0, 7); c.fill();
    c.fillStyle = "#FF5A6E"; c.beginPath(); c.arc(x - R * 0.25, y - R * 0.05, R * 0.1, 0, 7); c.arc(x + R * 0.25, y - R * 0.05, R * 0.1, 0, 7); c.fill();
  }
  function heart(c: CanvasRenderingContext2D, x: number, y: number, R: number, fill: string) { c.fillStyle = fill; c.beginPath(); c.moveTo(x, y + R * 0.8); c.bezierCurveTo(x - R * 1.4, y - R * 0.2, x - R * 0.6, y - R * 1.2, x, y - R * 0.45); c.bezierCurveTo(x + R * 0.6, y - R * 1.2, x + R * 1.4, y - R * 0.2, x, y + R * 0.8); c.fill(); }
  function draw(c: CanvasRenderingContext2D) {
    c.drawImage(backdrop(), 0, 0, W, H);
    const S = api.look.scheme;
    s.holes.forEach((h, i) => {
      if (!h) return;
      const [x, y] = r.holeAt(i), rise = h.gone ? 1 : Math.min(1, h.t / r.RISE, Math.max(0, (h.up + r.RISE * 2 - h.t) / r.RISE)), R = 0.72;
      if (h.gone) { const k = 1 + h.t * 3; c.globalAlpha = Math.max(0, 1 - h.t * 4); if (h.kind === "rock") rock(c, x, y - 0.6, R * k); c.globalAlpha = 1; return; }
      const cy = y - 0.6 * rise + (1 - rise) * 0.6;
      // Only the part above the hole's lip shows.
      c.save(); c.beginPath(); c.rect(x - 2, cy - 2, 4, y - cy + 2); c.ellipse(x, y, 1.05, 0.36, 0, 0, Math.PI); c.clip();
      const warn = h.t > h.up * 0.75 && h.kind !== "rock";
      if (h.kind === "rock") rock(c, x, cy, R);
      else if (h.kind === "heart") heart(c, x, cy, R * 0.8, "#FF6B8B");
      else if (h.kind === "clock") { c.fillStyle = "#7CC4FF"; c.beginPath(); c.arc(x, cy, R * 0.8, 0, 7); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 0.1; c.beginPath(); c.moveTo(x, cy); c.lineTo(x, cy - R * 0.5); c.moveTo(x, cy); c.lineTo(x + R * 0.35, cy + 0.1); c.stroke(); }
      else {
        const g = h.kind === "gold" ? 4 : h.g, size = h.kind === "tough" ? R * 1.15 : R;
        if (h.kind === "gold") { c.fillStyle = `rgba(255,226,122,${0.3 + Math.sin(h.t * 20) * 0.15})`; c.beginPath(); c.arc(x, cy, R * 1.4, 0, 7); c.fill(); }
        drawGem(c, g, x, cy, size * (warn ? 1 + Math.sin(h.t * 40) * 0.05 : 1));
        if (h.kind === "tough") { c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 0.08; c.beginPath(); if (h.hits < 2) { c.moveTo(x - 0.3, cy - 0.4); c.lineTo(x, cy); c.lineTo(x - 0.15, cy + 0.35); c.moveTo(x, cy); c.lineTo(x + 0.35, cy - 0.1); } else { c.arc(x, cy, size * 1.05, 0, 7); } c.stroke(); }
      }
      c.restore();
    });
    for (const q of rings) { c.strokeStyle = `rgba(255,255,255,${1 - q.t / 0.45})`; c.lineWidth = 0.1; c.beginPath(); c.arc(q.x, q.y, 0.6 + q.t * 3, 0, 7); c.stroke(); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = b.g < 0 ? "#8B8F9A" : ramps[b.g][2]; c.beginPath(); c.moveTo(b.x, b.y - 0.12); c.lineTo(b.x + 0.08, b.y); c.lineTo(b.x, b.y + 0.12); c.lineTo(b.x - 0.08, b.y); c.fill(); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(${flashColour},${flash * 0.18})`; c.fillRect(0, 0, W, H); }
    if (s.slow > 0) { c.fillStyle = `rgba(120,190,255,${Math.min(0.12, s.slow * 0.05)})`; c.fillRect(0, 0, W, H); }
    if (s.rush > 0) { c.strokeStyle = `rgba(255,215,121,${0.5 + Math.sin(s.t * 12) * 0.3})`; c.lineWidth = 0.2; c.strokeRect(0.1, 0.1, W - 0.2, H - 0.2); }
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.light ? "#3A2A18" : "#fff"; c.font = "700 1.1px Figtree"; c.fillText(`${s.score}`, W / 2, 1.2);
    for (let k = 0; k < 3; k++) heart(c, W / 2 - 0.7 + k * 0.7, 2.2, 0.22, k < s.hearts ? "#FF6B8B" : "rgba(128,128,128,.35)");
    if (s.streak >= 5) { c.font = "700 0.45px Figtree"; c.fillStyle = S.light ? "#9A6200" : "#FFD779"; c.fillText(`Streak ${s.streak}  ×${1 + Math.floor(s.streak / 10)}`, W / 2, 2.9); }
    if (ready && !over) { c.font = "700 0.6px Figtree"; c.fillStyle = S.light ? "#3A2A18" : "#fff"; c.fillText(s.t ? "Tap to carry on" : "Tap the gems. Leave the rocks!", W / 2, H - 1.2); }
  }
  st.canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused || e.button > 0) return; st.wake();
    if (ready) { ready = false; return; }
    const [x, y] = st.toWorld(e); let best = -1, d = 1.5;
    for (let i = 0; i < r.COLS * r.ROWS; i++) { const [hx, hy] = r.holeAt(i), q = Math.hypot(x - hx, (y - (hy - 0.5)) * 0.9); if (q < d) { d = q; best = i; } }
    if (best < 0) return;
    const ev: r.Event[] = []; r.tap(s, best, ev); handle(ev);
  });
  api.score(s.score);

  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize() { back = null; st.resize(); }, relook() { back = null; st.wake(); },
    demo(): Gesture | null {
      if (over) return null;
      if (ready) return [st.toHost(W / 2, H / 2)];
      const i = r.want(s); if (i < 0) return null;
      const [x, y] = r.holeAt(i); return [st.toHost(x, y - 0.6)];
    },
  };
}

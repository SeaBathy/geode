// Rock Drift: a little ship in a field of crystal rocks. Hold to steer it; it fires by itself. Rules are in rules.ts.
import { fetchPics, pic } from "../../arcade/pics";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { ramps } from "../../art";
import * as r from "./rules";

const { W, H } = r;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let finger: [number, number] | null = null, ready = true, over = false, timer = 0, saveT = 0, stars: [number, number, number][] = [];
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [], rockArt = new Map<string, HTMLCanvasElement>();
  for (let i = 0; i < 70; i++) stars.push([Math.random() * W, Math.random() * H, 0.3 + Math.random() * 0.7]);

  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      if (ready || over) return;
      const ev: r.Event[] = []; r.step(s, dt, finger, ev);
      for (const e of ev) {
        if (e.type === "split") {
          for (let k = 0; k < 6 + e.size * 6 && bits.length < 220; k++) { const a = Math.random() * 6.3, v = 1 + Math.random() * 4; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, g: e.gem }); }
          api.tone(e.size === 2 ? "thud" : e.size === 1 ? "boom" : "pop", e.size === 1 ? 1.8 : 1 + Math.min(1, s.chain * 0.04), 0.35);
          if (e.size === 2) st.shake(0.2);
          if (s.chain && s.chain % 10 === 0) { const [x, y] = st.toHost(e.x, e.y); api.say(`Chain ×${s.chain}`, x, y, e.gem); api.reward(e.gem, 1, x, y); api.chime(Math.min(12, 2 + s.chain / 10)); }
          api.score(s.score);
        } else if (e.type === "shot") api.tone("zap", 2.2, 0.06);
        else if (e.type === "wave") { const [x, y] = st.toHost(W / 2, H * 0.35); api.say(`Wave ${e.n} cleared`, x, y, 4); api.sound("surge", 0.6); api.reward(4, 1 + Math.floor(e.n / 2), x, y); api.save(s); }
        else if (e.type === "drop") { api.tone("power"); api.say(e.kind === "spread" ? "Triple shot" : "Shield", ...st.toHost(s.x, s.y - 1), 1); }
        else if (e.type === "saved") { api.tone("bounce", 0.6); st.shake(0.3); }
        else if (e.type === "lost") lose();
      }
      if ((saveT += dt) > 3) { saveT = 0; api.save(s); }
    },
    draw,
    sleep: () => (ready || over) && !bits.length,
    paused() { if (!over) { finger = null; ready = true; api.save(s); } },
  });
  function lose() {
    over = true; api.tone("boom", 0.7, 0.8); api.buzz(40); st.shake(0.7);
    for (let k = 0; k < 30; k++) { const a = Math.random() * 6.3, v = 1 + Math.random() * 5; bits.push({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8, g: 1 }); }
    timer = window.setTimeout(() => api.end({ won: false, title: "Hit by a rock", figures: [["Score", `${s.score}`], ["Wave", `${s.wave}`]], more: { label: "Carry on, with the space cleared", act: () => { r.rescue(s); over = false; ready = true; api.save(s); st.wake(); } } }), 800);
  }
  const art = (n: string) => `./space/${n}.webp`; fetchPics(["ship", ...Array.from({ length: 7 }, (_, i) => `drift${i}`)].map(art), () => st.wake());
  function rock(size: number, gem: number) {
    const key = `${size} ${gem} ${st.scale}`; let e = rockArt.get(key); if (e) return e;
    const rad = r.SIZE[size], u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))), px = Math.ceil(rad * 2.9 * u);
    e = pic(art(`drift${gem % 7}`), px) ?? undefined; if (!e) return null;
    rockArt.set(key, e); return e;
  }
  let nebula: HTMLCanvasElement | null = null;
  let glow: HTMLCanvasElement | null = null;
  function shine() { if (glow) return glow; glow = document.createElement("canvas"); glow.width = glow.height = 48; const n = glow.getContext("2d")!, g = n.createRadialGradient(24, 24, 1, 24, 24, 24); g.addColorStop(0, "rgba(255,244,190,1)"); g.addColorStop(0.35, "rgba(255,205,100,.55)"); g.addColorStop(1, "rgba(255,170,70,0)"); n.fillStyle = g; n.fillRect(0, 0, 48, 48); return glow; }
  function draw(c: CanvasRenderingContext2D) {
    if (!nebula) {
      // A soft nebula behind the stars, painted once.
      nebula = document.createElement("canvas"); nebula.width = 256; nebula.height = Math.round(256 * H / W); const n = nebula.getContext("2d")!; n.fillStyle = "#070A18"; n.fillRect(0, 0, nebula.width, nebula.height);
      for (const [fx, fy, fr, col] of [[0.25, 0.3, 0.55, "rgba(110,60,170,.35)"], [0.8, 0.65, 0.5, "rgba(40,110,170,.3)"], [0.55, 0.9, 0.4, "rgba(170,60,110,.22)"]] as const) { const g = n.createRadialGradient(fx * 256, fy * nebula.height, 2, fx * 256, fy * nebula.height, fr * 256); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); n.fillStyle = g; n.fillRect(0, 0, 256, nebula.height); }
    }
    { const ex = st.left / st.scale + 0.1, ey = st.top / st.scale + 0.1; c.drawImage(nebula, -ex, -ey, W + ex * 2, H + ey * 2); }
    for (const [x, y, b] of stars) { c.globalAlpha = b; c.fillStyle = "#fff"; c.fillRect(x, y, 0.05, 0.05); } c.globalAlpha = 1;
    // Everything near an edge is drawn on the far side too.
    const each = (x: number, y: number, rad: number, f: (x: number, y: number) => void) => { for (const dx of [0, x < rad ? W : x > W - rad ? -W : 0]) for (const dy of [0, y < rad ? H : y > H - rad ? -H : 0]) { if (dx || dy || (!dx && !dy)) f(x + dx, y + dy); if (!dx && !dy) continue; } };
    for (const d of s.drops) { c.globalAlpha = Math.min(1, d.life); c.fillStyle = d.kind === "spread" ? ramps[4][2] : ramps[1][2]; c.beginPath(); c.arc(d.x, d.y, 0.32, 0, 7); c.fill(); c.fillStyle = "#fff"; c.font = "700 0.4px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(d.kind === "spread" ? "3" : "S", d.x, d.y + 0.02); } c.globalAlpha = 1;
    for (const q of s.rocks) { const img = rock(q.size, q.gem), rad = r.SIZE[q.size]; if (img) each(q.x, q.y, rad, (x, y) => { c.save(); c.translate(x, y); c.rotate(q.a); c.drawImage(img, -rad * 1.42, -rad * 1.42, rad * 2.84, rad * 2.84); c.restore(); }); }
    for (const b of s.shots) { c.drawImage(shine(), b.x - 0.34, b.y - 0.34, 0.68, 0.68); c.fillStyle = "#FFFBE0"; c.fillRect(b.x - 0.06, b.y - 0.06, 0.12, 0.12); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = ramps[b.g][3]; c.fillRect(b.x - 0.05, b.y - 0.05, 0.1, 0.1); } c.globalAlpha = 1;
    if (!over) each(s.x, s.y, 0.6, (x, y) => {
      c.save(); c.translate(x, y); c.rotate(s.a); if (s.safe && Math.floor(s.t * 10) % 2) c.globalAlpha = 0.4;
      if (finger && Math.hypot(r.gap(s.x, finger[0], W), r.gap(s.y, finger[1], H)) > 1.6) { for (const side of [-0.16, 0.16]) for (const [l, w, col] of [[0.62, 0.11, "rgba(255,120,60,.75)"], [0.36, 0.06, "#FFF1C0"]] as const) { c.fillStyle = col; c.beginPath(); c.moveTo(-0.55, side - w); c.quadraticCurveTo(-0.7, side, -0.55 - l - Math.random() * 0.2, side); c.quadraticCurveTo(-0.7, side, -0.55, side + w); c.fill(); } }
      { const e = pic(art("ship"), 1.5 * st.scale * Math.min(devicePixelRatio || 1, 2.5)); if (e) { c.save(); c.rotate(Math.PI / 2); c.drawImage(e, -0.75, -0.75, 1.5, 1.5); c.restore(); } }
      if (s.shield) { c.strokeStyle = "rgba(120,220,255,.8)"; c.lineWidth = 0.06; c.beginPath(); c.arc(0, 0, 0.62, 0, 7); c.stroke(); }
      c.restore();
    });
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = "700 1px Figtree"; c.fillText(`${s.score}`, W / 2, 1.2); c.font = "600 0.5px Figtree"; c.fillStyle = "rgba(255,255,255,.7)"; c.fillText(`Wave ${s.wave}${s.chain >= 5 ? `  ·  chain ${s.chain}` : ""}`, W / 2, 2);
    if (ready && !over) { c.font = "700 0.65px Figtree"; c.fillStyle = "#fff"; c.fillText(s.score ? "Touch to carry on" : "Hold to steer: near the ship to turn, further away to fly", W / 2, H * 0.72, W - 0.6); if (!s.score) { c.font = "600 0.5px Figtree"; c.fillText("The guns fire by themselves", W / 2, H * 0.72 + 0.8); } }
  }
  const place = (e: PointerEvent) => { finger = st.toWorld(e); };
  st.canvas.addEventListener("pointerdown", (e) => { if (over || api.paused) return; st.wake(); if (ready) ready = false; place(e); });
  st.canvas.addEventListener("pointermove", (e) => { if (finger) place(e); });
  const lift = () => { finger = null; }; st.canvas.addEventListener("pointerup", lift); st.canvas.addEventListener("pointercancel", lift);
  api.score(s.score);

  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize() { rockArt = new Map(); st.resize(); }, relook: st.wake,
    pilot() { if (over) return null; const [x, y] = r.pilot(s); return st.toHost(((x % W) + W) % W, ((y % H) + H) % H); },
    demo(): Gesture | null { if (over) return null; const [x, y] = r.pilot(s); return [st.toHost(((x % W) + W) % W, ((y % H) + H) % H)]; },
  };
}

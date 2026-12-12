// Canyon Rally: drag left and right to steer. Stay on the road, pass the slow cars, grab the gems. Rules are in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

const { W, H, CAR_Y } = r;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let finger: number | null = null, ready = true, over = false, timer = 0, flash = 0, saveT = 0, sinceNear = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];
  const Y = (z: number) => CAR_Y - (z - s.z);

  const st = stage(api, {
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      flash = Math.max(0, flash - dt * 3); sinceNear += dt;
      if (ready || over) return;
      if (finger !== null) r.steer(s, finger, dt);
      const ev: r.Event[] = []; r.step(s, dt, ev);
      for (const e of ev) {
        if (e.type === "gem") { api.tone("coin", 1 + (s.gems % 4) * 0.08, 0.35); for (let k = 0; k < 6; k++) bits.push({ x: e.x, y: CAR_Y - 0.5, vx: (Math.random() - 0.5) * 4, vy: -2 - Math.random() * 3, life: 0.4, g: 4 }); if (s.gems % 10 === 0) { api.chime(Math.min(12, 2 + s.gems / 10)); api.reward(4, 1, ...st.toHost(s.x, CAR_Y - 1)); } }
        else if (e.type === "boost") { api.tone("rise", 1.1, 0.6); api.say("Boost!", ...st.toHost(s.x, CAR_Y - 2), 4); }
        else if (e.type === "crash") { flash = 1; st.shake(0.5); api.tone("boom", 1.2, 0.7); api.buzz(40); for (let k = 0; k < 20; k++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 5; bits.push({ x: e.x, y: CAR_Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6, g: 0 }); } api.save(s); }
        else if (e.type === "pass" && e.close && sinceNear > 0.5) { sinceNear = 0; api.tone("whoosh", 1.4, 0.4); api.say("Close!", ...st.toHost(s.x, CAR_Y - 1.5), 2); }
        else if (e.type === "lost") lose();
      }
      api.score(s.score);
      saveT += dt; if (saveT > 2) { saveT = 0; api.save(s); }
    },
    draw,
    sleep: () => (ready || over) && !bits.length && flash === 0,
    paused() { if (!over) { finger = null; ready = true; api.save(s); } },
  });
  function lose() {
    over = true; api.tone("lose");
    timer = window.setTimeout(() => api.end({ won: false, title: "Out of the race", figures: [["Score", `${s.score}`], ["Distance", `${Math.round(s.z / 10)}`], ["Gems", `${s.gems}`], ["Close passes", `${s.near}`]], more: { label: "Two more hearts", act: () => { r.rescue(s); over = false; ready = true; api.save(s); st.wake(); } } }), 800);
  }
  function car(c: CanvasRenderingContext2D, x: number, y: number, g: number, me: boolean) {
    const q = ramps[g];
    c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.roundRect(x - 0.36, y - 0.62, 0.8, 1.3, 0.22); c.fill();
    c.fillStyle = q[1]; c.beginPath(); c.roundRect(x - 0.4, y - 0.7, 0.8, 1.3, 0.24); c.fill();
    c.fillStyle = q[2]; c.beginPath(); c.roundRect(x - 0.32, y - 0.62, 0.64, 0.3, 0.12); c.fill();
    c.fillStyle = "rgba(20,30,50,.85)"; c.beginPath(); c.roundRect(x - 0.3, y - 0.25, 0.6, 0.3, 0.08); c.fill(); c.fillRect(x - 0.28, y + 0.25, 0.56, 0.18);
    if (me) { c.fillStyle = "#FFE9A8"; c.fillRect(x - 0.32, y - 0.74, 0.16, 0.08); c.fillRect(x + 0.16, y - 0.74, 0.16, 0.08); }
  }
  function draw(c: CanvasRenderingContext2D) {
    // Canyon floor, then the road as a few long shapes rather than many strips.
    c.fillStyle = "#93502F"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#9C5634"; const off = (s.z % 6) ; for (let y = -6 + off; y < H + 6; y += 6) c.fillRect(0, y, W, 3);
    const rows: [number, number, number][] = []; for (let y = -0.5; y <= H + 0.6; y += 0.5) { const z = s.z + (CAR_Y - y); rows.push([y, r.mid(z), r.half(z)]); }
    const band = (from: (m: number, h: number) => number, to: (m: number, h: number) => number, fill: string) => { c.fillStyle = fill; c.beginPath(); rows.forEach(([y, m, h], i) => (i ? c.lineTo(from(m, h), y) : c.moveTo(from(m, h), y))); for (let i = rows.length - 1; i >= 0; i--) { const [y, m, h] = rows[i]; c.lineTo(to(m, h), y); } c.fill(); };
    band((m, h) => m - h - 0.18, (m, h) => m + h + 0.18, "#F1EFE6");
    band((m, h) => m - h, (m, h) => m + h, "#3E3B44");
    // Red and white kerbs, and the lane lines, as dashes that slide with the road.
    c.lineWidth = 0.18; c.setLineDash([1.5, 1.5]); c.lineDashOffset = -(s.z % 3);
    for (const side of [-1, 1]) { c.strokeStyle = "#C0283A"; c.beginPath(); rows.forEach(([y, m, h], i) => (i ? c.lineTo(m + side * (h + 0.09), y) : c.moveTo(m + side * (h + 0.09), y))); c.stroke(); }
    c.lineWidth = 0.06; c.strokeStyle = "rgba(255,255,255,.55)";
    for (const lane of [-1, 1]) { c.beginPath(); rows.forEach(([y, m, h], i) => (i ? c.lineTo(m + lane * h * 0.31, y) : c.moveTo(m + lane * h * 0.31, y))); c.stroke(); }
    c.setLineDash([]);
    for (const p of s.picks) { const y = Y(p.z); if (y < -1 || y > H + 1) continue; const x = r.laneX(p.z, p.lane); if (p.kind === "gem") drawGem(c, 4, x, y, 0.24); else { c.fillStyle = "#FFD779"; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x - 0.4, y + 0.3 - k * 0.3); c.lineTo(x, y - k * 0.3); c.lineTo(x + 0.4, y + 0.3 - k * 0.3); c.lineTo(x + 0.4, y + 0.42 - k * 0.3); c.lineTo(x, y + 0.12 - k * 0.3); c.lineTo(x - 0.4, y + 0.42 - k * 0.3); c.fill(); } } }
    for (const k of s.cars) { const y = Y(k.z); if (y < -1.5 || y > H + 1.5) continue; car(c, r.laneX(k.z, k.lane), y, k.g === 0 ? 5 : k.g, false); }
    if (!over && !(s.hurt > 0 && Math.floor(s.hurt * 10) % 2 === 0)) car(c, s.x, CAR_Y, 0, true);
    if (s.boost > 0) { c.fillStyle = `rgba(255,215,121,${0.4 + Math.random() * 0.3})`; c.beginPath(); c.moveTo(s.x - 0.2, CAR_Y + 0.62); c.lineTo(s.x, CAR_Y + 1.3 + Math.random() * 0.4); c.lineTo(s.x + 0.2, CAR_Y + 0.62); c.fill(); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2.5); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.06, b.y - 0.06, 0.12, 0.12); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(255,80,60,${flash * 0.25})`; c.fillRect(0, 0, W, H); }
    if (s.off > 0) { c.fillStyle = `rgba(255,200,120,${Math.min(0.25, s.off * 0.4)})`; c.fillRect(0, 0, W, H); }
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = "700 0.8px Figtree"; c.fillText(`${s.score}`, W / 2, 0.8);
    for (let k = 0; k < 3; k++) { c.fillStyle = k < s.hearts ? "#FF6B8B" : "rgba(255,255,255,.25)"; c.beginPath(); c.arc(W / 2 - 0.5 + k * 0.5, 1.55, 0.14, 0, 7); c.fill(); }
    c.font = "600 0.36px Figtree"; c.fillStyle = "rgba(255,255,255,.75)"; c.fillText(`${Math.round(s.v * 9)} km/h`, W - 1.2, 0.8);
    if (ready && !over) { c.font = "700 0.5px Figtree"; c.fillStyle = "#fff"; c.fillText(s.t ? "Touch to carry on" : "Drag left and right to steer", W / 2, H * 0.45); }
  }
  st.canvas.addEventListener("pointerdown", (e) => { if (over || api.paused || e.button > 0) return; st.wake(); ready = false; finger = st.toWorld(e)[0]; });
  st.canvas.addEventListener("pointermove", (e) => { if (finger !== null) finger = st.toWorld(e)[0]; });
  const up = () => { finger = null; }; st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", up);
  api.score(s.score);

  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize: st.resize, relook: st.wake,
    pilot() { if (over || ready) return null; return st.toHost(r.pilot(s), CAR_Y + 1.5); },
    demo(): Gesture | null { if (over) return null; if (ready) return [st.toHost(s.x, CAR_Y + 1.5)]; return [st.toHost(s.x, CAR_Y + 1.5), st.toHost(r.pilot(s), CAR_Y + 1.5)]; },
  };
}

// Colour Gate: tap to hop up through turning gates, only through the part that matches your colour.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

const W = r.W, H = 20, LOW = 6;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let cam = s.y - LOW, ready = true, over = false, timer = 0, flash = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];
  const shade = (k: number) => ramps[k];

  const st = stage(api, {
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 10 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      flash = Math.max(0, flash - dt * 3);
      if (ready || over) return;
      const ev: r.Event[] = []; r.step(s, dt, ev);
      cam = Math.max(cam, s.y - LOW);
      for (const e of ev) {
        if (e.type === "star") { const [x, y] = st.toHost(W / 2, H - (e.y - cam)); api.tone("sparkle", 1 + Math.min(1, s.score * 0.03)); api.chime(Math.min(12, 2 + (s.score % 10))); api.burst(x, y, 4, 0.5); if (s.score % 5 === 0) api.reward(4, 1, x, y); api.score(s.score); api.save(s); }
        else if (e.type === "swap") { flash = 1; api.tone("zap", 1.3, 0.4); for (let k = 0; k < 14; k++) { const a = Math.random() * 6.3; bits.push({ x: W / 2, y: e.y, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, life: 0.5, g: e.colour }); } }
        else if (e.type === "pass") api.tone("pluck", 1.2, 0.3);
        else if (e.type === "lost") lose();
      }
    },
    draw,
    sleep: () => (ready || over) && !bits.length && flash === 0,
    paused() { if (!over) { ready = true; api.save(s); } },
  });
  function lose() {
    over = true; api.tone("boom", 1.4, 0.5); api.buzz(30); st.shake(0.5);
    for (let k = 0; k < 24; k++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 5; bits.push({ x: W / 2, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8, g: r.COLOURS[s.colour] }); }
    timer = window.setTimeout(() => api.end({ won: false, title: "Wrong colour", figures: [["Stars", `${s.score}`]], more: { label: "Carry on from below the gate", act: () => { r.rescue(s); cam = s.y - LOW; over = false; ready = true; api.save(s); st.wake(); } } }), 700);
  }
  function draw(c: CanvasRenderingContext2D) {
    const S = api.look.scheme, Y = (y: number) => H - (y - cam);
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, S.light ? "#E8EEF2" : "#0B1022"); bg.addColorStop(1, S.light ? "#CFDCE4" : "#1A1436"); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    // Specks of light drift past slower than the gates.
    for (let i = 0; i < 40; i++) { const x = (i * 3.71) % W, y = ((i * 5.13 + cam * (0.2 + (i % 3) * 0.15)) % (H + 1)); c.globalAlpha = 0.15 + (i % 4) * 0.08; c.fillStyle = S.light ? "#7A8FA0" : "#fff"; c.fillRect(x, y, 0.06, 0.06); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(255,255,255,${flash * 0.12})`; c.fillRect(0, 0, W, H); }
    for (const g of s.gates) {
      const y = Y(g.y); if (y < -4 || y > H + 4) continue;
      if (g.kind === "bar") { const off = ((g.at * 2) % W + W) % W; for (let k = -1; k < 5; k++) { c.fillStyle = shade(r.COLOURS[((k % 4) + 4) % 4])[1]; c.fillRect(off + k * (W / 4) - W, y - r.BAND / 2, W / 4 - 0.06, r.BAND); c.fillRect(off + k * (W / 4), y - r.BAND / 2, W / 4 - 0.06, r.BAND); } continue; }
      for (const [rad, at] of g.kind === "pair" ? [[g.r, g.at], [g.r * 0.7, -g.at]] : [[g.r, g.at]]) {
        for (let q = 0; q < 4; q++) {
          const a0 = -(at + q * Math.PI / 2) - Math.PI / 2 + 0.03, a1 = -(at + q * Math.PI / 2) - 0.03, sh = shade(r.COLOURS[q]); c.lineCap = "butt";
          if (!S.light) { c.globalAlpha = 0.25; c.strokeStyle = sh[2]; c.lineWidth = r.BAND * 2.2; c.beginPath(); c.arc(W / 2, y, rad, a0, a1); c.stroke(); c.globalAlpha = 1; }
          c.strokeStyle = sh[1]; c.lineWidth = r.BAND; c.beginPath(); c.arc(W / 2, y, rad, a0, a1); c.stroke();
          c.strokeStyle = sh[3] ?? sh[2]; c.lineWidth = r.BAND * 0.22; c.beginPath(); c.arc(W / 2, y, rad - r.BAND * 0.25, a0 + 0.02, a1 - 0.02); c.stroke();
        }
      }
    }
    for (const o of s.orbs) {
      if (o.taken) continue; const y = Y(o.y); if (y < -1 || y > H + 1) continue;
      if (o.star) { c.fillStyle = "#fff"; c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, d = k % 2 ? 0.16 : 0.36; c.lineTo(W / 2 + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill(); }
      else for (let q = 0; q < 4; q++) { c.fillStyle = shade(r.COLOURS[q])[2]; c.beginPath(); c.moveTo(W / 2, y); c.arc(W / 2, y, 0.3, q * Math.PI / 2, (q + 1) * Math.PI / 2); c.fill(); }
    }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = shade(b.g)[2]; c.fillRect(b.x - 0.07, Y(b.y) - 0.07, 0.14, 0.14); } c.globalAlpha = 1;
    if (!over) drawGem(c, r.COLOURS[s.colour], W / 2, Y(s.y), r.BALL * 1.2);
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.light ? "#1B3B35" : "#fff"; c.font = "700 1.3px Figtree"; c.fillText(`${s.score}`, W / 2, 1.6);
    if (ready && !over) { c.font = "700 0.65px Figtree"; c.fillText(s.score ? "Tap to carry on" : "Tap to hop", W / 2, H - 3); if (!s.score) { c.font = "600 0.5px Figtree"; c.fillText("Pass only through your own colour", W / 2, H - 2.2); } }
  }
  const down = (e: PointerEvent) => { if (over || api.paused || e.button > 0) return; st.wake(); if (ready) { ready = false; } r.tap(s); api.tone("jump", 1 + Math.random() * 0.1, 0.4); api.buzz(3); };
  st.canvas.addEventListener("pointerdown", down);
  api.score(s.score);

  const spot = (): [number, number] => [api.width / 2, api.height * 0.7];
  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize: st.resize, relook: st.wake,
    demo(): Gesture | null { if (over) return null; if (ready) return [spot()]; return r.want(s) ? [spot()] : null; },
  };
}

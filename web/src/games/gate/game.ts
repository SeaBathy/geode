// Colour Gate: tap to hop up through turning gates, only through the part that matches your colour.
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type C, Prints, linear, orb, radial, shape, star, words } from "../../arcade/paint";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

const W = r.W, H = 20, LOW = 6;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let cam = s.y - LOW, ready = true, over = false, timer = 0, flash = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];
  const shade = (k: number) => ramps[k];

  const st = stage(api, {
    reach: false,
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
  const prints = new Prints(), Q = Math.PI / 2;
  /** One quarter of a glass ring, from angle a0 to a1, with its gem set in the middle and a steel cap on each end. */
  function arc(g: C, k: number, rad: number, a0: number, a1: number) {
    const q = shade(k), B = r.BAND, line = (w: number, col: string, d = 0, cut = 0) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, rad + d, a0 + cut, a1 - cut); g.stroke(); }; g.lineCap = "butt"; line(B * 2.1, q[2] + "22"); line(B * 1.55, q[2] + "33"); line(B * 1.04, mix(q[0], "#0A0320", 0.35)); line(B * 0.88, q[0]); line(B * 0.66, q[1]); line(B * 0.36, q[2], -B * 0.06); g.lineCap = "round"; line(B * 0.13, "rgba(255,255,255,.9)", -B * 0.2, 0.09);
    const m = (a0 + a1) / 2; g.fillStyle = mix(q[0], "#0A0320", 0.45); g.beginPath(); g.arc(Math.cos(m) * rad, Math.sin(m) * rad, B * 0.74, 0, 7); g.fill(); g.strokeStyle = "#F4ECFF"; g.lineWidth = 0.05; g.stroke(); drawGem(g, k, Math.cos(m) * rad, Math.sin(m) * rad, B * 0.6);
    for (const a of [a0, a1]) { g.save(); g.translate(Math.cos(a) * rad, Math.sin(a) * rad); g.rotate(a); g.fillStyle = linear(g, -B * 0.62, 0, B * 0.62, 0, [0, "#6A6498"], [0.4, "#FFFFFF"], [1, "#4A4478"]); g.beginPath(); g.roundRect(-B * 0.62, -0.06, B * 1.24, 0.12, 0.04); g.fill(); g.restore(); }
  }
  /** The shaft the ball climbs: violet light between two steel rails. */
  function shaft(g: C) {
    g.translate(-W / 2, -H / 2 - 2); const h = H + 4; g.fillStyle = linear(g, 0, 0, W, 0, [0, "rgba(16,4,52,.92)"], [0.5, "rgba(92,38,170,.78)"], [1, "rgba(16,4,52,.92)"]); g.fillRect(0, 0, W, h); g.fillStyle = linear(g, W * 0.3, 0, W * 0.7, 0, [0, "rgba(255,190,255,0)"], [0.5, "rgba(255,190,255,.24)"], [1, "rgba(255,190,255,0)"]); g.fillRect(0, 0, W, h);
    for (const x of [0, W - 0.34]) { g.fillStyle = linear(g, x, 0, x + 0.34, 0, [0, "#5A4C98"], [0.4, "#F0E8FF"], [1, "#382C70"]); g.fillRect(x, 0, 0.34, h); } for (const x of [0.4, W - 0.52]) { g.fillStyle = "#FF8FE6"; g.fillRect(x, 0, 0.12, h); }
  }
  function draw(c: CanvasRenderingContext2D) {
    const Y = (y: number) => H - (y - cam), L = st.left / st.scale, T = st.top / st.scale; prints.at(st.scale * Math.min(devicePixelRatio || 1, 2.5));
    if (!scenic()) { c.fillStyle = "#1A0B44"; c.fillRect(-L, -T, W + L * 2, H + T * 2); } prints.put(c, "shaft", W / 2, H / 2, W, H + 4, shaft);
    // Rungs of the shaft go by behind the gates, some way back.
    const off = (((cam * 0.55) % 4) + 4) % 4; for (let y = off - 4; y < H + T + 4; y += 4) if (y > -T - 2) prints.put(c, "rung", W / 2, y, W, 2.4, (g) => { g.strokeStyle = "rgba(214,170,255,.32)"; g.lineWidth = 0.16; g.beginPath(); g.moveTo(-W / 2 + 0.5, -0.8); g.lineTo(0, 0.8); g.lineTo(W / 2 - 0.5, -0.8); g.stroke(); g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 0.05; g.stroke(); for (const q of [-1, 1]) { g.fillStyle = "#4A3C88"; g.beginPath(); g.roundRect(q * (W / 2 - 0.42) - 0.42, -1.05, 0.84, 0.6, 0.12); g.fill(); orb(g, q * (W / 2 - 0.42), -0.75, 0.16, "#FFB3F0"); } });
    for (let i = 0; i < 26; i++) { const x = 0.7 + ((i * 3.71) % (W - 1.4)), y = ((i * 5.13 + cam * (0.75 + (i % 3) * 0.12)) % (H + 1)); c.globalAlpha = 0.25 + (i % 4) * 0.13; prints.glow(c, "#FFD9FF", x, y, 0.13 + (i % 3) * 0.05); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(255,255,255,${flash * 0.12})`; c.fillRect(-L, -T, W + L * 2, H + T * 2); }
    for (const g of s.gates) {
      const y = Y(g.y); if (y < -5 || y > H + 5) continue;
      if (g.kind === "bar") {
        const at = ((g.at * 2) % W + W) % W, w = W / 4; c.save(); c.beginPath(); c.rect(0, y - 1, W, 2); c.clip();
        for (let k = -1; k < 5; k++) { const col = r.COLOURS[((k % 4) + 4) % 4]; for (const x of [at + k * w - W, at + k * w]) if (x > -w && x < W) prints.put(c, `bar${col}`, x + w / 2 - 0.03, y, w, 1.4, (e) => { const q = shade(col), B = r.BAND; e.fillStyle = q[2] + "33"; e.fillRect(-w / 2, -B, w, B * 2); e.fillStyle = linear(e, 0, -B / 2, 0, B / 2, [0, q[2]], [0.2, "#FFFFFF"], [0.36, q[2]], [0.6, q[1]], [1, q[0]]); e.fillRect(-w / 2 + 0.06, -B / 2, w - 0.12, B); e.fillStyle = mix(q[0], "#0A0320", 0.45); e.beginPath(); e.arc(0, 0, B * 0.78, 0, 7); e.fill(); e.strokeStyle = "#F4ECFF"; e.lineWidth = 0.05; e.stroke(); drawGem(e, col, 0, 0, B * 0.62); e.fillStyle = "#F4ECFF"; for (const z of [-w / 2 + 0.03, w / 2 - 0.13]) e.fillRect(z, -B * 0.66, 0.1, B * 1.32); }); }
        c.restore(); continue;
      }
      for (const [rad, at] of g.kind === "pair" ? [[g.r, g.at], [g.r * 0.7, -g.at]] : [[g.r, g.at]]) prints.put(c, `ring${rad.toFixed(2)}`, W / 2, y, rad * 2 + 1.4, rad * 2 + 1.4, (e) => { for (let q = 0; q < 4; q++) arc(e, r.COLOURS[q], rad, -q * Q - Q + 0.03, -q * Q - 0.03); }, -at);
    }
    for (const o of s.orbs) {
      if (o.taken) continue; const y = Y(o.y); if (y < -1 || y > H + 1) continue;
      if (o.star) { prints.glow(c, "#FFE27A", W / 2, y, 1.1); prints.put(c, "star", W / 2, y, 1.3, 1.3, (g) => { g.lineJoin = "round"; star(g, 0, 0.04, 0.5); g.fillStyle = "#8A4A00"; g.fill(); g.strokeStyle = "#8A4A00"; g.lineWidth = 0.1; g.stroke(); star(g, 0, 0, 0.48); g.fillStyle = linear(g, 0, -0.5, 0, 0.5, [0, "#FFF8C8"], [0.5, "#FFD23F"], [1, "#F08A10"]); g.fill(); shape(g, [[0, -0.48], [0, 0], [-0.13, -0.18]]); g.fillStyle = "rgba(255,255,255,.8)"; g.fill(); }); }
      else { prints.glow(c, "#FFFFFF", W / 2, y, 0.95); prints.put(c, "swap", W / 2, y, 1.1, 1.1, (g) => { for (let q = 0; q < 4; q++) { g.fillStyle = shade(r.COLOURS[q])[1]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 0.44, q * Q, (q + 1) * Q); g.fill(); } g.fillStyle = radial(g, -0.14, -0.16, 0, 0.6, [0, "rgba(255,255,255,.95)"], [0.35, "rgba(255,255,255,.1)"], [1, "rgba(20,0,50,.55)"]); g.beginPath(); g.arc(0, 0, 0.44, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 0.06; g.stroke(); }, s.t * 2); }
    }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); prints.glow(c, shade(b.g)[2], b.x, Y(b.y), 0.32); } c.globalAlpha = 1;
    if (!over) { const k = r.COLOURS[s.colour]; prints.glow(c, shade(k)[2], W / 2, Y(s.y), 1.15); prints.put(c, `ball${k}`, W / 2, Y(s.y), 1.3, 1.3, (g) => { g.fillStyle = "#FFFFFF"; g.beginPath(); g.arc(0, 0, r.BALL * 1.42, 0, 7); g.fill(); g.fillStyle = mix(shade(k)[0], "#0A0320", 0.3); g.beginPath(); g.arc(0, 0, r.BALL * 1.27, 0, 7); g.fill(); drawGem(g, k, 0, 0, r.BALL * 1.2); }); }
    c.textAlign = "center"; c.textBaseline = "middle"; const edge = "rgba(18,4,52,.85)"; c.font = "700 1.5px Figtree"; words(c, `${s.score}`, W / 2, 1.5, "#fff", edge, 0.4);
    if (ready && !over) { c.font = "700 0.8px Figtree"; words(c, s.score ? "Tap to carry on" : "Tap to hop", W / 2, H - 2.6, "#fff", edge, 0.26); if (!s.score) { c.font = "700 0.54px Figtree"; words(c, "Pass only through your own colour", W / 2, H - 1.6, "#FFE27A", edge, 0.22); } }
  }
  const down = (e: PointerEvent) => { if (over || api.paused || e.button > 0) return; st.wake(); if (ready) { ready = false; } r.tap(s); api.tone("jump", 1 + Math.random() * 0.1, 0.4); api.buzz(3); };
  st.canvas.addEventListener("pointerdown", down);
  api.score(s.score);

  const spot = (): [number, number] => [api.width / 2, api.height * 0.7];
  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize() { prints.clear(); st.resize(); }, relook: st.wake,
    demo(): Gesture | null { if (over) return null; if (ready) return [spot()]; return r.want(s) ? [spot()] : null; },
  };
}

// Odd Gem: find the one gem that is a little different before the time bar runs out. Rules are in rules.ts.
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

const W = 10, H = 15, TOP = 3.2, SIDE = 9.4;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let ready = true, over = false, timer = 0, shake = 0, show = -1, showT = 0, pop = 1, look = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];
  const cell = () => SIDE / s.N, at = (i: number): [number, number] => [(W - SIDE) / 2 + (i % s.N + 0.5) * cell(), TOP + (Math.floor(i / s.N) + 0.5) * cell()];

  const st = stage(api, {
    reach: "down",
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 12 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      shake = Math.max(0, shake - dt * 3); showT = Math.max(0, showT - dt); pop = Math.min(1, pop + dt * 4);
    },
    draw,
    // Nothing moves but the time bar: rest, and let the clock below redraw it a few times a second.
    sleep: () => !bits.length && shake === 0 && showT === 0 && pop >= 1,
    paused() { if (!over) { ready = true; api.save(s); } },
  });
  /** The countdown runs on the wall clock, so it stays right while the picture rests. */
  let tickAt = performance.now();
  const clock = window.setInterval(() => {
    const now = performance.now(), dt = Math.min(0.25, (now - tickAt) / 1000); tickAt = now;
    if (ready || over || api.paused) return;
    const before = Math.ceil(s.time), ev: r.Event[] = []; r.step(s, dt, ev);
    if (s.time < 3 && Math.ceil(s.time) < before) api.tone("click", 1.6, 0.4);
    look = Math.max(0, look - dt);
    if (ev.some((e) => e.type === "lost")) lose();
    st.wake();
  }, 100);
  function lose() {
    over = true; show = s.odd; showT = 1.5; api.tone("lose"); api.buzz(30);
    timer = window.setTimeout(() => api.end({ won: false, title: "Out of time", figures: [["Found", `${s.score}`], ["Grid", `${s.N} × ${s.N}`]], more: { label: "More time", act: () => { r.rescue(s); over = false; ready = true; show = -1; api.save(s); st.wake(); } } }), 1600);
  }
  /** The grid of gems, drawn once per puzzle: redrawing dozens of gems every frame is too slow on some phones. */
  let pic: HTMLCanvasElement | null = null, picKey = "", tint: HTMLCanvasElement | null = null;
  function grid() {
    const S = api.look.scheme, px = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))), key = `${s.N} ${s.odd} ${s.kind} ${s.amount} ${s.gem} ${px} ${S.light}`;
    if (pic && key === picKey) return pic; picKey = key;
    pic ??= document.createElement("canvas"); const side0 = Math.ceil(SIDE * px); if (pic.width !== side0) { pic.width = side0; pic.height = side0; }
    const g = pic.getContext("2d")!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pic.width, pic.height); g.setTransform(px, 0, 0, px, 0, 0);
    const R = cell() * 0.36;
    for (let i = 0; i < s.N * s.N; i++) {
      const x = (i % s.N + 0.5) * cell(), y = (Math.floor(i / s.N) + 0.5) * cell(), odd = i === s.odd;
      g.fillStyle = S.light ? "#fff" : "#1F2939"; g.beginPath(); g.roundRect(x - cell() / 2 + 0.06, y - cell() / 2 + 0.06, cell() - 0.12, cell() - 0.12, cell() * 0.15); g.fill();
      if (odd && s.kind === "shade") {
        // A brighter gem: drawn on its own, then washed with white only where the gem is.
        const side = Math.ceil(R * 2.4 * px), t = (tint ??= document.createElement("canvas")); if (t.width !== side) t.width = t.height = side;
        const q = t.getContext("2d")!; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, t.width, t.height); q.setTransform(px, 0, 0, px, 0, 0); drawGem(q, s.gem, R * 1.2, R * 1.2, R);
        q.globalCompositeOperation = "source-atop"; q.fillStyle = `rgba(255,255,255,${Math.min(0.6, s.amount * 0.75)})`; q.fillRect(0, 0, R * 2.4, R * 2.4);
        g.drawImage(t, x - R * 1.2, y - R * 1.2, R * 2.4, R * 2.4); continue;
      }
      g.save(); g.translate(x, y);
      if (odd && s.kind === "turn") g.rotate(s.amount);
      drawGem(g, s.gem, 0, 0, odd && s.kind === "size" ? R * (1 - s.amount) : R);
      g.restore();
    }
    return pic;
  }
  function draw(c: CanvasRenderingContext2D) {
    const S = api.look.scheme;
    c.fillStyle = S.light ? "#EEF1F4" : "#141B28"; if (!scenic()) c.fillRect(0, 0, W, H);
    // Time bar.
    const f = s.time / r.MAX; c.fillStyle = S.light ? "rgba(0,0,0,.08)" : "rgba(255,255,255,.08)"; c.beginPath(); c.roundRect(0.6, 2.2, W - 1.2, 0.36, 0.18); c.fill();
    c.fillStyle = f < 0.25 ? "#FF6B7F" : f < 0.5 ? "#FFC24A" : "#4FD8A8"; c.beginPath(); c.roundRect(0.6, 2.2, Math.max(0.36, (W - 1.2) * f), 0.36, 0.18); c.fill();
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.light ? "#1E2A3A" : "#fff"; c.font = "700 1.1px Figtree"; c.fillText(`${s.score}`, W / 2, 1.1);
    if (s.streak >= 3) { c.font = "700 0.42px Figtree"; c.fillStyle = S.light ? "#9A6200" : "#FFD779"; c.fillText(`${s.streak} in a row`, W / 2, 1.85); }
    c.save(); c.translate(Math.sin(shake * 50) * shake * 0.25, 0);
    c.drawImage(grid(), (W - SIDE) / 2, TOP, SIDE, SIDE);
    if (show >= 0 && showT > 0) { const [x, y] = at(show); c.strokeStyle = "#FFE27A"; c.lineWidth = 0.1; c.beginPath(); c.arc(x, y, cell() * 0.45, 0, 7); c.stroke(); }
    c.restore();
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = ramps[b.g][2]; c.beginPath(); c.moveTo(b.x, b.y - 0.13); c.lineTo(b.x + 0.09, b.y); c.lineTo(b.x, b.y + 0.13); c.lineTo(b.x - 0.09, b.y); c.fill(); } c.globalAlpha = 1;
    if (ready && !over) { c.font = "700 0.55px Figtree"; c.fillStyle = S.light ? "#1E2A3A" : "#fff"; c.fillText(s.score ? "Tap to carry on" : "Tap the gem that's different", W / 2, H - 1.4); }
  }
  st.canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused || e.button > 0) return; st.wake();
    if (ready) { ready = false; return; }
    const [x, y] = st.toWorld(e), cx = Math.floor((x - (W - SIDE) / 2) / cell()), cy = Math.floor((y - TOP) / cell());
    if (cx < 0 || cy < 0 || cx >= s.N || cy >= s.N) return;
    const i = cy * s.N + cx, [gx, gy] = at(i), g = s.gem, ev: r.Event[] = []; r.tap(s, i, ev);
    for (const q of ev) {
      if (q.type === "found") {
        for (let k = 0; k < 12; k++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 4; bits.push({ x: gx, y: gy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 0.6, g }); }
        api.tone("sparkle", 0.9 + Math.min(0.9, s.score * 0.03), 0.55); api.buzz(6); pop = 0.4; look = 0.4;
        const [hx, hy] = st.toHost(gx, gy); api.say(`+${q.bonus.toFixed(1)} s`, hx, hy - 20, g);
        if (s.streak % 5 === 0) { api.chime(Math.min(12, 2 + s.streak / 5)); api.reward(4, 1, hx, hy); }
        api.score(s.score);
      } else if (q.type === "wrong") { shake = 1; api.tone("hit", 1.3, 0.5); api.buzz(16); }
      else if (q.type === "lost") lose();
    }
    api.save(s);
  });
  api.score(s.score);

  return {
    destroy() { clearTimeout(timer); clearInterval(clock); st.destroy(); }, resize() { pic = null; st.resize(); }, relook() { pic = null; st.wake(); },
    demo(): Gesture | null { if (over) return null; if (ready) return [st.toHost(W / 2, H - 1.4)]; if (look > 0) return null; return [st.toHost(...at(s.odd))]; },
  };
}

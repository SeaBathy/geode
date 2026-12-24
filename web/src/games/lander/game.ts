// Moon Lander: hold to fire the engine, slide to tilt, and set down gently on the pad. Rules are in rules.ts.
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type C, Prints, boulder, grit, linear, orb, radial, seeded, shape, words } from "../../arcade/paint";
import { mix, ramps } from "../../art";
import * as r from "./rules";

const { W, H } = r;

export function start(api: Api): Handle {
  const l = r.make(api.daily ? 14 : api.level, Math.floor(api.random() * 1e9));
  let s = r.ok(api.saved) && !api.saved.done ? api.saved as r.State : r.begin(l), ready = true, over = false, burn = false, tilt = 0, timer = 0, flame = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [], sky: HTMLCanvasElement | null = null, skyKey = "";
  const planet = [[5, 6], [1, 7], [3, 2], [4, 0]][api.level % 4];

  const st = stage(api, {
    reach: false,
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
  let wide = 0, tall = 0;
  function back() {
    // The picture goes on past the world on every side, as far as the screen does.
    const A = Math.ceil(st.left / st.scale), B = Math.ceil(st.top / st.scale);
    wide = A; tall = B; const key = `${st.scale} ${scenic()} ${A} ${B}`; if (sky && key === skyKey) return sky; skyKey = key;
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); sky = document.createElement("canvas"); sky.width = (W + A * 2) * u; sky.height = (H + B * 2) * u; const c = sky.getContext("2d")!; c.scale(u, u); c.translate(A, B);
    const space = c.createLinearGradient(0, 0, 0, H); space.addColorStop(0, "#04060F"); space.addColorStop(0.7, "#0C1230"); space.addColorStop(1, mix(ramps[planet[0]][0], "#000", 0.6)); c.fillStyle = space; if (!scenic()) c.fillRect(-A, -B, W + A * 2, H + B * 2);
    // A faint band of the galaxy behind the stars.
    c.save(); c.translate(W / 2, H * 0.3); c.rotate(-0.5); const band = c.createLinearGradient(0, -2, 0, 2); band.addColorStop(0, "rgba(120,110,200,0)"); band.addColorStop(0.5, "rgba(150,140,230,.16)"); band.addColorStop(1, "rgba(120,110,200,0)"); c.fillStyle = band; c.fillRect(-W, -2, W * 2, 4); c.restore();
    let k = 11; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 90; i++) { c.globalAlpha = 0.3 + rnd() * 0.7; c.fillStyle = "#fff"; c.fillRect(rnd() * (W + A * 2) - A, rnd() * H * 0.7, 0.05, 0.05); } c.globalAlpha = 1;
    // A lit planet with a shadowed side, a glow and a ring.
    const px = W * 0.8, py = 3, pr = 1.4, glow = c.createRadialGradient(px, py, pr * 0.8, px, py, pr * 1.8); glow.addColorStop(0, mix(ramps[planet[1]][2], "#fff", 0.2) + "30"); glow.addColorStop(1, "#00000000"); c.fillStyle = glow; c.fillRect(px - pr * 2, py - pr * 2, pr * 4, pr * 4);
    const ball = c.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr); ball.addColorStop(0, ramps[planet[1]][3]); ball.addColorStop(0.6, ramps[planet[1]][1]); ball.addColorStop(1, mix(ramps[planet[1]][0], "#000", 0.5)); c.fillStyle = ball; c.beginPath(); c.arc(px, py, pr, 0, 7); c.fill();
    c.strokeStyle = mix(ramps[planet[1]][2], "#fff", 0.3) + "AA"; c.lineWidth = 0.1; c.beginPath(); c.ellipse(px, py, pr * 1.7, pr * 0.35, -0.3, 0, 7); c.stroke();
    // Far hills with a small base on them, then the ground itself: cut faces lit from the left, craters, stones.
    const rnd2 = seeded(api.level + 5), P = ramps[planet[0]], stone = mix(P[1], "#C9BCD8", 0.42), dark = mix(P[0], "#120A2E", 0.5), last = l.ground.length - 1, at = (i: number) => (i < 0 ? l.ground[0] + Math.sin(i * 0.9) * 0.5 * Math.min(1, -i / 4) : i > last ? l.ground[last] + Math.sin((i - last) * 0.8) * 0.6 * Math.min(1, (i - last) / 4) : l.ground[i]), G = (x: number) => { const i = Math.floor(x * 2), k2 = x * 2 - i; return at(i) + (at(i + 1) - at(i)) * k2; }, top = Math.min(...l.ground), FL = H + B, i0 = -A * 2, i1 = last + A * 2;
    for (const [lift, amp, f, col] of [[3.4, 0.9, 0.5, mix(stone, "#2A2F78", 0.62)], [1.8, 0.6, 0.8, mix(stone, "#241C58", 0.45)]] as const) { c.beginPath(); c.moveTo(-A, FL); for (let x = -A; x <= W + A + 0.1; x += 0.25) c.lineTo(x, Math.max(top - 1, 11) + 4.4 - lift - amp * (Math.sin(x * f + api.level) + Math.sin(x * f * 2.3) * 0.4)); c.lineTo(W + A, FL); c.closePath(); c.fillStyle = linear(c, 0, top - 2, 0, H, [0, col], [1, mix(col, "#0A0620", 0.5)]); c.fill(); c.strokeStyle = mix(col, "#ffffff", 0.3); c.lineWidth = 0.05; c.stroke(); }
    const crest = (d: number) => { for (let i = i0; i <= i1; i++) c.lineTo(i / 2, at(i) + d); }; c.beginPath(); c.moveTo(-A, FL); crest(0); c.lineTo(W + A, at(i1)); c.lineTo(W + A, FL); c.closePath(); c.fillStyle = linear(c, 0, top, 0, H, [0, stone], [0.55, mix(stone, dark, 0.6)], [1, dark]); c.fill();
    c.save(); c.clip();
    for (let i = i0; i < i1; i++) { const x = i / 2, a = at(i), b2 = at(i + 1), v = (a - b2) * -0.42 + (rnd2() - 0.5) * 0.16, d = 0.9 + rnd2() * 0.9, e = 0.7 + rnd2(); shape(c, [[x, a], [x + 0.51, b2], [x + 0.3, Math.max(a, b2) + d]]); c.fillStyle = v < 0 ? mix(stone, "#ffffff", Math.min(0.5, 0.16 - v)) : mix(stone, dark, Math.min(0.75, 0.1 + v)); c.fill(); shape(c, [[x, a], [x + 0.3, Math.max(a, b2) + d], [x - 0.3, a + d + e]]); c.fillStyle = mix(stone, dark, 0.28 + rnd2() * 0.24); c.fill(); }
    for (let i = 0; i < 16 * (1 + (A * 2) / W); i++) { const x = rnd2() * (W + A * 2) - A, g = G(x), y = g + 1 + rnd2() * Math.max(0.5, FL - g - 1.4), w = 0.3 + rnd2() * 0.7; c.fillStyle = mix(stone, "#ffffff", 0.42); c.beginPath(); c.ellipse(x, y, w, w * 0.4, 0, 0, 7); c.fill(); c.fillStyle = linear(c, x - w, y, x + w, y, [0, mix(dark, "#000000", 0.35)], [1, mix(stone, dark, 0.35)]); c.beginPath(); c.ellipse(x + w * 0.04, y + w * 0.05, w * 0.88, w * 0.31, 0, 0, 7); c.fill(); }
    grit(c, -A, top, W + A * 2, FL - top, 0.045, 3, 0.16, 1500 * (1 + (A * 2) / W)); c.restore();
    c.lineJoin = "round"; c.strokeStyle = mix(stone, "#ffffff", 0.72); c.lineWidth = 0.09; c.beginPath(); crest(0.03); c.stroke();
    for (let i = 0; i < 9 * (1 + (A * 2) / W); i++) { const x = 0.4 - A + rnd2() * (W + A * 2 - 0.8), z = 0.1 + rnd2() * 0.15; if (x > l.pad[0] - 0.6 && x < l.pad[1] + 0.6) continue; c.save(); c.translate(x, G(x) + z * 0.35); boulder(c, z, stone, i + 2); c.restore(); }
    // The landing pad: a steel deck on legs, striped along its edge.
    const p0 = l.pad[0], p1 = l.pad[1], pw = p1 - p0, y0 = G((p0 + p1) / 2); c.fillStyle = "#39405E"; for (const x of [p0 + 0.2, p1 - 0.42]) c.fillRect(x, y0 + 0.2, 0.22, 0.75); c.fillStyle = linear(c, 0, y0, 0, y0 + 0.42, [0, "#F3F7FF"], [0.2, "#9FAAC8"], [1, "#444C6C"]); c.beginPath(); c.roundRect(p0 - 0.08, y0, pw + 0.16, 0.42, 0.08); c.fill(); c.save(); c.beginPath(); c.rect(p0, y0 + 0.13, pw, 0.2); c.clip(); c.fillStyle = "#FFC83A"; c.fillRect(p0, y0 + 0.13, pw, 0.2); c.fillStyle = "#22263A"; for (let x = p0 - 0.2; x < p1 + 0.2; x += 0.34) { shape(c, [[x, y0 + 0.33], [x + 0.17, y0 + 0.33], [x + 0.32, y0 + 0.13], [x + 0.15, y0 + 0.13]]); c.fill(); } c.restore();
    return sky;
  }
  const prints = new Prints();
  /** The ship, feet on y = 0.42: gold-foiled base, white cabin, a big round window, antenna and sprung legs. */
  function ship(g: C) {
    g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#5F6A8C"; g.lineWidth = 0.075; g.beginPath(); for (const q of [-1, 1]) { g.moveTo(q * 0.2, 0.08); g.lineTo(q * 0.36, 0.38); g.moveTo(q * 0.27, 0.0); g.lineTo(q * 0.36, 0.38); } g.stroke(); g.strokeStyle = "#E9EEFA"; g.lineWidth = 0.03; g.beginPath(); for (const q of [-1, 1]) { g.moveTo(q * 0.27, 0.0); g.lineTo(q * 0.36, 0.38); } g.stroke(); g.fillStyle = "#C9D2E8"; for (const q of [-1, 1]) { g.beginPath(); g.roundRect(q * 0.36 - 0.11, 0.36, 0.22, 0.06, 0.03); g.fill(); }
    g.fillStyle = linear(g, -0.14, 0, 0.14, 0, [0, "#9AA5C2"], [0.4, "#4E5776"], [1, "#232842"]); shape(g, [[-0.09, 0.14], [0.09, 0.14], [0.15, 0.31], [-0.15, 0.31]]); g.fill();
    g.fillStyle = linear(g, -0.33, 0, 0.33, 0, [0, "#FFE9A0"], [0.35, "#F0B232"], [0.7, "#C27C14"], [1, "#7E4A08"]); shape(g, [[-0.24, -0.06], [0.24, -0.06], [0.34, 0.05], [0.3, 0.19], [-0.3, 0.19], [-0.34, 0.05]]); g.fill(); g.strokeStyle = "rgba(90,45,0,.6)"; g.lineWidth = 0.016; g.beginPath(); for (const x of [-0.16, -0.02, 0.12]) { g.moveTo(x, -0.05); g.lineTo(x + 0.05, 0.07); g.lineTo(x - 0.02, 0.18); } g.stroke();
    g.strokeStyle = "#C9D2E8"; g.lineWidth = 0.025; g.beginPath(); g.moveTo(0.12, -0.44); g.lineTo(0.18, -0.6); g.stroke(); orb(g, 0.18, -0.61, 0.04, "#FF4F5E"); g.fillStyle = linear(g, -0.27, 0, 0.27, 0, [0, "#FFFFFF"], [0.45, "#E3E9F6"], [1, "#7C88AA"]); g.beginPath(); g.moveTo(-0.27, -0.05); g.bezierCurveTo(-0.32, -0.34, -0.17, -0.5, 0, -0.5); g.bezierCurveTo(0.17, -0.5, 0.32, -0.34, 0.27, -0.05); g.closePath(); g.fill(); g.fillStyle = "#E5484D"; g.beginPath(); g.moveTo(-0.28, -0.13); g.lineTo(0.28, -0.13); g.lineTo(0.27, -0.06); g.lineTo(-0.27, -0.06); g.fill();
    g.fillStyle = "#5F6A8C"; g.beginPath(); g.arc(0, -0.27, 0.145, 0, 7); g.fill(); g.fillStyle = radial(g, -0.04, -0.32, 0, 0.15, [0, "#E2FBFF"], [0.5, "#58C8F2"], [1, "#1B5FA8"]); g.beginPath(); g.arc(0, -0.27, 0.112, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.ellipse(-0.045, -0.315, 0.032, 0.02, -0.6, 0, 7); g.fill();
  }
  function draw(c: CanvasRenderingContext2D) {
    prints.at(st.scale * Math.min(devicePixelRatio || 1, 2.5)); const b0 = back(); c.drawImage(b0, -wide, -tall, W + wide * 2, H + tall * 2);
    const pm = (l.pad[0] + l.pad[1]) / 2, py = r.groundAt(l, pm), pw = l.pad[1] - l.pad[0], pulse = api.look.calm ? 0.8 : 0.65 + 0.35 * Math.sin(performance.now() / 260);
    // Light over the pad, and a lamp at each end.
    c.globalAlpha = pulse; prints.put(c, "beam", pm, py - 1.1, pw, 2.2, (g) => { g.fillStyle = linear(g, 0, 1.1, 0, -0.6, [0, "rgba(255,236,150,.5)"], [1, "rgba(255,236,150,0)"]); shape(g, [[-pw / 2, 1.1], [pw / 2, 1.1], [pw * 0.32, -1.1], [-pw * 0.32, -1.1]]); g.fill(); }); c.globalAlpha = 1;
    for (const x of [l.pad[0], l.pad[1]]) { prints.put(c, "lamp", x, py - 0.28, 0.4, 0.8, (g) => { g.fillStyle = "#4A5272"; g.fillRect(-0.045, -0.15, 0.09, 0.5); orb(g, 0, -0.18, 0.13, "#FF4F5E"); }); c.globalAlpha = pulse; prints.glow(c, "#FF6B78", x, py - 0.46, 0.7); c.globalAlpha = 1; }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 3); prints.glow(c, ramps[b.g][2], b.x, b.y, 0.3); } c.globalAlpha = 1;
    if (!(over && s.done === "crashed")) {
      const k = 1.55; c.save(); c.translate(s.x, s.y + 0.42 - 0.42 * k); c.rotate(s.a);
      if (flame > 0.05) { const len = flame * (0.8 + (api.look.calm ? 0.15 : Math.random() * 0.35)); prints.glow(c, "#FFB347", 0, 0.75, 1.1 * flame); c.save(); c.translate(0, 0.28 * k); c.scale(1, len); prints.put(c, "flame", 0, 0.5, 0.7, 1, (g) => { g.translate(0, -0.5); g.fillStyle = linear(g, 0, 0, 0, 1, [0, "#FFFBE0"], [0.3, "#FFC24A"], [0.7, "#FF6A3A"], [1, "rgba(255,60,60,0)"]); g.beginPath(); g.moveTo(-0.22, 0); g.bezierCurveTo(-0.3, 0.45, -0.08, 0.75, 0, 1); g.bezierCurveTo(0.08, 0.75, 0.3, 0.45, 0.22, 0); g.fill(); g.fillStyle = linear(g, 0, 0, 0, 0.6, [0, "#FFFFFF"], [1, "rgba(255,255,220,0)"]); g.beginPath(); g.moveTo(-0.11, 0); g.quadraticCurveTo(-0.06, 0.4, 0, 0.6); g.quadraticCurveTo(0.06, 0.4, 0.11, 0); g.fill(); }); c.restore(); }
      prints.put(c, "ship", 0, 0, 1.6, 2, (g) => { g.scale(k, k); ship(g); }); c.restore();
    }
    // Fuel, and whether the speed is safe to land.
    const safe = s.vy < 2.3 && Math.abs(s.vx) < 1.2 && Math.abs(s.a) < 0.3, left = s.fuel / l.fuel;
    prints.put(c, "gauge", 2.35, 0.95, 4.4, 1.6, (g) => { g.fillStyle = "rgba(10,14,44,.82)"; g.beginPath(); g.roundRect(-2.05, -0.65, 4.1, 1.3, 0.3); g.fill(); g.strokeStyle = "rgba(160,180,255,.6)"; g.lineWidth = 0.05; g.stroke(); g.fillStyle = "#050820"; g.beginPath(); g.roundRect(-1.8, 0.06, 3.6, 0.36, 0.18); g.fill(); });
    c.fillStyle = left < 0.2 ? "#FF5A66" : left < 0.45 ? "#FFB52E" : "#4FE0A0"; if (left > 0.01) { c.beginPath(); c.roundRect(0.58, 1.04, Math.max(0.28, 3.54 * left), 0.3, 0.14); c.fill(); c.fillStyle = "rgba(255,255,255,.4)"; c.fillRect(0.68, 1.08, Math.max(0.08, 3.34 * left), 0.07); }
    c.textAlign = "left"; c.textBaseline = "middle"; c.font = "700 0.5px Figtree"; c.fillStyle = "#fff"; c.fillText("Fuel", 0.6, 0.66); prints.put(c, "speed", W - 2.95, 0.95, 5.6, 1.6, (g) => { g.fillStyle = "rgba(10,14,44,.82)"; g.beginPath(); g.roundRect(-2.65, -0.65, 5.3, 1.3, 0.3); g.fill(); g.strokeStyle = "rgba(160,180,255,.6)"; g.lineWidth = 0.05; g.stroke(); }); c.textAlign = "center"; c.fillStyle = safe ? "#8DF5B8" : "#FFA8A8"; c.font = "700 0.54px Figtree"; c.fillText(`Down ${s.vy.toFixed(1)}  Across ${Math.abs(s.vx).toFixed(1)}`, W - 2.95, 0.98, 4.9);
    if (ready && !over) { c.font = "700 0.56px Figtree"; words(c, s.t ? "Touch to carry on" : "Hold to fire, slide left or right to tilt", W / 2, H * 0.4, "#fff", "rgba(6,8,34,.85)", 0.22); if (!s.t) { c.font = "700 0.58px Figtree"; words(c, "Land slowly and straight on the lit pad", W / 2, H * 0.4 + 0.95, "#FFE27A", "rgba(6,8,34,.85)", 0.2); } }
  }
  const aim = (e: PointerEvent) => { const [x] = st.toWorld(e); tilt = (x - W / 2) / (W / 2) * 1.2; };
  st.canvas.addEventListener("pointerdown", (e) => { if (over || api.paused) return; st.wake(); if (ready) ready = false; burn = true; aim(e); });
  st.canvas.addEventListener("pointermove", (e) => { if (burn) aim(e); });
  const lift = () => { burn = false; st.wake(); }; st.canvas.addEventListener("pointerup", lift); st.canvas.addEventListener("pointercancel", lift);
  api.status(`Pull ${l.gravity.toFixed(1)}${l.wind ? `  ·  wind ${l.wind > 0 ? "→" : "←"}` : ""}`);

  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize() { sky = null; prints.clear(); st.resize(); }, relook() { sky = null; st.wake(); },
    // The careful pilot tilts by sliding and burns by holding: held when burning, lifted otherwise.
    pilot() { if (over) return null; if (ready) return st.toHost(W / 2, H / 2); const [t, b] = r.pilot(l, s); return b ? st.toHost(W / 2 + (t / 1.2) * (W / 2), H / 2) : null; },
    demo(): Gesture | null { return over ? null : [st.toHost(W / 2, H / 2)]; },
  };
}

// Gem Tap: tap the gems as they pop out of their holes. Leave the spiky rocks. Rules are in rules.ts.
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type C, Prints, TAU, boulder, linear, orb, radial, shape, words } from "../../arcade/paint";
import { ramps } from "../../art";
import * as r from "./rules";

const { W, H } = r;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let ready = true, over = false, timer = 0, flash = 0, flashColour = "255,255,255", back: HTMLCanvasElement | null = null, backKey = "";
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [], rings: { x: number; y: number; t: number; g: number }[] = [];

  const st = stage(api, {
    reach: false,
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
  const prints = new Prints(), RIM = ["#38E0FF", "#FF5FC4", "#FFC93C"], rim = (i: number) => RIM[(i % r.COLS + Math.floor(i / r.COLS)) % 3];
  /** The cabinet: a lit score box on top and a slanted deck with bulbs round it and twelve ringed holes. */
  function backdrop() {
    const key = `${st.scale} ${scenic()}`; if (back && key === backKey) return back; backKey = key;
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); back = document.createElement("canvas"); back.width = W * u; back.height = H * u; const c = back.getContext("2d")!; c.scale(u, u);
    const box = (x: number, y: number, w: number, h: number, R: number, fill: string | CanvasGradient) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, R); c.fill(); };
    box(0.02, 3.02, W - 0.04, H - 3.2, 0.7, "#14062E"); box(0.02, 2.94, W - 0.04, H - 3.3, 0.7, linear(c, 0, 3, W, H, [0, "#F9E3FF"], [0.3, "#A66BE8"], [0.65, "#5A2AA8"], [1, "#C88BFF"])); box(0.3, 3.24, W - 0.6, H - 3.9, 0.45, "#12052C");
    c.save(); c.beginPath(); c.roundRect(0.36, 3.3, W - 0.72, H - 4.02, 0.4); c.clip(); c.fillStyle = linear(c, 0, 3.3, 0, H, [0, "#5B1E9E"], [0.5, "#3B1684"], [1, "#1E2C9C"]); c.fillRect(0, 3, W, H); c.save(); c.translate(W / 2, 9.4); for (let k = 0; k < 24; k += 2) { c.fillStyle = "rgba(255,255,255,.045)"; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 14, (k / 24) * TAU, ((k + 1) / 24) * TAU); c.fill(); } c.restore();
    c.fillStyle = linear(c, 0, 3.3, 0, 5, [0, "rgba(255,255,255,.28)"], [1, "rgba(255,255,255,0)"]); c.fillRect(0, 3.3, W, 1.7); c.restore();
    for (let k = 0; k < 46; k++) { const p = (k / 46) * (2 * (W - 0.32) + 2 * (H - 3.64)), a = W - 0.32, b = H - 3.64, [x, y] = p < a ? [p, 0] : p < a + b ? [a, p - a] : p < a * 2 + b ? [a * 2 + b - p, b] : [0, 2 * (a + b) - p], X = 0.16 + x, Y = 3.09 + y, col = k % 2 ? "#FFE27A" : "#FF7FD0"; c.fillStyle = radial(c, X, Y, 0, 0.3, [0, col + "88"], [1, col + "00"]); c.fillRect(X - 0.3, Y - 0.3, 0.6, 0.6); orb(c, X, Y, 0.09, col); }
    // The score box.
    box(1.5, 0.36, W - 3, 2.46, 0.45, "#14062E"); box(1.5, 0.28, W - 3, 2.46, 0.45, linear(c, 0, 0.2, 0, 2.8, [0, "#F9E3FF"], [0.5, "#8A4FD8"], [1, "#4A2290"])); box(1.72, 0.48, W - 3.44, 2.04, 0.3, "#0C0322"); c.strokeStyle = "rgba(120,230,255,.6)"; c.lineWidth = 0.05; c.beginPath(); c.roundRect(1.8, 0.56, W - 3.6, 1.88, 0.24); c.stroke();
    for (let i = 0; i < r.COLS * r.ROWS; i++) { const [x, y] = r.holeAt(i), col = rim(i); c.save(); c.translate(x, y); c.scale(1, 0.4); c.fillStyle = radial(c, 0, 0, 0.9, 1.9, [0, col + "99"], [1, col + "00"]); c.fillRect(-2, -2, 4, 4); c.restore(); const ell = (a: number, b: number, dy: number, fill: string | CanvasGradient) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y + dy, a, b, 0, 0, 7); c.fill(); }; ell(1.18, 0.54, 0.16, "#12052C"); ell(1.18, 0.53, 0.05, linear(c, x - 1.3, 0, x + 1.3, 0, [0, "#6A5A9A"], [0.25, "#FFFFFF"], [0.55, "#9C8CCB"], [1, "#3E3170"])); ell(1.1, 0.45, 0.04, col); ell(1.01, 0.37, 0.03, "#0A0220"); c.fillStyle = radial(c, x, y + 0.3, 0.05, 0.9, [0, col + "77"], [1, col + "00"]); c.beginPath(); c.ellipse(x, y + 0.03, 1.01, 0.37, 0, 0, 7); c.fill(); }
    return back;
  }
  /** The near half of a ring, laid over whatever comes out of the hole. */
  function lip(g: C, col: string) { const half = (a: number, b: number, a2: number, b2: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.ellipse(0, 0.05, a, b, 0, 0, Math.PI); g.ellipse(0, 0.03, a2, b2, 0, Math.PI, 0, true); g.fill(); }; half(1.18, 0.53, 1.01, 0.37, linear(g, -1.3, 0, 1.3, 0, [0, "#6A5A9A"], [0.25, "#FFFFFF"], [0.55, "#9C8CCB"], [1, "#3E3170"])); half(1.11, 0.46, 1.01, 0.37, col); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 0.035; g.beginPath(); g.ellipse(0, 0.04, 1.06, 0.42, 0, 0.3, Math.PI - 0.3); g.stroke(); }
  /** A spiked iron ball with a cross face. */
  function rock(g: C, R: number) { for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU - 0.2, x = Math.cos(a), y = Math.sin(a); shape(g, [[(x * 0.7 - y * 0.24) * R, (y * 0.7 + x * 0.24) * R], [x * 1.24 * R, y * 1.24 * R], [(x * 0.7 + y * 0.24) * R, (y * 0.7 - x * 0.24) * R]]); g.fillStyle = y < 0 ? "#E8E4F4" : "#7A7496"; g.fill(); g.strokeStyle = "#1E1834"; g.lineWidth = R * 0.05; g.stroke(); } boulder(g, R * 0.84, "#4E4870", 5); for (const q of [-1, 1]) { g.fillStyle = "#FF3B5C"; g.beginPath(); g.moveTo(q * R * 0.12, -R * 0.02); g.lineTo(q * R * 0.48, -R * 0.24); g.quadraticCurveTo(q * R * 0.44, R * 0.16, q * R * 0.12, R * 0.08); g.fill(); g.fillStyle = "#FFE9A8"; g.beginPath(); g.arc(q * R * 0.27, -R * 0.01, R * 0.06, 0, 7); g.fill(); } g.strokeStyle = "#FF3B5C"; g.lineWidth = R * 0.09; g.lineJoin = "round"; g.beginPath(); for (let k = 0; k < 7; k++) g.lineTo((k / 3 - 1) * R * 0.34, R * (k % 2 ? 0.34 : 0.46)); g.stroke(); }
  function heart(c: CanvasRenderingContext2D, x: number, y: number, R: number, fill: string | CanvasGradient) { c.fillStyle = fill; c.beginPath(); c.moveTo(x, y + R * 0.8); c.bezierCurveTo(x - R * 1.4, y - R * 0.2, x - R * 0.6, y - R * 1.2, x, y - R * 0.45); c.bezierCurveTo(x + R * 0.6, y - R * 1.2, x + R * 1.4, y - R * 0.2, x, y + R * 0.8); c.fill(); }
  function draw(c: CanvasRenderingContext2D) {
    prints.at(st.scale * Math.min(devicePixelRatio || 1, 2.5)); if (!scenic()) { c.fillStyle = "#1B0A44"; c.fillRect(-W * 9, -H, W * 19, H * 3); } c.drawImage(backdrop(), 0, 0, W, H);
    const picture = (k: string, x: number, y: number, R: number, paint: (g: C) => void) => prints.put(c, k, x, y, 2.4, 2.4, paint, 0, R);
    s.holes.forEach((h, i) => {
      if (!h) return;
      const [x, y] = r.holeAt(i), rise = h.gone ? 1 : Math.min(1, h.t / r.RISE, Math.max(0, (h.up + r.RISE * 2 - h.t) / r.RISE)), R = 0.82;
      if (h.gone) { const k = 1 + h.t * 3; c.globalAlpha = Math.max(0, 1 - h.t * 4); if (h.kind === "rock") picture("rock", x, y - 0.6, k, (g) => rock(g, R)); c.globalAlpha = 1; return; }
      const cy = y - 0.6 * rise + (1 - rise) * 0.6;
      // Only the part above the hole's lip shows.
      c.save(); c.beginPath(); c.rect(x - 2, cy - 2, 4, y - cy + 2); c.ellipse(x, y + 0.03, 1.01, 0.37, 0, 0, Math.PI); c.clip();
      const warn = h.t > h.up * 0.75 && h.kind !== "rock";
      if (h.kind === "rock") picture("rock", x, cy, 1, (g) => rock(g, R));
      else if (h.kind === "heart") { prints.glow(c, "#FF6B9B", x, cy, 1.3); picture("heart", x, cy, 1, (g) => { heart(g, 0, 0.03, R * 0.92, "#8E0F3A"); heart(g, 0, 0, R * 0.84, linear(g, 0, -0.7, 0, 0.7, [0, "#FFB0C6"], [0.5, "#FF3F78"], [1, "#C0124A"])); g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(-0.3, -0.32, 0.17, 0.1, -0.6, 0, 7); g.fill(); }); }
      else if (h.kind === "clock") { prints.glow(c, "#7CC4FF", x, cy, 1.3); picture("clock", x, cy, 1, (g) => { orb(g, 0, 0, R * 0.95, "#3F8BE8"); g.fillStyle = "#F4FBFF"; g.beginPath(); g.arc(0, 0, R * 0.72, 0, 7); g.fill(); g.fillStyle = "#1B3A78"; for (let k = 0; k < 12; k++) { g.beginPath(); g.arc(Math.cos((k / 12) * TAU) * R * 0.58, Math.sin((k / 12) * TAU) * R * 0.58, k % 3 ? 0.025 : 0.05, 0, 7); g.fill(); } g.strokeStyle = "#1B3A78"; g.lineCap = "round"; g.lineWidth = 0.09; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R * 0.46); g.moveTo(0, 0); g.lineTo(R * 0.34, R * 0.12); g.stroke(); }); }
      else {
        const g = h.kind === "gold" ? 4 : h.g, size = h.kind === "tough" ? R * 1.15 : R;
        if (h.kind === "gold") { c.globalAlpha = 0.8 + Math.sin(h.t * 20) * 0.2; prints.glow(c, "#FFE27A", x, cy, R * 2); c.globalAlpha = 1; } else prints.glow(c, ramps[g][2], x, cy, R * 1.45);
        prints.gem(c, g, x, cy, size * (warn ? 1 + Math.sin(h.t * 40) * 0.05 : 1), R * 1.15);
        if (h.kind === "tough") { c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 0.08; c.beginPath(); if (h.hits < 2) { c.moveTo(x - 0.3, cy - 0.4); c.lineTo(x, cy); c.lineTo(x - 0.15, cy + 0.35); c.moveTo(x, cy); c.lineTo(x + 0.35, cy - 0.1); } else { c.arc(x, cy, size * 1.05, 0, 7); } c.stroke(); }
      }
      c.restore(); prints.put(c, `lip${rim(i)}`, x, y, 2.8, 1.3, (g) => lip(g, rim(i)));
    });
    for (const q of rings) { c.strokeStyle = `rgba(255,255,255,${1 - q.t / 0.45})`; c.lineWidth = 0.1; c.beginPath(); c.arc(q.x, q.y, 0.6 + q.t * 3, 0, 7); c.stroke(); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); if (b.g < 0) prints.put(c, "chip", b.x, b.y, 0.5, 0.5, (g) => boulder(g, 0.2, "#7A7496", 2), b.x * 3); else prints.gem(c, b.g, b.x, b.y, 0.17, 0.17); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(${flashColour},${flash * 0.18})`; c.fillRect(0, 0, W, H); }
    if (s.slow > 0) { c.fillStyle = `rgba(120,190,255,${Math.min(0.12, s.slow * 0.05)})`; c.fillRect(0, 0, W, H); }
    if (s.rush > 0) { c.strokeStyle = `rgba(255,215,121,${0.5 + Math.sin(s.t * 12) * 0.3})`; c.lineWidth = 0.2; c.strokeRect(0.1, 0.1, W - 0.2, H - 0.2); }
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#7DF3FF"; c.font = "700 1.05px Figtree"; c.fillText(`${s.score}`, W / 2, 1.2);
    for (let k = 0; k < 3; k++) prints.put(c, `life${k < s.hearts}`, W / 2 + (k - 1) * 0.72, 2.06, 0.8, 0.8, (g) => heart(g, 0, 0, 0.3, k < s.hearts ? linear(g, 0, -0.3, 0, 0.3, [0, "#FF9DBC"], [1, "#F0205F"]) : "#3A2A5E"));
    if (s.streak >= 5) { c.font = "700 0.5px Figtree"; words(c, `Streak ${s.streak}  ×${1 + Math.floor(s.streak / 10)}`, W / 2, 2.98, "#FFE27A", "rgba(20,4,50,.9)", 0.18); }
    if (ready && !over) { c.font = "700 0.56px Figtree"; words(c, s.t ? "Tap to carry on" : "Tap the gems. Leave the rocks!", W / 2, H - 1.42, "#fff", "rgba(20,4,50,.9)", 0.2); }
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
    destroy() { clearTimeout(timer); st.destroy(); }, resize() { back = null; prints.clear(); st.resize(); }, relook() { back = null; st.wake(); },
    demo(): Gesture | null {
      if (over) return null;
      if (ready) return [st.toHost(W / 2, H / 2)];
      const i = r.want(s); if (i < 0) return null;
      const [x, y] = r.holeAt(i); return [st.toHost(x, y - 0.6)];
    },
  };
}

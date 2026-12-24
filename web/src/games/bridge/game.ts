// Sky Bridge: hold to grow a crystal bridge, let go to lay it across. Rules are in rules.ts.
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

const W = 12, H = 20;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  if (s.phase !== "wait") r.rescue(s);
  let cam = r.here(s).x - 1, ready = true, over = false, held = false, timer = 0, sky: HTMLCanvasElement | null = null, skyKey = "", glow = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [], floats: { x: number; y: number; t: string; age: number; g: number }[] = [];

  const st = stage(api, {
    reach: "down",
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 12 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      for (const f of floats) f.age += dt; floats = floats.filter((f) => f.age < 1);
      glow = Math.max(0, glow - dt * 2);
      cam += (r.here(s).x - 1 - cam) * Math.min(1, dt * 5);
      if (ready || over) return;
      const was = s.phase, ev: r.Event[] = []; r.step(s, dt, ev);
      if (was === "grow" && s.phase === "grow" && Math.floor(s.len * 3) !== Math.floor((s.len - r.grow(s) * dt) * 3)) api.tone("click", 0.8 + s.len * 0.08, 0.5);
      for (const e of ev) {
        if (e.type === "perfect") {
          glow = 1; const p = r.ahead(s), x = p.x + p.w / 2;
          for (let k = 0; k < 18; k++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 4; bits.push({ x, y: r.TOP - 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, life: 0.6, g: p.gem }); }
          floats.push({ x, y: r.TOP - 1.4, t: e.streak > 1 ? `Perfect ×${e.streak}` : "Perfect!", age: 0, g: p.gem });
          api.tone("sparkle", 1 + Math.min(1, e.streak * 0.15)); api.chime(Math.min(12, e.streak + 3)); api.buzz(14);
          const [hx, hy] = st.toHost(x - cam, r.TOP); if (e.streak % 3 === 0) api.reward(p.gem, 1, hx, hy); if (e.streak >= 3) st.slow(0.4, 150);
        } else if (e.type === "land") { api.tone("thud", 1.4, 0.4); api.buzz(6); }
        else if (e.type === "lost") lose();
      }
      if (was === "walk" && s.phase === "wait") { api.score(s.score); api.save(s); if (s.score % 10 < (s.score - 1) % 10 || s.score % 10 === 0) { const [hx, hy] = st.toHost(W / 2, 4); api.reward(r.here(s).gem, 1, hx, hy); } }
      if (was === "walk" && s.phase === "drop") { api.tone("lose", 1.2, 0.4); st.shake(0.3); }
    },
    draw,
    sleep: () => (ready || over || s.phase === "wait") && !bits.length && !floats.length && glow === 0 && Math.abs(r.here(s).x - 1 - cam) < 0.01,
    paused() { if (!over) { held = false; tapped = false; if (s.phase === "grow") { s.phase = "wait"; s.len = 0; } ready = true; api.save(s); } },
  });
  function lose() {
    over = true; api.score(s.score); api.buzz(30);
    timer = window.setTimeout(() => api.end({ won: false, title: "Into the clouds", figures: [["Bridges", `${s.score}`], ["Perfect", `${s.perfects}`], ["Best run", `${s.best}`]], more: { label: "Back on the pillar", act: () => { r.rescue(s); over = false; ready = true; api.save(s); st.wake(); } } }), 500);
  }
  function back() {
    const key = `${st.scale} ${api.look.scheme.light}`; if (sky && key === skyKey) return sky; skyKey = key;
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); sky = document.createElement("canvas"); sky.width = W * u; sky.height = H * u; const c = sky.getContext("2d")!; c.scale(u, u);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, api.look.scheme.light ? "#9CC9E8" : "#1C2A55"); g.addColorStop(1, api.look.scheme.light ? "#F2D7C2" : "#7A4C7E"); c.fillStyle = g; if (!scenic()) c.fillRect(0, 0, W, H);
    let k = 3; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    // Stars high up, a soft moon, then clouds.
    if (!api.look.scheme.light) { for (let i = 0; i < 70; i++) { c.globalAlpha = 0.25 + rnd() * 0.6; c.fillStyle = "#fff"; const sz = 0.03 + rnd() * 0.06; c.fillRect(rnd() * W, rnd() * H * 0.55, sz, sz); } }
    const mx = W * 0.78, my = 2.6, halo = c.createRadialGradient(mx, my, 0.2, mx, my, 3); halo.addColorStop(0, api.look.scheme.light ? "rgba(255,250,220,.9)" : "rgba(255,240,210,.55)"); halo.addColorStop(1, "rgba(255,240,210,0)"); c.globalAlpha = 1; c.fillStyle = halo; c.fillRect(mx - 3, my - 3, 6, 6);
    c.fillStyle = api.look.scheme.light ? "#FFF8E0" : "#F4E9D2"; c.beginPath(); c.arc(mx, my, 0.75, 0, 7); c.fill();
    for (let i = 0; i < 7; i++) { c.globalAlpha = 0.18; c.fillStyle = "#fff"; const x = rnd() * W, y = 2 + rnd() * 9, w = 1.5 + rnd() * 3; c.beginPath(); c.ellipse(x, y, w, w * 0.3, 0, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    // Two ranges of crystal peaks behind everything, painted once with the sky.
    for (const [k, col, base, tall] of [[0.15, api.look.scheme.light ? "rgba(120,110,170,.35)" : "rgba(40,30,80,.75)", 11.5, 4], [0.35, api.look.scheme.light ? "rgba(90,80,150,.45)" : "rgba(28,20,58,.9)", 13.5, 3.2]] as const) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, H); const off = 0;
      for (let x = -off - 6; x < W + 6; x += 1.5) { const i = Math.floor(x / 1.5), h = tall * (0.45 + 0.55 * Math.abs(Math.sin(i * 12.9898 + k * 7) * 43758.5453 % 1)); c.lineTo(x, base - h); c.lineTo(x + 0.75, base - h * 0.55); }
      c.lineTo(W, H); c.closePath(); c.fill();
    }
    return sky;
  }
  function draw(c: CanvasRenderingContext2D) {
    const X = (x: number) => x - cam;
    c.drawImage(back(), 0, 0, W, H);
    for (const p of s.pillars) {
      const x = X(p.x), q = ramps[p.gem]; if (x > W + 1 || x + p.w < -1) continue;
      // A cut crystal column: a lit face, a shaded face, a bright edge and a glinting cap.
      c.fillStyle = q[1]; c.fillRect(x, r.TOP, p.w * 0.55, H - r.TOP);
      c.fillStyle = mix(q[0], "#000", 0.3); c.fillRect(x + p.w * 0.55, r.TOP, p.w * 0.45, H - r.TOP);
      c.fillStyle = mix(q[2], "#fff", 0.3); c.globalAlpha = 0.55; c.fillRect(x + p.w * 0.08, r.TOP + 0.2, 0.06, H - r.TOP - 0.2); c.globalAlpha = 1;
      c.fillStyle = "rgba(0,0,0,.25)"; c.fillRect(x, r.TOP + 0.12, p.w, 0.18);
      c.fillStyle = q[2]; c.fillRect(x - 0.05, r.TOP - 0.12, p.w + 0.1, 0.24); c.fillStyle = mix(q[3], "#fff", 0.4); c.fillRect(x - 0.05, r.TOP - 0.12, p.w + 0.1, 0.06);
      if (p !== r.here(s)) { c.fillStyle = glow && p === r.ahead(s) ? "#FFF6C8" : "#FF5A7A"; c.fillRect(x + p.w / 2 - r.MID / 2, r.TOP - 0.14, r.MID, 0.14); }
    }
    // The bridge turns about the edge of the pillar it grows from.
    if (s.angle >= 0) { const ex = X(r.here(s).x + r.here(s).w); c.save(); c.translate(ex, r.TOP); c.rotate(s.angle); c.fillStyle = "#E9F6FF"; c.fillRect(-0.07, -s.len, 0.14, s.len); c.fillStyle = ramps[1][2]; c.fillRect(-0.03, -s.len, 0.06, s.len); c.restore(); }
    // The walker: a small gem with eyes.
    const fallen = s.phase === "drop" ? (s.angle - Math.PI / 2) * 6 : 0, wx = X(s.walker), wy = r.TOP - 0.45 + Math.max(0, fallen), step = s.phase === "walk" ? Math.abs(Math.sin(s.walker * 6)) * 0.12 : 0;
    if (!over || fallen < 10) { if (fallen <= 0) { c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.ellipse(wx, r.TOP - 0.02, 0.32, 0.07, 0, 0, 7); c.fill(); } drawGem(c, 4, wx, wy - step, 0.42); c.fillStyle = "#2A2340"; c.beginPath(); c.arc(wx + 0.1, wy - step - 0.05, 0.06, 0, 7); c.arc(wx + 0.25, wy - step - 0.05, 0.06, 0, 7); c.fill(); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = ramps[b.g][3]; c.fillRect(X(b.x) - 0.06, b.y - 0.06, 0.12, 0.12); } c.globalAlpha = 1;
    c.textAlign = "center"; c.textBaseline = "middle";
    for (const f of floats) { c.globalAlpha = 1 - f.age; c.font = "700 0.7px Figtree"; c.lineWidth = 0.12; c.strokeStyle = ramps[f.g][0]; c.strokeText(f.t, X(f.x), f.y - f.age); c.fillStyle = "#fff"; c.fillText(f.t, X(f.x), f.y - f.age); } c.globalAlpha = 1;
    c.font = "700 1.6px Figtree"; c.fillStyle = "#fff"; c.fillText(`${s.score}`, W / 2, 3);
    if (s.streak > 1) { c.font = "700 0.6px Figtree"; c.fillStyle = "#FFE27A"; c.fillText(`${s.streak} perfect in a row`, W / 2, 4.3); }
    if (ready && !over) { c.font = "700 0.7px Figtree"; c.fillStyle = "#fff"; c.fillText(s.score ? "Hold to carry on" : "Hold to grow a bridge", W / 2, 8); if (!s.score) { c.font = "600 0.5px Figtree"; c.fillText("Let go so it lands on the next pillar", W / 2, 8.8); } }
  }
  /** A quick tap starts the bridge and a second tap stops it, for anyone who would rather not hold. */
  let downAt = 0, tapped = false;
  const stop = () => { r.press(s, false); tapped = false; api.tone("whoosh", 1.2, 0.6); };
  const down = (e: PointerEvent) => {
    if (over || api.paused || e.button > 0) return;
    st.wake();
    if (ready) { ready = false; api.save(s); return; }
    if (s.phase === "grow" && tapped) { stop(); return; }
    if (s.phase === "wait") { held = true; downAt = performance.now(); r.press(s, true); api.tone("rise", 1, 0.25); }
  };
  const up = () => { if (!held) return; held = false; if (s.phase !== "grow") return; if (performance.now() - downAt < 180) tapped = true; else stop(); st.wake(); };
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", up);
  api.score(s.score);

  const spot = (): [number, number] => [api.width / 2, api.height * 0.6];
  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize() { sky = null; st.resize(); }, relook() { sky = null; st.wake(); },
    pilot() {
      if (over) return null;
      if (ready) return spot();
      if (s.phase === "wait") return spot();
      if (s.phase === "grow") { const want = r.ahead(s).x + r.ahead(s).w / 2 - (r.here(s).x + r.here(s).w); return s.len < want - r.grow(s) / 120 ? spot() : null; }
      return null;
    },
    demo(): Gesture | null {
      if (over) return null;
      if (ready || s.phase === "wait") return [spot()];
      if (s.phase === "grow" && tapped) { const want = r.ahead(s).x + r.ahead(s).w / 2 - (r.here(s).x + r.here(s).w); return s.len >= want - 0.25 ? [spot()] : null; }
      return null;
    },
  };
}

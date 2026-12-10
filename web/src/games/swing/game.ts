// Starhook: hold to hook onto a star ahead and swing, let go to fly. Rules are in rules.ts.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

const W = 13, H = 21, BACK = 4;
/** Sky colours by zone, top and bottom, and the gem of its stars. */
const SKIES: [string, string, number][] = [["#1B1F4A", "#6A4C8C", 4], ["#0E2A3D", "#2F7D86", 1], ["#2A1636", "#A2456A", 2], ["#10202A", "#3E6F5B", 7], ["#241B10", "#9C6A2E", 6]];

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let ready = true, over = false, held = false, timer = 0, cam = s.x, trail: [number, number][] = [], flash = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];
  const sky = new Map<string, HTMLCanvasElement>();
  const fresh = () => !s.score && !s.got;

  const st = stage(api, {
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 9 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      flash = Math.max(0, flash - dt * 2.5);
      if (ready || over) return;
      const ev: r.Event[] = []; r.step(s, dt, ev); handle(ev);
      cam += (s.x - cam) * Math.min(1, dt * 6);
      trail.push([s.x, s.y]); if (trail.length > 26) trail.shift();
      if (Math.floor(s.t * 2) !== Math.floor((s.t - dt) * 2)) api.score(s.score);
    },
    draw,
    sleep: () => (ready || over) && !bits.length && flash === 0,
    paused() { if (!over && !fresh()) { ready = true; held = false; api.save(s); } },
  });

  const host = (x: number, y: number) => st.toHost(x - cam + BACK, H - 1 - y);
  function burst(x: number, y: number, g: number, n: number) { for (let k = 0; k < n && bits.length < 120; k++) { const a = Math.random() * 6.3, v = 1.5 + Math.random() * 3; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1, life: 0.4 + Math.random() * 0.3, g }); } }
  function handle(ev: r.Event[]) {
    for (const e of ev) {
      if (e.type === "hook") { api.tone("jump", 1.3, 0.25); api.buzz(6); }
      else if (e.type === "let") { if (e.exact) { api.tone("whoosh", 1 + Math.min(1, e.chain * 0.12), 0.9); api.chime(Math.min(12, e.chain + 1)); if (e.chain >= 3) { const [x, y] = host(s.x, s.y); api.say(`Clean ×${e.chain}`, x, y - 40, 1); } } }
      else if (e.type === "flight") { const [x, y] = host(s.x, s.y); api.say(`Flight +${e.worth}`, x, y - 30, 4); api.tone("coin", 1.2); if (e.secs > 1.6) { api.reward(4, 1, x, y); st.slow(0.5, 120); } }
      else if (e.type === "gem") { burst(e.x, e.y, e.big ? 6 : 4, e.big ? 12 : 4); api.tone("coin", e.big ? 0.8 : 1.4 + Math.random() * 0.2, 0.6); if (e.big) { const [x, y] = host(e.x, e.y); api.reward(6, 1, x, y); api.burst(x, y, 6, 0.8); } }
      else if (e.type === "snap") { burst(e.x, e.y, 7, 10); api.tone("hit", 1.6); api.buzz(14); }
      else if (e.type === "zone") { flash = 1; const [x, y] = host(s.x, s.y + 2); api.say(["", "Deep sea sky", "Ember sky", "Aurora", "Dune sky"][e.n % 5] || `Sky ${e.n + 1}`, x, y, SKIES[e.n % 5][2]); api.sound("surge", 0.6); api.reward(SKIES[e.n % 5][2], 2, x, y); }
      else if (e.type === "bounce") { api.tone("bounce", 0.8); api.buzz(8); }
      else if (e.type === "lost") lose();
    }
  }
  function lose() {
    over = true; held = false; api.score(s.score); api.tone("lose"); api.buzz(30); st.shake(0.5); burst(s.x, 0.5, 3, 16);
    timer = window.setTimeout(() => api.end({ won: false, title: "Down in the thorns", figures: [["Score", `${s.score}`], ["Distance", `${Math.floor(s.far)} m`], ["Best chain", `${s.best}`]], more: { label: "Back on a line", act: () => { r.rescue(s); over = false; ready = true; trail = []; cam = s.x; api.save(s); st.wake(); } } }), 650);
  }

  function back(z: number) {
    const key = `${z} ${api.look.scheme.light} ${st.scale}`; let e = sky.get(key); if (e) return e;
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))), [top, low, g] = SKIES[z % 5];
    e = document.createElement("canvas"); e.width = W * u; e.height = H * u; const c = e.getContext("2d")!; c.scale(u, u);
    const grad = c.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, api.look.scheme.light ? mix(top, "#ffffff", 0.55) : top); grad.addColorStop(1, api.look.scheme.light ? mix(low, "#ffffff", 0.5) : low); c.fillStyle = grad; c.fillRect(0, 0, W, H);
    let k = z * 31 + 7; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 60; i++) { c.globalAlpha = 0.3 + rnd() * 0.6; c.fillStyle = ramps[g][3]; c.fillRect(rnd() * W, rnd() * H * 0.7, 0.06, 0.06); } c.globalAlpha = 1;
    sky.set(key, e); return e;
  }
  function hare(c: CanvasRenderingContext2D, x: number, y: number, a: number) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(1.35, 1.35);
    c.fillStyle = "#F4EEF8"; c.beginPath(); c.ellipse(0, 0, 0.42, 0.34, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(-0.08, -0.5, 0.09, 0.3, -0.25, 0, 7); c.fill(); c.beginPath(); c.ellipse(0.12, -0.5, 0.09, 0.3, 0.25, 0, 7); c.fill();
    c.fillStyle = "#FFB3C8"; c.beginPath(); c.ellipse(0.12, -0.5, 0.04, 0.19, 0.25, 0, 7); c.fill();
    c.fillStyle = "#2A2340"; c.beginPath(); c.arc(0.16, -0.05, 0.05, 0, 7); c.fill();
    c.fillStyle = ramps[4][2]; c.beginPath(); c.arc(-0.38, 0.05, 0.1, 0, 7); c.fill();
    c.restore();
  }
  function draw(c: CanvasRenderingContext2D) {
    const S = api.look.scheme, z = r.zoneOf(s.x), X = (x: number) => x - cam + BACK, Y = (y: number) => H - 1 - y;
    c.drawImage(back(z), 0, 0, W, H);
    // Far hills drift slowly; near ones faster.
    for (const [k, depth, tone] of [[0.15, 3.2, 0.35], [0.35, 1.7, 0.6]] as const) {
      c.fillStyle = mix(SKIES[z % 5][1], "#000000", tone * (S.light ? 0.3 : 0.7)); c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 0.5) { const w = (x + cam * k) * 0.45; c.lineTo(x, H - 1 - depth - Math.sin(w) * 0.8 - Math.sin(w * 2.3) * 0.4); } c.lineTo(W, H); c.fill();
    }
    // The thorny ground.
    c.fillStyle = S.light ? "#5B3F5E" : "#2B1830"; c.fillRect(0, Y(0), W, 2);
    for (let x = Math.floor(cam - BACK) - 1; x < cam - BACK + W + 1; x += 0.6) { const gx = X(x), safe = x < r.SAFE_TO; c.fillStyle = safe ? ramps[1][1] : ramps[2][1]; c.beginPath(); c.moveTo(gx, Y(0)); c.lineTo(gx + 0.3, Y(safe ? 0.25 : 0.55)); c.lineTo(gx + 0.6, Y(0)); c.fill(); }
    if (flash) { c.fillStyle = `rgba(255,255,255,${flash * 0.25})`; c.fillRect(0, 0, W, H); }
    const aim = !over && s.hook < 0 ? r.target(s) : -1;
    s.hooks.forEach((h, i) => {
      if (h.gone) return; const hx = X(r.hookX(h, s.t)), hy = Y(r.hookY(h, s.t)); if (hx < -1 || hx > W + 1) return;
      const g = h.kind === 1 ? 4 : h.kind === 2 ? 7 : h.kind === 3 ? 5 : SKIES[z % 5][2], R = 0.32 + (i === aim ? 0.06 * Math.sin(s.t * 10) + 0.06 : 0);
      if (i === aim) { c.beginPath(); c.arc(hx, hy, 0.75, 0, 7); c.strokeStyle = "rgba(255,255,255,.45)"; c.lineWidth = 0.06; c.stroke(); }
      c.save(); c.translate(hx, hy); c.rotate(s.t * 0.6 + i); c.fillStyle = ramps[g][2]; c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, q = k % 2 ? R * 0.45 : R; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); c.restore();
      if (h.kind === 2) { c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 0.04; c.beginPath(); c.arc(hx, hy, 0.45, 0, 7 * Math.max(0.05, 1 - h.held / 1.1)); c.stroke(); }
    });
    for (const g of s.gems) { const gx = X(g.x); if (gx > -1 && gx < W + 1) drawGem(c, g.big ? 6 : 4, gx, Y(g.y), g.big ? 0.42 : 0.24); }
    if (trail.length > 2) { c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 0.12; c.lineCap = "round"; c.beginPath(); trail.forEach(([x, y]) => c.lineTo(X(x), Y(y))); c.stroke(); }
    if (s.hook >= 0) { const h = s.hooks[s.hook]; c.strokeStyle = "#FFE9A8"; c.lineWidth = 0.07; c.beginPath(); c.moveTo(X(s.x), Y(s.y)); c.lineTo(X(r.hookX(h, s.t)), Y(r.hookY(h, s.t))); c.stroke(); }
    if (!over) hare(c, X(s.x), Y(s.y), s.hook >= 0 ? Math.atan2(s.vx, -s.vy) * 0.6 : Math.atan2(-s.vy, s.vx) * 0.5);
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 3); c.fillStyle = ramps[b.g][2]; c.fillRect(X(b.x) - 0.06, Y(b.y) - 0.06, 0.12, 0.12); } c.globalAlpha = 1;
    c.textAlign = "center"; c.fillStyle = "#fff"; c.font = "700 1.4px Figtree"; c.fillText(`${s.score}`, W / 2, 2);
    if (r.times(s) > 1) { c.font = "700 0.7px Figtree"; c.fillStyle = ramps[1][3]; c.fillText(`×${r.times(s)}`, W / 2, 3); }
    if (ready && !over) { c.font = "700 0.75px Figtree"; c.fillStyle = "#fff"; c.fillText(fresh() ? "Hold to hook a star, let go to fly" : "Hold to carry on", W / 2, H - 4.2); if (fresh()) { c.font = "600 0.55px Figtree"; c.fillText("Let go on the way up to fly far", W / 2, H - 3.4); } }
  }

  const down = (e: PointerEvent) => { if (over || api.paused || e.button > 0) return; st.canvas.setPointerCapture?.(e.pointerId); held = true; if (ready) { ready = false; api.tone("whoosh"); } const ev: r.Event[] = []; r.press(s, true, ev); handle(ev); st.wake(); };
  const up = () => { if (!held) return; held = false; if (over || ready) return; const ev: r.Event[] = []; r.press(s, false, ev); handle(ev); api.save(s); };
  // A held finger catches the next star by itself once it comes in reach.
  const keepHold = window.setInterval(() => { if (held && !over && !ready && s.hook < 0 && r.target(s) >= 0) { const ev: r.Event[] = []; r.press(s, true, ev); handle(ev); } }, 30);
  const key = (e: KeyboardEvent) => { if (e.key !== " " || (e.target as Element).closest?.("button")) return; e.preventDefault(); if (e.type === "keydown" && !e.repeat) down(new PointerEvent("pointerdown")); else if (e.type === "keyup") up(); };
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointerup", up); st.canvas.addEventListener("pointercancel", up); addEventListener("keydown", key); addEventListener("keyup", key);
  if (s.score) api.score(s.score);

  const spot = (): [number, number] => [api.width / 2, api.height * 0.6];
  return {
    destroy() { clearTimeout(timer); clearInterval(keepHold); removeEventListener("keydown", key); removeEventListener("keyup", key); st.destroy(); }, resize: st.resize, relook() { sky.clear(); st.wake(); },
    pilot: () => (over ? null : ready || r.want(s) ? spot() : null),
    demo(): Gesture | null { return over ? null : ready ? [spot()] : null; },
  };
}

// Canyon Rally: drag left and right to steer. Stay on the road, pass the slow cars, grab the gems. Rules are in rules.ts.
import { fetchPics, pic } from "../../arcade/pics";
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
    reach: false,
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      flash = Math.max(0, flash - dt * 3); sinceNear += dt;
      if (ready || over) return;
      if (finger !== null) r.steer(s, finger, dt);
      const ev: r.Event[] = [], wasX = s.x; r.step(s, dt, ev); lean += (Math.max(-0.3, Math.min(0.3, ((s.x - wasX) / dt) * 0.045)) - lean) * Math.min(1, dt * 14);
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
  const art = (n: string) => `./rally/${n}.webp`;
  fetchPics(["me", "car0", "car1", "car2", "car3", "car4", "rock0", "rock1", "cactus"].map(art), () => st.wake());
  /** A picture w world units wide, centred, turned by a, with its shadow on the ground beside it. */
  function put(c: CanvasRenderingContext2D, name: string, x: number, y: number, w: number, a = 0) {
    const e = pic(art(name), w * st.scale * Math.min(devicePixelRatio || 1, 2.5)); if (!e) return; const h = (w * e.height) / e.width;
    c.save(); c.translate(x, y); c.rotate(a); c.drawImage(e, -w / 2, -h / 2, w, h); c.restore();
  }
  function car(c: CanvasRenderingContext2D, x: number, y: number, name: string, a: number) {
    c.save(); c.translate(x + 0.13, y + 0.14); c.rotate(a); c.fillStyle = "rgba(20,8,20,.38)"; c.beginPath(); c.roundRect(-0.42, -0.72, 0.84, 1.42, 0.22); c.fill(); c.restore();
    put(c, name, x, y, 1.1, a);
  }
  /** Rippled sand, drawn once and laid end to end down the canyon. */
  let sand: HTMLCanvasElement | null = null;
  const SAND = 9;
  function ground(wide: number) {
    const k = 40, e = document.createElement("canvas"); e.width = Math.ceil(wide * k); e.height = SAND * k; const g = e.getContext("2d")!; g.scale(k, k); g.fillStyle = "#DB8F52"; g.fillRect(0, 0, wide, SAND);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // Everything is drawn a tile above and below as well, so the joins never show.
    const thrice = (f: () => void) => { for (const o of [-SAND, 0, SAND]) { g.save(); g.translate(0, o); f(); g.restore(); } };
    for (let i = 0; i < 26; i++) { const x = rnd() * wide, y = rnd() * SAND, q = 0.6 + rnd() * 1.6, warm = rnd() < 0.5; thrice(() => { const s = g.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, warm ? "rgba(255,196,120,.28)" : "rgba(150,70,34,.22)"); s.addColorStop(1, "rgba(200,120,60,0)"); g.fillStyle = s; g.fillRect(x - q, y - q, q * 2, q * 2); }); }
    for (let i = 0; i < 46; i++) { const x = rnd() * wide, y = rnd() * SAND, l = 0.4 + rnd() * 1.1; thrice(() => { g.lineWidth = 0.035; g.strokeStyle = "rgba(120,52,24,.30)"; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 0.16, x + l, y); g.stroke(); g.strokeStyle = "rgba(255,220,165,.35)"; g.beginPath(); g.moveTo(x, y + 0.045); g.quadraticCurveTo(x + l / 2, y - 0.115, x + l, y + 0.045); g.stroke(); }); }
    for (let i = 0; i < 60; i++) { const x = rnd() * wide, y = rnd() * SAND, q = 0.02 + rnd() * 0.05; thrice(() => { g.fillStyle = "rgba(90,36,16,.5)"; g.beginPath(); g.ellipse(x + 0.02, y + 0.02, q, q * 0.8, 0, 0, 7); g.fill(); g.fillStyle = "#C9764A"; g.beginPath(); g.ellipse(x, y, q, q * 0.8, 0, 0, 7); g.fill(); }); }
    return e;
  }
  let lean = 0;
  function draw(c: CanvasRenderingContext2D) {
    // Rippled sand with boulders and cactus, then the road as a few long shapes rather than many strips.
    const ex = st.left / st.scale + 0.5, ey = st.top / st.scale + 0.5, wide = W + ex * 2; if (!sand || Math.abs(sand.width - Math.ceil(wide * 40)) > 1) sand = ground(wide);
    for (let y = CAR_Y + ((s.z % SAND) + SAND) % SAND - SAND * Math.ceil((CAR_Y + ey) / SAND + 1); y < H + ey; y += SAND) if (y + SAND > -ey) c.drawImage(sand, -ex, y, wide, SAND + 0.03);
    const Z0 = Math.floor(s.z / 2.2); for (let i = -Math.ceil((H - CAR_Y + ey) / 2.2) - 1; i < (CAR_Y + ey) / 2.2 + 2; i++) { const id = Z0 + i, y = CAR_Y - (id * 2.2 - s.z), rnd = (k: number) => { const v = Math.sin(id * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
      for (const side of [-1, 1]) { const k = side + 2; if (rnd(k) < 0.32) continue; const z = id * 2.2, q = 0.7 + rnd(k + 9) * 0.95, x = r.mid(z) + side * (r.half(z) + 0.45 + q * 0.42 + rnd(k + 5) * 1.5), kind = rnd(k + 20);
        c.fillStyle = "rgba(80,28,20,.32)"; c.beginPath(); c.ellipse(x + q * 0.12, y + q * 0.14, q * 0.4, q * 0.34, 0, 0, 7); c.fill(); put(c, kind < 0.4 ? "rock0" : kind < 0.72 ? "rock1" : "cactus", x, y, q * 1.25, kind < 0.72 ? rnd(k + 3) * 6 : 0); } }
    const rows: [number, number, number][] = []; for (let y = -ey - 0.5; y <= H + ey + 0.6; y += 0.5) { const z = s.z + (CAR_Y - y); rows.push([y, r.mid(z), r.half(z)]); }
    const band = (from: (m: number, h: number) => number, to: (m: number, h: number) => number, fill: string) => { c.fillStyle = fill; c.beginPath(); rows.forEach(([y, m, h], i) => (i ? c.lineTo(from(m, h), y) : c.moveTo(from(m, h), y))); for (let i = rows.length - 1; i >= 0; i--) { const [y, m, h] = rows[i]; c.lineTo(to(m, h), y); } c.fill(); };
    band((m, h) => m - h - 0.42, (m, h) => m + h + 0.5, "rgba(96,38,20,.30)");
    band((m, h) => m - h - 0.2, (m, h) => m + h + 0.2, "#F1EFE6");
    band((m, h) => m - h, (m, h) => m + h, "#4B4858");
    // Tyre-worn stripes in each lane, a lit left edge and a shaded right one.
    for (const lane of [-0.655, 0, 0.655]) band((m, h) => m + h * lane - h * 0.2, (m, h) => m + h * lane + h * 0.2, "rgba(20,16,34,.16)");
    band((m, h) => m - h, (m, h) => m - h + 0.12, "rgba(255,226,180,.16)"); band((m, h) => m + h - 0.16, (m, h) => m + h, "rgba(10,6,20,.28)");
    // Red and white kerbs, and the lane lines, as dashes that slide with the road.
    c.lineWidth = 0.3; c.setLineDash([1.5, 1.5]); c.lineDashOffset = -(s.z % 3);
    for (const side of [-1, 1]) { c.strokeStyle = "#C0283A"; c.beginPath(); rows.forEach(([y, m, h], i) => (i ? c.lineTo(m + side * (h + 0.09), y) : c.moveTo(m + side * (h + 0.09), y))); c.stroke(); }
    c.lineWidth = 0.08; c.strokeStyle = "rgba(255,246,220,.8)";
    for (const lane of [-1, 1]) { c.beginPath(); rows.forEach(([y, m, h], i) => (i ? c.lineTo(m + lane * h * 0.31, y) : c.moveTo(m + lane * h * 0.31, y))); c.stroke(); }
    c.setLineDash([]);
    for (const p of s.picks) { const y = Y(p.z); if (y < -1 || y > H + 1) continue; const x = r.laneX(p.z, p.lane); if (p.kind === "gem") drawGem(c, 4, x, y, 0.24); else { c.fillStyle = "#FFD779"; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x - 0.4, y + 0.3 - k * 0.3); c.lineTo(x, y - k * 0.3); c.lineTo(x + 0.4, y + 0.3 - k * 0.3); c.lineTo(x + 0.4, y + 0.42 - k * 0.3); c.lineTo(x, y + 0.12 - k * 0.3); c.lineTo(x - 0.4, y + 0.42 - k * 0.3); c.fill(); } } }
    for (const k of s.cars) { const y = Y(k.z); if (y < -1.5 || y > H + 1.5) continue; car(c, r.laneX(k.z, k.lane), y, `car${(k.g + 4) % 5}`, Math.atan((r.mid(k.z + 0.6) - r.mid(k.z - 0.6)) / 1.2)); }
    if (!over && !(s.hurt > 0 && Math.floor(s.hurt * 10) % 2 === 0)) car(c, s.x, CAR_Y, "me", lean);
    if (s.boost > 0) { c.fillStyle = `rgba(255,215,121,${0.4 + Math.random() * 0.3})`; c.beginPath(); c.moveTo(s.x - 0.2, CAR_Y + 0.72); c.quadraticCurveTo(s.x - 0.16, CAR_Y + 1.1, s.x, CAR_Y + 1.4 + Math.random() * 0.4); c.quadraticCurveTo(s.x + 0.16, CAR_Y + 1.1, s.x + 0.2, CAR_Y + 0.72); c.fill(); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2.5); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.06, b.y - 0.06, 0.12, 0.12); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(255,80,60,${flash * 0.25})`; c.fillRect(0, 0, W, H); }
    if (s.off > 0) { c.fillStyle = `rgba(255,200,120,${Math.min(0.25, s.off * 0.4)})`; c.fillRect(0, 0, W, H); }
    c.fillStyle = "rgba(40,18,10,.72)"; c.beginPath(); c.roundRect(W / 2 - 1.15, 0.22, 2.3, 1.62, 0.32); c.fill(); c.strokeStyle = "rgba(255,214,150,.5)"; c.lineWidth = 0.04; c.stroke(); c.beginPath(); c.roundRect(W - 2.1, 0.5, 1.8, 0.62, 0.2); c.fill();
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

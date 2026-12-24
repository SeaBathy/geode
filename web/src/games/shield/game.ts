// Sky Shield: tap the sky to burst crystal shields in the path of falling rocks. Rules are in rules.ts.
import { fetchPics, pic } from "../../arcade/pics";
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

const H = 20, TOWN_GEM = [0, 1, 4, 5, 6, 2];

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let begun = r.fresh(s), ready = true, over = false, timer = 0, banner = 1.6, flash = 0, sky: HTMLCanvasElement | null = null, skyKey = "", glow: HTMLCanvasElement | null = null;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];
  const aimed = new Map<number, number>();

  const st = stage(api, {
    reach: "down",
    width: r.W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 4 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      flash = Math.max(0, flash - dt * 2); banner = Math.max(0, banner - dt);
      if (ready || over || banner > 0.8) return;
      const ev: r.Event[] = []; r.step(s, dt, ev); handle(ev);
    },
    draw,
    sleep: () => (ready || over) && !bits.length && flash === 0 && banner === 0,
    paused() { if (!over) { ready = true; api.save(begun); } },
  });
  function burst(x: number, y: number, g: number, n: number) { for (let k = 0; k < n && bits.length < 180; k++) { const a = Math.random() * 6.3, v = 1 + Math.random() * 3; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 0.35 + Math.random() * 0.35, g }); } }
  function handle(ev: r.Event[]) {
    for (const e of ev) {
      if (e.type === "pop") {
        const g = e.kind === 3 ? 6 : e.kind === 1 ? 2 : e.kind === 2 ? 5 : 4; burst(e.x, e.y, g, 8);
        api.tone("boom", 1.5 + Math.min(1.5, e.chain * 0.25), 0.25); if (e.chain >= 2) api.chime(Math.min(12, e.chain + 2));
        if (e.chain >= 3) { const [x, y] = st.toHost(e.x, e.y); api.say(`Chain ×${e.chain}`, x, y - 24, g); if (e.chain % 3 === 0) api.reward(g, 1, x, y); st.slow(0.5, 120); }
      } else if (e.type === "fire") { api.tone("shoot", 1.2, 0.35); const sh = s.shots.at(-1); if (sh) { turn[sh.gun] = Math.atan2(sh.tx - r.GUNS[sh.gun], r.FLOOR - sh.ty); kick[sh.gun] = 1; } }
      else if (e.type === "hit") { flash = 1; api.tone("boom", 0.6, 0.8); api.buzz(30); st.shake(0.8); burst(e.x, r.FLOOR - 0.4, 2, 24); }
      else if (e.type === "back") { const x = r.TOWNS[e.town], [hx, hy] = st.toHost(x, r.FLOOR - 0.6); api.say("A town rebuilt!", hx, hy - 30, 4); api.sound("surge", 0.6); }
      else if (e.type === "wave") {
        const [x, y] = st.toHost(r.W / 2, 6); api.say(`Wave ${e.wave} held +${e.bonus}`, x, y, 4); api.chime(8); api.reward(4, 1 + Math.floor(e.wave / 4), x, y); banner = 1.8; aimed.clear();
        begun = r.fresh(s); api.save(begun);
      } else if (e.type === "lost") lose();
    }
    api.score(s.score);
  }
  function lose() {
    over = true; api.score(s.score); api.tone("lose"); api.buzz(40); st.shake(0.7);
    timer = window.setTimeout(() => api.end({ won: false, title: "The towns have fallen", figures: [["Score", `${s.score}`], ["Waves held", `${s.wave - 1}`]], more: { label: "Rebuild three towns and go on", act: () => { s = r.fresh(begun); for (let i = 0; i < s.towns.length; i += 2) s.towns[i] = true; over = false; ready = true; banner = 1.6; api.save(s); begun = r.fresh(s); st.wake(); } } }), 900);
  }

  const art = (n: string) => `./space/${n}.webp`, turn: number[] = [], kick: number[] = [];
  fetchPics(["barrel", "gun", "ruin", "rock0", "rock1", "rock2", "rock3", ...TOWN_GEM.map((g) => `town${g}`)].map(art), () => st.wake());
  function put(c: CanvasRenderingContext2D, name: string, x: number, y: number, w: number) { const e = pic(art(name), w * st.scale * Math.min(devicePixelRatio || 1, 2.5)); if (!e) return; const h = (w * e.height) / e.width; c.drawImage(e, x - w / 2, y - h / 2, w, h); }
  function back() {
    const key = `${st.scale} ${api.look.scheme.light}`; if (sky && key === skyKey) return sky; skyKey = key;
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); sky = document.createElement("canvas"); sky.width = r.W * u; sky.height = H * u; const c = sky.getContext("2d")!; c.scale(u, u);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, api.look.scheme.light ? "#3C4A7A" : "#0B1030"); g.addColorStop(0.85, api.look.scheme.light ? "#8D6FA8" : "#3A2456"); c.fillStyle = g; if (!scenic()) c.fillRect(0, 0, r.W, H);
    let k = 7; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) { c.globalAlpha = 0.25 + rnd() * 0.7; c.fillStyle = "#fff"; c.fillRect(rnd() * r.W, rnd() * r.FLOOR * 0.8, 0.05, 0.05); } c.globalAlpha = 1;
    c.fillStyle = "#1D1430"; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= r.W + 0.4; x += 0.4) c.lineTo(x, r.FLOOR + 0.25 + Math.sin(x * 1.7) * 0.15); c.lineTo(r.W, H); c.fill();
    return sky;
  }
  function soft() { if (glow) return glow; const n = 64; glow = document.createElement("canvas"); glow.width = glow.height = n; const c = glow.getContext("2d")!, g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(200,230,255,.55)"); g.addColorStop(1, "rgba(200,230,255,0)"); c.fillStyle = g; c.fillRect(0, 0, n, n); return glow; }
  function draw(c: CanvasRenderingContext2D) {
    const S = api.look.scheme;
    c.save(); c.beginPath(); c.rect(0, 0, r.W, H); c.clip();
    c.drawImage(back(), 0, 0, r.W, H);
    if (flash) { c.fillStyle = `rgba(255,80,90,${flash * 0.18})`; c.fillRect(0, 0, r.W, H); }
    // Towns and guns.
    r.TOWNS.forEach((x, i) => put(c, s.towns[i] ? `town${TOWN_GEM[i]}` : "ruin", x, r.FLOOR + 0.28 - (1.6 / 1.5) * 0.86, 1.72));
    r.GUNS.forEach((x, i) => {
      // The barrel turns to its last shot, and kicks back as it fires.
      const a = turn[i] ?? 0, k = kick[i] ?? 0; c.save(); c.translate(x, r.FLOOR - 0.18); c.rotate(a); kick[i] = Math.max(0, k - 0.06); c.globalAlpha = s.ammo[i] ? 1 : 0.5; put(c, "barrel", 0, -0.48 + k * 0.16, 0.5); if (k > 0.5) { c.globalAlpha = k; c.drawImage(soft(), -0.35, -1.4, 0.7, 0.7); } c.restore(); c.globalAlpha = s.ammo[i] ? 1 : 0.6; put(c, "gun", x, r.FLOOR - 0.02, 1.25); c.globalAlpha = 1;
      for (let q = 0; q < s.ammo[i]; q++) { c.fillStyle = "#6FF0B4"; c.beginPath(); c.roundRect(x - 0.44 + (q % 5) * 0.19, r.FLOOR + 0.5 + Math.floor(q / 5) * 0.24, 0.12, 0.17, 0.04); c.fill(); }
    });
    for (const sh of s.shots) {
      const gx = r.GUNS[sh.gun], gy = r.FLOOR - 0.4, l = Math.hypot(sh.x - gx, sh.y - gy) || 1, back = Math.min(l, 2.6), bx = sh.x - ((sh.x - gx) / l) * back, by = sh.y - ((sh.y - gy) / l) * back;
      c.lineCap = "round"; for (const [w, a] of [[0.2, 0.14], [0.08, 0.8]]) { c.strokeStyle = `rgba(150,255,215,${a})`; c.lineWidth = w; c.beginPath(); c.moveTo(bx, by); c.lineTo(sh.x, sh.y); c.stroke(); }
      c.drawImage(soft(), sh.x - 0.32, sh.y - 0.32, 0.64, 0.64); drawGem(c, 1, sh.x, sh.y, 0.17);
      c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 0.05; c.beginPath(); c.arc(sh.tx, sh.ty, 0.2, 0, 7); c.moveTo(sh.tx - 0.32, sh.ty); c.lineTo(sh.tx - 0.1, sh.ty); c.moveTo(sh.tx + 0.1, sh.ty); c.lineTo(sh.tx + 0.32, sh.ty); c.stroke();
    }
    for (const rk of s.rocks) {
      const g = rk.kind === 3 ? 6 : rk.kind === 1 ? 2 : rk.kind === 2 ? 5 : 4, big = rk.kind === 3, d = Math.hypot(rk.vx, rk.vy) || 1, ux = rk.vx / d, uy = rk.vy / d, w = big ? 0.27 : 0.19;
      // A tail of fire, widest at the rock.
      for (const [len, wide, col] of [[2.4, 1, ramps[g][1] + "55"], [1.7, 0.72, "#FF8A3CAA"], [0.95, 0.42, "#FFF0B8EE"]] as const) { c.fillStyle = col; c.beginPath(); c.moveTo(rk.x - uy * w * wide, rk.y + ux * w * wide); c.quadraticCurveTo(rk.x + ux * w * 1.3, rk.y + uy * w * 1.3, rk.x + uy * w * wide, rk.y - ux * w * wide); c.lineTo(rk.x - ux * len, rk.y - uy * len); c.fill(); }
      c.save(); c.translate(rk.x, rk.y); c.rotate(s.clock * 1.4 + rk.x); put(c, `rock${rk.kind === 1 ? 1 : rk.kind === 2 ? 2 : big ? 3 : 0}`, 0, 0, big ? 1.05 : 0.72); c.restore();
      if (api.look.colourblind && rk.kind) { c.fillStyle = "#fff"; c.font = "700 0.3px Figtree"; c.textAlign = "center"; c.fillText(["", "3", "~", "2"][rk.kind], rk.x, rk.y - 0.42); }
    }
    for (const b of s.bursts) { if (b.r <= 0.02) continue; const k = b.chain === 99 ? "rgba(255,120,90," : "rgba(160,225,255,"; c.globalAlpha = 0.85; c.drawImage(soft(), b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); c.globalAlpha = 1; c.strokeStyle = `${k}.9)`; c.lineWidth = 0.06; c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.stroke(); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 3); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.05, b.y - 0.05, 0.1, 0.1); } c.globalAlpha = 1;
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = "700 0.95px Figtree"; c.fillText(`${s.score}`, r.W / 2, 1); c.font = "600 0.5px Figtree"; c.fillStyle = "rgba(255,255,255,.7)"; c.fillText(`Wave ${s.wave}${r.mult(s) > 1 ? `  ·  ×${r.mult(s)}` : ""}`, r.W / 2, 1.8);
    if (banner > 0 && !over) { c.globalAlpha = Math.min(1, banner * 2); c.font = "700 1.1px Figtree"; c.fillStyle = "#fff"; c.fillText(`Wave ${s.wave}`, r.W / 2, H * 0.4); c.globalAlpha = 1; }
    if (ready && !over) { c.font = "700 0.7px Figtree"; c.fillStyle = "#fff"; c.fillText(s.wave === 1 && !s.score ? "Tap the sky to burst a shield" : "Tap to carry on", r.W / 2, H * 0.5); if (s.wave === 1 && !s.score) { c.font = "600 0.5px Figtree"; c.fillStyle = "rgba(255,255,255,.75)"; c.fillText("Burst it where the rocks are heading", r.W / 2, H * 0.5 + 0.8); } }
    void S; c.restore();
  }
  const down = (e: PointerEvent) => {
    if (over || api.paused || e.button > 0) return;
    st.wake();
    if (ready) { ready = false; api.tone("whoosh"); return; }
    const [x, y] = st.toWorld(e), ev: r.Event[] = [];
    if (r.fire(s, x, y, ev)) handle(ev); else api.sound("blocked", 0.5);
  };
  st.canvas.addEventListener("pointerdown", down);
  api.score(s.score);

  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize() { sky = null; st.resize(); }, relook() { sky = null; st.wake(); },
    demo(): Gesture | null {
      if (over) return null;
      if (ready) return [st.toHost(r.W / 2, H * 0.5)];
      const now = s.clock; for (const [id, until] of aimed) if (until < now) aimed.delete(id);
      const a = r.aim(s, new Set(aimed.keys())); if (!a) return null;
      aimed.set(a[2], now + 1.4); return [st.toHost(a[0], a[1])];
    },
  };
}

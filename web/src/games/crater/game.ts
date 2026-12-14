// Crater Duel: pull back anywhere to aim, let go to fire. Mind the wind. Against the computer or up to four friends on one phone.
import { runKey, runOf } from "../../arcade/arcade";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

const { W, H, COLS } = r, PULL = 3, GEM = [0, 2, 1, 4], NAME = ["Sapphire", "Ruby", "Emerald", "Citrine"];

export function start(api: Api): Handle {
  const v = api.variant, people = v === "friend" ? 2 : v === "party" ? 4 : 1, P = v === "party" ? 4 : v === "three" ? 4 : 2, versus = people === 1;
  const skill: r.Skill = v === "hard" || v === "three" ? "hard" : "easy", human = (p: number) => p < people, who = (p: number) => (versus ? (p ? `Computer ${P > 2 ? p : ""}`.trim() : "You") : NAME[p]);
  let s: r.State = r.ok(api.saved) && api.saved.tanks.length === P ? JSON.parse(JSON.stringify(api.saved)) : r.begin(P, Math.floor(api.random() * 2 ** 31), runOf(runKey("crater", v)).plays % P);
  /** Saves a copy: the live state keeps changing while shells fly. */
  const keep = () => api.save(JSON.parse(JSON.stringify({ ...s, shots: [] })));
  if (s.shots.length) s.shots = [];
  let pull: { x0: number; y0: number; dx: number; dy: number } | null = null, weapon = 0, over = false, thinking = 0, timer = 0, loaded = true, flash = 0, banner = "", bannerT = 1.2;
  const barrel = s.tanks.map((t) => (t.x < W / 2 ? -0.8 : -Math.PI + 0.8));
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [], rings: { x: number; y: number; r: number; t: number }[] = [];

  const st = stage(api, {
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 9 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      for (const q of rings) q.t += dt; rings = rings.filter((q) => q.t < 0.5); flash = Math.max(0, flash - dt * 3); bannerT = Math.max(0, bannerT - dt);
      if (!s.shots.length) return;
      const ev: r.Event[] = []; r.step(s, dt, ev);
      for (const e of ev) {
        if (e.type === "boom") {
          rings.push({ x: e.x, y: e.y, r: e.r, t: 0 }); flash = 0.7; st.shake(e.r * 0.25); api.tone("boom", 1.6 - e.r * 0.3, 0.7); api.buzz(20);
          for (let k = 0; k < 24; k++) { const a = -Math.random() * Math.PI, sp = 2 + Math.random() * 6; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.8, g: 4 }); }
          for (const h of e.hurt) { const [x, y] = st.toHost(s.tanks[h.p].x, r.tankY(s, h.p) - 1); api.say(`−${h.dmg}`, x, y, GEM[h.p]); if (versus && h.p !== 0 && s.turn === 0) { api.chime(Math.min(12, 3 + h.dmg / 10)); if (h.dmg >= 30) api.reward(4, 1, x, y); } }
        } else if (e.type === "out") { const [x, y] = st.toHost(s.tanks[e.p].x, r.tankY(s, e.p) - 1); api.say(`${who(e.p)} ${versus && e.p === 0 ? "are" : "is"} out!`, x, y - 30, GEM[e.p]); api.tone("lose", 1, 0.5); }
        else if (e.type === "done") { keep(); if (r.winner(s) !== -1) finish(); else next(); }
      }
    },
    draw,
    sleep: () => !s.shots.length && !bits.length && !rings.length && flash === 0 && !pull && bannerT === 0 && !thinking,
    paused() { pull = null; if (!s.shots.length) keep(); },
  });
  const mine = () => !over && !thinking && !timer && !s.shots.length && human(s.turn);
  function next() {
    weapon = 0; banner = `${who(s.turn)}${versus && s.turn === 0 ? "r" : "'s"} turn`; if (versus && s.turn === 0) banner = "Your turn"; bannerT = 1.2; st.wake(); bar();
    if (!human(s.turn)) {
      thinking = window.setTimeout(() => {
        const [a, p, w] = r.aim(s, skill, Math.random); barrel[s.turn] = a;
        thinking = window.setTimeout(() => { thinking = 0; shoot(a, p, w); }, 500); st.wake();
      }, (api.look.calm ? 300 : 800) + (loaded ? 1200 : 0));
    }
    loaded = false;
  }
  function shoot(angle: number, power: number, w: number) { barrel[s.turn] = angle; r.fire(s, angle, power, w); api.tone("shoot", 0.7 + power * 0.3, 0.6); api.buzz(8); bar(); st.wake(); }
  function finish() {
    over = true; bar(); const w = r.winner(s), figures: [string, string][] = s.tanks.map((t, p) => [who(p), t.hp ? `${t.hp} left` : "out"]);
    api.sound("surge");
    if (w === -2) { timer = window.setTimeout(() => api.end({ won: false, title: "Nobody's left standing!", figures }), 1300); return; }
    if (versus && w === 0) { api.reward(4, (skill === "hard" ? 3 : 2) * (P - 1), api.width / 2, api.height / 2); timer = window.setTimeout(() => api.end({ won: true, title: "Last tank standing!", figures, perfect: s.tanks[0].hp >= 80 }), 1300); }
    else timer = window.setTimeout(() => api.end({ won: false, title: `${who(w)} win${versus && w === 0 ? "" : "s"}!`, text: versus ? "Watch the wind arrow: it pushes every shell sideways." : "", figures }), 1300);
  }
  /** Sky and ground, drawn again only when a blast changes the ground. */
  let scene: HTMLCanvasElement | null = null, sceneKey = "";
  function scenery() {
    const light = api.look.scheme.light, px = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))), key = `${px} ${light} ${s.ground.reduce((a, v, i) => a + v * (i + 1), 0).toFixed(3)}`;
    if (scene && key === sceneKey) return scene; sceneKey = key;
    scene ??= document.createElement("canvas"); if (scene.width !== W * px) { scene.width = W * px; scene.height = H * px; }
    const g2 = scene.getContext("2d")!; g2.setTransform(px, 0, 0, px, 0, 0);
    const g = g2.createLinearGradient(0, 0, 0, H); g.addColorStop(0, light ? "#8EC5EA" : "#16223F"); g.addColorStop(1, light ? "#E7EEF4" : "#3A3050"); g2.fillStyle = g; g2.fillRect(0, 0, W, H);
    // Stars or a sun, and two far ridges behind the battlefield.
    let k = 7; const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    if (!light) for (let i = 0; i < 60; i++) { g2.globalAlpha = 0.3 + rnd() * 0.6; g2.fillStyle = "#fff"; g2.fillRect(rnd() * W, rnd() * H * 0.5, 0.05, 0.05); }
    g2.globalAlpha = 1; const sun = g2.createRadialGradient(W * 0.2, H * 0.18, 0.2, W * 0.2, H * 0.18, 2.4); sun.addColorStop(0, light ? "rgba(255,250,220,1)" : "rgba(240,235,255,.9)"); sun.addColorStop(0.3, light ? "rgba(255,240,190,.6)" : "rgba(200,200,255,.25)"); sun.addColorStop(1, "rgba(255,255,255,0)"); g2.fillStyle = sun; g2.fillRect(0, 0, W, H * 0.5);
    for (const [base, amp, col, f] of [[H * 0.5, 1.6, light ? "rgba(110,140,170,.45)" : "rgba(60,60,110,.6)", 0.7], [H * 0.58, 1.1, light ? "rgba(90,120,120,.55)" : "rgba(45,45,80,.8)", 1.3]] as const) { g2.fillStyle = col; g2.beginPath(); g2.moveTo(0, H); for (let x = 0; x <= W; x += 0.25) g2.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x * f * 0.6 + f * 3) * Math.cos(x * f * 0.23))); g2.lineTo(W, H); g2.fill(); }
    const gg = g2.createLinearGradient(0, H * 0.4, 0, H); gg.addColorStop(0, light ? "#6FA35A" : "#3F6B45"); gg.addColorStop(0.15, light ? "#8A6A45" : "#5A442C"); gg.addColorStop(1, light ? "#5A4430" : "#2A1E14");
    g2.fillStyle = gg; g2.beginPath(); g2.moveTo(0, H); for (let i = 0; i < COLS; i++) g2.lineTo((i / COLS) * W, s.ground[i]); g2.lineTo(W, s.ground[COLS - 1]); g2.lineTo(W, H); g2.fill();
    // A grassy lip along the top of the ground, and pebbles in the soil.
    g2.strokeStyle = light ? "#8FC66E" : "#5E9A5E"; g2.lineWidth = 0.14; g2.lineJoin = "round"; g2.beginPath(); for (let i = 0; i < COLS; i++) g2.lineTo((i / COLS) * W, s.ground[i] + 0.05); g2.lineTo(W, s.ground[COLS - 1] + 0.05); g2.stroke();
    g2.save(); g2.clip(); k = 3; for (let i = 0; i < 60; i++) { const x = rnd() * W, top = s.ground[Math.min(COLS - 1, Math.floor((x / W) * COLS))], y = top + 0.4 + rnd() * (H - top); g2.fillStyle = `rgba(0,0,0,${0.12 + rnd() * 0.15})`; g2.beginPath(); g2.ellipse(x, y, 0.08 + rnd() * 0.12, 0.06 + rnd() * 0.06, rnd() * 3, 0, 7); g2.fill(); } g2.restore();
    return scene;
  }
  function aimFrom(p: NonNullable<typeof pull>): [number, number] { const d = Math.min(PULL, Math.hypot(p.dx, p.dy)); return [Math.atan2(-p.dy, -p.dx), d / PULL]; }
  function draw(c: CanvasRenderingContext2D) {
    const light = api.look.scheme.light;
    c.drawImage(scenery(), 0, 0, W, H);
    // Tanks, with their health.
    s.tanks.forEach((t, p) => {
      if (t.hp <= 0) return; const y = r.tankY(s, p), q = ramps[GEM[p]], a = p === s.turn && pull ? aimFrom(pull)[0] : barrel[p];
      c.strokeStyle = q[0]; c.lineWidth = 0.14; c.lineCap = "round"; c.beginPath(); c.moveTo(t.x, y - 0.4); c.lineTo(t.x + Math.cos(a) * 0.65, y - 0.4 + Math.sin(a) * 0.65); c.stroke();
      c.fillStyle = q[1]; c.beginPath(); c.roundRect(t.x - 0.45, y - 0.38, 0.9, 0.36, 0.12); c.fill(); c.beginPath(); c.arc(t.x, y - 0.4, 0.22, Math.PI, 0); c.fill();
      drawGem(c, GEM[p], t.x, y - 0.46, 0.12);
      c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(t.x - 0.5, y - 1.05, 1, 0.13); c.fillStyle = t.hp > 50 ? "#4FD8A8" : t.hp > 25 ? "#FFC24A" : "#FF6B7F"; c.fillRect(t.x - 0.5, y - 1.05, t.hp / 100, 0.13);
      if (p === s.turn && !over) { c.fillStyle = "#FFE27A"; c.beginPath(); c.moveTo(t.x - 0.18, y - 1.45); c.lineTo(t.x + 0.18, y - 1.45); c.lineTo(t.x, y - 1.2); c.fill(); }
    });
    for (const b of s.shots) if (b.alive) { const tg = c.createRadialGradient(b.x, b.y, 0.02, b.x, b.y, 0.45); tg.addColorStop(0, "rgba(255,230,160,.8)"); tg.addColorStop(1, "rgba(255,160,80,0)"); c.fillStyle = tg; c.fillRect(b.x - 0.45, b.y - 0.45, 0.9, 0.9); c.fillStyle = "#fff"; c.beginPath(); c.arc(b.x, b.y, 0.12, 0, 7); c.fill(); }
    for (const q of rings) { c.strokeStyle = `rgba(255,210,120,${1 - q.t * 2})`; c.lineWidth = 0.15; c.beginPath(); c.arc(q.x, q.y, q.r * (0.4 + q.t * 1.4), 0, 7); c.stroke(); }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.06, b.y - 0.06, 0.12, 0.12); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(255,230,180,${flash * 0.18})`; c.fillRect(0, 0, W, H); }
    // The aim: power, and the first stretch of the path.
    if (pull && mine()) {
      const [a, pw] = aimFrom(pull), t = s.tanks[s.turn], v = 4 + pw * r.PMAX; let x = t.x + Math.cos(a) * 0.5, y = r.tankY(s, s.turn) - 0.45 + Math.sin(a) * 0.5, vx = Math.cos(a) * v, vy = Math.sin(a) * v;
      c.fillStyle = "rgba(255,255,255,.8)"; for (let k = 0; k < 10; k++) { for (let j = 0; j < 4; j++) { vy += r.G / 60; vx += s.wind / 60; x += vx / 60; y += vy / 60; } c.beginPath(); c.arc(x, y, 0.07 * (1 - k / 12), 0, 7); c.fill(); }
      c.fillStyle = "rgba(0,0,0,.4)"; c.fillRect(W / 2 - 2, H - 1.2, 4, 0.3); c.fillStyle = "#FFC24A"; c.fillRect(W / 2 - 2, H - 1.2, 4 * pw, 0.3);
    }
    // Wind, weapons, whose turn.
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = light ? "#1B2B3A" : "#fff"; c.font = "700 0.5px Figtree";
    c.fillText(`Wind ${s.wind > 0.15 ? "→" : s.wind < -0.15 ? "←" : "·"} ${Math.abs(s.wind).toFixed(1)}`, W / 2, 0.7);
    if (mine()) r.WEAPONS.forEach((wp, i) => { const x = W / 2 + (i - 1) * 3.3, left = s.tanks[s.turn].uses[i]; c.fillStyle = i === weapon ? "rgba(255,215,121,.9)" : left ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.06)"; c.beginPath(); c.roundRect(x - 1.5, 1.2, 3, 0.8, 0.25); c.fill(); c.fillStyle = i === weapon ? "#1B1B1B" : left ? (light ? "#1B2B3A" : "#fff") : "rgba(255,255,255,.35)"; c.font = "700 0.36px Figtree"; c.fillText(`${wp.name}${left < 50 ? ` ×${left}` : ""}`, x, 1.62); });
    if (bannerT > 0 && !over) { c.globalAlpha = Math.min(1, bannerT * 2); c.font = "800 0.9px Figtree"; c.fillStyle = ramps[GEM[s.turn]][2]; c.fillText(banner, W / 2, H * 0.28); c.globalAlpha = 1; }
    if (mine() && !pull && bannerT <= 0) { c.font = "600 0.42px Figtree"; c.fillStyle = light ? "#1B2B3A" : "rgba(255,255,255,.8)"; c.fillText("Pull back anywhere, then let go", W / 2, H * 0.3); }
  }
  st.canvas.addEventListener("pointerdown", (e) => {
    if (!mine() || api.paused) return; st.wake(); const [x, y] = st.toWorld(e);
    // The weapon buttons at the top.
    if (y >= 1.1 && y <= 2.1) for (let i = 0; i < 3; i++) { const bx = W / 2 + (i - 1) * 3.3; if (Math.abs(x - bx) < 1.5) { if (s.tanks[s.turn].uses[i]) { weapon = i; api.sound("select", 0.5); } else api.sound("blocked", 0.4); return; } }
    pull = { x0: x, y0: y, dx: 0, dy: 0 };
  });
  st.canvas.addEventListener("pointermove", (e) => { if (!pull) return; const [x, y] = st.toWorld(e); pull.dx = x - pull.x0; pull.dy = y - pull.y0; st.wake(); });
  st.canvas.addEventListener("pointerup", () => { if (!pull) return; const p = pull; pull = null; if (Math.hypot(p.dx, p.dy) < 0.4 || !mine()) { st.wake(); return; } const [a, pw] = aimFrom(p); shoot(a, pw, weapon); });
  st.canvas.addEventListener("pointercancel", () => { pull = null; });
  function bar() { api.status(""); api.tools([{ icon: "hint", label: "Hint", off: !versus || !mine(), act: () => { if (!mine()) return; const [a] = r.aim(s, "hard", Math.random); barrel[s.turn] = a; api.sound("hint"); api.hinted(); api.notice("The barrel now points the way to go. Try about two-thirds power."); st.wake(); } }]); }
  if (r.winner(s) !== -1) finish(); else next();

  return {
    destroy() { clearTimeout(timer); clearTimeout(thinking); st.destroy(); }, resize() { scene = null; st.resize(); }, relook() { scene = null; st.wake(); },
    demo(): Gesture | null {
      if (!mine() || bannerT > 0.5) return null;
      const [a, p] = r.aim(s, "hard", Math.random), x0 = W / 2, y0 = H * 0.45, x1 = x0 - Math.cos(a) * p * PULL, y1 = y0 - Math.sin(a) * p * PULL;
      return [st.toHost(x0, y0), st.toHost((x0 + x1) / 2, (y0 + y1) / 2), st.toHost(x1, y1)];
    },
  };
}

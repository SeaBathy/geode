// Crater Duel: pull back anywhere to aim, let go to fire. Mind the wind. Against the computer or up to four friends on one phone.
import { scenic } from "../../arcade/worlds";
import { runKey, runOf } from "../../arcade/arcade";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { Prints, boulder, grit, linear, orb, radial, seeded, shape, words } from "../../arcade/paint";
import { drawGem, mix, ramps } from "../../art";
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
    reach: false,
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
  // The ground goes on under the buttons.
  if (scenic()) st.canvas.style.boxShadow = "0 200px 0 #3A1440";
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
  /** Sky and ground, drawn again only when a blast changes the ground. What is under the surface is painted once, then cut to shape. */
  const prints = new Prints(); let wide = 0, tall = 0, scene: HTMLCanvasElement | null = null, sceneKey = "", soil: HTMLCanvasElement | null = null;
  function strata(px: number) {
    const A = wide, B = tall; if (soil && soil.width === (W + A * 2) * px) return soil; soil = document.createElement("canvas"); soil.width = (W + A * 2) * px; soil.height = (H + B * 2) * px; const g = soil.getContext("2d")!; g.scale(px, px); g.translate(A, B); const rnd = seeded(5), more = 1 + (A * 2) / W;
    const bands: [number, string][] = [[0, "#E8743C"], [9.2, "#D65A34"], [11.4, "#B8433A"], [13.2, "#93344A"], [15, "#6E2A50"], [17, "#4E1E4C"]]; bands.forEach(([y, col], i) => { const e = (x: number) => y + (i ? Math.sin(x * 0.5 + i * 2.2) * 0.42 + Math.sin(x * 1.3 + i) * 0.16 : 0); g.beginPath(); g.moveTo(-A, H + B); for (let x = -A; x <= W + A + 0.1; x += 0.2) g.lineTo(x, e(x)); g.lineTo(W + A, H + B); g.fillStyle = linear(g, 0, y, 0, y + 3, [0, mix(col, "#ffffff", 0.1)], [1, mix(col, "#200020", 0.22)]); g.fill(); if (i) { g.strokeStyle = mix(col, "#FFD0A0", 0.5); g.lineWidth = 0.09; g.beginPath(); for (let x = -A; x <= W + A + 0.1; x += 0.2) g.lineTo(x, e(x)); g.stroke(); } });
    g.fillStyle = linear(g, 0, 17, 0, H, [0, "rgba(58,20,64,0)"], [1, "#3A1440"]); g.fillRect(-A, 17, W + A * 2, 3 + B); grit(g, -A, 5, W + A * 2, H + B - 5, 0.06, 7, 0.17, 2600 * more);
    for (let k = 0; k < 26 * more; k++) { g.save(); g.translate(rnd() * (W + A * 2) - A, 8 + rnd() * 11); g.rotate(rnd() * 3); boulder(g, 0.13 + rnd() * 0.24, ["#C9785A", "#9A5A70", "#D99868"][k % 3], k + 2); g.restore(); }
    // Pockets of crystal that the shells lay bare.
    for (let k = 0; k < 11 * more; k++) { const x = 0.8 - A + (k / (11 * more)) * (W + A * 2) + rnd() * 0.6, y = 11 + rnd() * 7.6, q = ramps[[1, 5, 7, 3][k % 4]]; g.fillStyle = "rgba(30,0,40,.55)"; g.beginPath(); g.ellipse(x, y, 0.62, 0.4, 0, 0, 7); g.fill(); for (let e = 0; e < 4; e++) { const a = -Math.PI / 2 + (e - 1.5) * 0.42, h = 0.36 + ((e * 5) % 3) * 0.12; g.save(); g.translate(x + (e - 1.5) * 0.17, y + 0.22); g.rotate(a + Math.PI / 2); shape(g, [[-0.09, 0], [-0.09, -h * 0.72], [0, -h], [0, 0]]); g.fillStyle = q[2]; g.fill(); shape(g, [[0, 0], [0, -h], [0.09, -h * 0.72], [0.09, 0]]); g.fillStyle = q[0]; g.fill(); g.restore(); } }
    return soil;
  }
  function scenery() {
    // The picture goes on past the world on every side, as far as the screen does.
    const A = Math.ceil(st.left / st.scale), B = Math.ceil(st.top / st.scale);
    if (A !== wide || B !== tall) soil = null; wide = A; tall = B;
    const px = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))), key = `${px} ${scenic()} ${A} ${B} ${s.ground.reduce((a, v, i) => a + v * (i + 1), 0).toFixed(3)}`;
    if (scene && key === sceneKey) return scene; sceneKey = key;
    scene ??= document.createElement("canvas"); scene.width = (W + A * 2) * px; scene.height = (H + B * 2) * px;
    const g = scene.getContext("2d")!; g.setTransform(px, 0, 0, px, A * px, B * px); const rnd = seeded(7), WW = W + A * 2;
    if (!scenic()) { g.fillStyle = linear(g, 0, 0, 0, H * 0.7, [0, "#1B1550"], [0.6, "#6A2C78"], [1, "#E07A5A"]); g.fillRect(-A, -B, WW, H + B * 2); }
    g.fillStyle = linear(g, 0, 5, 0, 13, [0, "rgba(255,120,90,0)"], [1, "rgba(255,140,90,.55)"]); g.fillRect(-A, 5, WW, H - 5);
    for (let i = 0; i < 50; i++) { g.globalAlpha = 0.3 + rnd() * 0.6; g.fillStyle = "#fff"; g.fillRect(rnd() * WW - A, rnd() * H * 0.4, 0.05, 0.05); } g.globalAlpha = 1;
    // Two moons, then table mountains going off into the dust.
    for (const [x, y, z, col] of [[2.6, 4.6, 0.75, "#FFD9B0"], [4.1, 3.7, 0.3, "#C9B8FF"]] as const) { g.fillStyle = radial(g, x, y, z * 0.7, z * 2, [0, col + "55"], [1, col + "00"]); g.fillRect(x - z * 2, y - z * 2, z * 4, z * 4); orb(g, x, y, z, col); }
    for (const [base, col, seed] of [[10.2, "#9A4A86", 3], [11.4, "#B24A5E", 8]] as const) { const q = seeded(seed); let x = -A - 1; const pts: [number, number][] = [[x, H]]; while (x < W + A + 1) { const w = 0.9 + q() * 1.6, h = 0.6 + q() * 2.1; pts.push([x, base], [x + 0.35, base - h], [x + w, base - h + 0.1], [x + w + 0.4, base]); x += w + 0.7 + q() * 1.3; } pts.push([W + A + 1, H]); shape(g, pts); g.fillStyle = linear(g, 0, base - 2.6, 0, base + 1, [0, mix(col, "#FFC0A0", 0.35)], [1, mix(col, "#FFB080", 0.12)]); g.fill(); g.save(); g.clip(); g.fillStyle = "rgba(60,10,60,.18)"; for (let y2 = base - 2.3; y2 < base; y2 += 0.55) g.fillRect(-A, y2, WW, 0.14); g.restore(); }
    // The ground, cut to today's shape, with a sunlit crust.
    const dune = (d: number) => Math.sin(d * 0.7) * 0.5 * Math.min(1, d / 2), top = () => { for (let d = A + 1; d > 0; d -= 0.25) g.lineTo(-d, s.ground[0] - dune(d)); for (let i = 0; i < COLS; i++) g.lineTo((i / COLS) * W, s.ground[i]); for (let d = 0; d < A + 1.2; d += 0.25) g.lineTo(W + d, s.ground[COLS - 1] - dune(d)); }; g.save(); g.beginPath(); g.moveTo(-A - 1, H + B); top(); g.lineTo(W + A + 1, H + B); g.clip(); g.drawImage(strata(px), -A, -B, WW, H + B * 2); g.lineJoin = "round"; for (const [w, col] of [[1.5, "rgba(255,170,90,.16)"], [0.85, "rgba(255,180,100,.3)"], [0.42, "#FFAE5C"], [0.2, "#FFE0A0"]] as const) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); top(); g.stroke(); } g.restore();
    return scene;
  }
  function aimFrom(p: NonNullable<typeof pull>): [number, number] { const d = Math.min(PULL, Math.hypot(p.dx, p.dy)); return [Math.atan2(-p.dy, -p.dx), d / PULL]; }
  function draw(c: CanvasRenderingContext2D) {
    prints.at(st.scale * Math.min(devicePixelRatio || 1, 2.5)); const b0 = scenery(); c.drawImage(b0, -wide, -tall, W + wide * 2, H + tall * 2);
    // Tanks, with their health.
    s.tanks.forEach((t, p) => {
      if (t.hp <= 0) return; const y = r.tankY(s, p), q = ramps[GEM[p]], a = p === s.turn && pull ? aimFrom(pull)[0] : barrel[p], slope = Math.atan2(r.groundAt(s, t.x + 0.45) - r.groundAt(s, t.x - 0.45), 0.9), tilt = Math.max(-0.5, Math.min(0.5, slope));
      prints.put(c, `gun${p}`, t.x, y - 0.55, 2.4, 0.5, (g) => { g.fillStyle = "#1C1430"; g.beginPath(); g.roundRect(0, -0.13, 1.08, 0.26, 0.08); g.fill(); g.fillStyle = linear(g, 0, -0.1, 0, 0.1, [0, "#FFFFFF"], [0.35, q[2]], [1, q[0]]); g.beginPath(); g.roundRect(0.05, -0.09, 0.85, 0.18, 0.04); g.fill(); g.fillStyle = "#E9B84E"; g.beginPath(); g.roundRect(0.84, -0.15, 0.22, 0.3, 0.05); g.fill(); }, a);
      c.save(); c.translate(t.x, y + 0.05); c.rotate(tilt); prints.put(c, `tank${p}`, 0, -0.45, 2, 1.4, (g) => {
        g.translate(0, 0.45); g.fillStyle = linear(g, 0, -0.95, 0, -0.45, [0, q[3]], [0.4, q[1]], [1, q[0]]); g.strokeStyle = "#1C1430"; g.lineWidth = 0.05; g.beginPath(); g.moveTo(-0.38, -0.5); g.bezierCurveTo(-0.36, -0.98, 0.36, -0.98, 0.38, -0.5); g.closePath(); g.fill(); g.stroke(); drawGem(g, GEM[p], 0, -0.66, 0.16);
        shape(g, [[-0.72, -0.34], [-0.5, -0.56], [0.5, -0.56], [0.72, -0.34], [0.62, -0.18], [-0.62, -0.18]]); g.fillStyle = linear(g, 0, -0.56, 0, -0.18, [0, q[2]], [0.3, q[1]], [1, q[0]]); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(-0.46, -0.53, 0.92, 0.05);
        g.fillStyle = "#241C36"; g.beginPath(); g.roundRect(-0.78, -0.31, 1.56, 0.36, 0.18); g.fill(); g.strokeStyle = "#8A86A8"; g.lineWidth = 0.05; g.setLineDash([0.07, 0.06]); g.beginPath(); g.roundRect(-0.76, -0.29, 1.52, 0.32, 0.16); g.stroke(); g.setLineDash([]); for (let k = -2; k <= 2; k++) orb(g, k * 0.28, -0.13, 0.115, "#C9B98A");
      }); c.restore();
      prints.put(c, "bar", t.x, y - 1.55, 1.7, 0.4, (g) => { g.fillStyle = "rgba(20,5,35,.85)"; g.beginPath(); g.roundRect(-0.8, -0.16, 1.6, 0.32, 0.14); g.fill(); }); c.fillStyle = t.hp > 50 ? "#4FE0A0" : t.hp > 25 ? "#FFC24A" : "#FF5F70"; c.beginPath(); c.roundRect(t.x - 0.73, y - 1.64, Math.max(0.15, 1.46 * (t.hp / 100)), 0.18, 0.08); c.fill();
      if (p === s.turn && !over) prints.put(c, "arrow", t.x, y - 2.1, 0.8, 0.7, (g) => { shape(g, [[-0.27, -0.2], [0.27, -0.2], [0, 0.22]]); g.lineJoin = "round"; g.strokeStyle = "#3A1440"; g.lineWidth = 0.14; g.stroke(); g.fillStyle = "#FFE27A"; g.fill(); });
    });
    for (const b of s.shots) if (b.alive) { if (!api.look.calm) for (let k = 5; k > 0; k--) { c.globalAlpha = 0.5 - k * 0.08; prints.glow(c, "#FF9A4A", b.x - b.vx * k * 0.016, b.y - b.vy * k * 0.016, 0.42 - k * 0.04); } c.globalAlpha = 1; prints.glow(c, "#FFE0A0", b.x, b.y, 0.6); prints.put(c, "shell", b.x, b.y, 0.6, 0.6, (g) => orb(g, 0, 0, 0.2, "#FFD05A")); }
    for (const q of rings) { c.globalAlpha = Math.max(0, 1 - q.t * 2); prints.glow(c, "#FFB04A", q.x, q.y, 2.4); c.strokeStyle = "#FFE6A8"; c.lineWidth = 0.2 * (1 - q.t); c.beginPath(); c.arc(q.x, q.y, q.r * (0.4 + q.t * 1.4), 0, 7); c.stroke(); c.globalAlpha = 1; }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); prints.put(c, "clod", b.x, b.y, 0.4, 0.4, (g) => boulder(g, 0.15, "#E8804A", 3), b.x * 3); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(255,230,180,${flash * 0.18})`; c.fillRect(-wide, -tall, W + wide * 2, H + tall * 2); }
    // The aim: power, and the first stretch of the path.
    if (pull && mine()) {
      const [a, pw] = aimFrom(pull), t = s.tanks[s.turn], v = 4 + pw * r.PMAX; let x = t.x + Math.cos(a) * 0.5, y = r.tankY(s, s.turn) - 0.45 + Math.sin(a) * 0.5, vx = Math.cos(a) * v, vy = Math.sin(a) * v;
      c.fillStyle = "rgba(255,255,255,.8)"; for (let k = 0; k < 10; k++) { for (let j = 0; j < 4; j++) { vy += r.G / 60; vx += s.wind / 60; x += vx / 60; y += vy / 60; } c.beginPath(); c.arc(x, y, 0.07 * (1 - k / 12), 0, 7); c.fill(); }
      c.fillStyle = "rgba(20,5,35,.85)"; c.beginPath(); c.roundRect(W / 2 - 3.2, H - 1.5, 6.4, 0.7, 0.3); c.fill(); c.fillStyle = pw > 0.8 ? "#FF6A4A" : "#FFC24A"; c.beginPath(); c.roundRect(W / 2 - 3.05, H - 1.35, Math.max(0.4, 6.1 * pw), 0.4, 0.2); c.fill();
    }
    // Wind, weapons, whose turn.
    c.textAlign = "center"; c.textBaseline = "middle"; const edge = "rgba(26,6,44,.85)"; c.font = "700 0.56px Figtree"; words(c, `Wind ${s.wind > 0.15 ? "→" : s.wind < -0.15 ? "←" : "·"} ${Math.abs(s.wind).toFixed(1)}`, W / 2, 0.62, "#fff", edge, 0.18);
    if (mine()) r.WEAPONS.forEach((wp, i) => {
      const x = W / 2 + (i - 1) * 4.4, left = s.tanks[s.turn].uses[i], on = i === weapon; prints.put(c, `arm${i} ${on} ${left > 0}`, x, 1.75, 4.4, 1.5, (g) => {
        g.fillStyle = "#1C0A30"; g.beginPath(); g.roundRect(-2.1, -0.55, 4.2, 1.2, 0.3); g.fill(); g.fillStyle = on ? linear(g, 0, -0.6, 0, 0.5, [0, "#FFF0A8"], [1, "#F0A020"]) : left ? linear(g, 0, -0.6, 0, 0.5, [0, "#8A5AC0"], [1, "#4A2A80"]) : linear(g, 0, -0.6, 0, 0.5, [0, "#4A3A60"], [1, "#33264A"]); g.beginPath(); g.roundRect(-2.1, -0.6, 4.2, 1.14, 0.3); g.fill(); g.strokeStyle = on ? "#FFFBE0" : "rgba(220,190,255,.5)"; g.lineWidth = 0.05; g.stroke(); g.globalAlpha = left ? 1 : 0.4;
        const ball = (bx: number, by: number, z: number) => { orb(g, bx, by, z, "#5A6078"); g.strokeStyle = "#1C0A30"; g.lineWidth = 0.035; g.stroke(); }; if (i === 0) ball(-1.45, 0, 0.26); else if (i === 1) { ball(-1.42, 0.04, 0.38); g.strokeStyle = "#FFE0A0"; g.lineWidth = 0.07; g.beginPath(); g.moveTo(-1.2, -0.27); g.quadraticCurveTo(-1.1, -0.45, -0.95, -0.4); g.stroke(); orb(g, -0.95, -0.4, 0.08, "#FF6A3A"); } else { ball(-1.6, 0.14, 0.19); ball(-1.22, 0.14, 0.19); ball(-1.41, -0.2, 0.19); }
      }); c.fillStyle = on ? "#3A1C00" : left ? "#fff" : "rgba(255,255,255,.55)"; c.font = "700 0.52px Figtree"; c.fillText(`${wp.name}${left < 50 ? ` ×${left}` : ""}`, x + 0.5, 1.75, 2.9);
    });
    if (bannerT > 0 && !over) { c.globalAlpha = Math.min(1, bannerT * 2); c.font = "800 1.15px Figtree"; words(c, banner, W / 2, H * 0.28, ramps[GEM[s.turn]][3], edge, 0.32); c.globalAlpha = 1; }
    if (mine() && !pull && bannerT <= 0) { c.font = "700 0.6px Figtree"; words(c, "Pull back anywhere, then let go", W / 2, H * 0.3, "#fff", edge, 0.2); }
  }
  st.canvas.addEventListener("pointerdown", (e) => {
    if (!mine() || api.paused) return; st.wake(); const [x, y] = st.toWorld(e);
    // The weapon buttons at the top.
    if (y >= 1.05 && y <= 2.45) for (let i = 0; i < 3; i++) { const bx = W / 2 + (i - 1) * 4.4; if (Math.abs(x - bx) < 2.15) { if (s.tanks[s.turn].uses[i]) { weapon = i; api.sound("select", 0.5); } else api.sound("blocked", 0.4); return; } }
    pull = { x0: x, y0: y, dx: 0, dy: 0 };
  });
  st.canvas.addEventListener("pointermove", (e) => { if (!pull) return; const [x, y] = st.toWorld(e); pull.dx = x - pull.x0; pull.dy = y - pull.y0; st.wake(); });
  st.canvas.addEventListener("pointerup", () => { if (!pull) return; const p = pull; pull = null; if (Math.hypot(p.dx, p.dy) < 0.4 || !mine()) { st.wake(); return; } const [a, pw] = aimFrom(p); shoot(a, pw, weapon); });
  st.canvas.addEventListener("pointercancel", () => { pull = null; });
  function bar() { api.status(""); api.tools([{ icon: "hint", label: "Hint", off: !versus || !mine(), act: () => { if (!mine()) return; const [a] = r.aim(s, "hard", Math.random); barrel[s.turn] = a; api.sound("hint"); api.hinted(); api.notice("The barrel now points the way to go. Try about two-thirds power."); st.wake(); } }]); }
  if (r.winner(s) !== -1) finish(); else next();

  return {
    destroy() { clearTimeout(timer); clearTimeout(thinking); st.destroy(); }, resize() { scene = soil = null; prints.clear(); st.resize(); }, relook() { scene = null; st.wake(); },
    demo(): Gesture | null {
      if (!mine() || bannerT > 0.5) return null;
      const [a, p] = r.aim(s, "hard", Math.random), x0 = W / 2, y0 = H * 0.45, x1 = x0 - Math.cos(a) * p * PULL, y1 = y0 - Math.sin(a) * p * PULL;
      return [st.toHost(x0, y0), st.toHost((x0 + x1) / 2, (y0 + y1) / 2), st.toHost(x1, y1)];
    },
  };
}

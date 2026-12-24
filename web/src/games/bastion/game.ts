// Bubble Bastion: drawing, the shop and touch. The rules are in rules.ts.
import { stage, STEP } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";
import { FieldScene } from "./scene";
import { sfx } from "../../arcade/sfx";

type C = CanvasRenderingContext2D;
const W = r.FW, H = 20, RUN = 1 / 60;
/** Bubble colours: a gem ramp, or grey for iron. */
const TINT = [2, 0, 1, 4, 5, -1, -2, -3, -4, 3, 6];
const card = (i: number) => ({ x: 0.2 + (i % 4) * 2.92, y: 15.12 + Math.floor(i / 4) * 1.24, w: 2.8, h: 1.16 });
const BIG = { x: 0.2, y: 18.85, w: 7.6, h: 1.0 }, FAST = { x: 7.95, y: 18.85, w: 3.85, h: 1.0 };
const inside = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(0, Math.floor(api.random() * 1e9));
  /** Still choosing a field. */
  let choosing = !r.ok(api.saved);
  let pick = -1, placing = -1, ghost: [number, number] | null = null, speed = 1, auto = false, over = false, timer = 0, carry = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [], bangs: (r.Bang & { age: number })[] = [], words: { x: number; y: number; t: string; age: number; g: number }[] = [];
  let ground: HTMLCanvasElement | null = null, groundKey = "", leakFlash = 0;
  const sprites = new Map<string, HTMLCanvasElement>();
  let saved = r.snapshot(s);
  const keep = () => { if (!s.live) saved = r.snapshot(s); if (!choosing) api.save(saved); };

  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 6 * dt; b.life -= dt; }
      bits = bits.filter((b) => b.life > 0);
      for (const b of bangs) b.age += dt; bangs = bangs.filter((b) => b.age < 0.4);
      for (const w of words) w.age += dt; words = words.filter((w) => w.age < 1.2);
      leakFlash = Math.max(0, leakFlash - dt * 2);
      if (!s.live || over) return;
      carry += dt * speed;
      while (carry >= RUN && s.live) { carry -= RUN; tick(); }
    },
    draw(...a) { lead(1); draw(...a); lead(-1); },
    sleep: () => !s.live && !bits.length && !bangs.length && !words.length && leakFlash === 0,
    paused() { if (!choosing && !over) api.save(saved); },
  });

  // The field in 3D where the phone can draw it; the shop and words stay on the flat layer above.
  const scene = FieldScene.make(api.host, st.canvas);
  /** Sounds are kept to a few a second each, so a busy round never turns to noise. */
  const lastSound: Record<string, number> = {};
  const once = (k: string, gap: number, f: () => void) => { const now = performance.now(); if (now - (lastSound[k] ?? 0) < gap) return; lastSound[k] = now; f(); };
  /** Rounds move sixty times a second; on faster screens everything is drawn a touch further on, where it is about to be. */
  function lead(way: 1 | -1) {
    if (!s.live) return; const course = r.COURSES[s.course]; for (const b of s.bubbles) if (b.hp > 0) [b.x, b.y] = r.at(course, way > 0 && b.frozen <= 0 && b.stun <= 0 ? b.d + r.SPEED[b.t] * (b.slow > 0 ? 1 - b.slowK : 1) * carry : b.d);
    for (const q of s.shots) { q.x += q.vx * carry * way; q.y += q.vy * carry * way; }
  }
  function tick() {
    const ev: r.Event[] = [];
    r.step(s, RUN, ev);
    let pops = 0;
    for (const e of ev) {
      if (e.type === "pop") {
        pops++;
        if (bits.length < 160) { const g = gemOf(e.t); for (let k = 0; k < (e.t >= r.BLIMP ? 14 : 3); k++) { const a = Math.random() * 6.3, v = 1.2 + Math.random() * 2.2; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 0.35 + Math.random() * 0.2, g }); } }
        if (e.t >= r.BLIMP) { const [x, y] = st.toHost(e.x, e.y); api.burst(x, y, gemOf(e.t), 1.6); api.tone("boom", 1, 0.5); sfx.combo(); st.shake(0.4); st.slow(0.4, 180); api.say(`${r.TIERS[e.t]} down!`, x, y - 30, 4); }
      } else if (e.type === "shot") { once(e.kind, e.kind === "sharp" ? 110 : 160, () => (e.kind === "glaive" ? sfx.swap() : e.kind === "honey" ? sfx.land() : e.kind === "blast" ? api.tone("thud", 1.4, 0.25) : sfx.pick(Math.floor(Math.random() * 5)))); }
      else if (e.type === "bang") { once("bang" + e.b.kind, 180, () => { if (e.b.kind === "blast") sfx.bomb(); else if (e.b.kind === "frost") sfx.freeze(); else if (e.b.kind === "shock") sfx.chain(); else if (e.b.kind === "lance") sfx.rocket(); }); if (bangs.length < 40) bangs.push({ ...e.b, age: 0 }); if (e.b.kind === "blast") api.tone("boom", 1.6, 0.18); else if (e.b.kind === "shock") api.tone("hit", 1.8, 0.25); else if (e.b.kind === "lance") api.tone("shoot", 0.6, 0.5); else if (e.b.kind === "frost") api.tone("whoosh", 2, 0.7); }
      else if (e.type === "leak") { leakFlash = 1; api.tone("lose", 2.2, 0.25); api.buzz(10); }
      else if (e.type === "lost") lose();
      else if (e.type === "done") done(e.bonus);
    }
    if (pops) { api.tone("bounce", 0.8 + Math.min(1.4, pops * 0.15), 0.35); if (pops >= 6) once("burst", 200, () => sfx.burst(Math.min(9, Math.floor(pops / 3)))); }
  }
  function done(bonus: number) {
    api.score(s.round); speed = Math.min(speed, 3);
    const g = [4, 2, 1, 0, 5, 7, 6][s.round % 7], [x, y] = st.toHost(W / 2, 6);
    api.chime(Math.min(12, 2 + Math.floor(s.round / 5))); api.reward(g, 1 + Math.floor(s.round / 8), x, y);
    words.push({ x: W / 2, y: 6, t: `Round ${s.round} done  +${bonus}`, age: 0, g });
    if (s.round % 10 === 0) { api.sound("surge"); api.burst(x, y, g, 1.3); }
    keep(); bar();
    if (auto && !over) window.setTimeout(() => { if (auto && !s.live && !over && !api.paused) go(); }, 900);
  }
  function lose() {
    over = true; api.tone("lose"); api.buzz(30); st.shake(0.6); bar();
    timer = window.setTimeout(() => api.end({
      won: false, title: "The bastion fell", figures: [["Rounds", `${s.round - 1}`], ["Towers", `${s.towers.length}`]],
      more: { label: "Fifty lives, try the round again", act: () => { s.lives = 50; s.round--; over = false; s.live = false; keep(); bar(); st.wake(); } },
    }), 700);
  }
  function go() { if (s.live || over || choosing) return; saved = r.snapshot(s); api.save(saved); r.startRound(s); api.tone("whoosh"); api.sound("deal", 0.5); bar(); st.wake(); }
  function bar() { api.status(choosing || !s.round ? "" : s.live ? `Round ${s.round}` : `Round ${s.round} done`); }

  // ---- drawing -------------------------------------------------------------------------------

  const gemOf = (t: number) => (TINT[t] >= 0 ? TINT[t] : t === 6 ? 7 : t === 7 ? 4 : t === 8 ? 5 : 6);
  function sprite(key: string, size: number, paint: (c: C, u: number) => void) {
    let e = sprites.get(key); if (e) return e;
    const u = Math.max(8, Math.round(st.scale * Math.min(2.5, devicePixelRatio || 1))), px = Math.ceil(size * u);
    e = document.createElement("canvas"); e.width = e.height = px; const c = e.getContext("2d")!; c.scale(u, u); c.translate(size / 2, size / 2); paint(c, u); sprites.set(key, e); return e;
  }
  function bubble(t: number, camo: boolean, grow: boolean) {
    const R = r.RADIUS[t], size = R * 2.4;
    return sprite(`b ${t} ${camo} ${grow} ${api.look.colourblind}`, size, (c) => {
      const big = t >= r.BLIMP;
      if (big) {
        const q = ramps[t === r.GIANT ? 3 : 2], w = R, h = R * 0.62;
        c.fillStyle = q[0]; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(-w * 0.75, k * h * 0.4); c.lineTo(-w * 1.12, k * h * 1.15); c.lineTo(-w * 0.55, k * h * 0.6); c.fill(); }
        c.beginPath(); c.ellipse(0, 0, w, h, 0, 0, 7); c.fillStyle = q[1]; c.fill();
        c.beginPath(); c.ellipse(-w * 0.1, -h * 0.35, w * 0.75, h * 0.32, 0, 0, 7); c.fillStyle = mix(q[2], "#fff", 0.25); c.globalAlpha = 0.6; c.fill(); c.globalAlpha = 1;
        c.lineWidth = 0.05; c.strokeStyle = q[0]; c.beginPath(); c.ellipse(0, 0, w, h, 0, 0, 7); c.stroke();
        for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * w * 0.3, -h * 0.95); c.lineTo(i * w * 0.3, h * 0.95); c.globalAlpha = 0.35; c.stroke(); } c.globalAlpha = 1;
        drawGem(c, t === r.GIANT ? 6 : 4, w * 0.45, 0, h * 0.4);
        return;
      }
      const g = gemOf(t), q = t === r.IRON ? ["#3C4148", "#7B838C", "#B9C0C8", "#E9EDF0"] : ramps[g];
      const fill = c.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
      fill.addColorStop(0, q[3]); fill.addColorStop(0.45, q[2]); fill.addColorStop(1, q[1]);
      c.beginPath(); c.arc(0, 0, R, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = R * 0.12; c.strokeStyle = q[0]; c.stroke();
      if (t === r.IRON) for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.3; c.beginPath(); c.arc(Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66, R * 0.09, 0, 7); c.fillStyle = q[0]; c.fill(); }
      if (t === 5) { c.beginPath(); c.arc(0, 0, R * 0.55, 0, 7); c.lineWidth = R * 0.14; c.strokeStyle = ramps[5][3]; c.stroke(); }
      if (t === 7) [0, 1, 2, 4].forEach((k, i) => { c.beginPath(); c.arc(0, 0, R * (0.82 - i * 0.18), 0, 7); c.lineWidth = R * 0.11; c.strokeStyle = ramps[k][2]; c.stroke(); });
      if (t === r.SHELL) { c.strokeStyle = q[0]; c.lineWidth = R * 0.08; for (let k = 0; k < 5; k++) { const a = k * 1.26; c.beginPath(); c.moveTo(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2); c.lineTo(Math.cos(a + 0.3) * R * 0.95, Math.sin(a + 0.3) * R * 0.95); c.stroke(); } }
      c.beginPath(); c.ellipse(-R * 0.32, -R * 0.38, R * 0.3, R * 0.17, -0.6, 0, 7); c.fillStyle = "rgba(255,255,255,.75)"; c.fill();
      if (api.look.colourblind) { c.fillStyle = "#fff"; c.font = `700 ${R * 0.9}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${t + 1}`, 0, R * 0.08); }
      if (camo) { c.setLineDash([R * 0.25, R * 0.2]); c.lineWidth = R * 0.16; c.strokeStyle = "rgba(20,40,30,.9)"; c.beginPath(); c.arc(0, 0, R * 1.05, 0, 7); c.stroke(); c.setLineDash([]); }
      if (grow) { c.fillStyle = "#fff"; c.beginPath(); c.moveTo(R * 0.55, -R * 0.95); c.lineTo(R * 0.85, -R * 0.55); c.lineTo(R * 0.25, -R * 0.55); c.fill(); }
    });
  }
  function tower(c: C, t: r.Tower, sel: boolean, alpha = 1) {
    const d = r.DESIGNS[t.design], q = ramps[d.gem], tier = Math.max(...t.lv);
    c.save(); c.translate(t.x, t.y); c.globalAlpha = alpha;
    c.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; c.lineTo(Math.cos(a) * 0.44, Math.sin(a) * 0.44 + 0.05); } c.fillStyle = "rgba(0,0,0,.3)"; c.fill();
    c.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; c.lineTo(Math.cos(a) * 0.42, Math.sin(a) * 0.42); } c.fillStyle = mix(q[0], "#1a1a22", 0.35); c.fill(); c.lineWidth = 0.05; c.strokeStyle = tier >= 3 ? "#FFE27A" : q[2]; c.stroke();
    c.rotate(t.aim + Math.PI / 2);
    c.fillStyle = q[1]; c.strokeStyle = q[3]; c.lineWidth = 0.035;
    const poly = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); c.stroke(); };
    switch (d.id) {
      case "dart": poly(0, -0.42, 0.17, 0, 0, 0.18, -0.17, 0); break;
      case "spire": for (let k = 0; k < 8; k++) { c.save(); c.rotate((k * Math.PI) / 4); poly(0, -0.36, 0.07, -0.1, -0.07, -0.1); c.restore(); } c.beginPath(); c.arc(0, 0, 0.13, 0, 7); c.fill(); break;
      case "mortar": c.fillRect(-0.12, -0.36, 0.24, 0.36); c.strokeRect(-0.12, -0.36, 0.24, 0.36); c.beginPath(); c.arc(0, 0.05, 0.22, 0, 7); c.fill(); c.stroke(); break;
      case "frost": poly(0, -0.32, 0.26, 0, 0, 0.32, -0.26, 0); c.fillStyle = q[3]; poly(0, -0.16, 0.12, 0, 0, 0.16, -0.12, 0); break;
      case "lance": c.fillRect(-0.05, -0.5, 0.1, 0.5); c.beginPath(); c.arc(0, 0.04, 0.18, 0, 7); c.fill(); c.stroke(); break;
      case "honey": c.beginPath(); c.arc(0, 0, 0.24, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(0, -0.25, 0.09, 0, 7); c.fill(); break;
      case "storm": c.beginPath(); c.arc(0, 0, 0.24, 0, 7); c.fill(); c.stroke(); c.strokeStyle = "#FFF5B8"; c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.05, -0.17); c.lineTo(0.06, -0.02); c.lineTo(-0.06, 0.02); c.lineTo(0.05, 0.17); c.stroke(); break;
      case "glaive": c.beginPath(); c.arc(0, -0.12, 0.22, Math.PI * 1.1, Math.PI * 1.9); c.arc(0, -0.05, 0.16, Math.PI * 1.85, Math.PI * 1.15, true); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0.08, 0.13, 0, 7); c.fill(); c.stroke(); break;
      case "seeker": c.fillStyle = "#2A2440"; poly(0, -0.34, 0.22, 0.18, -0.22, 0.18); c.fillStyle = q[2]; poly(0, -0.5, 0.06, -0.38, 0, -0.26, -0.06, -0.38); break;
      case "beacon": c.rotate(-(t.aim + Math.PI / 2)); c.fillStyle = "#EDE6D8"; c.fillRect(-0.1, -0.2, 0.2, 0.4); c.strokeRect(-0.1, -0.2, 0.2, 0.4); c.fillStyle = q[2]; poly(0, -0.42, 0.12, -0.24, 0, -0.18, -0.12, -0.24); c.rotate(t.aim + Math.PI / 2); break;
      case "nova": c.rotate(-(t.aim + Math.PI / 2)); c.fillStyle = "#FFD36B"; c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, q2 = k % 2 ? 0.14 : 0.34; c.lineTo(Math.cos(a) * q2, Math.sin(a) * q2); } c.closePath(); c.fill(); c.stroke(); c.rotate(t.aim + Math.PI / 2); break;
      default: c.rotate(-(t.aim + Math.PI / 2)); poly(-0.26, 0.2, 0.26, 0.2, 0.2, -0.05, -0.2, -0.05); drawGem(c, 4, 0, -0.18, 0.13);
    }
    c.rotate(-(t.aim + Math.PI / 2));
    for (let p = 0; p < 2; p++) for (let k = 0; k < t.lv[p]; k++) { c.beginPath(); c.arc((p ? 0.12 : -0.36) + k * 0.12, 0.47, 0.045, 0, 7); c.fillStyle = p ? "#9EE7FF" : "#FFD36B"; c.fill(); }
    if (sel) { c.beginPath(); c.arc(0, 0, 0.55, 0, 7); c.strokeStyle = "#fff"; c.lineWidth = 0.06; c.stroke(); }
    c.restore();
  }
  function paintGround(c: C, course: number, small = false) {
    const k = r.COURSES[course], S = api.look.scheme, grass = S.light ? "#B9D6B0" : "#1F4B3C", grass2 = S.light ? "#AACB9F" : "#24563F";
    c.fillStyle = grass; c.fillRect(0, 0, W, r.FH);
    let seed = course * 97 + 13; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) { const x = rnd() * W, y = rnd() * r.FH, s = 0.6 + rnd() * 1.2; c.fillStyle = grass2; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s * 0.8); c.lineTo(x - s * 0.9, y); c.fill(); }
    const road = (w: number, colour: string) => { c.beginPath(); k.pts.forEach(([x, y]) => c.lineTo(x, y)); c.lineWidth = w; c.lineJoin = "round"; c.lineCap = "round"; c.strokeStyle = colour; c.stroke(); };
    road(1.02, S.light ? "#8A7C5E" : "#122C24"); road(0.84, S.light ? "#E8DDBF" : "#C9B98F"); road(0.3, S.light ? "#F2EAD5" : "#D8CBA4");
    if (small) return;
    for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * r.FH; if (r.nearPath(k, x, y) < 0.9) continue; const g = Math.floor(rnd() * 8), h = 0.25 + rnd() * 0.3; c.fillStyle = ramps[g][0]; c.beginPath(); c.moveTo(x - h * 0.5, y); c.lineTo(x, y - h * 1.6); c.lineTo(x + h * 0.5, y); c.fill(); c.fillStyle = ramps[g][2]; c.beginPath(); c.moveTo(x - h * 0.15, y); c.lineTo(x + h * 0.05, y - h * 1.3); c.lineTo(x + h * 0.3, y); c.fill(); }
    const [ex, ey] = k.pts[k.pts.length - 1]; drawGem(c, 4, Math.min(W - 0.6, Math.max(0.6, ex)), Math.min(r.FH - 0.6, Math.max(0.6, ey)), 0.55);
  }
  function groundFor() {
    const key = `${s.course} ${st.scale} ${api.look.scheme.light}`;
    if (key !== groundKey) { groundKey = key; const u = Math.round(st.scale * Math.min(2.5, devicePixelRatio || 1)); ground = document.createElement("canvas"); ground.width = W * u; ground.height = r.FH * u; const c = ground.getContext("2d")!; c.scale(u, u); paintGround(c, s.course); sprites.clear(); }
    return ground!;
  }
  function button(c: C, b: { x: number; y: number; w: number; h: number }, text: string, on: boolean, strong = false, sub = "") {
    const S = api.look.scheme;
    c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 0.18); c.fillStyle = strong && on ? S.accent : S.panel; c.fill(); c.lineWidth = 0.04; c.strokeStyle = S.line; c.stroke();
    c.fillStyle = strong && on ? S.onAccent : on ? S.text : mix(S.soft, S.panel, 0.4); c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 0.5px Figtree";
    c.fillText(text, b.x + b.w / 2, b.y + b.h / 2 - (sub ? 0.17 : 0)); if (sub) { c.font = "600 0.36px Figtree"; c.fillText(sub, b.x + b.w / 2, b.y + b.h / 2 + 0.26); }
  }
  function draw(c: C, mixT: number, dt: number) {
    const S = api.look.scheme;
    c.fillStyle = S.bottom; c.fillRect(-st.left / st.scale, -st.top / st.scale, api.width / st.scale + 1, api.height / st.scale + 1);
    if (choosing) { scene && (scene.canvas.style.visibility = "hidden"); return drawChoice(c); }
    if (scene) { scene.canvas.style.visibility = "visible"; scene.draw(st, api.width, api.height, s, !!api.look.scheme.light, placing >= 0 && ghost ? { design: placing, x: ghost[0], y: ghost[1] } : null, performance.now() / 1000); c.clearRect(0, 0, W, r.FH); }
    c.save(); c.beginPath(); c.roundRect(0, 0, W, r.FH, 0.25); c.clip(); if (!scene) c.drawImage(groundFor(), 0, 0, W, r.FH);
    if (leakFlash) { c.fillStyle = `rgba(230,40,70,${leakFlash * 0.18})`; c.fillRect(0, 0, W, r.FH); }
    const sel = s.towers[pick];
    if (sel) { const sr = r.statsOf(sel.design, sel.lv).range; if (sr < 20) { c.beginPath(); c.arc(sel.x, sel.y, sr, 0, 7); c.fillStyle = "rgba(255,255,255,.12)"; c.fill(); c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 0.04; c.stroke(); } }
    for (const b of s.bubbles) {
      const e = bubble(b.t, b.camo, b.grow), size = r.RADIUS[b.t] * 2.4;
      if (!scene) { c.globalAlpha = b.camo ? 0.8 : 1; c.drawImage(e, b.x - size / 2, b.y - size / 2, size, size); c.globalAlpha = 1; }
      else if (b.camo || b.grow) { c.globalAlpha = 0.85; c.strokeStyle = b.camo ? "rgba(20,50,25,.9)" : "#fff"; c.lineWidth = 0.05; c.setLineDash(b.camo ? [0.1, 0.08] : []); c.beginPath(); c.arc(b.x, b.y, r.RADIUS[b.t] * 1.15, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
      if (b.frozen > 0 && !scene) { c.fillStyle = "rgba(210,240,255,.55)"; c.beginPath(); c.arc(b.x, b.y, r.RADIUS[b.t] * 1.1, 0, 7); c.fill(); }
      if (b.slow > 0) { c.fillStyle = "rgba(245,190,60,.55)"; c.beginPath(); c.arc(b.x, b.y + r.RADIUS[b.t] * 0.5, r.RADIUS[b.t] * 0.6, 0, 3.2); c.fill(); }
      if (b.t >= r.SHELL) { const hp = b.hp / [10, 200, 700][b.t - r.SHELL]; c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(b.x - 0.4, b.y - r.RADIUS[b.t] - 0.22, 0.8, 0.09); c.fillStyle = "#7CF29C"; c.fillRect(b.x - 0.4, b.y - r.RADIUS[b.t] - 0.22, 0.8 * hp, 0.09); }
    }
    if (!scene) for (const sh of s.shots) { const g = sh.kind === "honey" ? 3 : sh.kind === "blast" ? 6 : 1; c.fillStyle = ramps[g][3]; c.strokeStyle = ramps[g][1]; c.lineWidth = 0.04; c.beginPath(); if (sh.kind === "blast" || sh.kind === "honey") c.arc(sh.x, sh.y, 0.12, 0, 7); else { const a = Math.atan2(sh.vy, sh.vx), x = Math.cos(a), y = Math.sin(a); c.moveTo(sh.x + x * 0.2, sh.y + y * 0.2); c.lineTo(sh.x - y * 0.06, sh.y + x * 0.06); c.lineTo(sh.x - x * 0.12, sh.y - y * 0.12); c.lineTo(sh.x + y * 0.06, sh.y - x * 0.06); } c.closePath(); c.fill(); c.stroke(); }
    if (!scene) s.towers.forEach((t, i) => tower(c, t, i === pick)); else if (sel) { c.beginPath(); c.arc(sel.x, sel.y, 0.58, 0, 7); c.strokeStyle = "#fff"; c.lineWidth = 0.07; c.stroke(); }
    // Honey still flies as a drop on the flat layer.
    if (scene) for (const sh of s.shots) if (sh.kind === "honey") { c.fillStyle = "#F5C042"; c.beginPath(); c.arc(sh.x, sh.y, 0.12, 0, 7); c.fill(); }
    for (const b of bangs) {
      const k = b.age / 0.4; c.globalAlpha = 1 - k;
      if (b.from) { c.strokeStyle = b.kind === "shock" ? "#FFF1A8" : "#FFFFFF"; c.lineWidth = b.kind === "shock" ? 0.08 : 0.06; c.beginPath(); b.from.forEach(([x, y], i) => (i ? c.lineTo(x + (Math.random() - 0.5) * 0.2, y + (Math.random() - 0.5) * 0.2) : c.moveTo(x, y))); c.stroke(); }
      else { c.strokeStyle = b.kind === "frost" ? "#CFF3FF" : b.kind === "blast" ? "#FFC46B" : b.kind === "honey" ? "#F5C042" : "#FF8C69"; c.lineWidth = 0.09; c.beginPath(); c.arc(b.x, b.y, b.r * (0.4 + k * 0.6), 0, 7); c.stroke(); }
      c.globalAlpha = 1;
    }
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 3); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.05, b.y - 0.05, 0.1, 0.1); } c.globalAlpha = 1;
    if (placing >= 0 && ghost) { const ok = r.canPlace(s, ghost[0], ghost[1]) && s.money >= r.DESIGNS[placing].cost, sr = r.statsOf(placing, [0, 0]).range; c.beginPath(); c.arc(ghost[0], ghost[1], Math.min(sr, 3.5), 0, 7); c.fillStyle = ok ? "rgba(255,255,255,.14)" : "rgba(230,40,70,.22)"; c.fill(); tower(c, { design: placing, x: ghost[0], y: ghost[1], lv: [0, 0], target: 0, cool: 0, aim: -Math.PI / 2, pops: 0 }, false, ok ? 0.85 : 0.5); }
    for (const w of words) { c.globalAlpha = Math.min(1, (1.2 - w.age) * 3); c.font = "700 0.62px Figtree"; c.textAlign = "center"; c.lineWidth = 0.14; c.lineJoin = "round"; c.strokeStyle = ramps[w.g][0]; c.strokeText(w.t, w.x, w.y - w.age * 0.8); c.fillStyle = "#fff"; c.fillText(w.t, w.x, w.y - w.age * 0.8); } c.globalAlpha = 1;
    c.restore();
    void mixT; void dt;
    // The strip under the field.
    c.textBaseline = "middle"; c.textAlign = "left"; c.font = "700 0.56px Figtree";
    c.fillStyle = "#FF6B8B"; c.beginPath(); const hx = 0.45, hy = 14.62; c.moveTo(hx, hy + 0.18); c.bezierCurveTo(hx - 0.32, hy - 0.05, hx - 0.12, hy - 0.32, hx, hy - 0.12); c.bezierCurveTo(hx + 0.12, hy - 0.32, hx + 0.32, hy - 0.05, hx, hy + 0.18); c.fill();
    c.fillStyle = S.text; c.fillText(`${s.lives}`, 0.85, 14.64);
    drawGem(c, 4, 2.75, 14.62, 0.2); c.fillText(`${Math.floor(s.money)}`, 3.05, 14.64);
    c.textAlign = "right"; c.font = "600 0.42px Figtree"; c.fillStyle = S.soft;
    const next = r.round(s.round + 1, s.seed), camo = next.some((g) => g.camo), big = next.find((g) => g.t >= r.BLIMP);
    c.fillText(s.live ? `Round ${s.round}: ${s.queue.length + s.bubbles.length} left` : `Next: ${big ? `a ${r.TIERS[big.t].toLowerCase()}! ` : ""}${camo ? "hidden ones!" : r.TIERS[Math.max(...next.map((g) => (g.t >= r.BLIMP ? 0 : g.t)))].toLowerCase() + " and below"}`, W - 0.25, 14.64);
    if (sel) drawTowerPanel(c, sel); else drawShop(c);
    button(c, BIG, s.live ? (auto ? "Rounds start by themselves" : "Round under way") : `Start round ${s.round + 1}`, !s.live && !over, true, s.live ? "" : auto ? "Auto is on" : "Hold for auto");
    button(c, FAST, `Speed ×${speed}`, true);
  }
  function drawShop(c: C) {
    const S = api.look.scheme;
    r.DESIGNS.forEach((d, i) => {
      const b = card(i), can = s.money >= d.cost, on = placing === i;
      c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 0.18); c.fillStyle = on ? mix(S.panel, S.accent, 0.35) : S.panel; c.fill(); c.lineWidth = on ? 0.08 : 0.04; c.strokeStyle = on ? S.accent : S.line; c.stroke();
      c.save(); c.globalAlpha = can ? 1 : 0.45; tower(c, { design: i, x: b.x + 0.52, y: b.y + b.h / 2, lv: [0, 0], target: 0, cool: 0, aim: -Math.PI / 2, pops: 0 }, false, can ? 1 : 0.5);
      c.fillStyle = S.text; c.textAlign = "left"; c.font = "700 0.44px Figtree"; c.fillText(d.short, b.x + 1.02, b.y + 0.4);
      drawGem(c, 4, b.x + 1.18, b.y + 0.84, 0.15); c.font = "700 0.42px Figtree"; c.fillStyle = can ? S.text : "#FF8A9B"; c.fillText(`${d.cost}`, b.x + 1.38, b.y + 0.86); c.restore();
    });
  }
  const panelRows = [{ x: 0.2, y: 16.05, w: 8.3, h: 1.2 }, { x: 0.2, y: 17.35, w: 8.3, h: 1.2 }], SELL = { x: 8.65, y: 16.05, w: 3.15, h: 1.2 }, AIM = { x: 8.65, y: 17.35, w: 3.15, h: 1.2 }, CLOSE = { x: 10.6, y: 15.2, w: 1.2, h: 0.75 };
  function drawTowerPanel(c: C, t: r.Tower) {
    const S = api.look.scheme, d = r.DESIGNS[t.design];
    c.textAlign = "left"; c.fillStyle = S.text; c.font = "700 0.55px Figtree"; c.fillText(d.name, 0.3, 15.55); c.font = "600 0.38px Figtree"; c.fillStyle = S.soft; c.fillText(`${t.pops} popped`, 5.4, 15.58);
    button(c, CLOSE, "Close", true); c.textAlign = "left";
    for (let p = 0; p < 2; p++) {
      const b = panelRows[p], lv = t.lv[p], step = d.paths[p][lv], can = r.canUp(t.lv, p) && !!step, afford = can && s.money >= step.cost;
      c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 0.18); c.fillStyle = afford ? mix(S.panel, S.accent, 0.18) : S.panel; c.fill(); c.lineWidth = 0.04; c.strokeStyle = afford ? S.accent : S.line; c.stroke();
      for (let k = 0; k < r.TOP; k++) { c.beginPath(); c.arc(b.x + 0.35, b.y + 0.2 + k * 0.26, 0.1, 0, 7); c.fillStyle = k < lv ? (p ? "#9EE7FF" : "#FFD36B") : "rgba(255,255,255,.12)"; c.fill(); }
      c.fillStyle = can ? S.text : S.soft; c.font = "700 0.44px Figtree"; c.fillText(step ? step.name : "Finished", b.x + 0.75, b.y + 0.42);
      c.font = "600 0.4px Figtree"; c.fillStyle = S.soft; c.fillText(!step ? d.paths[p].map((x) => x.name).join(", ") : can ? step.text : "Closed: the other path went further", b.x + 0.75, b.y + 0.88, b.w - 2.3);
      if (can) { c.textAlign = "right"; c.font = "700 0.46px Figtree"; c.fillStyle = afford ? S.text : "#FF8A9B"; c.fillText(`${step.cost}`, b.x + b.w - 0.2, b.y + 0.42); drawGem(c, 4, b.x + b.w - 0.42 - c.measureText(`${step.cost}`).width, b.y + 0.42, 0.15); c.textAlign = "left"; }
    }
    button(c, SELL, "Sell", true, false, `+${r.sellFor(t)}`); button(c, AIM, "Aim at", d.kind !== "mine" && d.kind !== "frost", false, r.TARGETS[t.target]);
  }
  function drawChoice(c: C) {
    const S = api.look.scheme;
    c.fillStyle = S.text; c.textAlign = "center"; c.font = "700 0.8px Figtree"; c.fillText("Choose a field", W / 2, 1.3);
    c.font = "600 0.45px Figtree"; c.fillStyle = S.soft; c.fillText("Build towers by the road. Pop every bubble before it reaches the gem.", W / 2, 2.1, W - 0.6);
    r.COURSES.forEach((k, i) => {
      const x = 0.4 + (i % 2) * 5.8, y = 2.8 + Math.floor(i / 2) * 8.2, w = 5.4, h = 7.6;
      c.save(); c.beginPath(); c.roundRect(x, y, w, h, 0.3); c.fillStyle = S.panel; c.fill(); c.clip();
      c.translate(x + 0.3, y + 0.3); c.scale((w - 0.6) / W, (w - 0.6) / W); paintGround(c, i, true); c.restore();
      c.fillStyle = S.text; c.font = "700 0.55px Figtree"; c.fillText(k.name, x + w / 2, y + h - 1.4); c.font = "600 0.38px Figtree"; c.fillStyle = S.soft; c.fillText(["A long winding road", "A loop round the lake", "Two tight bends", "Short: it spirals in"][i], x + w / 2, y + h - 0.75);
    });
  }

  // ---- touch ---------------------------------------------------------------------------------

  let held = 0, pressAt = 0;
  function down(e: PointerEvent) {
    if (over || api.paused || e.button > 0) return;
    const [x, y] = st.toWorld(e); st.wake();
    if (choosing) { const i = r.COURSES.findIndex((_, k) => inside({ x: 0.4 + (k % 2) * 5.8, y: 2.8 + Math.floor(k / 2) * 8.2, w: 5.4, h: 7.6 }, x, y)); if (i >= 0) { s = r.begin(i, s.seed); choosing = false; groundKey = ""; keep(); bar(); api.sound("select"); } return; }
    st.canvas.setPointerCapture?.(e.pointerId);
    if (inside(BIG, x, y)) { pressAt = performance.now(); held = window.setTimeout(() => { held = 0; auto = !auto; api.sound("hint"); api.buzz(14); if (auto) go(); st.wake(); }, 550); return; }
    if (inside(FAST, x, y)) { speed = speed >= 3 ? 1 : speed + 1; api.sound("select"); return; }
    const sel = s.towers[pick];
    if (sel) {
      if (inside(CLOSE, x, y)) { pick = -1; api.sound("deselect"); return; }
      for (let p = 0; p < 2; p++) if (inside(panelRows[p], x, y)) { if (r.upgrade(s, pick, p)) { const [hx, hy] = st.toHost(sel.x, sel.y); api.burst(hx, hy, r.DESIGNS[sel.design].gem, 0.9); api.tone("power"); api.buzz(12); keep(); } else api.sound("blocked"); return; }
      if (inside(SELL, x, y)) { r.sell(s, pick); pick = -1; api.tone("coin"); keep(); return; }
      if (inside(AIM, x, y)) { sel.target = (sel.target + 1) % 4; api.sound("select"); keep(); return; }
    } else for (let i = 0; i < r.DESIGNS.length; i++) if (inside(card(i), x, y)) { placing = placing === i ? -1 : i; ghost = null; api.sound(placing >= 0 ? "select" : "deselect"); return; }
    if (y < r.FH) {
      if (placing >= 0) { ghost = [x, y]; return; }
      const near = s.towers.findIndex((t) => Math.hypot(t.x - x, t.y - y) < 0.6);
      pick = near; if (near >= 0) api.sound("select");
    } else pick = -1;
  }
  function move(e: PointerEvent) { if (placing < 0 || choosing) return; const [x, y] = st.toWorld(e); if (y < r.FH + 0.3) { ghost = [x, Math.min(y, r.FH - 0.4)]; st.wake(); } }
  function up(e: PointerEvent) {
    if (held) { clearTimeout(held); held = 0; if (performance.now() - pressAt < 550) { if (auto) { auto = false; api.sound("deselect"); } else go(); } }
    if (placing < 0 || !ghost || choosing) return;
    if (st.toWorld(e)[1] >= r.FH) return;
    if (r.build(s, placing, ghost[0], ghost[1])) { const t = s.towers.at(-1)!, [hx, hy] = st.toHost(t.x, t.y); api.burst(hx, hy, r.DESIGNS[placing].gem, 0.6); api.tone("land"); api.buzz(10); pick = s.towers.length - 1; placing = -1; ghost = null; keep(); }
    else { api.sound("blocked"); }
    st.wake();
  }
  st.canvas.addEventListener("pointerdown", down); st.canvas.addEventListener("pointermove", move); st.canvas.addEventListener("pointerup", up);
  if (!choosing && s.round) api.score(s.round);
  bar();

  /** Places near the road that see the most of it, for the tests. */
  let best: [number, number][] | null = null;
  function spots() {
    if (best) return best;
    const k = r.COURSES[s.course], out: [number, number, number][] = [];
    for (let x = 0.5; x < W; x += 0.5) for (let y = 0.5; y < r.FH; y += 0.5) { if (r.nearPath(k, x, y) < 0.85) continue; let n = 0; for (let d = 0; d < k.len; d += 0.3) { const [px, py] = r.at(k, d); if (Math.hypot(px - x, py - y) < 2.5) n++; } out.push([x, y, n]); }
    return (best = out.sort((a, b) => b[2] - a[2]).map(([x, y]) => [x, y] as [number, number]));
  }
  const host = (b: { x: number; y: number; w: number; h: number }): [number, number] => st.toHost(b.x + b.w / 2, b.y + b.h / 2);
  return {
    destroy() { clearTimeout(timer); clearTimeout(held); scene?.destroy(); st.destroy(); }, resize() { groundKey = ""; sprites.clear(); st.resize(); }, relook() { groundKey = ""; sprites.clear(); st.wake(); },
    demo(): Gesture | null {
      if (over) return null;
      if (choosing) return [st.toHost(3, 6)];
      if (pick >= 0) return [host(CLOSE)];
      const dart = r.DESIGNS[0];
      if (s.money >= dart.cost && s.towers.length < 8) { const at = spots().find(([x, y]) => r.canPlace(s, x, y)); if (at) return [host(card(0)), st.toHost(...at)]; }
      if (!s.live) return [host(BIG)];
      return null;
    },
  };
}
void STEP;

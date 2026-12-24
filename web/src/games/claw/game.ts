// Cave Claw: tap to drop the swinging claw. Gems come up quickly, rocks slowly. Reach the target before time runs out.
import { scenic } from "../../arcade/worlds";
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { person } from "../../arcade/people";
import { type C, Prints, TAU, boulder, grit, linear, orb, radial, seeded, shape, wood, words } from "../../arcade/paint";
import { mix, ramps } from "../../art";
import * as r from "./rules";

const { W, H, PIVOT } = r;

export function start(api: Api): Handle {
  const lvl = api.daily ? 15 : api.level;
  let s: r.State = r.ok(api.saved) && api.saved.level === lvl ? api.saved : r.begin(lvl, Math.floor(api.random() * 2 ** 31));
  let ready = true, over = false, timer = 0, flash = 0, back: HTMLCanvasElement | null = null, backKey = "", saveT = 0, swung = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];

  const st = stage(api, {
    reach: false,
    width: W, height: H,
    step(dt) {
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 10 * dt; b.life -= dt; } bits = bits.filter((b) => b.life > 0);
      flash = Math.max(0, flash - dt * 2.5);
      if (ready || over) return;
      const was = Math.ceil(s.time), ev: r.Event[] = []; r.step(s, dt, ev);
      if (s.time < 10 && Math.ceil(s.time) < was) api.tone("click", 1.7, 0.35);
      for (const e of ev) {
        if (e.type === "grab") { const o = s.things[e.i]; api.tone(o.weight > 3 ? "thud" : "pluck", o.weight > 3 ? 0.8 : 1.3, 0.5); api.buzz(o.weight > 3 ? 14 : 5); }
        else if (e.type === "caught") {
          const [x, y] = st.toHost(PIVOT[0], PIVOT[1] + 0.8);
          if (e.kind === "bag" && !e.value) { api.tone("power", 1, 0.6); api.say(s.strong > 0 && s.extra ? "Strong arm!" : "+10 seconds", x, y - 30, 4); }
          else if (e.value) { const big = e.value >= 300; api.tone(big ? "coin" : "chirp", big ? 1.1 : 0.9, 0.6); api.say(`+${e.value}`, x, y - 30, big ? 4 : 1); if (big) { api.chime(Math.min(12, 3 + e.value / 100)); api.reward(4, 1, x, y); } }
          else api.tone("thud", 0.6, 0.4);
          api.score(s.score); api.save(s);
        } else if (e.type === "boom") { flash = 1; st.shake(0.5); api.tone("boom", 1, 0.8); api.buzz(30); for (let k = 0; k < 30; k++) { const a = Math.random() * 6.3, v = 2 + Math.random() * 6; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7, g: 4 }); } }
        else if (e.type === "won") win();
        else if (e.type === "lost") lose();
      }
      saveT += dt; if (saveT > 2) { saveT = 0; api.save(s); }
    },
    draw,
    sleep: () => (ready || over) && !bits.length && flash === 0,
    paused() { if (!over) { ready = true; api.save(s); } },
  });
  function win() { over = true; api.sound("surge"); for (let k = 0; k < 5; k++) setTimeout(() => api.burst(api.width * (0.15 + k * 0.17), api.height * 0.3, k, 1), k * 90); api.reward(4, 2 + Math.floor(s.time / 15), api.width / 2, api.height / 2); timer = window.setTimeout(() => api.end({ won: true, figures: [["Haul", `${s.score}`], ["Target", `${s.target}`], ["Time left", `${Math.ceil(s.time)} s`]], perfect: s.time >= 15 }), 1100); }
  function lose() { over = true; api.tone("lose"); timer = window.setTimeout(() => api.end({ won: false, title: `${s.target - s.score} short`, figures: [["Haul", `${s.score}`], ["Target", `${s.target}`]], more: { label: "15 more seconds", act: () => { r.rescue(s); over = false; ready = true; api.save(s); st.wake(); } } }), 700); }
  const prints = new Prints(); let wide = 0, tall = 0;
  /** The mine cut open: bands of earth with stones, roots and ore, a timber platform across the top and props down the sides. */
  function backdrop() {
    // The picture goes on past the world on every side, as far as the screen does.
    const A = Math.ceil(st.left / st.scale), B = Math.ceil(st.top / st.scale);
    wide = A; tall = B; const key = `${st.scale} ${scenic()} ${A} ${B}`; if (back && key === backKey) return back; backKey = key;
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); back = document.createElement("canvas"); back.width = (W + A * 2) * u; back.height = (H + B * 2) * u; const c = back.getContext("2d")!; c.scale(u, u); c.translate(A, B); const rand = seeded(9), over = 1 + (A * 2) / W;
    if (!scenic()) { c.fillStyle = linear(c, 0, 0, 0, 3.4, [0, "#1C2350"], [1, "#4A3A78"]); c.fillRect(-A, -B, W + A * 2, 3.4 + B); }
    const bands: [number, string, string][] = [[3.1, "#C98242", "#A5602F"], [5.4, "#A9593A", "#86402E"], [8, "#7E3F4A", "#5F2E42"], [10.6, "#5A3A6A", "#432B58"], [13.4, "#3C3270", "#28224F"]], edge = (y: number, i: number, x: number) => y + (i ? Math.sin(x * 0.63 + i * 2) * 0.22 + Math.sin(x * 1.7 + i) * 0.09 : 0);
    bands.forEach(([y, a, b], i) => { c.beginPath(); c.moveTo(-A, H + B); for (let x = -A; x <= W + A + 0.1; x += 0.2) c.lineTo(x, edge(y, i, x)); c.lineTo(W + A, H + B); c.closePath(); c.fillStyle = linear(c, 0, y, 0, y + 2.9, [0, a], [1, b]); c.fill(); c.strokeStyle = mix(a, "#ffffff", 0.32); c.lineWidth = 0.07; c.beginPath(); for (let x = -A; x <= W + A + 0.1; x += 0.2) c.lineTo(x, edge(y, i, x) + 0.03); if (i) c.stroke(); });
    grit(c, -A, 3.4, W + A * 2, H + B - 3.4, 0.05, 4, 0.16, 2600 * over);
    // Little stones, veins of ore and the odd fossil.
    for (let k = 0; k < 46 * over; k++) { const x = rand() * (W + A * 2) - A, y = 4 + rand() * (12 + B), a = 0.07 + rand() * 0.14; c.fillStyle = "rgba(20,5,20,.3)"; c.beginPath(); c.ellipse(x + 0.03, y + 0.05, a, a * 0.7, 0, 0, 7); c.fill(); c.fillStyle = ["#E0A46A", "#C08A8A", "#9A8CC0", "#D9B48A"][k % 4]; c.beginPath(); c.ellipse(x, y, a, a * 0.68, rand() * 3, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.ellipse(x - a * 0.3, y - a * 0.25, a * 0.35, a * 0.18, 0, 0, 7); c.fill(); }
    for (const [x, y, t] of [[1.1, 7, 0.4], [8.6, 9.6, 2.6], [2.4, 12.6, -0.4], [7, 15, 0.3], [-3, 9, 0.2], [13, 12, 0.5], [-7, 13, -0.3], [17, 7, 0.4]]) { c.save(); c.translate(x, y); c.rotate(t); for (let k = 0; k < 7; k++) { c.fillStyle = k % 2 ? "#FFE28A" : "#F2B52E"; const a = 0.05 + (k % 3) * 0.03; shape(c, [[k * 0.2, -a], [k * 0.2 + a, 0], [k * 0.2, a], [k * 0.2 - a, 0]]); c.fill(); } c.restore(); }
    c.strokeStyle = "rgba(255,232,200,.3)"; c.lineWidth = 0.07; c.beginPath(); for (let a = 0; a < 15; a += 0.3) c.lineTo(8.7 + Math.cos(a) * a * 0.028, 6.5 + Math.sin(a) * a * 0.028); c.stroke();
    c.strokeStyle = "#6B3A20"; c.lineCap = "round"; for (const [x, l] of [[0.9, 1.1], [2.3, 0.7], [7.4, 0.9], [9.1, 1.3]]) { c.lineWidth = 0.09; c.beginPath(); c.moveTo(x, 3.4); c.bezierCurveTo(x + 0.3, 3.4 + l * 0.4, x - 0.25, 3.4 + l * 0.7, x + 0.1, 3.4 + l); c.stroke(); c.lineWidth = 0.05; c.beginPath(); c.moveTo(x + 0.06, 3.4 + l * 0.45); c.lineTo(x + 0.4, 3.4 + l * 0.8); c.stroke(); }
    c.fillStyle = linear(c, -A, 0, W + A, 0, [0, "rgba(15,5,30,.45)"], [0.14, "rgba(15,5,30,0)"], [0.86, "rgba(15,5,30,0)"], [1, "rgba(15,5,30,.45)"]); c.fillRect(-A, 3.3, W + A * 2, H + B);
    // Platform: planks on beams with iron bolts, open where the chain goes down.
    c.fillStyle = "rgba(20,5,10,.5)"; c.fillRect(-A, 3.3, W + A * 2, 0.38); for (const [x, w] of [[-A, 4.25 + A], [5.75, 4.25 + A]]) { wood(c, x, 2.95, w, 0.42, "#B87636", 0.03, 3 + x); c.fillStyle = "rgba(255,230,180,.45)"; c.fillRect(x, 2.95, w, 0.06); c.fillStyle = "rgba(40,10,0,.45)"; c.fillRect(x, 3.29, w, 0.08); for (let q = x + 0.35; q < x + w; q += 0.9) { c.fillStyle = "rgba(40,10,0,.5)"; c.fillRect(q + 0.3, 2.95, 0.035, 0.42); orb(c, q, 3.16, 0.06, "#8A93A8"); } }
    return back;
  }
  function sack(g: C, R: number) { g.fillStyle = radial(g, -R * 0.3, -R * 0.1, 0, R * 1.4, [0, "#F4C987"], [0.6, "#C98B45"], [1, "#80501F"]); g.beginPath(); g.moveTo(-R * 0.3, -R * 0.62); g.bezierCurveTo(-R * 1.35, -R * 0.1, -R * 1.2, R * 1.05, 0, R); g.bezierCurveTo(R * 1.2, R * 1.05, R * 1.35, -R * 0.1, R * 0.3, -R * 0.62); g.closePath(); g.fill(); g.strokeStyle = "#5A3412"; g.lineWidth = R * 0.07; g.stroke(); g.beginPath(); g.moveTo(-R * 0.3, -R * 0.62); g.lineTo(-R * 0.5, -R * 1.12); g.quadraticCurveTo(0, -R * 0.86, R * 0.5, -R * 1.12); g.lineTo(R * 0.3, -R * 0.62); g.closePath(); g.fillStyle = "#E0A860"; g.fill(); g.stroke(); g.strokeStyle = "#D8352E"; g.lineWidth = R * 0.17; g.beginPath(); g.moveTo(-R * 0.36, -R * 0.62); g.lineTo(R * 0.36, -R * 0.62); g.stroke(); g.font = `800 ${R * 1.15}px Figtree`; g.textAlign = "center"; g.textBaseline = "middle"; words(g, "?", 0, R * 0.26, "#FFF6DC", "#5A3412", R * 0.2); }
  function keg(g: C, R: number) { const w = R * 0.95, h = R * 1.1; g.beginPath(); g.moveTo(-w * 0.82, -h); g.quadraticCurveTo(-w * 1.15, 0, -w * 0.82, h); g.lineTo(w * 0.82, h); g.quadraticCurveTo(w * 1.15, 0, w * 0.82, -h); g.closePath(); g.fillStyle = linear(g, -w, 0, w, 0, [0, "#8E1420"], [0.3, "#F2525A"], [0.6, "#C9243A"], [1, "#6A0C1A"]); g.fill(); g.strokeStyle = "#3A0810"; g.lineWidth = R * 0.08; g.stroke(); g.fillStyle = linear(g, -w, 0, w, 0, [0, "#4A4E5E"], [0.3, "#C9D0E0"], [1, "#3A3E4E"]); for (const y of [-h * 0.72, h * 0.52]) g.fillRect(-w * 0.98, y, w * 1.96, h * 0.2); g.fillStyle = "#FFE9A8"; g.fillRect(-w * 0.86, -h * 0.32, w * 1.72, h * 0.66); g.fillStyle = "#5A0A14"; g.font = `800 ${R * 0.66}px Figtree`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("TNT", 0, R * 0.05); g.strokeStyle = "#E9D9B0"; g.lineWidth = R * 0.1; g.beginPath(); g.moveTo(0, -h); g.quadraticCurveTo(R * 0.1, -h * 1.45, R * 0.5, -h * 1.4); g.stroke(); g.fillStyle = "#FFC93C"; g.beginPath(); g.arc(R * 0.55, -h * 1.4, R * 0.17, 0, 7); g.fill(); g.fillStyle = "#FFF6C8"; g.beginPath(); g.arc(R * 0.55, -h * 1.4, R * 0.08, 0, 7); g.fill(); }
  function thing(c: C, o: r.Thing, i: number) {
    const R = o.r; if (s.held !== i && o.kind !== "moth") prints.put(c, `hole${R.toFixed(2)}`, o.x, o.y + 0.04, R * 3.2, R * 3.2, (g) => { g.fillStyle = radial(g, 0, 0, R * 0.7, R * 1.55, [0, "rgba(20,4,20,.72)"], [0.55, "rgba(20,4,20,.4)"], [1, "rgba(20,4,20,0)"]); g.fillRect(-R * 1.6, -R * 1.6, R * 3.2, R * 3.2); });
    if (o.kind === "gem") { prints.glow(c, ramps[o.g][2], o.x, o.y, R * 2.4); prints.gem(c, o.g, o.x, o.y, R * 1.25, 0.32); }
    else if (o.kind === "big" || o.kind === "rock") { const big = o.kind === "big"; prints.put(c, `${o.kind}${i}`, o.x, o.y, R * 2.4, R * 2.4, (g) => { boulder(g, R * 1.03, big ? "#F0AE28" : ["#8E9BB8", "#A895A0", "#7F94A6"][i % 3], i + 3); if (big) for (const [x, y, z] of [[-0.35, -0.4, 0.16], [0.3, -0.1, 0.12], [-0.1, 0.4, 0.1]]) { g.fillStyle = "rgba(255,255,235,.9)"; shape(g, [[x * R, (y - z * 1.6) * R], [(x + z * 0.35) * R, (y - z * 0.35) * R], [(x + z * 1.6) * R, y * R], [(x + z * 0.35) * R, (y + z * 0.35) * R], [x * R, (y + z * 1.6) * R], [(x - z * 0.35) * R, (y + z * 0.35) * R], [(x - z * 1.6) * R, y * R], [(x - z * 0.35) * R, (y - z * 0.35) * R]]); g.fill(); } }); }
    else if (o.kind === "bag") prints.put(c, "sack", o.x, o.y, R * 3, R * 3, (g) => sack(g, R * 0.98));
    else if (o.kind === "moth") { const f = api.look.calm ? 1 : Math.floor((Math.sin(s.t * 18) * 0.5 + 0.5) * 2.99); prints.glow(c, "#8FE8FF", o.x, o.y, 0.75); prints.put(c, `moth${f}`, o.x, o.y, 1.4, 1.2, (g) => { for (const q of [-1, 1]) { g.save(); g.scale(q * (0.55 + f * 0.22), 1); for (const [y, a, b, t] of [[-0.13, 0.32, 0.2, -0.45], [0.18, 0.22, 0.14, 0.5]]) { g.fillStyle = linear(g, 0, -0.3, 0.6, 0.2, [0, "#FFFFFF"], [0.4, "#8FE0FF"], [1, "#3F7BE0"]); g.beginPath(); g.ellipse(0.3, y, a, b, t, 0, 7); g.fill(); g.strokeStyle = "#1C3A86"; g.lineWidth = 0.03; g.stroke(); g.fillStyle = "#FF9AD0"; g.beginPath(); g.arc(0.36, y, b * 0.36, 0, 7); g.fill(); } g.restore(); } g.fillStyle = "#2A2350"; g.beginPath(); g.ellipse(0, 0.03, 0.08, 0.28, 0, 0, 7); g.fill(); g.strokeStyle = "#2A2350"; g.lineWidth = 0.03; g.beginPath(); g.moveTo(-0.14, -0.42); g.quadraticCurveTo(-0.02, -0.38, 0, -0.2); g.quadraticCurveTo(0.02, -0.38, 0.14, -0.42); g.stroke(); }); }
    else prints.put(c, "keg", o.x, o.y, R * 3, R * 3.6, (g) => keg(g, o.r));
  }
  /** One arm of the claw, hinged at 0,0 and hanging down on the right. */
  function jaw(g: C) { g.lineJoin = "round"; g.beginPath(); g.moveTo(-0.02, -0.06); g.quadraticCurveTo(0.42, 0, 0.44, 0.34); g.quadraticCurveTo(0.44, 0.62, 0.08, 0.78); g.quadraticCurveTo(0.24, 0.52, 0.2, 0.36); g.quadraticCurveTo(0.16, 0.18, -0.02, 0.14); g.closePath(); g.fillStyle = linear(g, 0, 0, 0.45, 0.5, [0, "#FFFFFF"], [0.4, "#C2CCDF"], [1, "#5D6985"]); g.fill(); g.strokeStyle = "#232B45"; g.lineWidth = 0.05; g.stroke(); g.fillStyle = "#E5484D"; g.beginPath(); g.arc(0.31, 0.3, 0.07, 0, 7); g.fill(); }
  function draw(c: CanvasRenderingContext2D) {
    prints.at(st.scale * Math.min(devicePixelRatio || 1, 2.5)); const b0 = backdrop(); c.drawImage(b0, -wide, -tall, W + wide * 2, H + tall * 2); const PX = PIVOT[0], PY = PIVOT[1];
    // The miner at the winch.
    prints.put(c, "miner", 2.9, 2.32, 2, 2, (g) => { g.save(); g.beginPath(); g.rect(-1, -1, 2, 1.63); g.clip(); g.scale(0.78, 0.78); g.translate(0, 0.02); person(g, 3, false, true); g.fillStyle = linear(g, -0.5, 0, 0.5, 0, [0, "#FFE27A"], [0.5, "#F5B51E"], [1, "#B8780A"]); g.beginPath(); g.moveTo(-0.5, -0.28); g.bezierCurveTo(-0.5, -0.92, 0.5, -0.92, 0.5, -0.28); g.quadraticCurveTo(0, -0.44, -0.5, -0.28); g.fill(); g.fillStyle = "#D99A12"; g.beginPath(); g.ellipse(0, -0.31, 0.56, 0.1, 0, Math.PI, TAU); g.fill(); orb(g, 0, -0.56, 0.14, "#DDE6F2"); g.fillStyle = "#FFFBD8"; g.beginPath(); g.arc(0, -0.56, 0.08, 0, 7); g.fill(); g.restore(); });
    s.things.forEach((o, i) => { if (!o.gone && i !== s.held) thing(c, o, i); });
    // Chain, then what it carries, then the claw closed around it.
    const [tx, ty] = r.tip(s), sx = Math.sin(s.angle), cy = Math.cos(s.angle); c.lineCap = "butt"; c.strokeStyle = "#1E2236"; c.lineWidth = 0.13; c.beginPath(); c.moveTo(PX, PY - 0.2); c.lineTo(tx, ty); c.stroke(); c.strokeStyle = "#D5DDEE"; c.lineWidth = 0.075; c.setLineDash([0.14, 0.09]); c.lineDashOffset = -s.len; c.beginPath(); c.moveTo(PX + sx * 0.05, PY); c.lineTo(tx - sx * 0.1, ty - cy * 0.1); c.stroke(); c.setLineDash([]);
    if (s.held >= 0 && s.things[s.held]) thing(c, s.things[s.held], s.held);
    const gape = s.held >= 0 ? Math.min(0.75, 0.1 + s.things[s.held].r * 0.75) : s.mode === "out" ? 0.55 : 0.28;
    c.save(); c.translate(tx, ty); c.rotate(-s.angle); for (const q of [-1, 1]) { c.save(); c.scale(q, 1); c.translate(0.05, 0.02); c.rotate(-gape); prints.put(c, "jaw", 0, 0, 2, 2, jaw); c.restore(); } prints.put(c, "hub", 0, -0.02, 0.8, 0.8, (g) => { orb(g, 0, 0, 0.21, "#B4C0D8"); g.strokeStyle = "#232B45"; g.lineWidth = 0.04; g.stroke(); orb(g, 0, 0, 0.09, "#E5484D"); }); c.restore();
    // The winch: a housing on the platform, a drum that turns with the chain, and a lamp at each side.
    prints.put(c, "winch", PX, PY + 0.05, 3.2, 2.4, (g) => { g.strokeStyle = "#5A2E10"; g.lineWidth = 0.24; g.lineCap = "round"; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * 1.05, 0.62); g.lineTo(q * 0.5, -0.8); g.stroke(); } g.strokeStyle = "#D08A40"; g.lineWidth = 0.15; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * 1.05, 0.62); g.lineTo(q * 0.5, -0.8); g.stroke(); } g.fillStyle = linear(g, 0, -1, 0, -0.7, [0, "#EDB468"], [1, "#8A4E1C"]); g.beginPath(); g.roundRect(-0.75, -1, 1.5, 0.28, 0.08); g.fill(); });
    prints.put(c, "drum", PX, PY - 0.2, 1.5, 1.5, (g) => { orb(g, 0, 0, 0.58, "#6E7C9E"); g.strokeStyle = "#1E2236"; g.lineWidth = 0.05; g.stroke(); g.fillStyle = "#2A3050"; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; g.beginPath(); g.arc(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.12, 0, 7); g.fill(); } orb(g, 0, 0, 0.15, "#F2B52E"); }, s.len * 1.7);
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); prints.gem(c, b.g, b.x, b.y, 0.12); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(255,200,120,${flash * 0.3})`; c.fillRect(-wide, -tall, W + wide * 2, H + tall * 2); }
    // Haul, target and time on two wooden signs.
    for (const [x, w] of [[0.2, 2.3], [W - 2.1, 1.9]]) prints.put(c, `sign${w}`, x + w / 2, 0.95, w + 0.3, 1.8, (g) => { g.fillStyle = "rgba(10,0,20,.5)"; g.beginPath(); g.roundRect(-w / 2, -0.67, w, 1.5, 0.16); g.fill(); g.save(); g.beginPath(); g.roundRect(-w / 2, -0.75, w, 1.5, 0.16); g.clip(); wood(g, -w / 2, -0.75, w, 1.5, "#8E5226", 0.03, 8); g.fillStyle = "rgba(40,12,0,.35)"; g.fillRect(-w / 2 + 0.1, -0.65, w - 0.2, 1.3); g.restore(); g.strokeStyle = "#E9B468"; g.lineWidth = 0.05; g.beginPath(); g.roundRect(-w / 2, -0.75, w, 1.5, 0.16); g.stroke(); });
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = "700 0.72px Figtree"; c.fillText(`${s.score}`, 1.35, 0.66); c.fillStyle = s.score >= s.target ? "#8DF5C4" : "#FFDFA8"; c.font = "700 0.44px Figtree"; c.fillText(`of ${s.target}`, 1.35, 1.3);
    c.fillStyle = s.time < 10 ? "#FFB0B8" : "#fff"; c.font = "700 0.72px Figtree"; c.fillText(`${Math.ceil(s.time)} s`, W - 1.15, s.strong > 0 ? 0.66 : 0.98); if (s.strong > 0) { c.fillStyle = "#FFD779"; c.font = "700 0.36px Figtree"; c.fillText("Strong arm", W - 1.15, 1.3, 1.7); }
    if (ready && !over) { c.font = "700 0.72px Figtree"; words(c, s.t ? "Tap to carry on" : "Tap to drop the claw", W / 2, H - 0.75, "#FFF6DC", "rgba(25,5,30,.85)", 0.2); }
  }
  st.canvas.addEventListener("pointerdown", (e) => { if (over || api.paused || e.button > 0) return; st.wake(); if (ready) { ready = false; return; } if (s.mode === "swing") { r.drop(s); api.tone("whoosh", 1.2, 0.35); } });
  api.score(s.score);

  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize() { back = null; prints.clear(); st.resize(); }, relook() { back = null; st.wake(); },
    // The best catch is in line for a few hundredths of a second. Whoever asks too seldom to see it gets any catch after one full swing.
    demo(): Gesture | null { if (over) return null; if (ready) return [st.toHost(W / 2, H / 2)]; if (s.mode !== "swing") swung = s.t; return r.want(s, s.t - swung > 4) ? [st.toHost(W / 2, H / 2)] : null; },
  };
}

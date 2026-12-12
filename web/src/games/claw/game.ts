// Cave Claw: tap to drop the swinging claw. Gems come up quickly, rocks slowly. Reach the target before time runs out.
import { stage } from "../../arcade/stage";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

const { W, H, PIVOT } = r;

export function start(api: Api): Handle {
  const lvl = api.daily ? 15 : api.level;
  let s: r.State = r.ok(api.saved) && api.saved.level === lvl ? api.saved : r.begin(lvl, Math.floor(api.random() * 2 ** 31));
  let ready = true, over = false, timer = 0, flash = 0, back: HTMLCanvasElement | null = null, backKey = "", saveT = 0;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];

  const st = stage(api, {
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
  function backdrop() {
    const key = `${st.scale} ${api.look.scheme.light}`; if (back && key === backKey) return back; backKey = key;
    const u = Math.max(8, Math.round(st.scale * Math.min(2, devicePixelRatio || 1))); back = document.createElement("canvas"); back.width = W * u; back.height = H * u; const c = back.getContext("2d")!; c.scale(u, u);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#3B2A4E"); g.addColorStop(0.18, "#2A1E36"); g.addColorStop(1, "#120C1A"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = "#4A3A2A"; c.fillRect(0, 3.2, W, 0.25);
    let q = 3; const rand = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let k = 0; k < 70; k++) { c.fillStyle = `rgba(255,255,255,${0.02 + rand() * 0.05})`; c.beginPath(); c.arc(rand() * W, 3.5 + rand() * (H - 3.5), 0.05 + rand() * 0.25, 0, 7); c.fill(); }
    return back;
  }
  function rock(c: CanvasRenderingContext2D, x: number, y: number, rad: number, big: boolean) {
    c.fillStyle = big ? "#7A6A55" : "#5E5866"; c.beginPath(); for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, d = rad * (0.82 + ((k * 7) % 5) * 0.05); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.fill();
    c.fillStyle = big ? "#9C8A6E" : "#7A7484"; c.beginPath(); c.arc(x - rad * 0.25, y - rad * 0.25, rad * 0.35, 0, 7); c.fill();
    if (big) for (let k = 0; k < 4; k++) drawGem(c, 4, x + Math.cos(k * 1.7) * rad * 0.5, y + Math.sin(k * 1.7) * rad * 0.5, rad * 0.22);
  }
  function draw(c: CanvasRenderingContext2D) {
    c.drawImage(backdrop(), 0, 0, W, H);
    for (const o of s.things) {
      if (o.gone) continue;
      if (o.kind === "gem") drawGem(c, o.g, o.x, o.y, o.r);
      else if (o.kind === "big") rock(c, o.x, o.y, o.r, true);
      else if (o.kind === "rock") rock(c, o.x, o.y, o.r, false);
      else if (o.kind === "bag") { c.fillStyle = "#B88A4A"; c.beginPath(); c.ellipse(o.x, o.y + 0.05, o.r, o.r * 0.85, 0, 0, 7); c.fill(); c.fillStyle = "#FBF6EA"; c.font = "800 0.4px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", o.x, o.y + 0.08); }
      else if (o.kind === "moth") { const f = Math.sin(s.t * 18) * 0.5 + 0.5; c.fillStyle = "rgba(170,220,255,.6)"; c.beginPath(); c.ellipse(o.x - 0.18, o.y, 0.22, 0.1 + f * 0.1, -0.5, 0, 7); c.ellipse(o.x + 0.18, o.y, 0.22, 0.1 + f * 0.1, 0.5, 0, 7); c.fill(); drawGem(c, 2, o.x, o.y, 0.16); }
      else { c.fillStyle = "#C0283A"; c.beginPath(); c.roundRect(o.x - o.r * 0.7, o.y - o.r, o.r * 1.4, o.r * 2, 0.08); c.fill(); c.fillStyle = "#FFD779"; c.font = "800 0.32px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("TNT", o.x, o.y + 0.03); }
    }
    // The rope and claw.
    const [tx, ty] = r.tip(s);
    c.strokeStyle = "#CFC6B5"; c.lineWidth = 0.06; c.beginPath(); c.moveTo(PIVOT[0], PIVOT[1]); c.lineTo(tx, ty); c.stroke();
    c.save(); c.translate(tx, ty); c.rotate(-s.angle); c.strokeStyle = "#E6E0D2"; c.lineWidth = 0.1; c.lineCap = "round"; const open = s.mode === "out" ? 0.5 : s.held >= 0 ? 0.15 : 0.35;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-0.3 - open * 0.2, 0.25); c.lineTo(-0.12, 0.5); c.moveTo(0, 0); c.lineTo(0.3 + open * 0.2, 0.25); c.lineTo(0.12, 0.5); c.stroke(); c.restore();
    // The winch.
    c.fillStyle = "#8A6A45"; c.beginPath(); c.roundRect(PIVOT[0] - 0.8, PIVOT[1] - 0.9, 1.6, 0.9, 0.15); c.fill(); c.fillStyle = "#5A442C"; c.beginPath(); c.arc(PIVOT[0], PIVOT[1] - 0.45, 0.3, 0, 7); c.fill();
    for (const b of bits) { c.globalAlpha = Math.min(1, b.life * 2); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 0.07, b.y - 0.07, 0.14, 0.14); } c.globalAlpha = 1;
    if (flash) { c.fillStyle = `rgba(255,200,120,${flash * 0.3})`; c.fillRect(0, 0, W, H); }
    // Haul, target and time.
    c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = "700 0.55px Figtree"; c.fillText(`${s.score}`, 0.4, 0.6);
    c.fillStyle = s.score >= s.target ? "#4FD8A8" : "rgba(255,255,255,.6)"; c.font = "600 0.38px Figtree"; c.fillText(`of ${s.target}`, 0.4, 1.15);
    c.textAlign = "right"; c.fillStyle = s.time < 10 ? "#FF8A9B" : "#fff"; c.font = "700 0.55px Figtree"; c.fillText(`${Math.ceil(s.time)} s`, W - 0.4, 0.6);
    if (s.strong > 0) { c.fillStyle = "#FFD779"; c.font = "600 0.34px Figtree"; c.fillText("Strong arm", W - 0.4, 1.15); }
    if (ready && !over) { c.textAlign = "center"; c.fillStyle = "#fff"; c.font = "700 0.5px Figtree"; c.fillText(s.t ? "Tap to carry on" : "Tap to drop the claw", W / 2, H - 1); }
  }
  st.canvas.addEventListener("pointerdown", (e) => { if (over || api.paused || e.button > 0) return; st.wake(); if (ready) { ready = false; return; } if (s.mode === "swing") { r.drop(s); api.tone("whoosh", 1.2, 0.35); } });
  api.score(s.score);

  return {
    destroy() { clearTimeout(timer); st.destroy(); }, resize() { back = null; st.resize(); }, relook() { back = null; st.wake(); },
    demo(): Gesture | null { if (over) return null; if (ready) return [st.toHost(W / 2, H / 2)]; return r.want(s) ? [st.toHost(W / 2, H / 2)] : null; },
  };
}

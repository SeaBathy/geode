// Crystal Clash, together: each phone drives its own disc on one shared platform. Or practise against computer players.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import { lobby } from "../../net/lobby";
import { type Running, run } from "../../net/match";
import type { Net } from "../../net/session";
import * as r from "./rules";
import { ClashScene } from "./scene";

export function start(api: Api): Handle {
  const kept = api.saved && Number.isInteger(api.saved.matches) ? api.saved : { matches: 0, wins: 0 };
  const lob = lobby(api, { id: "clash", title: "Crystal Clash", min: 2, max: 6, fill: 4, blurb: "Bump everyone off the shrinking platform. Last one standing wins the round; three rounds wins." });
  let net: Net | null = null, match: Running<r.View> | null = null, over = false, timer = 0, frame = 0, last = 0, t = 0, lastRound = 1, lastPause = 0, shake = 0;
  let sc: ClashScene | null = null;
  let stick: { ox: number; oy: number; x: number; y: number; id: number } | null = null, dashAsk = false;
  let bits: { x: number; y: number; vx: number; vy: number; life: number; g: number }[] = [];
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:none;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 600, dpr = 1, scale = 16, cx = 180, cy = 300;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 2.5); canvas.width = W * dpr; canvas.height = H * dpr; scale = Math.min(W, H - 160) / (r.R0 * 2 + 2); cx = W / 2; cy = (H - 90) / 2 + 30; }
  const toScreen = (x: number, y: number): [number, number] => [cx + x * scale, cy + y * scale];
  const dashBtn = () => ({ x: W - 78, y: H - 78, r: 40 });

  lob.result.then((n) => {
    net = n; kept.matches++; api.save(kept); canvas.style.display = "block"; sc = ClashScene.make(api.host, canvas); layout();
    match = run(n, { begin: r.begin, step: r.step, bot: (s, i) => r.bot(s, i, n.solo ? 0.8 : 1), view: r.view, winner: r.winner }, {
      event(e: r.Event) {
        if (!net) return;
        if (e.t === "bump") { const [x, y] = toScreen(e.x, e.y); api.tone("thud", 1.2 + Math.min(0.6, e.hard * 0.05), Math.min(0.9, 0.3 + e.hard * 0.05)); shake = Math.min(1, e.hard * 0.06); for (let k = 0; k < 8; k++) { const a = Math.random() * 6.3; bits.push({ x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, life: 0.4, g: 4 }); } }
        else if (e.t === "fall") { api.tone(e.who === net.me ? "lose" : "whoosh", e.who === net.me ? 1 : 0.6, 0.6); if (e.who === net.me) api.buzz(40); }
        else if (e.t === "dash" && e.who === net.me) { api.tone("whoosh", 1.4, 0.5); api.buzz(8); }
        else if (e.t === "heavy") { api.tone("power", 1, 0.6); if (e.who === net.me) api.say("Heavy!", W / 2, H * 0.2, 4); }
        else if (e.t === "round") { if (e.winner === net.me) { api.sound("diamond"); api.chime(8); if (n.solo) api.reward(4, 1, W / 2, H * 0.3); } else api.tone("pluck", 0.8, 0.4); }
      },
      done(w) {
        over = true; const S = net!.seats, v = match?.view(), figures: [string, string][] = S.map((s, i) => [s.name, `${v?.w[i] ?? 0} round${(v?.w[i] ?? 0) === 1 ? "" : "s"}`]);
        const mine = w === net!.me; if (mine) kept.wins++; api.save(kept);
        api.sound("surge"); api.burst(W / 2, H / 2, S[Math.max(0, w)].gem, 1.6); if (mine && n.solo) api.reward(4, 4, W / 2, H / 2);
        timer = window.setTimeout(() => api.end({ won: mine && n.solo, title: mine ? "Last one standing!" : `${S[w].name} wins`, figures }), 1200);
      },
    }, () => api.paused);
    wake();
  });

  let sky = false;
  function draw(dt: number) {
    const v = match?.view(); if (!v || !net) return;
    const S = api.look.scheme;
    if (v.n !== lastRound) { lastRound = v.n; api.tone("rise", 1, 0.5); }
    if (v.p !== lastPause && !v.p) api.tone("click", 1.4, 0.4); lastPause = v.p;
    shake = Math.max(0, shake - dt * 3);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); if (sc) { c.clearRect(0, 0, W, H); if (!sky) { sky = true; sc.canvas.style.background = "radial-gradient(circle at 50% 46%, rgba(40,70,190,.55), rgba(20,16,70,.35) 46%, rgba(5,5,20,.78) 78%), url(./worlds/space.webp) center/cover #070A16"; } } else { c.fillStyle = "#070A16"; c.fillRect(0, 0, W, H); }
    if (!sc) for (let k = 0; k < 40; k++) { c.fillStyle = `rgba(255,255,255,${0.15 + (k % 5) * 0.06})`; c.fillRect((k * 97) % W, (k * 61) % H, 2, 2); }
    c.save(); c.translate(Math.sin(t * 60) * shake * 6, Math.cos(t * 50) * shake * 6);
    if (sc) sc.draw({ scale, left: cx + Math.sin(t * 60) * shake * 6, top: cy + Math.cos(t * 50) * shake * 6 }, W, H, v.r, v.r < r.R0, t, v.d as unknown as number[][], net.seats.map((q) => q.gem), net.me, v.g);
    else {
    // The platform, glowing at a shrinking edge.
    const [px, py] = toScreen(0, 0), R = v.r * scale, g = c.createRadialGradient(px, py, R * 0.1, px, py, R);
    g.addColorStop(0, "#3A4E7A"); g.addColorStop(0.85, "#24335A"); g.addColorStop(1, "#5B7BC0"); c.fillStyle = g; c.beginPath(); c.arc(px, py, R, 0, 7); c.fill();
    c.strokeStyle = v.r < r.R0 ? `rgba(255,120,140,${0.6 + Math.sin(t * 8) * 0.3})` : "rgba(150,190,255,.7)"; c.lineWidth = 4; c.stroke();
    c.strokeStyle = "rgba(150,190,255,.14)"; c.lineWidth = 1.5; for (let k = 1; k < 4; k++) { c.beginPath(); c.arc(px, py, (R * k) / 4, 0, 7); c.stroke(); }
    if (v.g) { const [gx, gy] = toScreen(v.g[0], v.g[1]); c.fillStyle = `rgba(255,226,122,${0.3 + Math.sin(t * 6) * 0.15})`; c.beginPath(); c.arc(gx, gy, scale * 0.8, 0, 7); c.fill(); drawGem(c, 4, gx, gy, scale * 0.45); }
    v.d.forEach((d, i) => {
      const [x, y] = toScreen(d[0], d[1]), q = ramps[net!.seats[i].gem], k = d[2] ? 1 : Math.max(0, 1 - d[4] / 1.2), rad = r.DISC * scale * k;
      if (k <= 0.02) return;
      c.globalAlpha = d[2] ? 1 : k;
      if (d[3]) { c.fillStyle = "rgba(255,226,122,.35)"; c.beginPath(); c.arc(x, y, rad * 1.45, 0, 7); c.fill(); }
      c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.arc(x + 3, y + 5, rad, 0, 7); c.fill();
      const dg = c.createRadialGradient(x - rad * 0.3, y - rad * 0.35, rad * 0.1, x, y, rad); dg.addColorStop(0, q[2]); dg.addColorStop(1, q[0]); c.fillStyle = dg; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
      drawGem(c, net!.seats[i].gem, x, y, rad * 0.5);
      if (i === net!.me) { c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath(); c.arc(x, y, rad + 2, 0, 7); c.stroke(); }
      c.globalAlpha = 1;
    });
    }
    for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; c.globalAlpha = Math.max(0, b.life * 2.5); c.fillStyle = ramps[b.g][2]; c.fillRect(b.x - 2, b.y - 2, 4, 4); } bits = bits.filter((b) => b.life > 0); c.globalAlpha = 1;
    c.restore();
    // Rounds won, at the top.
    c.textAlign = "center"; c.textBaseline = "middle";
    net.seats.forEach((s, i) => { const x = W / 2 + (i - (net!.seats.length - 1) / 2) * Math.min(64, W / net!.seats.length); for (let k = 0; k < r.WINS; k++) { c.fillStyle = k < v.w[i] ? ramps[s.gem][1] : "rgba(255,255,255,.15)"; c.beginPath(); c.arc(x + (k - 1) * 12, 22, 5, 0, 7); c.fill(); } c.fillStyle = i === net!.me ? "#fff" : "rgba(255,255,255,.6)"; c.font = "700 11px Figtree"; c.fillText(i === net!.me ? "You" : s.name.replace(" (computer)", ""), x, 38); });
    if (v.p) { c.fillStyle = "#fff"; c.font = "800 22px Figtree"; c.fillText(v.last >= 0 && v.d.filter((d) => d[2]).length <= 1 ? `${v.last === net.me ? "You win" : net.seats[v.last].name.replace(" (computer)", "") + " wins"} the round` : `Round ${v.n}`, W / 2, cy - v.r * scale - 18); }
    // The stick and the dash button.
    if (stick) { c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 3; c.beginPath(); c.arc(stick.ox, stick.oy, 46, 0, 7); c.stroke(); const dx = stick.x - stick.ox, dy = stick.y - stick.oy, l = Math.min(46, Math.hypot(dx, dy)), a = Math.atan2(dy, dx); c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.arc(stick.ox + Math.cos(a) * l, stick.oy + Math.sin(a) * l, 20, 0, 7); c.fill(); }
    const d = dashBtn(), me = v.d[net.me]; c.globalAlpha = me?.[2] ? 0.9 : 0.3; c.fillStyle = "#123A8C"; c.beginPath(); c.arc(d.x, d.y + 4, d.r, 0, 7); c.fill(); c.fillStyle = "#3478F0"; c.beginPath(); c.arc(d.x, d.y, d.r, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.24)"; c.beginPath(); c.ellipse(d.x, d.y - d.r * 0.45, d.r * 0.66, d.r * 0.36, 0, 0, 7); c.fill(); c.fillStyle = "#fff"; c.font = "800 16px Figtree"; c.fillText("Dash", d.x, d.y + 2); c.globalAlpha = 1;
    if (t < 4 && !over) { c.fillStyle = "rgba(255,255,255,.75)"; c.font = "600 14px Figtree"; c.fillText("Drag anywhere to move. Dash to shove.", W / 2, H - 22); }
    void S;
  }
  function send() { if (!match) return; const dx = stick ? stick.x - stick.ox : 0, dy = stick ? stick.y - stick.oy : 0, k = Math.min(1, Math.hypot(dx, dy) / 46) / (Math.hypot(dx, dy) || 1); match.control({ dx: dx * k, dy: dy * k, dash: dashAsk }); if (dashAsk) dashAsk = false; }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0;
    // Paused: look again now and then instead of drawing every frame.
    if (api.paused && match && !over) { frame = window.setTimeout(() => { frame = 0; wake(); }, 250) as unknown as number; return; } t += dt; send(); draw(dt); if ((match && !over) && !frame) frame = requestAnimationFrame(tick); }
  const at = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.x, y: e.clientY - b.y }; };
  canvas.addEventListener("pointerdown", (e) => {
    if (!match || over) return; const p = at(e), d = dashBtn();
    if (Math.hypot(p.x - d.x, p.y - d.y) < d.r + 8 || stick) { dashAsk = true; return; }
    stick = { ox: p.x, oy: p.y, x: p.x, y: p.y, id: e.pointerId }; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ }
  });
  canvas.addEventListener("pointermove", (e) => { if (stick && e.pointerId === stick.id) { const p = at(e); stick.x = p.x; stick.y = p.y; } });
  const up = (e: PointerEvent) => { if (stick && e.pointerId === stick.id) stick = null; };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  api.status(""); api.tools([]);

  /** A sensible push for this phone's disc, from the computer player's thinking, as a drag on the screen. */
  function aim(): [number, number] | null {
    if (!match || !net || over) return null; const v = match.view(); if (!v) return null; const me = v.d[net.me]; if (!me?.[2]) return null;
    let tx = -me[0], ty = -me[1], best = 1e9; v.d.forEach((o, j) => { if (j !== net!.me && o[2]) { const d = Math.hypot(o[0] - me[0], o[1] - me[1]); if (d < best) { best = d; tx = o[0] - me[0]; ty = o[1] - me[1]; } } });
    if (Math.hypot(me[0], me[1]) > v.r - 1.8) { tx = -me[0]; ty = -me[1]; }
    // Relative to the stick's centre once it's down, so a finger held there keeps pushing.
    const l = Math.hypot(tx, ty) || 1, bx = stick ? stick.ox : W * 0.3, by = stick ? stick.oy : H * 0.75; return [bx + (tx / l) * 40, by + (ty / l) * 40];
  }
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(frame); clearTimeout(timer); lob.destroy(); match?.stop(); sc?.destroy(); canvas.remove(); }, resize: layout, relook: () => {},
    pilot: aim,
    // Out of the round, or between rounds: a touch that does nothing, while the others finish.
    demo(): Gesture | null { if (!match) return lob.demo(); if (over) return null; const a = aim(); return a ? [[W * 0.3, H * 0.75], a] : [[W / 2, 70]]; },
  };
}

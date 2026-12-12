// Gem Gulp, together: each phone steers its own blob around one shared arena. Or practise against computer players.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import { lobby } from "../../net/lobby";
import { type Running, run } from "../../net/match";
import type { Net } from "../../net/session";
import * as r from "./rules";

export function start(api: Api): Handle {
  const kept = api.saved && Number.isInteger(api.saved.matches) ? api.saved : { matches: 0, wins: 0 };
  const lob = lobby(api, { id: "gulp", title: "Gem Gulp", min: 2, max: 8, fill: 6, blurb: "Eat gems to grow. Swallow anyone smaller; run from anyone bigger. Biggest when the time runs out wins." });
  let net: Net | null = null, match: Running<r.View> | null = null, over = false, timer = 0, frame = 0, last = 0, t = 0;
  let finger: { x: number; y: number } | null = null, dashAsk = false, wasAlive = true, lastMass = r.START, lastT = r.TIME;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:none;touch-action:none";
  api.host.append(canvas);
  let W = 360, H = 600, dpr = 1;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 2.5); canvas.width = W * dpr; canvas.height = H * dpr; sprites.clear(); }
  /** Small gems drawn once each, then copied: there can be a couple of hundred on screen. */
  const sprites = new Map<number, HTMLCanvasElement>();
  function sprite(g: number) { let s = sprites.get(g); if (!s) { s = document.createElement("canvas"); s.width = s.height = Math.ceil(28 * dpr); const q = s.getContext("2d")!; q.scale(dpr, dpr); drawGem(q, g, 14, 14, 11); sprites.set(g, s); } return s; }
  const dashBtn = () => ({ x: W - 84, y: H - 84, r: 38 });

  lob.result.then((n) => {
    net = n; kept.matches++; api.save(kept); canvas.style.display = "block"; layout();
    match = run(n, { begin: r.begin, step: r.step, bot: (s, i) => r.bot(s, i), view: r.view, winner: r.winner }, {
      event(e: r.Event) {
        if (!net) return;
        if (e.t === "gulp") { if (e.by === net.me) { api.tone("boom", 1.4, 0.6); api.buzz(25); api.say("Gulp!", W / 2, H * 0.35, net.seats[e.who].gem); if (n.solo) api.reward(4, 1, W / 2, H * 0.35); } else if (e.who === net.me) { api.tone("lose", 1, 0.6); api.buzz(40); } else api.tone("pop", 0.6, 0.3); }
        else if (e.t === "dash" && e.who === net.me) api.tone("whoosh", 1.3, 0.4);
      },
      done(w) {
        over = true; const S = net!.seats, figures: [string, string][] = S.map((s, i) => [s.name, `${Math.round(match?.view()?.b[i]?.[2] ?? 0)}`]);
        const mine = w === net!.me; if (mine) kept.wins++; api.save(kept);
        api.sound(mine ? "surge" : "diamond"); api.burst(W / 2, H / 2, S[w].gem, 1.6);
        if (mine && n.solo) api.reward(4, 4, W / 2, H / 2);
        timer = window.setTimeout(() => api.end({ won: mine && n.solo, title: mine ? "Biggest crystal!" : `${S[w].name} wins`, figures }), 1200);
      },
    }, () => api.paused);
    wake();
  });

  function draw(dt: number) {
    const v = match?.view(); if (!v || !net) return;
    const S = api.look.scheme, me = v.b[net.me], alive = me?.[3] === 1, mx = me?.[0] ?? 0, my = me?.[1] ?? 0, mr = r.radius(me?.[2] ?? r.START);
    // Sounds of growing, kept on this phone: no need to send them.
    if (me) { if (me[2] > lastMass + 8) { lastMass = me[2]; api.tone("chirp", 0.8 + Math.min(1, me[2] / 200), 0.25); } else if (me[2] < lastMass) lastMass = me[2]; if (alive && !wasAlive) api.tone("rise", 1, 0.4); wasAlive = alive; }
    if (v.t !== lastT && v.t <= 10 && v.t > 0) api.tone("click", 1.6, 0.4); lastT = v.t;
    const zoom = Math.min(W, H) / (16 + mr * 7);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = S.light ? "#E8EEF4" : "#0C1220"; c.fillRect(0, 0, W, H);
    c.save(); c.translate(W / 2, H / 2); c.scale(zoom, zoom); c.translate(-mx, -my);
    c.fillStyle = S.light ? "#F7FAFD" : "#111A2C"; c.beginPath(); c.arc(0, 0, r.ARENA, 0, 7); c.fill();
    c.strokeStyle = S.light ? "rgba(30,60,120,.08)" : "rgba(120,170,255,.06)"; c.lineWidth = 0.08;
    for (let g = -r.ARENA; g <= r.ARENA; g += 4) { c.beginPath(); c.moveTo(g, -r.ARENA); c.lineTo(g, r.ARENA); c.moveTo(-r.ARENA, g); c.lineTo(r.ARENA, g); c.stroke(); }
    c.strokeStyle = "#FF8A9B"; c.lineWidth = 0.4; c.beginPath(); c.arc(0, 0, r.ARENA, 0, 7); c.stroke();
    const sw = (W / 2) / zoom + 2, sh = (H / 2) / zoom + 2;
    for (const [x, y, g] of v.p) { if (Math.abs(x - mx) > sw || Math.abs(y - my) > sh) continue; c.drawImage(sprite(g), x - 0.45, y - 0.45, 0.9, 0.9); }
    // Blobs, smallest on top so you can see who's about to be swallowed.
    const order = v.b.map((b, i) => [b, i] as const).filter(([b]) => b[3]).sort((a, b) => b[0][2] - a[0][2]);
    for (const [b, i] of order) {
      const [x, y, m] = b, rad = r.radius(m), q = ramps[net.seats[i].gem];
      const gr = c.createRadialGradient(x - rad * 0.3, y - rad * 0.35, rad * 0.1, x, y, rad); gr.addColorStop(0, q[3] ?? q[2]); gr.addColorStop(0.55, q[1]); gr.addColorStop(1, q[0]);
      c.fillStyle = gr; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
      if (i === net.me) { c.strokeStyle = "#fff"; c.lineWidth = Math.max(0.12, rad * 0.06); c.stroke(); }
      drawGem(c, net.seats[i].gem, x, y, rad * 0.42);
      c.fillStyle = "#fff"; c.font = `700 ${Math.max(0.7, rad * 0.32)}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${Math.round(m)}`, x, y + rad * 0.72);
    }
    c.restore();
    // The time, the leaders, and the dash button.
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "800 22px Figtree"; c.fillText(`${Math.floor(v.t / 60)}:${String(v.t % 60).padStart(2, "0")}`, W / 2, 24);
    const ranks = v.b.map((b, i) => [b[2], i]).sort((a, b) => b[0] - a[0]).slice(0, 4);
    c.textAlign = "left"; c.font = "700 13px Figtree"; ranks.forEach(([m, i], k) => { c.fillStyle = ramps[net!.seats[i].gem][2]; c.fillText(`${k + 1}. ${i === net!.me ? "You" : net!.seats[i].name.replace(" (computer)", "")} ${Math.round(m)}`, 10, 22 + k * 18); });
    const d = dashBtn(), ready = alive && (me?.[2] ?? 0) >= r.START + 4;
    c.globalAlpha = ready ? 0.9 : 0.35; c.fillStyle = S.panel; c.beginPath(); c.arc(d.x, d.y, d.r, 0, 7); c.fill(); c.fillStyle = S.text; c.font = "800 15px Figtree"; c.textAlign = "center"; c.fillText("Dash", d.x, d.y + 1); c.globalAlpha = 1;
    if (!alive && !over) { c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(0, H * 0.4, W, 60); c.fillStyle = "#fff"; c.font = "800 20px Figtree"; c.fillText("Swallowed! Back in a moment", W / 2, H * 0.4 + 30); }
    else if (t < 4 && !over) { c.fillStyle = S.soft; c.font = "600 14px Figtree"; c.fillText("Touch and hold to steer: your blob heads for your finger", W / 2, H - 150); }
    void dt;
  }
  function send() {
    if (!match) return; const dx = finger ? finger.x - W / 2 : 0, dy = finger ? finger.y - H / 2 : 0, k = Math.min(1, Math.hypot(dx, dy) / 80) / (Math.hypot(dx, dy) || 1);
    match.control({ dx: dx * k, dy: dy * k, dash: dashAsk }); dashAsk = false;
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0;
    // Paused: look again now and then instead of drawing every frame.
    if (api.paused && match && !over) { frame = window.setTimeout(() => { frame = 0; wake(); }, 250) as unknown as number; return; } t += dt; send(); draw(dt); if ((match && !over) && !frame) frame = requestAnimationFrame(tick); }
  const pointers = new Map<number, { x: number; y: number }>();
  const at = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.x, y: e.clientY - b.y }; };
  canvas.addEventListener("pointerdown", (e) => {
    if (!match || over) return; const p = at(e), d = dashBtn();
    if (Math.hypot(p.x - d.x, p.y - d.y) < d.r + 6 || pointers.size >= 1) { dashAsk = true; return; }
    pointers.set(e.pointerId, p); finger = p; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ }
  });
  canvas.addEventListener("pointermove", (e) => { if (!pointers.has(e.pointerId)) return; const p = at(e); pointers.set(e.pointerId, p); finger = p; });
  const up = (e: PointerEvent) => { pointers.delete(e.pointerId); if (!pointers.size) finger = null; };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  api.status(""); api.tools([]);

  /** Where a sensible player would point, in screen terms. */
  const aim = (): [number, number] | null => { if (!match || !net || over) return null; const s = (match as any); void s; const v = match.view(); if (!v) return null; const me = v.b[net.me]; if (!me?.[3]) return null; let best: [number, number] = [0, 0], bv = 0; for (const [x, y] of v.p) { const d = Math.hypot(x - me[0], y - me[1]) + 0.5; if (1 / d > bv) { bv = 1 / d; best = [x - me[0], y - me[1]]; } } const l = Math.hypot(...best) || 1; return [W / 2 + (best[0] / l) * 70, H / 2 + (best[1] / l) * 70]; };
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(frame); clearTimeout(timer); lob.destroy(); match?.stop(); canvas.remove(); }, resize: () => { layout(); }, relook: () => { sprites.clear(); },
    pilot() { return aim(); },
    demo(): Gesture | null { if (!match) return lob.demo(); const a = aim(); return a ? [[W / 2, H / 2], a] : null; },
  };
}

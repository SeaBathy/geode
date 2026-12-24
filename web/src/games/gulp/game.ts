// Gem Gulp, together: each phone steers its own blob around one shared arena. Or practise against computer players.
import { frameNow } from "../../arcade/clock";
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
  function sprite(g: number) { let s = sprites.get(g); if (!s) { s = document.createElement("canvas"); s.width = s.height = Math.ceil(36 * dpr); const q = s.getContext("2d")!; q.scale(dpr, dpr); const k = q.createRadialGradient(18, 18, 4, 18, 18, 18); k.addColorStop(0, ramps[g][1] + "AA"); k.addColorStop(1, ramps[g][1] + "00"); q.fillStyle = k; q.fillRect(0, 0, 36, 36); drawGem(q, g, 18, 18, 11); sprites.set(g, s); } return s; }
  const looks: { x: number; y: number; dx: number; dy: number; rad: number; blink: number }[] = [], TILE = 12;
  const kept2 = new Map<string, HTMLCanvasElement>();
  const once = (key: string, px: number, paint: (q: CanvasRenderingContext2D) => void) => { let e = kept2.get(key); if (!e) { e = document.createElement("canvas"); e.width = e.height = px; paint(e.getContext("2d")!); kept2.set(key, e); } return e; };
  /** The pool's floor: drifting light and faint cells, the same on all four sides so tiles meet. */
  const floor = () => once("floor", 480, (q) => {
    q.scale(40, 40); q.fillStyle = "#121A45"; q.fillRect(0, 0, TILE, TILE); let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const around = (f: () => void) => { for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) { q.save(); q.translate(ox, oy); f(); q.restore(); } };
    for (let i = 0; i < 9; i++) { const x = rnd() * TILE, y = rnd() * TILE, s = 2 + rnd() * 3, col = ["70,60,190", "30,110,190", "120,50,170"][i % 3]; around(() => { const g = q.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(${col},.34)`); g.addColorStop(1, `rgba(${col},0)`); q.fillStyle = g; q.fillRect(x - s, y - s, s * 2, s * 2); }); }
    for (let i = 0; i < 26; i++) { const x = rnd() * TILE, y = rnd() * TILE, s = 0.12 + rnd() * 0.5; around(() => { q.strokeStyle = "rgba(160,190,255,.13)"; q.lineWidth = 0.04; q.beginPath(); q.arc(x, y, s, 0, 7); q.stroke(); q.fillStyle = "rgba(160,190,255,.04)"; q.fill(); q.strokeStyle = "rgba(220,235,255,.22)"; q.beginPath(); q.arc(x, y, s * 0.75, 3.5, 4.5); q.stroke(); }); }
  });
  /** A lump of jelly with its gem glowing inside. */
  const jelly = (g: number) => once(`jelly ${g}`, 400, (q) => {
    const m = ramps[g]; q.translate(200, 200); q.scale(160, 160);
    let k = q.createRadialGradient(0, 0, 0.9, 0, 0, 1.24); k.addColorStop(0, m[1] + "88"); k.addColorStop(1, m[1] + "00"); q.fillStyle = k; q.beginPath(); q.arc(0, 0, 1.24, 0, 7); q.fill();
    k = q.createRadialGradient(-0.25, -0.35, 0.1, 0, 0, 1); k.addColorStop(0, m[2]); k.addColorStop(0.55, m[1]); k.addColorStop(0.88, m[0]); k.addColorStop(1, m[2]); q.fillStyle = k; q.beginPath(); q.arc(0, 0, 1, 0, 7); q.fill();
    q.globalAlpha = 0.3; drawGem(q, g, 0, 0.06, 0.62); q.globalAlpha = 1;
    k = q.createRadialGradient(0, 0.75, 0, 0, 0.75, 0.75); k.addColorStop(0, "rgba(255,255,255,.34)"); k.addColorStop(1, "rgba(255,255,255,0)"); q.save(); q.beginPath(); q.arc(0, 0, 0.97, 0, 7); q.clip(); q.fillStyle = k; q.fillRect(-1, 0, 2, 1); q.restore();
    q.fillStyle = "rgba(255,255,255,.6)"; q.beginPath(); q.ellipse(-0.42, -0.62, 0.3, 0.13, -0.6, 0, 7); q.fill(); q.beginPath(); q.arc(-0.74, -0.32, 0.06, 0, 7); q.fill();
  });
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
    const me = v.b[net.me], alive = me?.[3] === 1, mx = me?.[0] ?? 0, my = me?.[1] ?? 0, mr = r.radius(me?.[2] ?? r.START);
    // Sounds of growing, kept on this phone: no need to send them.
    if (me) { if (me[2] > lastMass + 8) { lastMass = me[2]; api.tone("chirp", 0.8 + Math.min(1, me[2] / 200), 0.25); } else if (me[2] < lastMass) lastMass = me[2]; if (alive && !wasAlive) api.tone("rise", 1, 0.4); wasAlive = alive; }
    if (v.t !== lastT && v.t <= 10 && v.t > 0) api.tone("click", 1.6, 0.4); lastT = v.t;
    const zoom = Math.min(W, H) / (16 + mr * 7);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = "#070B22"; c.fillRect(0, 0, W, H);
    c.save(); c.translate(W / 2, H / 2); c.scale(zoom, zoom); c.translate(-mx, -my);
    // The pool: one painted tile laid over what is on screen, inside a glowing rim.
    const sw = (W / 2) / zoom + 2, sh = (H / 2) / zoom + 2;
    c.save(); c.beginPath(); c.arc(0, 0, r.ARENA, 0, 7); c.clip(); const F = floor();
    for (let gx = Math.floor((mx - sw) / TILE) * TILE; gx < mx + sw; gx += TILE) for (let gy = Math.floor((my - sh) / TILE) * TILE; gy < my + sh; gy += TILE) c.drawImage(F, gx, gy, TILE + 0.02, TILE + 0.02);
    c.restore();
    for (const [w, a] of [[2.6, 0.12], [1.3, 0.25], [0.4, 1]]) { c.strokeStyle = `rgba(255,110,160,${a})`; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r.ARENA, 0, 7); c.stroke(); }
    v.p.forEach(([x, y, g], i) => { if (Math.abs(x - mx) > sw || Math.abs(y - my) > sh) return; const q = 0.62 + Math.sin(t * 2.4 + i) * 0.06; c.drawImage(sprite(g), x - q, y - q + Math.sin(t * 1.7 + i * 2) * 0.07, q * 2, q * 2); });
    // Blobs, smallest on top so you can see who's about to be swallowed.
    const order = v.b.map((b, i) => [b, i] as const).filter(([b]) => b[3]).sort((a, b) => b[0][2] - a[0][2]);
    for (const [b, i] of order) {
      const [x, y, m] = b, L = (looks[i] ??= { x, y, dx: 0, dy: 0, rad: r.radius(m), blink: i }), hop = Math.hypot(x - L.x, y - L.y), ease = Math.min(1, dt * 7);
      L.rad += (r.radius(m) - L.rad) * Math.min(1, dt * 9); if (hop > 3) L.rad = r.radius(m);
      if (dt > 0 && hop < 3) { L.dx += ((x - L.x) / dt / 9 - L.dx) * ease; L.dy += ((y - L.y) / dt / 9 - L.dy) * ease; } L.x = x; L.y = y;
      const rad = L.rad, go = Math.min(1, Math.hypot(L.dx, L.dy)), a = Math.atan2(L.dy, L.dx), wob = api.look.calm ? 0 : Math.sin(t * 6 + i * 2) * 0.025; if (Math.abs(x - mx) > sw + rad || Math.abs(y - my) > sh + rad) continue;
      // Soft jelly: stretched the way it is going, and never quite still.
      c.save(); c.translate(x, y); c.rotate(a); c.scale(1 + go * 0.07 + wob, 1 - go * 0.06 - wob); c.rotate(-a);
      const J = jelly(net.seats[i].gem), z = rad * 1.25; c.drawImage(J, -z, -z, z * 2, z * 2); c.restore();
      if (i === net.me) { c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = Math.max(0.09, rad * 0.045); c.beginPath(); c.arc(x, y, rad * 1.09, 0, 7); c.stroke(); }
      // Eyes that look where it is heading, wide open when something bigger is close.
      const scared = v.b.some((o, k) => k !== i && o[3] && o[2] > m * 1.15 && Math.hypot(o[0] - x, o[1] - y) < r.radius(o[2]) + rad + 3), shut = (t * 0.6 + i * 1.7) % 3 < 0.07, ew = rad * (scared ? 0.23 : 0.19), lx = Math.cos(a) * go * ew * 0.42, ly = Math.sin(a) * go * ew * 0.42;
      for (const e of [-1, 1]) { const ex = x + e * rad * 0.29 + lx * 0.8, ey = y - rad * 0.16 + ly * 0.8; c.fillStyle = "#fff"; c.beginPath(); c.ellipse(ex, ey, ew, shut ? ew * 0.12 : ew * 1.15, 0, 0, 7); c.fill(); if (!shut) { c.fillStyle = "#1A1233"; c.beginPath(); c.arc(ex + lx, ey + ly, ew * (scared ? 0.42 : 0.56), 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(ex + lx - ew * 0.18, ey + ly - ew * 0.22, ew * 0.18, 0, 7); c.fill(); } }
      c.fillStyle = "#1A1233"; c.beginPath(); if (scared) c.ellipse(x + lx, y + rad * 0.26 + ly, rad * 0.09, rad * 0.12, 0, 0, 7); else c.arc(x + lx, y + rad * 0.16 + ly, rad * 0.17, 0.15, Math.PI - 0.15); c.fill();
      c.textAlign = "center"; c.textBaseline = "middle"; c.font = `800 ${Math.max(0.6, rad * 0.3)}px Figtree`; c.lineJoin = "round"; c.lineWidth = Math.max(0.12, rad * 0.07); c.strokeStyle = "rgba(16,8,40,.7)"; c.strokeText(`${Math.round(m)}`, x, y + rad * 0.62); c.fillStyle = "#fff"; c.fillText(`${Math.round(m)}`, x, y + rad * 0.62);
    }
    c.restore();
    // The time, the leaders, and the dash button.
    const hurry = v.t <= 10 && v.t > 0, glass = (x: number, y: number, w: number, h: number) => { c.fillStyle = "rgba(16,12,48,.72)"; c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill(); c.strokeStyle = "rgba(170,150,255,.35)"; c.lineWidth = 1.5; c.stroke(); };
    glass(W / 2 - 42, 8, 84, 36); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = hurry ? "#FF8AA5" : "#fff"; c.font = "800 22px Figtree"; c.fillText(`${Math.floor(v.t / 60)}:${String(v.t % 60).padStart(2, "0")}`, W / 2, 27);
    const ranks = v.b.map((b, i) => [b[2], i]).sort((a, b) => b[0] - a[0]).slice(0, 4), top = Math.max(1, ranks[0][0]);
    glass(8, 8, 116, 12 + ranks.length * 20); c.font = "700 12px Figtree";
    ranks.forEach(([m, i], k) => { const y = 24 + k * 20; c.fillStyle = ramps[net!.seats[i].gem][1]; c.globalAlpha = 0.45; c.beginPath(); c.roundRect(12, y - 8, Math.max(16, (108 * m) / top), 16, 7); c.fill(); c.globalAlpha = 1; c.drawImage(sprite(net!.seats[i].gem), 12, y - 9, 18, 18); c.fillStyle = "#fff"; c.textAlign = "left"; c.fillText(i === net!.me ? "You" : net!.seats[i].name.replace(" (computer)", ""), 32, y + 0.5, 56); c.textAlign = "right"; c.fillText(`${Math.round(m)}`, 118, y + 0.5); });
    const d = dashBtn(), ready = alive && (me?.[2] ?? 0) >= r.START + 4;
    c.globalAlpha = ready ? 1 : 0.4; c.fillStyle = "#3B1D9A"; c.beginPath(); c.arc(d.x, d.y + 4, d.r, 0, 7); c.fill(); c.fillStyle = "#7A4DF0"; c.beginPath(); c.arc(d.x, d.y, d.r, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.ellipse(d.x, d.y - d.r * 0.45, d.r * 0.66, d.r * 0.36, 0, 0, 7); c.fill(); c.fillStyle = "#fff"; c.font = "800 16px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Dash", d.x, d.y + 2); c.globalAlpha = 1;
    if (!alive && !over) { c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(0, H * 0.4, W, 60); c.fillStyle = "#fff"; c.font = "800 20px Figtree"; c.fillText("Swallowed! Back in a moment", W / 2, H * 0.4 + 30); }
    else if (t < 4 && !over) { c.fillStyle = "#DCD4FF"; c.font = "600 14px Figtree"; c.fillText("Touch and hold to steer: your blob heads for your finger", W / 2, H - 150); }
  }
  function send() {
    if (!match) return; const dx = finger ? finger.x - W / 2 : 0, dy = finger ? finger.y - H / 2 : 0, k = Math.min(1, Math.hypot(dx, dy) / 80) / (Math.hypot(dx, dy) || 1);
    match.control({ dx: dx * k, dy: dy * k, dash: dashAsk }); dashAsk = false;
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0;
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

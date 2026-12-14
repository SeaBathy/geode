// Gem Volley, together: each phone is its own court. Knock gems off the top and they drop onto a friend's phone.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import { lobby } from "../../net/lobby";
import { type Running, run } from "../../net/match";
import type { Net } from "../../net/session";
import * as r from "./rules";

export function start(api: Api): Handle {
  const kept = api.saved && Number.isInteger(api.saved.matches) ? api.saved : { matches: 0, wins: 0 };
  const lob = lobby(api, { id: "volley", title: "Gem Volley", min: 2, max: 6, fill: 3, blurb: "Bat the gems off the top of your screen and they fall onto a friend's. Let one past and you lose a heart." });
  let net: Net | null = null, match: Running<r.View> | null = null, over = false, timer = 0, frame = 0, last = 0, t = 0, hurt = 0;
  let finger: number | null = null, shown = r.CW / 2;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:none;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 600, dpr = 1, k = 30, ox = 0, oy = 0;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 2.5); canvas.width = W * dpr; canvas.height = H * dpr; k = Math.min(W / r.CW, (H - 30) / r.CH); ox = (W - r.CW * k) / 2; oy = H - r.CH * k; }
  const sx = (x: number) => ox + x * k, sy = (y: number) => oy + y * k;
  const name = (i: number) => (i === net?.me ? "You" : net!.seats[i].name.replace(" (computer)", ""));

  lob.result.then((n) => {
    net = n; kept.matches++; api.save(kept); canvas.style.display = "block"; layout();
    match = run(n, { begin: r.begin, step: r.step, bot: (s, i, dt) => r.bot(s, i, n.solo ? 0.55 : 0.8, dt), view: r.view, winner: r.winner }, {
      event(e: r.Event) {
        if (!net) return; const me = net.me;
        if (e.t === "hit" && e.who === me) { api.tone(e.gold ? "sparkle" : "pluck", e.gold ? 1.2 : 0.9 + Math.random() * 0.2, 0.6); api.buzz(8); if (e.gold) api.say("Split!", W / 2, sy(r.PADDLE_Y) - 40, 4); }
        else if (e.t === "send" && e.from === me) { api.tone("whoosh", 1.2, 0.5); api.say(`To ${name(e.to)}!`, W / 2, 70, net.seats[e.to].gem); }
        else if (e.t === "send" && e.to === me) api.tone("zap", 1.4, 0.4);
        else if (e.t === "miss" && e.who === me) { hurt = 1; api.tone("hit", 0.8, 0.8); api.buzz(40); }
        else if (e.t === "out") { api.tone(e.who === me ? "lose" : "boom", 1, 0.6); if (e.who !== me && n.solo) api.reward(4, 1, W / 2, H / 3); }
        else if (e.t === "serve" && e.who === me) api.tone("rise", 1.2, 0.3);
      },
      done(w) {
        over = true; const S = net!.seats, v = match?.view(), mine = w === net!.me; if (mine) kept.wins++; api.save(kept);
        api.sound("surge"); if (w >= 0) api.burst(W / 2, H / 2, S[w].gem, 1.6); if (mine && n.solo) api.reward(4, 4, W / 2, H / 2);
        const figures: [string, string][] = S.map((s, i) => [s.name, `${v?.c[i]?.h ?? 0} hearts left`]);
        timer = window.setTimeout(() => api.end({ won: mine && n.solo, title: w < 0 ? "Nobody's left!" : mine ? "Last court standing!" : `${S[w].name} wins`, text: `${v?.r ?? 0} returns in the match.`, figures }), 1200);
      },
    }, () => api.paused);
    wake();
  });

  const floors = new Map<string, HTMLCanvasElement>();
  function court(v: r.View, i: number, x0: number, y0: number, scale: number, full: boolean) {
    const ct = v.c[i], q = ramps[net!.seats[i].gem], X = (x: number) => x0 + x * scale, Y = (y: number) => y0 + y * scale;
    // The floor, its grid and the lit walls change only with size and colour, so they are painted once.
    const bw = Math.ceil(r.CW * scale), bh = Math.ceil(r.CH * scale), bk = `${bw} ${bh} ${ct.u ? 1 : 0} ${q[1]} ${full} ${dpr}`;
    let bg = floors.get(bk);
    if (!bg) {
      bg = document.createElement("canvas"); bg.width = Math.ceil(bw * dpr); bg.height = Math.ceil(bh * dpr); const b = bg.getContext("2d")!; b.scale(dpr, dpr);
      const g = b.createLinearGradient(0, 0, 0, bh); g.addColorStop(0, "#0E1428"); g.addColorStop(1, ct.u ? "#4A1622" : "#172446"); b.fillStyle = g; b.fillRect(0, 0, bw, bh);
      if (full) { b.strokeStyle = "rgba(120,160,255,.08)"; b.lineWidth = 1; b.beginPath(); for (let x = 1; x < r.CW; x++) { b.moveTo(x * scale, 0); b.lineTo(x * scale, bh); } for (let y = 1; y < r.CH; y++) { b.moveTo(0, y * scale); b.lineTo(bw, y * scale); } b.stroke(); }
      for (const side of [0, bw]) { const wg = b.createLinearGradient(side ? side - 12 : 12, 0, side, 0); wg.addColorStop(0, q[1] + "00"); wg.addColorStop(1, q[1] + "AA"); b.fillStyle = wg; b.fillRect(side ? side - 12 : 0, 0, 12, bh); }
      if (floors.size > 12) floors.clear(); floors.set(bk, bg);
    }
    c.drawImage(bg, x0, y0, bw, bh);
    const pg = c.createRadialGradient(X(ct.p), Y(r.PADDLE_Y), 2, X(ct.p), Y(r.PADDLE_Y), r.PADDLE_W * scale * 0.9); pg.addColorStop(0, q[1] + "55"); pg.addColorStop(1, q[1] + "00"); c.fillStyle = pg; c.fillRect(X(ct.p) - r.PADDLE_W * scale, Y(r.PADDLE_Y) - r.PADDLE_W * scale, r.PADDLE_W * scale * 2, r.PADDLE_W * scale * 2);
    // Gateways along the top, one for each other court still playing.
    const to = v.c.map((cc, j) => (cc.o || j === i ? -1 : j)).filter((j) => j >= 0);
    to.forEach((j, n) => { const w = (r.CW * scale) / to.length, qq = ramps[net!.seats[j].gem]; c.fillStyle = qq[1]; c.globalAlpha = 0.8; c.fillRect(x0 + n * w + 2, y0, w - 4, full ? 10 : 3); c.globalAlpha = 1; if (full) { c.fillStyle = "#fff"; c.font = "700 12px Figtree"; c.textAlign = "center"; c.fillText(`${name(j)} ${"♥".repeat(v.c[j].h)}`, x0 + n * w + w / 2, y0 + 24); } });
    for (const [bx, by, gold] of ct.b) {
      if (gold) { c.fillStyle = "rgba(255,215,121,.35)"; c.beginPath(); c.arc(X(bx), Y(by), r.BALL * scale * 1.7, 0, 7); c.fill(); }
      c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(X(bx) + 3, Y(by) + 5, r.BALL * scale, r.BALL * scale * 0.7, 0, 0, 7); c.fill();
      drawGem(c, gold ? 4 : 2, X(bx), Y(by), r.BALL * scale * 1.15);
    }
    // The paddle: this phone's own follows the finger straight away.
    const px = i === net!.me && finger !== null ? shown : ct.p;
    c.fillStyle = q[1]; c.beginPath(); c.roundRect(X(px - r.PADDLE_W / 2), Y(r.PADDLE_Y), r.PADDLE_W * scale, Math.max(4, 0.32 * scale), 6); c.fill();
    c.fillStyle = q[2]; c.fillRect(X(px - r.PADDLE_W / 2) + 4, Y(r.PADDLE_Y) + 2, r.PADDLE_W * scale - 8, 2);
    if (ct.o) { c.fillStyle = "rgba(0,0,0,.55)"; c.fillRect(x0, y0, r.CW * scale, r.CH * scale); }
  }
  function draw(dt: number) {
    const v = match?.view(); if (!v || !net) return; hurt = Math.max(0, hurt - dt * 2);
    if (finger !== null) shown += (finger - shown) * Math.min(1, dt * 30);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = "#070A16"; c.fillRect(0, 0, W, H);
    const mine = v.c[net.me];
    if (!mine.o) { court(v, net.me, ox, oy, k, true); }
    else {
      // Out: watch everyone's courts, small.
      const n = v.c.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), s2 = Math.min((W - 20) / (cols * r.CW + (cols - 1) * 0.5), (H - 80) / (rows * r.CH + (rows - 1) * 0.5));
      v.c.forEach((_, i) => { const cx = 10 + (i % cols) * (r.CW + 0.5) * s2, cy = 60 + Math.floor(i / cols) * (r.CH + 0.5) * s2; court(v, i, cx, cy, s2, false); c.fillStyle = "#fff"; c.font = "700 11px Figtree"; c.textAlign = "left"; c.fillText(`${name(i)} ${"♥".repeat(v.c[i].h)}`, cx + 4, cy + 14); });
      c.fillStyle = "#fff"; c.font = "800 18px Figtree"; c.textAlign = "center"; c.fillText("You're out: watch the rest", W / 2, 32);
    }
    if (!mine.o) {
      c.textAlign = "center"; c.textBaseline = "middle"; c.font = "800 26px Figtree";
      for (let h = 0; h < r.HEARTS; h++) { c.fillStyle = h < mine.h ? "#FF6B8B" : "rgba(255,255,255,.18)"; c.fillText("♥", W / 2 + (h - 1) * 30, H - 22); }
      if (t < 5) { c.fillStyle = "rgba(255,255,255,.75)"; c.font = "600 14px Figtree"; c.fillText("Slide your finger to move the paddle", W / 2, sy(r.PADDLE_Y) + 50); }
    }
    if (hurt > 0) { c.fillStyle = `rgba(255,60,90,${hurt * 0.3})`; c.fillRect(0, 0, W, H); }
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0;
    // Paused: look again now and then instead of drawing every frame.
    if (api.paused && match && !over) { frame = window.setTimeout(() => { frame = 0; wake(); }, 250) as unknown as number; return; } t += dt; if (match && finger !== null) match.control({ x: shown }); draw(dt); if (match && !over && !frame) frame = requestAnimationFrame(tick); }
  const toCourt = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return (e.clientX - b.x - ox) / k; };
  canvas.addEventListener("pointerdown", (e) => { if (!match || over) return; finger = toCourt(e); if (shown === r.CW / 2 && t < 0.5) shown = finger; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ } });
  canvas.addEventListener("pointermove", (e) => { if (finger !== null) finger = toCourt(e); });
  api.status(""); api.tools([]);

  /** Where a sensible player keeps the paddle, as a screen point. */
  function aim(): [number, number] | null {
    if (!match || !net || over) return null; const v = match.view(); if (!v) return null; const ct = v.c[net.me]; if (ct.o) return null;
    let x = r.CW / 2, soon = 1e9; for (const [bx, by] of ct.b) { const d = r.PADDLE_Y - by; if (d >= 0 && d < soon) { soon = d; x = bx; } }
    return [sx(Math.max(0.5, Math.min(r.CW - 0.5, x - 0.4))), sy(r.PADDLE_Y) + 30];
  }
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(frame); clearTimeout(timer); lob.destroy(); match?.stop(); canvas.remove(); }, resize: layout, relook: () => {},
    pilot: aim,
    demo(): Gesture | null { if (!match) return lob.demo(); const a = aim(); return a ? [[sx(shown), a[1]], a] : null; },
  };
}

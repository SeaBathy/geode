// Gem Volley, together: each phone is its own court. Knock gems off the top and they drop onto a friend's phone.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { framed } from "../../arcade/people";
import { type C, Prints, TAU, linear, radial, words } from "../../arcade/paint";
import { scenic } from "../../arcade/worlds";
import { drawGem, mix, ramps } from "../../art";
import { suitPath } from "../klondike/cards";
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
  const prints = new Prints(); let was: [number, number][][] = [];
  function layout() { prints.clear(); floors.clear(); W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 2.5); canvas.width = W * dpr; canvas.height = H * dpr; k = Math.min(W / r.CW, (H - 30) / r.CH); ox = (W - r.CW * k) / 2; oy = H - r.CH * k; }
  const floors = new Map<string, HTMLCanvasElement>();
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

  /** The court itself: a glossy floor with honeycomb lights, a centre ring, a goal mouth and lit rails. */
  function pitch(b: C, bw: number, bh: number, u: number, q: string[], gem: number, full: boolean, urgent: boolean) {
    b.fillStyle = linear(b, 0, 0, 0, bh, [0, "#2A1566"], [0.55, "#180C46"], [1, urgent ? "#5A0E30" : "#0E1C52"]); b.fillRect(0, 0, bw, bh); b.fillStyle = radial(b, bw / 2, bh * 0.48, 0, bh * 0.5, [0, q[1] + "88"], [1, q[1] + "00"]); b.fillRect(0, 0, bw, bh); const mid = bh * 0.48;
    if (full) {
      const a = u * 0.56; b.strokeStyle = "rgba(150,190,255,.13)"; b.lineWidth = 1.2; b.beginPath(); for (let row = 0; row * a * 1.5 < bh + a; row++) for (let col = 0; col * a * 1.732 < bw + a; col++) { const x = col * a * 1.732 + (row % 2) * a * 0.866, y = row * a * 1.5; for (let e = 0; e < 3; e++) { const t = Math.PI / 6 + (e * Math.PI) / 3; b.moveTo(x + Math.cos(t) * a, y + Math.sin(t) * a); b.lineTo(x + Math.cos(t + Math.PI / 3) * a, y + Math.sin(t + Math.PI / 3) * a); } } b.stroke();
      const neon = (col: string, w: number, path: () => void) => { b.lineCap = "round"; for (const [k, al] of [[4.5, "22"], [2.6, "44"], [1, "FF"]] as const) { b.strokeStyle = col + al; b.lineWidth = w * k; b.beginPath(); path(); b.stroke(); } b.strokeStyle = "rgba(255,255,255,.75)"; b.lineWidth = w * 0.32; b.beginPath(); path(); b.stroke(); };
      neon(q[2], u * 0.07, () => { b.moveTo(0, mid); b.lineTo(bw / 2 - u * 1.7, mid); b.moveTo(bw / 2 + u * 1.7, mid); b.lineTo(bw, mid); }); neon(q[2], u * 0.08, () => b.arc(bw / 2, mid, u * 1.7, 0, TAU)); b.globalAlpha = 0.75; drawGem(b, gem, bw / 2, mid, u * 1.05); b.globalAlpha = 1;
      neon("#FF5F9E", u * 0.07, () => { b.moveTo(u * 1.1, bh); b.bezierCurveTo(u * 1.1, bh - u * 4.4, bw - u * 1.1, bh - u * 4.4, bw - u * 1.1, bh); }); b.fillStyle = linear(b, 0, bh - u * 1.25, 0, bh, [0, "rgba(255,60,120,0)"], [1, "rgba(255,60,120,.5)"]); b.fillRect(0, bh - u * 1.25, bw, u * 1.25);
    }
    // Rails: brushed metal with a strip of light.
    const w = Math.max(3, u * 0.2); for (const x of [0, bw - w]) { b.fillStyle = linear(b, x, 0, x + w, 0, [0, "#DCE4FF"], [0.5, "#6E78B8"], [1, "#2A2F66"]); b.fillRect(x, 0, w, bh); b.fillStyle = q[1]; b.fillRect(x + w * 0.3, 0, w * 0.4, bh); if (full) for (let y = u; y < bh; y += u * 2) { b.fillStyle = "#FFFFFF"; b.fillRect(x + w * 0.3, y, w * 0.4, u * 0.7); } }
  }
  function gate(g: C, w: number, h: number, i: number, hearts: number, full: boolean) {
    const q = ramps[net!.seats[i].gem]; g.translate(-w / 2, -h / 2); g.beginPath(); g.moveTo(3, 0); g.lineTo(w - 3, 0); g.lineTo(w - 3, h - 14); g.quadraticCurveTo(w - 3, h - 4, w - 13, h - 4); g.lineTo(13, h - 4); g.quadraticCurveTo(3, h - 4, 3, h - 14); g.closePath(); g.fillStyle = linear(g, 0, 0, 0, h, [0, q[1]], [1, mix(q[0], "#0A0626", 0.45)]); g.fill(); g.strokeStyle = q[2]; g.lineWidth = 2.5; g.stroke(); g.fillStyle = q[3]; g.fillRect(6, h - 6, w - 12, 2.5);
    if (!full) return; if (h < 50) { g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 13px Figtree"; words(g, name(i), w / 2, h * 0.32, "#fff", "rgba(10,5,40,.7)", 3); for (let k = 0; k < r.HEARTS; k++) { suitPath(g, 1, w / 2 + (k - 1) * 13, h * 0.68, 5); g.fillStyle = k < hearts ? "#FF9DB8" : "rgba(0,0,0,.45)"; g.fill(); } return; } const side = w > 122, z = side ? h * 0.36 : h * 0.29, x = side ? 9 + z : w / 2; g.save(); g.translate(x, side ? h * 0.46 : z + 3); framed(g, i, z, q[2]); g.restore(); g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 14px Figtree"; const tx = side ? x + z + (w - x - z) / 2 - 2 : w / 2; words(g, name(i), tx, side ? h * 0.3 : h - 25, "#fff", "rgba(10,5,40,.7)", 3); for (let k = 0; k < r.HEARTS; k++) { suitPath(g, 1, tx + (k - 1) * 14, side ? h * 0.64 : h - 11, side ? 6 : 4); g.fillStyle = k < hearts ? "#FF5F86" : "rgba(0,0,0,.45)"; g.fill(); }
  }
  function court(v: r.View, i: number, x0: number, y0: number, scale: number, full: boolean, dt = 0) {
    const ct = v.c[i], seat = net!.seats[i], q = ramps[seat.gem], X = (x: number) => x0 + x * scale, Y = (y: number) => y0 + y * scale, bw = Math.ceil(r.CW * scale), bh = Math.ceil(r.CH * scale), bk = `${bw} ${bh} ${ct.u ? 1 : 0} ${q[1]} ${full}`; let bg = floors.get(bk);
    if (!bg) { bg = document.createElement("canvas"); bg.width = Math.ceil(bw * dpr); bg.height = Math.ceil(bh * dpr); const b = bg.getContext("2d")!; b.scale(dpr, dpr); pitch(b, bw, bh, scale, q, seat.gem, full, !!ct.u); if (floors.size > 12) floors.clear(); floors.set(bk, bg); }
    c.drawImage(bg, x0, y0, bw, bh);
    // Gateways along the top, one for each other court still playing.
    const to = v.c.map((cc, j) => (cc.o || j === i ? -1 : j)).filter((j) => j >= 0), gh = full ? Math.max(38, Math.min(66, scale * 1.7)) : 7;
    to.forEach((j, n) => { const w = (r.CW * scale) / to.length; prints.put(c, `gate${j} ${v.c[j].h} ${full} ${w | 0}`, x0 + (n + 0.5) * w, y0 + gh / 2, w, gh, (g) => gate(g, w, gh, j, v.c[j].h, full)); });
    if (full && dt > 0) { // A tail of light behind every ball: each one is matched to the nearest tail.
      const old = was; was = ct.b.map(([bx, by]) => { let best = -1, d = 1.4; old.forEach((o, k) => { const e = o.length ? Math.hypot(o[0][0] - bx, o[0][1] - by) : 9; if (e < d) { d = e; best = k; } }); const o = best >= 0 ? old.splice(best, 1)[0] : []; o.unshift([bx, by]); if (o.length > 9) o.pop(); return o; });
      if (!api.look.calm) was.forEach((o, k) => { const col = ct.b[k][2] ? "#FFD23F" : "#FF6FA5"; for (let e = o.length - 1; e > 0; e--) { c.globalAlpha = 0.5 * (1 - e / 9); prints.glow(c, col, X(o[e][0]), Y(o[e][1]), r.BALL * scale * 1.5); } c.globalAlpha = 1; });
    }
    for (const [bx, by, gold] of ct.b) { const R = r.BALL * scale; if (full) prints.glow(c, gold ? "#FFD23F" : "#FF6FA5", X(bx), Y(by), R * 2.4); prints.gem(c, gold ? 4 : 2, X(bx), Y(by), R * 1.2, r.BALL * k * 1.2, full ? t * 3 : 0); }
    // The bat: this phone's own follows the finger straight away.
    const px = i === net!.me && finger !== null ? shown : ct.p, pw = r.PADDLE_W * scale, ph = Math.max(5, scale * 0.42);
    prints.put(c, `bat${i} ${full}`, X(px), Y(r.PADDLE_Y) + ph / 2, pw * 1.5, ph * 6, (g) => {
      if (full) { g.save(); g.scale(1, (ph * 3) / (pw * 0.75)); g.fillStyle = radial(g, 0, 0, 0, pw * 0.75, [0, q[2] + "BB"], [0.5, q[1] + "44"], [1, q[1] + "00"]); g.fillRect(-pw, -pw, pw * 2, pw * 2); g.restore(); }
      g.fillStyle = "rgba(5,0,30,.6)"; g.beginPath(); g.roundRect(-pw / 2, -ph / 2 + ph * 0.35, pw, ph, ph / 2); g.fill(); g.fillStyle = linear(g, 0, -ph / 2, 0, ph / 2, [0, "#FFFFFF"], [0.45, "#AEB9E8"], [1, "#4A5390"]); g.beginPath(); g.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2); g.fill(); g.fillStyle = linear(g, 0, -ph / 2, 0, ph / 2, [0, q[3]], [0.5, q[1]], [1, q[0]]); g.beginPath(); g.roundRect(-pw * 0.36, -ph * 0.36, pw * 0.72, ph * 0.72, ph * 0.3); g.fill(); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(-pw * 0.33, -ph * 0.26, pw * 0.66, ph * 0.13);
    });
    if (ct.o) { c.fillStyle = "rgba(6,0,30,.6)"; c.fillRect(x0, y0, r.CW * scale, r.CH * scale); }
  }
  function draw(dt: number) {
    const v = match?.view(); if (!v || !net) return; hurt = Math.max(0, hurt - dt * 2);
    if (finger !== null) shown += (finger - shown) * Math.min(1, dt * 30);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); prints.at(dpr); if (scenic()) c.clearRect(0, 0, W, H); else { c.fillStyle = "#150A38"; c.fillRect(0, 0, W, H); }
    const mine = v.c[net.me];
    if (!mine.o) { court(v, net.me, ox, oy, k, true, dt); }
    else {
      // Out: watch everyone's courts, small.
      const n = v.c.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), s2 = Math.min((W - 20) / (cols * r.CW + (cols - 1) * 0.5), (H - 80) / (rows * r.CH + (rows - 1) * 0.5));
      v.c.forEach((_, i) => { const cx = 10 + (i % cols) * (r.CW + 0.5) * s2, cy = 60 + Math.floor(i / cols) * (r.CH + 0.5) * s2; court(v, i, cx, cy, s2, false); c.font = "700 14px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; words(c, `${name(i)} ${"♥".repeat(v.c[i].h)}`, cx + (r.CW * s2) / 2, cy + 22, "#fff", "rgba(10,0,40,.8)", 4); });
      c.font = "800 20px Figtree"; c.textAlign = "center"; words(c, "You're out: watch the rest", W / 2, 32, "#fff", "rgba(10,0,40,.8)", 5);
    }
    if (!mine.o) {
      c.textAlign = "center"; c.textBaseline = "middle"; c.font = "800 26px Figtree";
      const z = Math.min(1, k / 28); for (let h = 0; h < r.HEARTS; h++) prints.put(c, `heart${h < mine.h}`, W / 2 + (h - 1) * 34 * z, H - 21 * z, 34, 34, (g) => { suitPath(g, 1, 0, 1, 13); g.fillStyle = "rgba(10,0,40,.7)"; g.fill(); suitPath(g, 1, 0, 0, 11.5); g.fillStyle = h < mine.h ? linear(g, 0, -11, 0, 11, [0, "#FF9DB8"], [0.5, "#FF3F70"], [1, "#B8123F"]) : "#3A2B66"; g.fill(); if (h < mine.h) { g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(-5, -5.5, 3, 2, -0.6, 0, 7); g.fill(); } }, 0, z);
      if (t < 5) { c.font = "700 16px Figtree"; words(c, "Slide your finger to move the paddle", W / 2, sy(r.PADDLE_Y) - 54, "#fff", "rgba(10,0,40,.8)", 4); }
    }
    if (hurt > 0) { c.fillStyle = `rgba(255,60,90,${hurt * 0.3})`; c.fillRect(0, 0, W, H); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0;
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

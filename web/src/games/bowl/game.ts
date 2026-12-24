// Crystal Bowl: swipe up from the ball to roll it. Where you start sets the line, a longer swipe rolls faster, and a curved swipe hooks.
import { evenly, frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { type C, Prints, linear, words } from "../../arcade/paint";
import { drawGem, ramps } from "../../art";
import { sfx } from "../../arcade/sfx";
import * as r from "./rules";
import { BowlScene } from "./scene";

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let roll: r.Roll | null = null, over = false, timer = 0, frame = 0, last = 0, acc = 0, settle = 0, trail: [number, number][] = [], swipe: [number, number][] = [], flashText = "", flashT = 0, ready = true;
  let ballX = 0, settleFall = 0;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  // The lane in real 3D where the phone can draw it; this canvas then only carries the score card and the swipe.
  const sc = BowlScene.make(api.host, canvas); let frameDt = 0;
  let W = 360, H = 640, dpr = 1, top = 90, bottom = 560, near = 200, far = 110;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; top = 112; bottom = H - 40; near = Math.min(W * 0.62, 300); far = near * 0.48; sc?.resize(W, H); wake(); }
  /** Lane to screen: depth 0 at the far end behind the pins, 1 at the foul line. */
  function proj(x: number, y: number): [number, number, number] {
    const d = Math.max(0, Math.min(1.02, (y + 1.3) / (r.LANE + 1.3))), k = far + (near - far) * d;
    return [W / 2 + x * k, top + (bottom - top) * Math.pow(d, 1.25), k];
  }
  const toLaneX = (sx: number, sy = bottom - 20) => (sc ? sc.laneX(sx, sy) : (sx - W / 2) / near);
  const prints = new Prints();
  /** The score screen: ten lit boxes in a steel frame, and the total under them. */
  function board() {
    const t = r.totals(s), cell = Math.min(H < 340 ? 30 : 46, (W - 20) / 10), x0 = W / 2 - cell * 5, now = s.frames.length - 1; prints.at(dpr);
    prints.put(c, `frame${cell.toFixed(1)}`, W / 2, 39, cell * 10 + 22, 90, (g: C) => { const w = cell * 10 + 12; g.fillStyle = "rgba(6,0,28,.6)"; g.beginPath(); g.roundRect(-w / 2, -30, w, 66, 10); g.fill(); g.fillStyle = linear(g, 0, -34, 0, 30, [0, "#F4EAFF"], [0.4, "#9A7CE0"], [1, "#46308C"]); g.beginPath(); g.roundRect(-w / 2, -34, w, 64, 10); g.fill(); g.fillStyle = "#0E0430"; g.beginPath(); g.roundRect(-w / 2 + 4, -30, w - 8, 56, 7); g.fill(); g.textAlign = "center"; g.textBaseline = "middle"; for (let k = 0; k < 10; k++) { const x = (k - 5) * cell; g.fillStyle = linear(g, 0, -28, 0, 24, [0, "#3A2090"], [1, "#22105E"]); g.beginPath(); g.roundRect(x + 1.5, -27, cell - 3, 50, 5); g.fill(); g.fillStyle = "rgba(125,243,255,.2)"; g.fillRect(x + 4, 0, cell - 8, 1.2); } });
    c.textAlign = "center"; c.textBaseline = "middle"; const z = Math.min(14, cell * 0.42);
    for (let k = 0; k < 10; k++) { const x = x0 + (k + 0.5) * cell, f = s.frames[k] ?? [], on = k === now && !over; if (on) prints.put(c, "now", x, 37, cell + 4, 58, (g: C) => { g.fillStyle = "rgba(255,205,70,.28)"; g.strokeStyle = "#FFD23F"; g.lineWidth = 2.2; g.beginPath(); g.roundRect(-cell / 2 + 1.5, -25, cell - 3, 50, 5); g.fill(); g.stroke(); }); c.font = `700 ${z}px Figtree`; c.fillStyle = "#7DF3FF"; c.fillText(f.map((n, i) => r.mark(n, f, i)).join(" "), x, 25, cell - 5); c.fillStyle = "#fff"; c.font = `700 ${z + 1}px Figtree`; c.fillText(t[k] !== null && t[k] !== undefined ? `${t[k]}` : "", x, 50, cell - 4); }
  }
  function pin(x: number, y: number, k: number, down: boolean) {
    if (down) return;
    const sz = k * r.PIN * 1.25;
    c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.ellipse(x + sz * 0.3, y + sz * 0.2, sz, sz * 0.5, 0, 0, 7); c.fill();
    c.fillStyle = "#F4F1EA"; c.beginPath(); c.ellipse(x, y - sz * 1.4, sz * 0.8, sz * 1.8, 0, 0, 7); c.fill();
    c.fillStyle = ramps[2][1]; c.fillRect(x - sz * 0.75, y - sz * 2.2, sz * 1.5, sz * 0.35);
    drawGem(c, 0, x, y - sz * 3.1, sz * 0.7);
  }
  /** The lane, gutters and arrows never move, so they are drawn once. */
  let laneCanvas: HTMLCanvasElement | null = null, laneKey = "";
  function laneImage() {
    const S = api.look.scheme, key = `${W} ${H} ${dpr} ${S.light}`; if (laneCanvas && key === laneKey) return laneCanvas; laneKey = key;
    laneCanvas ??= document.createElement("canvas"); laneCanvas.width = W * dpr; laneCanvas.height = H * dpr; const g = laneCanvas.getContext("2d")!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const corners = (x: number) => [proj(x, -1.3), proj(x, r.LANE + 0.05)];
    const [[gl0x, gl0y], [gl1x, gl1y]] = corners(-r.GUTTER - 0.1), [[gr0x], [gr1x]] = corners(r.GUTTER + 0.1);
    g.fillStyle = "#2B2F3A"; g.beginPath(); g.moveTo(gl0x, gl0y); g.lineTo(gr0x, gl0y); g.lineTo(gr1x, gl1y); g.lineTo(gl1x, gl1y); g.fill();
    const [[l0x], [l1x]] = corners(-r.GUTTER), [[r0x], [r1x]] = corners(r.GUTTER);
    const wood = g.createLinearGradient(0, gl0y, 0, gl1y); wood.addColorStop(0, S.light ? "#D9B07A" : "#B98E5A"); wood.addColorStop(1, S.light ? "#F0CF9A" : "#D8AE74");
    g.fillStyle = wood; g.beginPath(); g.moveTo(l0x, gl0y); g.lineTo(r0x, gl0y); g.lineTo(r1x, gl1y); g.lineTo(l1x, gl1y); g.fill();
    g.strokeStyle = "rgba(120,80,40,.18)"; g.lineWidth = 1; for (let b = -0.45; b <= 0.46; b += 0.05) { const [ax, ay] = proj(b, -1.3), [bx, by] = proj(b, r.LANE); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
    for (let k = -2; k <= 2; k++) { const [x, y, kk] = proj(k * 0.1, 3.6); g.fillStyle = ramps[4][1]; g.beginPath(); g.moveTo(x, y - kk * 0.05); g.lineTo(x - kk * 0.02, y + kk * 0.03); g.lineTo(x + kk * 0.02, y + kk * 0.03); g.fill(); }
    return laneCanvas;
  }
  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    if (sc) {
      const pins3 = roll ? roll.pins : r.SPOTS.map(([x, y], i) => ({ x, y, vx: 0, vy: 0, down: !s.standing[i], gone: !s.standing[i] })), b3 = roll ? roll.ball : { x: ballX, y: r.LANE - 0.15, gone: false };
      sc.draw(pins3, b3, roll && !roll.ball.gone ? Math.max(0, Math.min(1, (r.LANE - roll.ball.y) / r.LANE)) * 0.8 : roll ? 0.8 : 0, frameDt, !roll);
    } else {
    c.drawImage(laneImage(), 0, 0, W, H);
    // Pins, far ones first.
    const pins = roll ? roll.pins : r.SPOTS.map(([x, y], i) => ({ x, y, down: !s.standing[i], gone: !s.standing[i] }));
    pins.map((p, i) => [p, i] as const).sort((a, b) => a[0].y - b[0].y).forEach(([p]) => { if (p.gone && p.down && !roll) return; const [x, y, k] = proj(p.x, p.y); if (p.down) { c.globalAlpha = 0.6; c.fillStyle = "#F4F1EA"; c.beginPath(); c.ellipse(x, y, k * r.PIN * 2.2, k * r.PIN * 0.7, (p.x * 7) % 3, 0, 7); c.fill(); c.globalAlpha = 1; } else pin(x, y, k, false); });
    // The ball and its path.
    c.strokeStyle = "rgba(255,255,255,.25)"; c.lineWidth = 2; c.beginPath(); trail.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
    const b = roll ? roll.ball : { x: ballX, y: r.LANE - 0.15, gone: false };
    if (!b.gone) { const [x, y, k] = proj(b.x, b.y), R = k * r.BALL; const gr = c.createRadialGradient(x - R * 0.3, y - R * 0.4, R * 0.1, x, y, R); gr.addColorStop(0, "#9FD8FF"); gr.addColorStop(0.5, ramps[0][1]); gr.addColorStop(1, ramps[0][0]); c.fillStyle = gr; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); }
    }
    if (swipe.length > 1) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.beginPath(); swipe.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
    board();
    if (flashT > 0) { c.globalAlpha = Math.min(1, flashT * 2); c.font = "800 44px Figtree"; c.fillStyle = flashText === "Strike!" ? "#FFD779" : "#fff"; c.lineJoin = "round"; c.strokeStyle = "rgba(20,0,60,.9)"; c.lineWidth = 9; c.strokeText(flashText, W / 2, H * 0.3); c.fillText(flashText, W / 2, H * 0.3); c.globalAlpha = 1; }
    const cell = Math.min(H < 340 ? 30 : 46, (W - 20) / 10), tx = W / 2 + cell * 5 - 28; prints.put(c, "total", tx, 85, 68, 34, (g: C) => { g.fillStyle = "#9A7CE0"; g.beginPath(); g.roundRect(-31, -16, 62, 32, 9); g.fill(); g.fillStyle = "#0E0430"; g.beginPath(); g.roundRect(-28, -13, 56, 26, 7); g.fill(); }); c.font = "700 19px Figtree"; c.fillStyle = "#FFE27A"; c.fillText(`${r.total(s)}`, tx, 86, 50);
    if (ready && !roll && !over) { c.font = "700 14px Figtree"; words(c, "Swipe up from the ball.", W / 2, H - 38, "#fff", "rgba(12,0,44,.9)", 5); words(c, "Curve the swipe to hook it.", W / 2, H - 18, "#fff", "rgba(12,0,44,.9)", 5); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; flashT = Math.max(0, flashT - dt); frameDt = dt;
    if (roll && !api.paused) {
      acc += evenly(dt, 1 / 120); let moving = true; const hitsBefore = roll.pins.filter((p) => p.down).length;
      while (acc > 1 / 120 - 1e-6 && moving) { moving = r.step(roll, 1 / 120); acc -= 1 / 120; }
      const hits = roll.pins.filter((p) => p.down).length - hitsBefore;
      if (hits > 0) { sfx.crate(hits > 2); if (hits > 3) api.tone("thud", 1.2, 0.5); api.buzz(4 * hits); }
      if (!roll.ball.gone) { const [x, y] = proj(roll.ball.x, roll.ball.y); trail.push([x, y]); if (trail.length > 40) trail.shift(); }
      if (!moving) { settle += dt; if (settle > 0.6) done(); }
    }
    draw();
    // Paused mid-roll: look again now and then rather than drawing the same picture every frame.
    if (api.paused && roll) { if (!frame) frame = window.setTimeout(() => { frame = 0; wake(); }, 250) as unknown as number; return; }
    if ((roll || flashT > 0 || (sc && settleFall > 0)) && !frame) frame = requestAnimationFrame(tick);
    settleFall = Math.max(0, settleFall - dt);
  }
  function done() {
    const R = roll!; roll = null; settle = 0; trail = []; settleFall = 0.4;
    const f0 = s.frames.length, first = s.frames[f0 - 1].length === 0 || (f0 === 10 && s.standing.every(Boolean)), n = r.finish(s, R);
    if (R.gutter && !n) { flashText = "Gutter"; api.tone("lose", 1.5, 0.35); }
    else if (n === 10 && first) { flashText = "Strike!"; api.sound("surge"); api.chime(10); api.burst(W / 2, H * 0.3, 4, 1.4); api.reward(4, 1, W / 2, H * 0.3); }
    else if (!first && !s.standing.some(Boolean) || (f0 < 10 && s.frames.length > f0 && s.frames[f0 - 1].length === 2 && s.frames[f0 - 1][0] + s.frames[f0 - 1][1] === 10)) { flashText = "Spare!"; api.tone("sparkle", 1.2, 0.6); api.chime(7); api.burst(W / 2, H * 0.3, 2, 1); }
    else { flashText = `${n}`; api.tone("pluck", 0.8 + n * 0.05, 0.4); }
    flashT = 1.1; api.score(r.total(s)); api.save(s); ballX = 0;
    if (r.over(s)) { over = true; const t = r.total(s); timer = window.setTimeout(() => api.end({ won: false, title: `${t} points`, figures: [["Strikes", `${s.frames.flat().filter((x) => x === 10).length}`], ["Score", `${t}`]] }), 1300); }
    wake();
  }
  const point = (e: PointerEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  canvas.addEventListener("pointerdown", (e) => { if (over || roll || api.paused) return; ready = false; swipe = [point(e)]; ballX = Math.max(-0.42, Math.min(0.42, toLaneX(swipe[0][0], swipe[0][1]))); canvas.setPointerCapture?.(e.pointerId); wake(); });
  canvas.addEventListener("pointermove", (e) => { if (!swipe.length) return; swipe.push(point(e)); ballX = Math.max(-0.42, Math.min(0.42, toLaneX(swipe[0][0], swipe[0][1]))); wake(); });
  canvas.addEventListener("pointerup", () => {
    if (!swipe.length) return; const pts = swipe; swipe = [];
    const [x0, y0] = pts[0], [x1, y1] = pts[pts.length - 1], len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 40 || y1 > y0 - 25) { api.notice("Swipe up toward the pins."); wake(); return; }
    // The first and last thirds of the swipe give the hook.
    const third = Math.max(1, Math.floor(pts.length / 3)), a1 = Math.atan2(pts[third][0] - x0, y0 - pts[third][1]), a2 = Math.atan2(x1 - pts[pts.length - 1 - third][0], pts[pts.length - 1 - third][1] - y1);
    const angle = Math.max(-0.12, Math.min(0.12, Math.atan2(x1 - x0, y0 - y1) * 0.18)), speed = Math.max(4.5, Math.min(9.5, 4 + len / 40)), spin = Math.max(-0.8, Math.min(0.8, (a2 - a1) * 1.2));
    roll = r.launch(s, ballX, angle, speed, spin); api.notice(""); api.tone("whoosh", 0.6, 0.5);  wake();
  });
  layout(); api.score(r.total(s));

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(frame); clearTimeout(timer); sc?.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || roll || flashT > 0.2) return null;
      const [x, a] = r.aim(s), [sx, sy] = sc ? sc.screen(x, r.LANE - 0.15) : [W / 2 + x * near, bottom - 20], dx = Math.tan(a / 0.18) * 160;
      return [[sx, sy], [sx + dx * 0.33, sy - 55], [sx + dx * 0.66, sy - 110], [sx + dx, sy - 165]];
    },
  };
}

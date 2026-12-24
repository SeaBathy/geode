// Darts: touch to aim (the aim sits above your finger), let go to throw. Reach the target score with nine darts.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { ramps } from "../../art";
import { sfx } from "../../arcade/sfx";
import * as r from "./rules";
import { DartScene } from "./scene";

export function start(api: Api): Handle {
  const L = r.plan(api.daily ? 25 : api.level), wob = Math.floor(api.random() * 1e6);
  let s: r.State & { extra?: number } = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  let extra = Number.isInteger(s.extra) ? s.extra! : 0, over = false, frame = 0, last = 0, timer = 0, t = 0;
  let aim: { x: number; y: number; t0: number } | null = null, flying: { from: [number, number]; to: r.Dart; k: number } | null = null, ring = 0, ready = true;
  const limit = () => r.DARTS + extra, left = () => limit() - s.darts.length;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  // The board and darts in real 3D where the phone can draw them; this canvas then carries the aim and the scores.
  const sc = DartScene.make(api.host, canvas);
  let W = 360, H = 600, dpr = 1, R = 150, cx = 180, cy = 260, lift = 70;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; R = Math.min(W * 0.4, H * 0.34); cx = W / 2; cy = Math.max(R + 70, H * 0.42); lift = Math.min(80, R * 0.45); sc?.resize(W, H, cx, cy, R, !!api.look.scheme.light); wake(); }
  const toBoard = (x: number, y: number): [number, number] => [(x - cx) / R, (y - cy) / R], toScreen = (x: number, y: number): [number, number] => [cx + x * R, cy + y * R];
  /** Where the dart would land right now, in board units. */
  function aimNow(): [number, number] { if (!aim) return [0, 0]; const [bx, by] = toBoard(aim.x, aim.y - lift), [dx, dy] = r.wobble(t, t - aim.t0, L.sway, wob); return [bx + dx, by + dy]; }
  function board() {
    const light = api.look.scheme.light;
    c.fillStyle = "#14161C"; c.beginPath(); c.arc(cx, cy, R * 1.18, 0, 7); c.fill();
    for (let i = 0; i < 20; i++) {
      const a0 = ((i * 18 - 9 - 90) * Math.PI) / 180, a1 = a0 + Math.PI / 10, dark = i % 2 === 0;
      const ringFill = (r0: number, r1: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(cx, cy, r1 * R, a0, a1); c.arc(cx, cy, r0 * R, a1, a0, true); c.closePath(); c.fill(); };
      ringFill(0.094, 1, dark ? "#1E2128" : "#EDE3C8");
      ringFill(0.582, 0.629, dark ? ramps[2][1] : ramps[1][1]); ringFill(0.953, 1, dark ? ramps[2][1] : ramps[1][1]);
      // Numbers round the edge.
      const am = (a0 + a1) / 2; c.fillStyle = "#fff"; c.font = `700 ${R * 0.1}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${r.ORDER[i]}`, cx + Math.cos(am) * R * 1.09, cy + Math.sin(am) * R * 1.09);
    }
    c.fillStyle = ramps[1][1]; c.beginPath(); c.arc(cx, cy, R * 0.094, 0, 7); c.fill(); c.fillStyle = ramps[2][1]; c.beginPath(); c.arc(cx, cy, R * 0.037, 0, 7); c.fill();
    c.strokeStyle = "rgba(200,200,200,.35)"; c.lineWidth = 1; for (const q of [0.094, 0.582, 0.629, 0.953, 1]) { c.beginPath(); c.arc(cx, cy, q * R, 0, 7); c.stroke(); }
    void light;
  }
  function dart(x: number, y: number, k = 1) { c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(3, 4, 4, 2, 0, 0, 7); c.fill(); c.strokeStyle = "#C9CED8"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(10, 14); c.stroke(); c.fillStyle = ramps[4][1]; c.beginPath(); c.moveTo(9, 12); c.lineTo(17, 15); c.lineTo(12, 21); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, 2, 0, 7); c.fill(); c.restore(); }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    if (!sc) board();
    // Darts in this round of three.
    const round = Math.floor((s.darts.length - (flying ? 1 : 0)) / 3) * 3;
    if (sc) sc.set(s.darts.slice(round).filter((d) => !(flying && d === flying.to)).map((d, i) => ({ x: d.x, y: d.y, n: round + i })), flying);
    else s.darts.slice(round).forEach((d) => { if (flying && d === flying.to) return; const [x, y] = toScreen(d.x, d.y); dart(x, y); });
    if (flying && !sc) { const k = flying.k, [tx, ty] = toScreen(flying.to.x, flying.to.y), x = flying.from[0] + (tx - flying.from[0]) * k, y = flying.from[1] + (ty - flying.from[1]) * k - Math.sin(k * Math.PI) * 40; dart(x, y, 1.8 - k * 0.8); }
    if (ring > 0 && s.darts.length) { const d = s.darts[s.darts.length - 1], [x, y] = toScreen(d.x, d.y); c.strokeStyle = `rgba(255,226,122,${ring})`; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 6 + (1 - ring) * 30, 0, 7); c.stroke(); }
    if (aim) { const [ax, ay] = aimNow(), [x, y] = toScreen(ax, ay); c.strokeStyle = "#FFE27A"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 9, 0, 7); c.moveTo(x - 15, y); c.lineTo(x - 4, y); c.moveTo(x + 4, y); c.lineTo(x + 15, y); c.moveTo(x, y - 15); c.lineTo(x, y - 4); c.moveTo(x, y + 4); c.lineTo(x, y + 15); c.stroke(); }
    // Score so far against the target.
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "700 22px Figtree"; c.fillText(`${s.total} / ${L.target}`, W / 2, 22);
    const bar = Math.min(1, s.total / L.target); c.fillStyle = S.panel; c.beginPath(); c.roundRect(W * 0.2, 40, W * 0.6, 8, 4); c.fill(); c.fillStyle = bar >= 1 ? "#4FD8A8" : "#FFC24A"; c.beginPath(); c.roundRect(W * 0.2, 40, Math.max(8, W * 0.6 * bar), 8, 4); c.fill();
    for (let i = 0; i < limit(); i++) { c.fillStyle = i < s.darts.length ? S.panel : ramps[4][1]; c.beginPath(); c.roundRect(W / 2 - (limit() * 12) / 2 + i * 12, cy + R * 1.18 + 16, 7, 18, 3); c.fill(); }
    if (ready && !over && !aim) { c.font = "600 14px Figtree"; c.fillStyle = S.soft; c.fillText("Touch and hold to aim, let go to throw", W / 2, Math.min(H - 14, cy + R * 1.18 + 52)); c.fillText("The aim steadies for a moment, then tires", W / 2, Math.min(H - 14, cy + R * 1.18 + 72)); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; t += dt; ring = Math.max(0, ring - dt * 2);
    if (flying) { flying.k = Math.min(1, flying.k + dt * 4); if (flying.k >= 1) landed(); }
    draw(); if ((aim || flying || ring > 0) && !frame) frame = requestAnimationFrame(tick);
  }
  function landed() {
    const d = flying!.to; flying = null; ring = 1; const [x, y] = toScreen(d.x, d.y), { label } = r.score(d.x, d.y);
    sfx.crate(false);
    if (!d.points) { api.tone("thud", 0.7, 0.5); api.say("Miss", x, y - 24, 5); }
    else {
      const big = d.points >= 40; api.tone(big ? "sparkle" : "thud", big ? 1 + d.points / 120 : 1.4, 0.6); api.buzz(big ? 16 : 6);
      api.say(label === `${d.points}` ? `${d.points}` : `${label}  ${d.points}`, x, y - 24, big ? 4 : 1);
      if (big) { api.burst(x, y, d.points === 50 ? 2 : 4, 0.6); api.chime(Math.min(12, 4 + d.points / 15)); }
      if (d.points === 50 || d.points === 60) api.reward(4, 1, x, y);
    }
    api.save({ ...s, extra }); bar();
    if (s.total >= L.target) {
      over = true; api.sound("surge"); api.burst(cx, cy, 4, 1.6); api.reward(4, 2 + Math.floor(left() / 2), cx, cy);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Score", `${s.total}`], ["Darts left", `${left()}`]], perfect: left() >= 3 }), 1100);
    } else if (!left()) {
      over = true; api.tone("lose");
      timer = window.setTimeout(() => api.end({ won: false, title: `${L.target - s.total} short`, figures: [["Score", `${s.total}`], ["Target", `${L.target}`]], more: { label: "Three more darts", act: () => { extra += 3; over = false; ready = true; api.save({ ...s, extra }); bar(); wake(); } } }), 900);
    } else if (s.darts.length % 3 === 0) api.tone("whoosh", 0.8, 0.3);
  }
  function bar() { api.status(`${left()} dart${left() === 1 ? "" : "s"} left`); api.tools([]); }
  const point = (e: PointerEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  canvas.addEventListener("pointerdown", (e) => { if (over || flying || api.paused || !left()) return; const [x, y] = point(e); aim = { x, y, t0: t }; ready = false; canvas.setPointerCapture?.(e.pointerId); api.tone("click", 1.2, 0.3); wake(); });
  canvas.addEventListener("pointermove", (e) => { if (!aim) return; const [x, y] = point(e); aim.x = x; aim.y = y; });
  canvas.addEventListener("pointerup", () => {
    if (!aim) return; const [x, y] = aimNow(); aim = null;
    const d = r.throwAt(s, x, y); flying = { from: [W / 2 + 40, H + 30], to: d, k: 0 }; api.tone("whoosh", 1.4, 0.4); wake();
  });
  canvas.addEventListener("pointercancel", () => { aim = null; wake(); });
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); sc?.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || flying || aim) return null;
      // Treble 20 while there's a lot to make up, the bull for the last few points.
      const need = L.target - s.total, [bx, by] = need <= 50 && need > 25 ? [0, 0] : r.T20, [x, y] = toScreen(bx, by);
      return [[x, y + lift], [x, y + lift]];
    },
  };
}

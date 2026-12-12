// Echo: watch the gems light up and sing, then tap them back in the same order. Rules are in rules.ts.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem } from "../../art";
import * as r from "./rules";

const GEMS = [2, 1, 4, 0, 5, 3], NOTES = [0, 2, 4, 7, 9, 12];

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  /** show: playing the sequence; input: your turn; wait: a pause between. */
  let phase: "ready" | "show" | "input" | "wait" | "over" = "ready", at = 0, clock = 0, lit = -1, litT = 0, frame = 0, last = 0, timer = 0, glow = 0, wrongPad = -1;
  const pads = () => r.padsFor(s.seq.length);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 600, dpr = 1, R = 120, cx = 180, cy = 300, pr = 40;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; R = Math.min(W, H * 0.8) * 0.32; cx = W / 2; cy = H * 0.52; pr = R * 0.42; wake(); }
  const padAt = (i: number): [number, number] => { const a = -Math.PI / 2 + (i / pads()) * Math.PI * 2; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; };
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.textAlign = "center"; c.textBaseline = "middle";
    for (let i = 0; i < pads(); i++) {
      const [x, y] = padAt(i), on = i === lit && litT > 0, k = on ? 1.12 : 1;
      if (on) { const g = c.createRadialGradient(x, y, pr * 0.2, x, y, pr * 1.6); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, pr * 1.6, 0, 7); c.fill(); }
      c.globalAlpha = on ? 1 : phase === "input" ? 0.8 : 0.5;
      drawGem(c, GEMS[i], x, y, pr * k);
      c.globalAlpha = 1;
      if (i === wrongPad) { c.strokeStyle = "#FF6B7F"; c.lineWidth = 4; c.beginPath(); c.arc(x, y, pr * 1.15, 0, 7); c.stroke(); }
    }
    // The middle: how long the tune is, and whose turn.
    c.fillStyle = glow > 0 ? `rgba(255,215,121,${0.25 + glow * 0.4})` : S.panel; c.beginPath(); c.arc(cx, cy, R * 0.42, 0, 7); c.fill();
    c.fillStyle = S.text; c.font = `800 ${R * 0.3}px Figtree`; c.fillText(`${s.seq.length}`, cx, cy - R * 0.06);
    c.font = `600 ${R * 0.1}px Figtree`; c.fillStyle = S.soft;
    c.fillText(phase === "show" ? "Watch…" : phase === "input" ? (r.backwards(s.seq.length) ? "Backwards!" : "Your turn") : phase === "ready" ? "Tap to start" : "", cx, cy + R * 0.18);
    if (phase === "input") { const done = at, all = s.seq.length; for (let k = 0; k < all; k++) { c.fillStyle = k < done ? "#4FD8A8" : S.line; c.beginPath(); c.arc(cx - (all - 1) * 5 + k * 10, cy + R * 0.3, 3, 0, 7); c.fill(); } }
    c.font = "600 14px Figtree"; c.fillStyle = S.soft; c.fillText(`Best ${s.best}`, W / 2, 18);
    if (r.backwards(s.seq.length) && phase !== "over") { c.font = "700 15px Figtree"; c.fillStyle = "#FFD779"; c.fillText("This round goes backwards", W / 2, cy + R + pr + 30); }
  }
  function flash(i: number, secs: number) { lit = i; litT = secs; api.note(NOTES[i], Math.round(secs * 900), 0.7); }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0; litT = Math.max(0, litT - dt); glow = Math.max(0, glow - dt * 1.5);
    if (api.paused) { draw(); return; }
    if (phase === "show" || phase === "wait") {
      clock -= dt;
      if (clock <= 0) {
        if (phase === "wait") { phase = "show"; at = 0; clock = 0; }
        else if (at < s.seq.length) { const b = r.beat(s.seq.length); flash(s.seq[at], b * 0.75); at++; clock = b; }
        else { phase = "input"; at = 0; bar(); }
      }
    }
    draw(); if ((phase === "show" || phase === "wait" || litT > 0 || glow > 0) && !frame) frame = requestAnimationFrame(tick);
  }
  function round() { phase = "wait"; clock = 0.7; at = 0; wrongPad = -1; wake(); }
  function tap(i: number) {
    if (phase !== "input") return;
    const want = r.expected(s)[at];
    if (i !== want) {
      phase = "over"; wrongPad = i; lit = want; litT = 1.2; api.tone("lose", 1, 0.6); api.buzz(30); bar(); wake();
      timer = window.setTimeout(() => api.end({ won: false, title: `${s.seq.length - 1} remembered`, figures: [["Longest", `${Math.max(s.best, s.seq.length - 1)}`]], more: { label: "Watch it again", act: () => { round(); bar(); } } }), 1300);
      return;
    }
    flash(i, 0.25); api.buzz(4); at++; wake();
    if (at === s.seq.length) {
      const len = s.seq.length; s.best = Math.max(s.best, len); api.score(s.best); glow = 1;
      api.chime(Math.min(12, 2 + Math.floor(len / 2))); if (len % 5 === 0) { api.reward(4, 1 + Math.floor(len / 10), cx, cy); api.say(`${len}!`, cx, cy - R * 0.6, 4); api.sound("surge"); }
      if (r.padsFor(len + 1) > r.padsFor(len)) api.say("A new gem joins", cx, cy + R * 0.7, GEMS[r.padsFor(len + 1) - 1]);
      r.grow(s); api.save(s); round(); bar();
    }
  }
  function bar() { api.status(""); api.tools([]); }
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused || phase === "over") return;
    if (phase === "ready") { round(); bar(); return; }
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    for (let i = 0; i < pads(); i++) { const [px, py] = padAt(i); if (Math.hypot(x - px, y - py) < pr * 1.15) { tap(i); return; } }
  });
  layout(); bar(); api.score(s.best);

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (phase === "ready") return [[cx, cy]];
      if (phase !== "input" || litT > 0.05) return null;
      return [padAt(r.expected(s)[at])];
    },
  };
}

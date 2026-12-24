// Echo: watch the gems light up and sing, then tap them back in the same order. Rules are in rules.ts.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { scenic } from "../../arcade/worlds";
import { Prints, TAU, grit, linear, radial, shape, words } from "../../arcade/paint";
import * as r from "./rules";

const GEMS = [2, 1, 4, 0, 5, 3], NOTES = [0, 2, 4, 7, 9, 12];

export function start(api: Api): Handle {
  let s: r.State = r.ok(api.saved) ? api.saved : r.begin(Math.floor(api.random() * 2 ** 31));
  /** show: playing the sequence; input: your turn; wait: a pause between. */
  let phase: "ready" | "show" | "input" | "wait" | "over" = "ready", at = 0, clock = 0, lit = -1, litT = 0, frame = 0, last = 0, timer = 0, glow = 0, wrongPad = -1;
  const pads = () => r.padsFor(s.seq.length);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 600, dpr = 1, R = 120, cx = 180, cy = 300, pr = 40, base: HTMLCanvasElement | null = null, baseKey = "";
  const prints = new Prints(); let sparks: { x: number; y: number; vx: number; vy: number; t: number; g: number }[] = [];
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; base = null; prints.clear(); R = Math.min(W * 0.335, (H - 74) * 0.335, 250); cx = W / 2; cy = (H - R * 0.1) / 2 + 12; pr = R * 0.41; wake(); }
  const padAt = (i: number): [number, number] => { const a = -Math.PI / 2 + (i / pads()) * Math.PI * 2; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; };
  /** A round stone altar with a carved ring, a cut socket for every gem and gold veins running to the middle. */
  function altar() {
    const n = pads(), key = `${W} ${H} ${n}`; if (base && key === baseKey) return base; baseKey = key; base = document.createElement("canvas"); base.width = W * dpr; base.height = H * dpr; const g = base.getContext("2d")!; g.scale(dpr, dpr);
    if (!scenic()) { g.fillStyle = linear(g, 0, 0, 0, H, [0, "#1B2A5C"], [1, "#0A1130"]); g.fillRect(0, 0, W, H); } g.translate(cx, cy); const O = R * 1.475;
    g.fillStyle = radial(g, 0, O * 0.35, O * 0.6, O * 1.35, [0, "rgba(0,0,12,.75)"], [1, "rgba(0,0,12,0)"]); g.fillRect(-W, -H, W * 2, H * 2); g.fillStyle = "#20264A"; g.beginPath(); g.arc(0, O * 0.07, O, 0, TAU); g.fill();
    // Two rings of cut blocks.
    for (const [r0, r1, k, a0, tone] of [[O, O * 0.87, 26, 0, "#8D97C4"], [O * 0.86, R * 0.55, 14, 0.2, "#626C9C"]] as const) for (let i = 0; i < k; i++) { const a = (i / k) * TAU + a0, b = ((i + 0.93) / k) * TAU + a0, v = -Math.cos((a + b) / 2) * 0.3 - Math.sin((a + b) / 2) * 0.4 + ((i * 7) % 5) * 0.03 - 0.06; g.beginPath(); g.arc(0, 0, r0, a, b); g.arc(0, 0, r1, b, a, true); g.closePath(); g.fillStyle = v > 0 ? mix(tone, "#ffffff", v * 0.7) : mix(tone, "#0A0F30", -v * 0.9); g.fill(); }
    g.save(); g.beginPath(); g.arc(0, 0, O, 0, TAU); g.clip(); grit(g, -O, -O, O * 2, O * 2, 1.7, 4, 0.12, 2600); g.restore(); g.strokeStyle = "rgba(230,238,255,.6)"; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, O - 1, Math.PI * 0.95, Math.PI * 1.8); g.stroke();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / n) * TAU, x = Math.cos(a) * R, y = Math.sin(a) * R; g.strokeStyle = "rgba(10,14,44,.7)"; g.lineWidth = R * 0.075; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.4, Math.sin(a) * R * 0.4); g.lineTo(x * 0.62, y * 0.62); g.stroke(); g.strokeStyle = "#E9B84E"; g.lineWidth = R * 0.03; g.stroke();
      g.fillStyle = "rgba(225,235,255,.55)"; g.beginPath(); g.arc(x, y + 2.5, pr * 1.13, 0, TAU); g.fill(); g.fillStyle = linear(g, x - pr, y - pr, x + pr, y + pr, [0, "#FFE9A8"], [0.5, "#C98F2E"], [1, "#6E4A10"]); g.beginPath(); g.arc(x, y, pr * 1.13, 0, TAU); g.fill(); g.fillStyle = radial(g, x, y + pr * 0.3, pr * 0.1, pr * 1.05, [0, mix(ramps[GEMS[i]][0], "#0A0F30", 0.3)], [1, "#070A20"]); g.beginPath(); g.arc(x, y, pr * 1.03, 0, TAU); g.fill();
    }
    const m = R * 0.47; g.fillStyle = linear(g, -m, -m, m, m, [0, "#FFE9A8"], [0.5, "#C98F2E"], [1, "#6E4A10"]); g.beginPath(); g.arc(0, 0, m, 0, TAU); g.fill(); g.fillStyle = radial(g, -m * 0.3, -m * 0.35, 0, m * 1.2, [0, "#3E4FA0"], [0.6, "#1C2660"], [1, "#0C1234"]); g.beginPath(); g.arc(0, 0, m * 0.9, 0, TAU); g.fill(); return base;
  }
  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); prints.at(dpr); c.drawImage(altar(), 0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    const bright = phase === "input";
    for (let i = 0; i < pads(); i++) {
      const [x, y] = padAt(i), on = i === lit && litT > 0, g = GEMS[i], col = ramps[g][2];
      if (on) { c.save(); c.translate(x, y); c.rotate(Math.atan2(y - cy, x - cx) + Math.PI / 2); prints.put(c, `beam${g}`, 0, -pr * 1.5, pr * 3.4, pr * 3.6, (q) => { shape(q, [[-pr * 0.55, pr * 1.6], [-pr * 1.6, -pr * 1.8], [pr * 1.6, -pr * 1.8], [pr * 0.55, pr * 1.6]]); q.fillStyle = linear(q, 0, pr * 1.6, 0, -pr * 1.8, [0, col + "CC"], [1, col + "00"]); q.fill(); }); c.restore(); prints.glow(c, col, x, y, pr * 2.1); }
      if (i === wrongPad) { c.strokeStyle = "#FF4B62"; c.lineWidth = 6; c.beginPath(); c.arc(x, y, pr * 1.13, 0, 7); c.stroke(); }
      prints.gem(c, g, x, y, pr * (on ? 1.06 : 0.92), pr); if (!on && !bright) { c.fillStyle = "rgba(7,10,34,.34)"; c.beginPath(); c.arc(x, y, pr * 1.02, 0, 7); c.fill(); }
      if (on) prints.put(c, "flare", x, y, pr * 2.4, pr * 2.4, (q) => { q.fillStyle = radial(q, 0, 0, 0, pr * 1.1, [0, "rgba(255,255,255,.95)"], [0.3, "rgba(255,255,255,.45)"], [1, "rgba(255,255,255,0)"]); q.fillRect(-pr * 1.2, -pr * 1.2, pr * 2.4, pr * 2.4); });
    }
    // The middle: how long the tune is, and whose turn.
    if (glow > 0) { c.globalAlpha = Math.min(1, glow); prints.glow(c, "#FFD75E", cx, cy, R * 0.85); c.globalAlpha = 1; }
    c.fillStyle = "#fff"; c.font = `800 ${R * 0.36}px Figtree`; c.fillText(`${s.seq.length}`, cx, cy - R * 0.1);
    c.font = `700 ${Math.max(12, R * 0.125)}px Figtree`; c.fillStyle = bright ? "#8EF0C8" : "#C9D6FF"; c.fillText(phase === "show" ? "Watch…" : phase === "input" ? (r.backwards(s.seq.length) ? "Backwards!" : "Your turn") : phase === "ready" ? "Tap to start" : "", cx, cy + R * 0.18, R * 0.78);
    if (phase === "input") { const done = at, all = s.seq.length, step = Math.min(11, (W - 40) / all), y = cy - R * 1.475 - 16; for (let k = 0; k < all; k++) { c.fillStyle = k < done ? "#4FD8A8" : "#5C6AA8"; c.beginPath(); c.arc(cx + (k - (all - 1) / 2) * step, y, Math.min(4, step * 0.4), 0, 7); c.fill(); } }
    c.font = "700 16px Figtree"; words(c, `Best ${s.best}`, W / 2, 16, "#C9D6FF", "rgba(4,8,30,.8)", 4);
    if (r.backwards(s.seq.length) && phase !== "over") { c.font = "700 18px Figtree"; words(c, "This round goes backwards", W / 2, Math.min(H - 14, cy + R * 1.475 + 32), "#FFD779", "rgba(4,8,30,.8)", 4); }
    for (const q of sparks) { c.globalAlpha = Math.max(0, 1 - q.t); prints.gem(c, q.g, q.x, q.y, R * 0.045, R * 0.045); } c.globalAlpha = 1;
  }
  function flash(i: number, secs: number) { lit = i; litT = secs; if (!api.look.calm) { const [x, y] = padAt(i); for (let k = 0; k < 7; k++) { const a = Math.random() * 6.3, v = R * (0.5 + Math.random() * 0.9); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - R * 0.4, t: 0, g: GEMS[i] }); } } api.note(NOTES[i], Math.round(secs * 900), 0.7); }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; litT = Math.max(0, litT - dt); glow = Math.max(0, glow - dt * 1.5); for (const q of sparks) { q.t += dt * 1.6; q.vy += R * 2.4 * dt; q.x += q.vx * dt; q.y += q.vy * dt; } if (sparks.length) sparks = sparks.filter((q) => q.t < 1);
    if (api.paused) { draw(); return; }
    if (phase === "show" || phase === "wait") {
      clock -= dt;
      if (clock <= 0) {
        if (phase === "wait") { phase = "show"; at = 0; clock = 0; }
        else if (at < s.seq.length) { const b = r.beat(s.seq.length); flash(s.seq[at], b * 0.75); at++; clock = b; }
        else { phase = "input"; at = 0; bar(); }
      }
    }
    draw(); if ((phase === "show" || phase === "wait" || litT > 0 || glow > 0 || sparks.length) && !frame) frame = requestAnimationFrame(tick);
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

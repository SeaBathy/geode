// Ice Glide: swipe to slide the crystal across the ice. It stops only at rocks and edges. Pass over every gem.
import { frameNow } from "../../arcade/clock";
import { tray } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix } from "../../art";
import * as r from "./rules";

export function start(api: Api): Handle {
  const P = r.make(api.daily ? 25 : api.level, Math.floor(api.random() * 1e9)), n = P.w * P.h;
  const replay = (ds: number[]) => { let p = P.start, got = 0; for (const d of ds) { const s = r.slide(P, p, d); for (const c of s.path) { const g = P.gems.indexOf(c); if (g >= 0) got |= 1 << g; } p = s.end; } return { p, got }; };
  const ok = (v: any) => v && Array.isArray(v.moves) && v.moves.every((d: any) => d === 0 || d === 1 || d === 2 || d === 3);
  let moves: number[] = ok(api.saved) ? api.saved.moves.slice() : [];
  let { p, got } = replay(moves); if (got === (1 << P.gems.length) - 1) { moves = []; ({ p, got } = replay(moves)); }
  let over = false, frame = 0, last = 0, timer = 0, hint = -1, t = 0;
  let anim: { from: number; path: number[]; k: number } | null = null, px = p % P.w, py = Math.floor(p / P.w), bump = 0, bumpDir = 0;
  const pop = new Map<number, number>();

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 40, ox = 0, oy = 0;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 12) / P.w, (api.height - 12) / P.h, 72); ox = (api.width - u * P.w) / 2; oy = (api.height - u * P.h) / 2; wake(); }
  function draw() {
    const S = api.look.scheme; void S;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height); tray(c, ox, oy, u * P.w, u * P.h, api.look.scheme.line, 4);
    // Ice, with a faint sheen.
    { const g = c.createLinearGradient(ox, oy, ox + u * P.w, oy + u * P.h); g.addColorStop(0, "#E9F9FF"); g.addColorStop(0.5, "#A9DDF5"); g.addColorStop(1, "#CDEFFC"); c.fillStyle = g; c.beginPath(); c.roundRect(ox - 2, oy - 2, u * P.w + 4, u * P.h + 4, 8); c.fill(); }
    c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 1.2; for (let i = 0; i < 16; i++) { const a = ox + ((i * 0.618) % 1) * u * (P.w - 1), b = oy + ((i * 0.37) % 1) * u * (P.h - 1); c.beginPath(); c.moveTo(a, b + u * 0.6); c.quadraticCurveTo(a + u * 0.4, b + u * 0.3, a + u * 0.9, b + (i % 3) * u * 0.2); c.stroke(); }
    for (let i = 0; i < n; i++) {
      const x = ox + (i % P.w) * u, y = oy + Math.floor(i / P.w) * u;
      if ((i + Math.floor(i / P.w)) % 2) { c.fillStyle = "rgba(40,130,190,.09)"; c.fillRect(x, y, u, u); }
      if (P.rock[i]) {
        c.fillStyle = "rgba(20,70,110,.28)"; c.beginPath(); c.ellipse(x + u * 0.55, y + u * 0.82, u * 0.42, u * 0.13, 0, 0, 7); c.fill(); c.fillStyle = "#5C7F9E"; c.beginPath(); c.moveTo(x + u * 0.12, y + u * 0.8); c.lineTo(x + u * 0.22, y + u * 0.3); c.lineTo(x + u * 0.5, y + u * 0.12); c.lineTo(x + u * 0.82, y + u * 0.28); c.lineTo(x + u * 0.9, y + u * 0.78); c.closePath(); c.fill();
        c.fillStyle = "#86A9C6"; c.beginPath(); c.moveTo(x + u * 0.22, y + u * 0.3); c.lineTo(x + u * 0.5, y + u * 0.45); c.lineTo(x + u * 0.46, y + u * 0.79); c.lineTo(x + u * 0.12, y + u * 0.8); c.closePath(); c.fill(); c.fillStyle = "#FFFFFF"; c.beginPath(); c.moveTo(x + u * 0.25, y + u * 0.38); c.lineTo(x + u * 0.5, y + u * 0.2); c.lineTo(x + u * 0.62, y + u * 0.42); c.closePath(); c.fill();
      }
    }
    // The planned next slide, after a hint.
    if (hint >= 0 && !anim) { const s = r.slide(P, p, hint), a = 0.5 + Math.sin(t * 6) * 0.3; c.strokeStyle = `rgba(232,130,20,${a})`; c.lineWidth = 4; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(ox + (px + 0.5) * u, oy + (py + 0.5) * u); c.lineTo(ox + (s.end % P.w + 0.5) * u, oy + (Math.floor(s.end / P.w) + 0.5) * u); c.stroke(); c.setLineDash([]); }
    P.gems.forEach((cell, g) => {
      const k = pop.get(cell) ?? 0, x = ox + (cell % P.w + 0.5) * u, y = oy + (Math.floor(cell / P.w) + 0.5) * u;
      if (got & (1 << g)) { if (k > 0) { c.globalAlpha = k; drawGem(c, [1, 2, 4, 5, 0][g % 5], x, y - (1 - k) * u * 0.6, u * 0.28 * (2 - k)); c.globalAlpha = 1; } return; }
      drawGem(c, [1, 2, 4, 5, 0][g % 5], x, y, u * 0.26);
    });
    // The player: a bright crystal with a glow, squashed a little on a bump.
    const cx = ox + (px + 0.5) * u, cy = oy + (py + 0.5) * u, [dx, dy] = r.DIRS[bumpDir];
    c.fillStyle = "rgba(20,70,110,.3)"; c.beginPath(); c.ellipse(cx, cy + u * 0.36, u * 0.3, u * 0.1, 0, 0, 7); c.fill();
    c.save(); c.translate(cx + dx * bump * u * 0.08, cy + dy * bump * u * 0.08); c.scale(1 - Math.abs(dx) * bump * 0.2, 1 - Math.abs(dy) * bump * 0.2); drawGem(c, 3, 0, 0, u * 0.36); c.restore();
    void mix;
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; t += dt; bump = Math.max(0, bump - dt * 5);
    for (const [k, v] of pop) { if (v <= 0) pop.delete(k); else pop.set(k, Math.max(0, v - dt * 2.5)); }
    if (anim) {
      anim.k += dt * 16; const i = Math.min(anim.path.length - 1, Math.floor(anim.k)), cell = anim.path[i];
      // Collect gems as the crystal passes over them.
      for (let j = 0; j <= i; j++) { const g = P.gems.indexOf(anim.path[j]); if (g >= 0 && !(got & (1 << g))) { got |= 1 << g; pop.set(anim.path[j], 1); api.tone("sparkle", 1 + bits(got) * 0.12, 0.5); api.buzz(6); api.burst(ox + (anim.path[j] % P.w + 0.5) * u, oy + (Math.floor(anim.path[j] / P.w) + 0.5) * u, [1, 2, 4, 5, 0][g % 5], 0.4); } }
      const f = Math.min(anim.k, anim.path.length) - i, prev = i ? anim.path[i - 1] : anim.from, ax = prev % P.w, ay = Math.floor(prev / P.w), bx = cell % P.w, by = Math.floor(cell / P.w), kk = anim.k >= anim.path.length ? 1 : f;
      px = ax + (bx - ax) * kk; py = ay + (by - ay) * kk;
      if (anim.k >= anim.path.length) { anim = null; px = p % P.w; py = Math.floor(p / P.w); bump = 1; api.tone("thud", 1.5, 0.4); stopped(); }
    }
    draw(); if ((anim || bump > 0 || pop.size || hint >= 0) && !frame) frame = requestAnimationFrame(tick);
  }
  const bits = (m: number) => { let k = 0; while (m) { m &= m - 1; k++; } return k; };
  function go(d: number) {
    if (over || anim) return;
    const s = r.slide(P, p, d);
    if (s.end === p) { bumpDir = d; bump = 1; api.sound("blocked", 0.4); wake(); return; }
    moves.push(d); hint = -1; anim = { from: p, path: s.path, k: 0 }; bumpDir = d; p = s.end; api.tone("whoosh", 1.2, 0.35); api.notice(""); wake();
  }
  function stopped() {
    api.save({ moves }); bar();
    if (got === (1 << P.gems.length) - 1) {
      over = true; const best = moves.length <= P.par;
      api.sound("surge"); api.chime(10); api.reward(4, 1 + P.gems.length / 2 + (best ? 1 : 0), api.width / 2, api.height / 2);
      if (best) api.say("Fewest moves!", api.width / 2, oy + 30, 4);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Moves", `${moves.length}`], ["Fewest possible", `${P.par}`]], perfect: best }), 1200);
    } else if (!r.solve(P, p, got)) api.notice("You can't reach every gem from here. Undo, or start again.");
  }
  function bar() {
    api.status(`${moves.length} move${moves.length === 1 ? "" : "s"} · par ${P.par}`);
    api.tools([
      { icon: "undo", label: "Undo", off: !moves.length || over, act: () => { if (over || anim || !moves.length) return; moves.pop(); ({ p, got } = replay(moves)); px = p % P.w; py = Math.floor(p / P.w); hint = -1; api.sound("undo"); api.save({ moves }); api.notice(""); bar(); wake(); } },
      { icon: "hint", label: "Hint", off: over, act: () => { if (over || anim) return; const way = r.solve(P, p, got); if (!way?.length) { api.notice("No way to every gem from here. Undo a move or two."); return; } hint = way[0]; api.sound("hint"); api.hinted(); api.notice(`Slide along the dotted line. ${way.length} move${way.length === 1 ? "" : "s"} from here.`); wake(); } },
    ]);
  }
  let down: [number, number] | null = null;
  canvas.addEventListener("pointerdown", (e) => { if (api.paused) return; const b = canvas.getBoundingClientRect(); down = [e.clientX - b.x, e.clientY - b.y]; });
  canvas.addEventListener("pointerup", (e) => {
    if (!down || api.paused) { down = null; return; }
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y; let dx = x - down[0], dy = y - down[1]; down = null;
    // A short tap counts as a swipe toward where you tapped.
    if (Math.hypot(dx, dy) < 18) { dx = x - (ox + (px + 0.5) * u); dy = y - (oy + (py + 0.5) * u); if (Math.hypot(dx, dy) < u * 0.5) return; }
    go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
  });
  const keys = (e: KeyboardEvent) => { if (api.paused) return; const d = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].indexOf(e.key); if (d >= 0) { e.preventDefault(); go(d); } };
  addEventListener("keydown", keys);
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener("keydown", keys); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || anim) return null;
      const way = r.solve(P, p, got); if (!way?.length) return null;
      const [dx, dy] = r.DIRS[way[0]], x = ox + (px + 0.5) * u, y = oy + (py + 0.5) * u;
      return [[x, y], [x + dx * u * 0.6, y + dy * u * 0.6], [x + dx * u * 1.2, y + dy * u * 1.2]];
    },
  };
}

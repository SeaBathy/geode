// Crate Cave: swipe or tap to walk; walk into a crate to push it. Put every crate on a glowing spot.
import { frameNow } from "../../arcade/clock";
import { tray } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

export function start(api: Api): Handle {
  const L = r.make(api.daily ? 20 : api.level, Math.floor(api.random() * 1e9)), n = L.w * L.h;
  const replay = (ds: number[]) => { let me = L.me, crates = L.crates, pushes = 0; for (const d of ds) { const m = r.move(L, crates, me, d); if (!m) return null; me = m.me; crates = m.crates; if (m.pushed >= 0) pushes++; } return { me, crates, pushes }; };
  const ok = (v: any) => v && Array.isArray(v.steps) && v.steps.every((d: any) => [0, 1, 2, 3].includes(d)) && replay(v.steps);
  let steps: number[] = ok(api.saved) ? api.saved.steps.slice() : [];
  let { me, crates, pushes } = replay(steps)!;
  if (crates.every((c) => L.spots.includes(c))) { steps = []; ({ me, crates, pushes } = replay(steps)!); }
  let over = false, frame = 0, last = 0, timer = 0, t = 0, plan: [number, number][] | null = null, hint = -1, queue: number[] = [], stepT = 0;
  const pos = { x: me % L.w, y: Math.floor(me / L.w) }, cpos = crates.map((c) => ({ x: c % L.w, y: Math.floor(c / L.w) }));

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 40, ox = 0, oy = 0;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 8) / L.w, (api.height - 8) / L.h, 76); ox = (api.width - u * L.w) / 2; oy = (api.height - u * L.h) / 2; wake(); }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height); tray(c, ox, oy, u * L.w, u * L.h, api.look.scheme.line, 3);
    for (let i = 0; i < n; i++) {
      const x = ox + (i % L.w) * u, y = oy + Math.floor(i / L.w) * u;
      if (L.wall[i]) { c.fillStyle = S.light ? "#6F6577" : "#2E2638"; c.fillRect(x, y, u + 0.5, u + 0.5); c.fillStyle = S.light ? "#857A8E" : "#3B3247"; c.fillRect(x + 2, y + 2, u - 4, u * 0.35); continue; }
      c.fillStyle = (i + Math.floor(i / L.w)) % 2 ? (S.light ? "#E4DCCD" : "#1C1724") : S.light ? "#DCD3C2" : "#201A29"; c.fillRect(x, y, u + 0.5, u + 0.5);
    }
    for (const sp of L.spots) { const x = ox + (sp % L.w + 0.5) * u, y = oy + (Math.floor(sp / L.w) + 0.5) * u, a = 0.38; c.fillStyle = `rgba(255,215,121,${a})`; c.beginPath(); c.arc(x, y, u * 0.32, 0, 7); c.fill(); c.strokeStyle = "#FFD779"; c.lineWidth = 2; c.stroke(); }
    if (hint >= 0) { const x = ox + (hint % L.w + 0.5) * u, y = oy + (Math.floor(hint / L.w) + 0.5) * u; c.strokeStyle = `rgba(255,226,122,${0.5 + Math.sin(t * 8) * 0.4})`; c.lineWidth = 4; c.strokeRect(x - u * 0.45, y - u * 0.45, u * 0.9, u * 0.9); }
    cpos.forEach((p, j) => {
      const x = ox + p.x * u, y = oy + p.y * u, home = L.spots.includes(crates[j]);
      c.fillStyle = home ? ramps[4][0] : "#8A5A35"; c.beginPath(); c.roundRect(x + u * 0.08, y + u * 0.08, u * 0.84, u * 0.84, u * 0.1); c.fill();
      c.strokeStyle = home ? ramps[4][2] : "#B07A4A"; c.lineWidth = Math.max(2, u * 0.06); c.strokeRect(x + u * 0.18, y + u * 0.18, u * 0.64, u * 0.64); c.beginPath(); c.moveTo(x + u * 0.18, y + u * 0.18); c.lineTo(x + u * 0.82, y + u * 0.82); c.moveTo(x + u * 0.82, y + u * 0.18); c.lineTo(x + u * 0.18, y + u * 0.82); c.stroke();
      if (home) drawGem(c, 4, x + u / 2, y + u / 2, u * 0.16);
    });
    const px = ox + (pos.x + 0.5) * u, py = oy + (pos.y + 0.5) * u;
    c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.ellipse(px, py + u * 0.3, u * 0.28, u * 0.1, 0, 0, 7); c.fill();
    drawGem(c, 0, px, py, u * 0.32);
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; t += dt;
    // Glide toward the real positions, and walk queued steps.
    const tx = me % L.w, ty = Math.floor(me / L.w), sp = dt * 14; let moving = false;
    const glide = (p: { x: number; y: number }, gx: number, gy: number) => { const dx = gx - p.x, dy = gy - p.y; if (Math.abs(dx) + Math.abs(dy) > 0.01) { moving = true; p.x += Math.sign(dx) * Math.min(Math.abs(dx), sp); p.y += Math.sign(dy) * Math.min(Math.abs(dy), sp); } else { p.x = gx; p.y = gy; } };
    glide(pos, tx, ty); crates.forEach((cr, j) => glide(cpos[j], cr % L.w, Math.floor(cr / L.w)));
    stepT -= dt; if (!moving && queue.length && stepT <= 0) { go(queue.shift()!); stepT = 0.02; moving = true; }
    draw(); if ((moving || queue.length || hint >= 0) && !frame) frame = requestAnimationFrame(tick);
  }
  function go(d: number) {
    if (over) return;
    const m = r.move(L, crates, me, d);
    if (!m) { queue = []; api.sound("blocked", 0.3); return; }
    const was = crates; me = m.me; crates = m.crates; steps.push(d); hint = -1;
    if (m.pushed >= 0) {
      pushes++; api.tone("thud", 1.1, 0.4); api.buzz(6);
      const onNow = L.spots.includes(crates[m.pushed]), onBefore = L.spots.includes(was[m.pushed]);
      if (onNow && !onBefore) { api.tone("chirp", 1.2, 0.5); const x = ox + (crates[m.pushed] % L.w + 0.5) * u, y = oy + (Math.floor(crates[m.pushed] / L.w) + 0.5) * u; api.burst(x, y, 4, 0.5); }
      plan = plan && plan.length && plan[0][0] === was[m.pushed] && plan[0][1] === d ? plan.slice(1) : null;
    } else api.tone("click", 1.4, 0.15);
    api.save({ steps }); bar();
    if (crates.every((x) => L.spots.includes(x))) {
      over = true; queue = []; const best = pushes <= L.par; api.sound("surge"); api.chime(10); api.reward(4, 1 + L.crates.length + (best ? 1 : 0), api.width / 2, api.height / 2);
      if (best) api.say("Fewest pushes!", api.width / 2, oy + 30, 4);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Pushes", `${pushes}`], ["Fewest possible", `${L.par}`], ["Steps", `${steps.length}`]], perfect: best }), 1100);
    }
  }
  /** The next push of a good plan, worked out once and kept while you follow it. */
  function next(): [number, number] | null { plan ??= r.solve(L, crates, me); return plan?.[0] ?? null; }
  function bar() {
    api.status(`${pushes} push${pushes === 1 ? "" : "es"} · par ${L.par}`);
    api.tools([
      { icon: "undo", label: "Undo", off: !steps.length || over, act: () => {
        if (over || !steps.length) return; queue = [];
        // Back to just before the last push, walking included.
        let at = L.me, cr = L.crates, lastPush = 0; steps.forEach((d, i) => { const m = r.move(L, cr, at, d)!; if (m.pushed >= 0) lastPush = i; at = m.me; cr = m.crates; });
        steps = steps.slice(0, lastPush); ({ me, crates, pushes } = replay(steps)!); plan = null; hint = -1; api.sound("undo"); api.save({ steps }); bar(); wake();
      } },
      { icon: "hint", label: "Hint", off: over, act: () => { if (over) return; const p = next(); if (!p) { api.notice("This can't be finished from here. Undo a push or two."); return; } hint = p[0]; api.sound("hint"); api.hinted(); api.notice(`Push the marked crate ${["up", "right", "down", "left"][p[1]]}.`); wake(); } },
    ]);
  }
  let down: [number, number] | null = null;
  canvas.addEventListener("pointerdown", (e) => { if (api.paused) return; const b = canvas.getBoundingClientRect(); down = [e.clientX - b.x, e.clientY - b.y]; });
  canvas.addEventListener("pointerup", (e) => {
    if (!down || api.paused || over) { down = null; return; }
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y, dx = x - down[0], dy = y - down[1]; down = null;
    if (Math.hypot(dx, dy) >= 18) { queue = []; go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0); wake(); return; }
    // A tap walks there, or pushes a crate next to you.
    const cx = Math.floor((x - ox) / u), cy = Math.floor((y - oy) / u); if (cx < 0 || cy < 0 || cx >= L.w || cy >= L.h) return;
    const cell = cy * L.w + cx, mx = me % L.w, my = Math.floor(me / L.w);
    if (Math.abs(cx - mx) + Math.abs(cy - my) === 1) { queue = []; go(r.DIRS.findIndex(([ddx, ddy]) => ddx === cx - mx && ddy === cy - my)); wake(); return; }
    const path = r.walk(L, crates, me, cell); if (path) { queue = path; wake(); } else api.sound("blocked", 0.3);
  });
  const keys = (e: KeyboardEvent) => { if (api.paused || over) return; const d = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].indexOf(e.key); if (d >= 0) { e.preventDefault(); queue = []; go(d); wake(); } };
  addEventListener("keydown", keys);
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener("keydown", keys); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || queue.length) return null;
      const p = next(); if (!p) return null;
      const [cell, d] = p, [dx, dy] = r.DIRS[d], stand = cell - dy * L.w - dx;
      const at = (q: number): [number, number] => [ox + (q % L.w + 0.5) * u, oy + (Math.floor(q / L.w) + 0.5) * u];
      if (me !== stand) return [at(stand)];
      return [at(cell)];
    },
  };
}

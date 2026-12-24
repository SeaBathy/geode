// Gem Isles: drag from an island toward another to build a bridge; again for a double bridge, again to take it away.
import { frameNow } from "../../arcade/clock";
import { slab, tray } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, ramps } from "../../art";
import * as r from "./rules";

export function start(api: Api): Handle {
  const P = r.make(api.daily ? 20 : api.level, Math.floor(api.random() * 1e9)), E = P.edges.length, I = P.isles.length;
  const ok = (v: any) => v && Array.isArray(v.val) && v.val.length === E && v.val.every((x: any) => x === 0 || x === 1 || x === 2) && v.val.every((x: number, k: number) => !x || P.edges[k].cross.every((j) => !v.val[j]));
  let val: number[] = ok(api.saved) ? api.saved.val.slice() : Array(E).fill(0), log: [number, number][] = [], over = false, frame = 0, last = 0, timer = 0, hint = -1, wave = -1, t = 0;
  let held: { from: number; x: number; y: number; to: number; edge: number } | null = null;
  const pop = new Float32Array(I).fill(1), was = P.isles.map((_, i) => full(i));
  const gemOf = (i: number) => [0, 1, 2, 4, 5, 3][P.isles[i].n % 6];

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 40, ox = 0, oy = 0;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 12) / P.N, (api.height - 12) / P.N, 72); ox = (api.width - u * P.N) / 2; oy = (api.height - u * P.N) / 2; wake(); }
  const at = (i: number): [number, number] => [ox + (P.isles[i].x + 0.5) * u, oy + (P.isles[i].y + 0.5) * u];
  function sum(i: number) { let s = 0; P.edges.forEach((e, k) => { if (e.a === i || e.b === i) s += val[k]; }); return s; }
  function full(i: number) { return sum(i) === P.isles[i].n; }
  /** The island in a direction from island i, and the edge to it. */
  function toward(i: number, dx: number, dy: number) {
    const k = P.edges.findIndex((e) => (e.a === i || e.b === i) && (() => { const j = e.a === i ? e.b : e.a; return Math.sign(P.isles[j].x - P.isles[i].x) === dx && Math.sign(P.isles[j].y - P.isles[i].y) === dy; })());
    return k;
  }
  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height); tray(c, ox, oy, u * P.N, u * P.N, "#8A5A34", 5); slab(c, ox, oy, u * P.N, u * P.N, 10, "#22A3D6");
    // Faint water dots.
    c.fillStyle = "rgba(255,255,255,.28)";
    for (let y = 0; y < P.N; y++) for (let x = 0; x < P.N; x++) { c.beginPath(); c.arc(ox + (x + 0.5) * u, oy + (y + 0.5) * u, 1.6, 0, 7); c.fill(); }
    // Bridges.
    P.edges.forEach((e, k) => {
      const [x1, y1] = at(e.a), [x2, y2] = at(e.b), flat = y1 === y2, lit = k === hint && Math.sin(t * 8) > -0.3;
      if (lit) { c.strokeStyle = "rgba(255,226,122,.55)"; c.lineWidth = u * 0.32; c.lineCap = "round"; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
      if (!val[k]) return;
      const planks = Math.max(4, u * 0.13); c.lineCap = "butt";
      const off = val[k] === 2 ? [-u * 0.11, u * 0.11] : [0];
      for (const o of off) for (const [col, w, dash, dy] of [["rgba(0,40,70,.35)", planks, [], 3], ["#6B4524", planks, [], 0], ["#D9A866", planks - 2, [u * 0.07, u * 0.025], 0]] as const) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash([...dash]); c.beginPath(); c.moveTo(x1 + (flat ? 0 : o), y1 + (flat ? o : 0) + dy); c.lineTo(x2 + (flat ? 0 : o), y2 + (flat ? o : 0) + dy); c.stroke(); c.setLineDash([]); }
    });
    // The bridge being dragged.
    if (held && held.edge >= 0) { const e = P.edges[held.edge], [x1, y1] = at(e.a), [x2, y2] = at(e.b); c.strokeStyle = "rgba(255,226,122,.8)"; c.lineWidth = u * 0.1; c.setLineDash([u * 0.12, u * 0.1]); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]); }
    // Islands.
    for (let i = 0; i < I; i++) {
      const [x, y] = at(i), s = sum(i), n = P.isles[i].n, done = s === n, too = s > n, k = 1 + Math.sin(Math.min(1, pop[i]) * Math.PI) * 0.2, R = u * 0.38 * k, q = ramps[gemOf(i)];
      // Shallows, beach and grass, each a little uneven.
      for (const [m, col, d] of [[1.3, "rgba(190,245,255,.4)", 0], [1.12, "#D9B978", 3], [1.12, "#F6DFA6", 0], [0.94, "#4DA544", 1.5], [0.94, "#7BCB5C", 0]] as const) { c.fillStyle = col; c.beginPath(); for (let a = 0; a <= 24; a++) { const w = R * m * (1 + 0.05 * Math.sin((a % 24) * 0.7854 + i)), t0 = (a / 24) * Math.PI * 2; c.lineTo(x + Math.cos(t0) * w, y + d + Math.sin(t0) * w); } c.fill(); }
      if (done) drawGem(c, gemOf(i), x, y, R * 0.86);
      else { c.fillStyle = "#FBF8F0"; c.strokeStyle = too ? "#FF4B62" : q[1]; c.lineWidth = Math.max(2, u * 0.05); c.beginPath(); c.arc(x, y, R * 0.68, 0, 7); c.fill(); c.stroke(); }
      c.textAlign = "center"; c.textBaseline = "middle"; c.font = `800 ${u * 0.38 * k}px Figtree`;
      c.fillStyle = done ? "#fff" : too ? "#E0445A" : "#23304F";
      if (done) { c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = 3; c.strokeText(`${n}`, x, y + 1); }
      c.fillText(`${n}`, x, y + 1);
    }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; t += dt; let more = hint >= 0;
    for (let i = 0; i < I; i++) if (pop[i] < 1) { pop[i] = Math.min(1, pop[i] + dt * 4); more = true; }
    if (wave >= 0) { wave += dt * 9; for (let i = 0; i < I; i++) { const d = P.isles[i].x + P.isles[i].y; if (Math.abs(d - wave) < 0.5 && pop[i] >= 1) pop[i] = 0.01; } if (wave > P.N * 2 + 2) wave = -1; more = true; }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }
  /** One more bridge on edge k: none, one, two, then none again. */
  function cycle(k: number) {
    if (over || k < 0) return;
    const v = (val[k] + 1) % 3;
    if (v && P.edges[k].cross.some((j) => val[j])) { api.sound("blocked", 0.6); api.notice("Bridges can't cross."); api.buzz(12); return; }
    log.push([k, val[k]]); val[k] = v; hint = -1; changed(k, v);
  }
  function changed(k: number, v: number) {
    api.tone(v ? "pluck" : "click", v === 2 ? 1.25 : 1, 0.5); api.buzz(5); api.notice("");
    const e = P.edges[k];
    for (const i of [e.a, e.b]) {
      const now = full(i);
      if (now && !was[i]) { pop[i] = 0.01; api.tone("chirp", 0.9 + P.isles[i].n * 0.06, 0.45); const [x, y] = at(i); api.burst(x, y, gemOf(i), 0.35); }
      else if (sum(i) > P.isles[i].n) api.tone("hit", 1.5, 0.3);
      was[i] = now;
    }
    api.save({ val }); bar(); wake();
    if (r.done(P, val)) {
      over = true; wave = 0; api.sound("surge"); api.chime(10); for (let q = 0; q < 4; q++) setTimeout(() => api.burst(api.width * (0.2 + q * 0.2), api.height / 2, q, 1), q * 90);
      api.reward(4, 1 + Math.floor(I / 8), api.width / 2, api.height / 2);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Islands", `${I}`], ["Bridges", `${val.reduce((a, b) => a + b, 0)}`]] }), 1300);
    } else if (P.isles.every((_, i) => full(i))) api.notice("Every number is met, but the islands must all be joined in one group.");
  }
  function undo() { const l = log.pop(); if (!l || over) return; val[l[0]] = l[1]; for (let i = 0; i < I; i++) was[i] = full(i); api.sound("undo"); api.save({ val }); bar(); wake(); }
  function bar() {
    api.status(`${P.isles.filter((_, i) => full(i)).length} of ${I} islands`);
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length || over, act: undo },
      { icon: "hint", label: "Hint", off: over, act: () => {
        if (over) return;
        const wrong = val.findIndex((v, k) => v > P.answer[k]), k = wrong >= 0 ? wrong : val.findIndex((v, k2) => v < P.answer[k2]);
        if (k < 0) return; hint = k; api.sound("hint"); api.hinted(); api.notice(wrong >= 0 ? "Too many bridges here." : P.answer[k] === 2 ? "Two bridges belong here." : "A bridge belongs here."); wake();
      } },
    ]);
  }
  const point = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  const isleAt = (x: number, y: number) => { let best = -1, d = u * 0.5; for (let i = 0; i < I; i++) { const [a, b] = at(i), q = Math.hypot(x - a, y - b); if (q < d) { d = q; best = i; } } return best; };
  const edgeAt = (x: number, y: number) => P.edges.findIndex((e) => { const [x1, y1] = at(e.a), [x2, y2] = at(e.b); return y1 === y2 ? Math.abs(y - y1) < u * 0.3 && x > x1 + u * 0.3 && x < x2 - u * 0.3 : Math.abs(x - x1) < u * 0.3 && y > y1 + u * 0.3 && y < y2 - u * 0.3; });
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return;
    const [x, y] = point(e), i = isleAt(x, y);
    if (i >= 0) { held = { from: i, x, y, to: -1, edge: -1 }; canvas.setPointerCapture?.(e.pointerId); return; }
    const k = edgeAt(x, y); if (k >= 0) cycle(k);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!held) return;
    const [x, y] = point(e), dx = x - held.x, dy = y - held.y;
    const k = Math.hypot(dx, dy) < u * 0.35 ? -1 : Math.abs(dx) > Math.abs(dy) ? toward(held.from, Math.sign(dx), 0) : toward(held.from, 0, Math.sign(dy));
    if (k !== held.edge) { held.edge = k; wake(); }
  });
  const up = () => { if (!held) return; const k = held.edge; held = null; if (k >= 0) cycle(k); wake(); };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", () => { held = null; wake(); });
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || held) return null;
      // Take away wrong bridges first, then build the right ones.
      const k = val.findIndex((v, q) => v > P.answer[q] || (v < P.answer[q] && P.edges[q].cross.every((j) => !val[j])));
      if (k < 0) return null;
      const e = P.edges[k], a = at(e.a), b = at(e.b);
      return [a, [(a[0] * 2 + b[0]) / 3, (a[1] * 2 + b[1]) / 3], b];
    },
  };
}

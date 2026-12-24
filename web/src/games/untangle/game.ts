// Untangle: drag the gems around until no two strings cross.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem } from "../../art";
import * as r from "./rules";

type Pt = [number, number];

export function start(api: Api): Handle {
  const P = r.make(api.daily ? 20 : api.level, Math.floor(api.random() * 1e9)), V = P.pts.length;
  const ok = (v: any) => v && Array.isArray(v.pts) && v.pts.length === V && v.pts.every((p: any) => Array.isArray(p) && p.length === 2 && p.every((x: any) => typeof x === "number" && x >= 0 && x <= 1)) && Number.isInteger(v.moves);
  let pts: Pt[] = ok(api.saved) ? api.saved.pts.map((p: Pt) => [p[0], p[1]] as Pt) : P.pts.map((p) => [p[0], p[1]] as Pt);
  let moves = ok(api.saved) ? api.saved.moves : 0, overAt = 0, over = false, frame = 0, last = 0, timer = 0, held = -1, hint = -1, t = 0, glow = 0, wave = -1;
  let bad = r.tangled(pts, P.edges);
  const gem = (i: number) => [0, 1, 2, 4, 5][i % 5];

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, S = 300, ox = 0, oy = 0, R = 12;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; S = Math.min(api.width - 8, api.height - 8); ox = (api.width - S) / 2; oy = (api.height - S) / 2; R = Math.max(10, Math.min(20, S * (V > 20 ? 0.026 : 0.034))); wake(); }
  const host = (p: Pt): Pt => [ox + p[0] * S, oy + p[1] * S];
  function draw() {
    const K = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    c.lineCap = "round";
    P.edges.forEach(([a, b], k) => {
      const [x1, y1] = host(pts[a]), [x2, y2] = host(pts[b]), crossed = bad.has(k);
      c.strokeStyle = over ? `hsl(${(t * 120 + k * 12) % 360},70%,65%)` : crossed ? "rgba(255,107,127,.85)" : K.light ? "rgba(20,120,100,.8)" : "rgba(120,230,200,.8)";
      c.lineWidth = crossed ? 2.5 : 3.5 + glow * 2; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    });
    if (hint >= 0) { const [x, y] = host(P.answer[hint]), [hx, hy] = host(pts[hint]), a = 0.5 + Math.sin(t * 6) * 0.3; c.strokeStyle = `rgba(255,226,122,${a})`; c.lineWidth = 3; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(hx, hy); c.lineTo(x, y); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(x, y, R * 1.2, 0, 7); c.stroke(); }
    for (let i = 0; i < V; i++) {
      const [x, y] = host(pts[i]), lift = i === held ? 1.3 : 1, k = wave >= 0 ? 1 + Math.max(0, 0.25 - Math.abs(pts[i][0] + pts[i][1] - wave) * 0.5) : 1;
      if (i === held) { c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.ellipse(x + 3, y + 6, R, R * 0.6, 0, 0, 7); c.fill(); }
      drawGem(c, gem(i), x, y, R * lift * k);
    }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; t += dt; glow = Math.max(0, glow - dt * 2);
    if (wave >= 0) { wave += dt * 2.5; if (wave > 2.6) wave = -1; }
    draw(); // The rainbow after a win runs for two seconds, not forever behind the results.
    if (((over && t - overAt < 2) || hint >= 0 || glow > 0 || wave >= 0) && !frame) frame = requestAnimationFrame(tick);
  }
  function check() {
    const n = bad.size; bad = r.tangled(pts, P.edges);
    if (bad.size < n) { api.tone("chirp", 0.8 + Math.min(0.8, (P.edges.length - bad.size) / P.edges.length), 0.45); glow = 0.6; }
    if (n - bad.size >= 3) api.say(`${n - bad.size} free`, ...host(pts[held >= 0 ? held : 0]), gem(held >= 0 ? held : 0));
    bar();
    if (!bad.size && !over) {
      over = true; overAt = t; wave = 0; api.sound("surge"); api.chime(11); for (let q = 0; q < 5; q++) setTimeout(() => api.burst(api.width * (0.15 + q * 0.17), api.height / 2, gem(q), 1.1), q * 80);
      api.reward(4, 1 + Math.floor(V / 7), api.width / 2, api.height / 2);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Gems", `${V}`], ["Moves", `${moves}`]], perfect: moves <= V }), 1500);
    }
  }
  function bar() {
    api.status(bad.size ? `${bad.size} string${bad.size === 1 ? "" : "s"} crossed` : "All clear");
    api.tools([{ icon: "hint", label: "Hint", off: over, act: () => {
      if (over) return;
      // A gem that isn't where the answer has it, preferably one on a crossed string.
      const far = (i: number) => Math.hypot(pts[i][0] - P.answer[i][0], pts[i][1] - P.answer[i][1]) > 0.03;
      const i = [...Array(V).keys()].filter(far).sort((a, b) => P.edges.filter(([x, y], k) => bad.has(k) && (x === b || y === b)).length - P.edges.filter(([x, y], k) => bad.has(k) && (x === a || y === a)).length)[0];
      if (i === undefined) return; hint = i; api.sound("hint"); api.hinted(); api.notice("Move this gem along the dotted line. A few hints together show the whole answer."); wake();
    } }]);
  }
  const point = (e: PointerEvent): Pt => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return;
    const [x, y] = point(e); let d = Math.max(24, R * 1.6); held = -1;
    for (let i = 0; i < V; i++) { const [a, b] = host(pts[i]), q = Math.hypot(a - x, b - y); if (q < d) { d = q; held = i; } }
    if (held >= 0) { canvas.setPointerCapture?.(e.pointerId); api.sound("select", 0.5); api.buzz(4); wake(); }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (held < 0) return;
    const [x, y] = point(e); pts[held] = [Math.min(0.98, Math.max(0.02, (x - ox) / S)), Math.min(0.98, Math.max(0.02, (y - oy) / S))];
    bad = r.tangled(pts, P.edges); bar(); wake();
  });
  const up = () => {
    if (held < 0) return;
    const i = held; moves++; if (i === hint && Math.hypot(pts[i][0] - P.answer[i][0], pts[i][1] - P.answer[i][1]) < 0.06) { pts[i] = [...P.answer[i]] as Pt; hint = -1; api.notice(""); }
    api.tone("pluck", 0.9, 0.35); check(); held = -1; api.save({ pts, moves }); wake();
  };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || held >= 0) return null;
      const i = [...Array(V).keys()].find((k) => Math.hypot(pts[k][0] - P.answer[k][0], pts[k][1] - P.answer[k][1]) > 0.005); if (i === undefined) return null;
      const a = host(pts[i]), b = host(P.answer[i]);
      return [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b];
    },
  };
}

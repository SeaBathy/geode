// Pipe Turn: tap tiles to turn them until light flows from the crystal to every pipe.
import { frameNow } from "../../arcade/clock";
import { slab, tray } from "../../arcade/solid";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

export function start(api: Api): Handle {
  const l = r.make(api.daily ? 18 : api.level, Math.floor(api.random() * 1e9)), n = l.w * l.h, gem = [1, 4, 0, 5, 6, 3, 2][api.level % 7];
  const valid = (v: any) => v && Array.isArray(v.spun) && v.spun.length === n && v.spun.every((k: any) => Number.isInteger(k) && k >= 0 && k < 4) && Number.isInteger(v.taps);
  let spun: number[] = valid(api.saved) ? api.saved.spun : Array(n).fill(0), taps: number = valid(api.saved) ? api.saved.taps : 0;
  const least = l.pipes.reduce((t, _, i) => t + r.off(l, i, 0), 0);
  let lit = r.flow(l, r.lie(l, spun)), over = false, frame = 0, last = 0, timer = 0, wave = -1, hint = -1, hintT = 0;
  /** Drawn angle of each tile, easing to where it lies. */
  const shown = spun.map((k, i) => ((l.turns[i] + k) * Math.PI) / 2), glow = new Float32Array(n);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let dpr = 1, u = 50, ox = 0, oy = 0;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 16) / l.w, (api.height - 16) / l.h, 96); ox = (api.width - u * l.w) / 2; oy = (api.height - u * l.h) / 2; wake(); }
  function tile(i: number) {
    const S = api.look.scheme, x = ox + (i % l.w) * u, y = oy + Math.floor(i / l.w) * u, on = lit.has(i), k = glow[i], q = ramps[gem];
    slab(c, x + 2, y + 2, u - 4, u - 4, u * 0.14, mix(S.panel, S.text, 0.05 + k * 0.1));
    if (i === hint) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.stroke(); }
    c.save(); c.translate(x + u / 2, y + u / 2); c.rotate(shown[i]);
    const p = l.pipes[i], wide = u * 0.24, line = (colour: string, width: number) => { c.strokeStyle = colour; c.lineWidth = width; c.lineCap = "round"; c.beginPath(); for (let d = 0; d < 4; d++) if (p & (1 << d)) { c.moveTo(0, 0); c.lineTo(Math.sin((d * Math.PI) / 2) * u * 0.5, -Math.cos((d * Math.PI) / 2) * u * 0.5); } c.stroke(); };
    line(S.light ? "#8A9AA0" : "#2B3A44", wide + 4); line(on ? q[1] : S.light ? "#C9D3D6" : "#4A5C68", wide); if (on) line(mix(q[3], "#fff", 0.2 + k * 0.5), wide * 0.35);
    if ([1, 2, 4, 8].includes(p)) { c.beginPath(); c.arc(0, 0, u * 0.2, 0, 7); c.fillStyle = on ? q[2] : S.light ? "#C9D3D6" : "#4A5C68"; c.fill(); }
    c.restore();
    if (i === l.source) drawGem(c, gem, x + u / 2, y + u / 2, u * 0.28);
  }
  function draw() { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height); tray(c, ox, oy, u * l.w, u * l.h, api.look.scheme.line, 7); for (let i = 0; i < n; i++) tile(i); }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; let more = false;
    for (let i = 0; i < n; i++) {
      const want = ((l.turns[i] + spun[i]) * Math.PI) / 2;
      if (Math.abs(shown[i] - want) > 0.001) { shown[i] += (want - shown[i]) * Math.min(1, dt * (api.look.calm ? 60 : 18)); if (Math.abs(shown[i] - want) < 0.01) shown[i] = want; more = true; }
      if (glow[i] > 0) { glow[i] = Math.max(0, glow[i] - dt * 1.5); more = true; }
    }
    if (wave >= 0) { wave += dt * 9; const done = [...lit].map((i) => Math.hypot(i % l.w - (l.source % l.w), Math.floor(i / l.w) - Math.floor(l.source / l.w))); lit.forEach((i, _) => { const d = Math.hypot(i % l.w - (l.source % l.w), Math.floor(i / l.w) - Math.floor(l.source / l.w)); if (Math.abs(d - wave) < 0.5) glow[i] = 1; }); if (wave > Math.max(...done) + 1) wave = -1; more = true; }
    if (hintT > 0) { hintT -= dt; if (hintT <= 0) hint = -1; more = true; }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }
  function spin(i: number) {
    if (over) return;
    spun[i] = (spun[i] + 1) & 3; taps++; hint = -1;
    const before = lit.size; lit = r.flow(l, r.lie(l, spun));
    api.tone("click", 1 + (i % 5) * 0.06, 0.6); api.buzz(4);
    if (lit.size > before) { const x = ox + (i % l.w + 0.5) * u, y = oy + (Math.floor(i / l.w) + 0.5) * u, k = lit.size - before; api.tone("pluck", 0.8 + Math.min(1.2, lit.size / n), 0.5); glow[i] = 1; if (k >= 4) { api.burst(x, y, gem, 0.4 + k * 0.05); api.chime(Math.min(12, Math.floor(k / 2))); } }
    api.save({ spun, taps }); bar();
    if (r.solved(l, r.lie(l, spun))) {
      over = true; wave = 0; api.sound("surge"); api.buzz(20);
      const [x, y] = [ox + (l.source % l.w + 0.5) * u, oy + (Math.floor(l.source / l.w) + 0.5) * u]; api.burst(x, y, gem, 1.8); sfx.magic(2); jc.ring(x, y, u * 3); api.reward(gem, 2 + Math.floor(n / 20), x, y);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Turns", `${taps}`], ["Fewest", `${least}`]], perfect: taps <= least + Math.ceil(n * 0.1) }), 1200);
    }
    wake();
  }
  function bar() {
    api.status(`${lit.size} of ${n} lit`);
    api.tools([{ icon: "hint", label: "Hint", off: over, act: () => { const wrong = l.pipes.map((_, i) => i).filter((i) => r.off(l, i, spun[i])); if (!wrong.length) return; hint = wrong.sort((a, b) => +lit.has(b) - +lit.has(a))[0]; hintT = 3; api.sound("hint"); api.hinted(); wake(); } }]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused) return;
    const rect = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - rect.x - ox) / u), y = Math.floor((e.clientY - rect.y - oy) / u);
    if (x >= 0 && y >= 0 && x < l.w && y < l.h) spin(y * l.w + x);
  });
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); jc.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      // Works outwards from what is already lit, as a person would.
      const wrong = l.pipes.map((_, i) => i).filter((i) => r.off(l, i, spun[i]));
      const i = wrong.sort((a, b) => +lit.has(b) - +lit.has(a))[0]; if (i === undefined) return null;
      return [[ox + (i % l.w + 0.5) * u, oy + (Math.floor(i / l.w) + 0.5) * u]];
    },
  };
}

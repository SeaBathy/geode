// Flip Grid: tap a gem to flip it and its neighbours. Light them all, in as few taps as you can.
import { frameNow } from "../../arcade/clock";
import { slab, tray } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix } from "../../art";
import * as r from "./rules";

const SHAPE = { plus: "Taps flip the gem and the four beside it.", cross: "This grid flips corners: the gem and the four on its diagonals.", star: "This grid flips all eight around the gem." };

export function start(api: Api): Handle {
  const P = r.make(api.daily ? 25 : api.level, Math.floor(api.random() * 1e9)), N = P.N, n = N * N, par = P.best.length;
  const ok = (v: any) => v && Array.isArray(v.taps) && v.taps.every((i: any) => Number.isInteger(i) && i >= 0 && i < n);
  let taps: number[] = ok(api.saved) ? api.saved.taps.slice() : [], over = false, frame = 0, last = 0, timer = 0, hint = -1, wave = -1, t = 0;
  const g = P.start.slice(); for (const i of taps) r.press(g, N, P.shape, i);
  if (g.every((v) => v)) { taps = []; g.splice(0, n, ...P.start); }
  const turn = new Float32Array(n).fill(1), shown = g.slice();
  const gem = (i: number) => [0, 1, 2, 4, 5, 3][(i * 7 + Math.floor(i / N)) % 6];

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 40, ox = 0, oy = 0;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 16) / N, (api.height - 60) / N, 92); ox = (api.width - u * N) / 2; oy = (api.height - u * N) / 2 + 10; wake(); }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height); tray(c, ox, oy, u * N, u * N, api.look.scheme.line, 7);
    for (let i = 0; i < n; i++) {
      const x = ox + (i % N) * u + u / 2, y = oy + Math.floor(i / N) * u + u / 2, k = Math.abs(Math.cos(turn[i] * Math.PI)), lit = turn[i] < 0.5 ? shown[i] ^ 1 : shown[i];
      slab(c, x - u / 2 + 3, y - u / 2 + 3, u - 6, u - 6, u * 0.16, lit ? mix(S.panel, "#FFE9A8", 0.12) : S.panel);
      if (i === hint) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.stroke(); }
      c.save(); c.translate(x, y); c.scale(Math.max(0.05, k), 1);
      if (lit) { c.fillStyle = "rgba(255,240,180,.18)"; c.beginPath(); c.arc(0, 0, u * 0.42, 0, 7); c.fill(); drawGem(c, gem(i), 0, 0, u * 0.3); }
      else { c.globalAlpha = 0.28; drawGem(c, gem(i), 0, 0, u * 0.26); c.globalAlpha = 1; c.fillStyle = S.light ? "rgba(0,0,0,.18)" : "rgba(0,0,0,.35)"; c.beginPath(); c.arc(0, 0, u * 0.28, 0, 7); c.fill(); }
      c.restore();
    }
    // The flip pattern, small, under the grid.
    const px = api.width / 2, py = oy + u * N + 22, q = 7;
    c.fillStyle = S.soft; for (const j of r.reach(3, P.shape, 4)) { c.beginPath(); c.roundRect(px + ((j % 3) - 1) * q * 1.2 - q / 2, py + (Math.floor(j / 3) - 1) * q * 1.2 - q / 2, q, q, 2); c.fill(); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; t += dt; let more = false;
    for (let i = 0; i < n; i++) if (turn[i] < 1) { turn[i] = Math.min(1, turn[i] + dt * 4); if (turn[i] >= 1) shown[i] = g[i]; more = true; }
    if (wave >= 0) { wave += dt * 8; for (let i = 0; i < n; i++) if (Math.abs((i % N) + Math.floor(i / N) - wave) < 0.5 && turn[i] >= 1) { shown[i] = g[i] ^ 1; turn[i] = 0.5; } if (wave > N * 2 + 2) wave = -1; more = true; }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }
  function tap(i: number) {
    if (over) return;
    r.press(g, N, P.shape, i); taps.push(i); hint = -1;
    for (const j of r.reach(N, P.shape, i)) { turn[j] = 0; shown[j] = g[j] ^ 1; }
    const lit = g.filter((v) => v).length;
    api.tone("pluck", 0.7 + (lit / n) * 0.7, 0.45); api.buzz(4); api.save({ taps }); bar(); wake();
    if (lit === n) {
      over = true; wave = 0; const great = taps.length <= par;
      api.sound("surge"); api.chime(10); api.burst(api.width / 2, oy + (u * N) / 2, 4, 1.5); api.reward(4, 1 + Math.floor(N / 2) + (great ? 1 : 0), api.width / 2, oy + (u * N) / 2);
      if (great) api.say("Fewest taps!", api.width / 2, oy - 6, 4);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Taps", `${taps.length}`], ["Fewest possible", `${par}`]], perfect: great }), 1400);
    }
  }
  function bar() {
    api.status(`${taps.length} tap${taps.length === 1 ? "" : "s"} · par ${par}`);
    api.tools([
      { icon: "undo", label: "Undo", off: !taps.length || over, act: () => { const i = taps.pop(); if (i === undefined || over) return; r.press(g, N, P.shape, i); for (const j of r.reach(N, P.shape, i)) { turn[j] = 0; shown[j] = g[j] ^ 1; } api.sound("undo"); api.save({ taps }); bar(); wake(); } },
      { icon: "hint", label: "Hint", off: over, act: () => { if (over) return; const s = r.solve(g, N, P.shape); if (!s?.length) return; hint = s[0]; api.sound("hint"); api.hinted(); api.notice(`Tap the marked gem. ${s.length} tap${s.length === 1 ? "" : "s"} from here.`); wake(); } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return;
    const b = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - b.x - ox) / u), y = Math.floor((e.clientY - b.y - oy) / u);
    if (x >= 0 && y >= 0 && x < N && y < N) { api.notice(""); tap(y * N + x); }
  });
  layout(); bar(); if (!taps.length) api.notice(SHAPE[P.shape]);

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || turn.some((v) => v < 1)) return null;
      const s = r.solve(g, N, P.shape); if (!s?.length) return null;
      return [[ox + (s[0] % N + 0.5) * u, oy + (Math.floor(s[0] / N) + 0.5) * u]];
    },
  };
}

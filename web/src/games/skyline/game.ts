// Skyline: tap a square, then a height. Every row and column holds each height once, and the edge numbers count the towers seen.
import { frameNow } from "../../arcade/clock";
import { slab } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import * as r from "./rules";

export function start(api: Api): Handle {
  const P = r.make(api.daily ? 20 : api.level, Math.floor(api.random() * 1e9)), N = P.N, n = N * N;
  const ok = (v: any) => v && Array.isArray(v.g) && v.g.length === n && v.g.every((x: any, i: number) => (P.given[i] ? x === P.given[i] : Number.isInteger(x) && x >= 0 && x <= N));
  let g: number[] = ok(api.saved) ? api.saved.g.slice() : P.given.slice(), log: [number, number][] = [], sel = g.findIndex((v) => !v), over = false, frame = 0, last = 0, timer = 0, hint = -1, wave = -1, t = 0;
  const pop = new Float32Array(n).fill(1);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 40, ox = 0, oy = 0, padY = 0, padU = 40;
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr;
    padU = Math.min(58, (api.width - 16) / (N + 1)); u = Math.min((api.width - 8) / (N + 2), (api.height - padU - 30) / (N + 2), 76);
    ox = (api.width - u * (N + 2)) / 2 + u; oy = Math.max(4, (api.height - padU - 24 - u * (N + 2)) / 2) + u; padY = oy + u * (N + 1) + 16; wake();
  }
  const cellXY = (i: number): [number, number] => [ox + (i % N) * u, oy + Math.floor(i / N) * u];
  /** Where clue k sits, outside the grid. */
  function clueXY(k: number): [number, number] {
    const side = Math.floor(k / N), i = k % N;
    return side === 0 ? [ox + (i + 0.5) * u, oy - u * 0.5] : side === 1 ? [ox + (N + 0.5) * u, oy + (i + 0.5) * u] : side === 2 ? [ox + (i + 0.5) * u, oy + (N + 0.5) * u] : [ox - u * 0.5, oy + (i + 0.5) * u];
  }
  const padXY = (v: number): [number, number] => [api.width / 2 + (v - N / 2) * padU, padY];
  function clash(i: number) { const v = g[i]; if (!v) return false; const a = Math.floor(i / N), b = i % N; for (let j = 0; j < N; j++) { if (j !== b && g[a * N + j] === v) return true; if (j !== a && g[j * N + b] === v) return true; } return false; }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    c.textAlign = "center"; c.textBaseline = "middle";
    // Clues: green once the line is full and right, red when full and wrong.
    for (let k = 0; k < 4 * N; k++) {
      const v = P.clues[k]; if (!v) continue; const [x, y] = clueXY(k), l = r.lineOf(N, k).map((q) => g[q]), full = l.every((q) => q), good = full && r.seen(l) === v;
      c.fillStyle = full ? (good ? "rgba(60,200,140,.25)" : "rgba(255,90,110,.28)") : "transparent"; c.beginPath(); c.arc(x, y, u * 0.3, 0, 7); c.fill();
      c.font = `700 ${u * 0.4}px Figtree`; c.fillStyle = full && !good ? "#FF6B7F" : S.text; c.fillText(`${v}`, x, y + 1);
    }
    for (let i = 0; i < n; i++) {
      const [x, y] = cellXY(i), v = g[i], given = P.given[i] > 0, bad = clash(i);
      slab(c, x + 2, y + 2, u - 4, u - 4, u * 0.1, i === sel && !over ? mix(S.panel, "#FFD779", 0.3) : S.panel);
      if (i === hint) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.stroke(); }
      if (!v) continue;
      // A little tower, taller for higher numbers.
      const k = 1 + Math.sin(Math.min(1, pop[i]) * Math.PI) * 0.12, th = (u - 10) * (0.25 + 0.75 * (v / N)) * k, tw = u * 0.5, q = ramps[[2, 5, 1, 4, 0, 3][v - 1] ?? 0];
      { const wall = bad ? "#E0445A" : q[1], bx = x + (u - tw) / 2 - u * 0.04, by = y + u - 5 - th, side = u * 0.13, lean = u * 0.09; c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.ellipse(x + u * 0.54, y + u - 5, tw * 0.66, u * 0.06, 0, 0, 7); c.fill();
        c.fillStyle = mix(wall, "#000000", 0.38); c.beginPath(); c.moveTo(bx + tw, by); c.lineTo(bx + tw + side, by - lean); c.lineTo(bx + tw + side, y + u - 5 - lean); c.lineTo(bx + tw, y + u - 5); c.fill();
        c.fillStyle = mix(wall, "#ffffff", 0.45); c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + side, by - lean); c.lineTo(bx + tw + side, by - lean); c.lineTo(bx + tw, by); c.fill();
        const f = c.createLinearGradient(bx, 0, bx + tw, 0); f.addColorStop(0, mix(wall, "#ffffff", 0.2)); f.addColorStop(1, wall); c.fillStyle = f; c.fillRect(bx, by, tw, th);
        const ww = tw * 0.2, rows = Math.max(1, Math.floor((th - u * 0.06) / (u * 0.16))); for (let j = 0; j < rows; j++) for (let k2 = 0; k2 < 3; k2++) { c.fillStyle = (i * 7 + j * 3 + k2 * 5) % 4 ? "#FFE9A0" : "rgba(0,0,0,.3)"; c.fillRect(bx + tw * 0.1 + k2 * tw * 0.3, by + u * 0.06 + j * u * 0.16, ww, u * 0.08); } }
      c.font = `800 ${u * 0.36}px Figtree`; c.fillStyle = "#fff"; c.strokeStyle = "rgba(0,0,0,.4)"; c.lineWidth = 4; c.strokeText(`${v}`, x + u / 2, y + u * 0.74); c.fillText(`${v}`, x + u / 2, y + u * 0.74);
      if (given) { c.fillStyle = S.soft; c.beginPath(); c.arc(x + u * 0.16, y + u * 0.16, u * 0.04, 0, 7); c.fill(); }
    }
    // The height buttons and a clear button.
    for (let v = 0; v <= N; v++) {
      const [x, y] = padXY(v); slab(c, x - padU * 0.46, y, padU * 0.92, padU, 8, S.panel, 1);
      c.font = `700 ${padU * 0.42}px Figtree`; c.fillStyle = S.text; c.fillText(v ? `${v}` : "✕", x, y + padU / 2 + 1);
    }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; t += dt; let more = false;
    for (let i = 0; i < n; i++) if (pop[i] < 1) { pop[i] = Math.min(1, pop[i] + dt * 5); more = true; }
    if (wave >= 0) { wave += dt * 9; for (let i = 0; i < n; i++) if (Math.abs((i % N) + Math.floor(i / N) - wave) < 0.5 && pop[i] >= 1) pop[i] = 0.01; if (wave > N * 2 + 2) wave = -1; more = true; }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }
  function put(v: number) {
    if (over || sel < 0 || P.given[sel] || g[sel] === v) return;
    log.push([sel, g[sel]]); g[sel] = v; pop[sel] = 0.01; hint = -1;
    api.tone(v ? "pop" : "click", 0.8 + v * 0.08, 0.5); api.buzz(4);
    // A line just finished right rings out.
    for (let k = 0; k < 4 * N; k++) { if (!P.clues[k]) continue; const l = r.lineOf(N, k); if (l.includes(sel) && l.every((q) => g[q]) && r.seen(l.map((q) => g[q])) === P.clues[k]) { api.tone("chirp", 1 + P.clues[k] * 0.05, 0.3); break; } }
    api.save({ g }); bar(); wake();
    if (r.solved(P, g)) {
      over = true; wave = 0; api.sound("surge"); api.chime(10); api.burst(api.width / 2, oy + (u * N) / 2, 4, 1.5); api.reward(4, N - 2, api.width / 2, oy + (u * N) / 2);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Size", `${N} × ${N}`]] }), 1300);
    } else if (g.every((x) => x)) api.notice("Something isn't right: look for red towers and red numbers.");
    else api.notice("");
    // Move on to the next empty square.
    if (v && !over) { const k = [...Array(n).keys()].map((j) => (sel + j) % n).find((j) => !g[j]); if (k !== undefined) sel = k; }
  }
  function undo() { const l = log.pop(); if (!l || over) return; g[l[0]] = l[1]; sel = l[0]; api.sound("undo"); api.save({ g }); bar(); wake(); }
  function bar() {
    api.status(`${g.filter((v) => !v).length} empty`);
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length || over, act: undo },
      { icon: "hint", label: "Hint", off: over, act: () => {
        if (over) return;
        const wrong = g.findIndex((v, i) => v && v !== P.answer[i]), i = wrong >= 0 ? wrong : g.findIndex((v) => !v); if (i < 0) return;
        hint = i; sel = i; api.sound("hint"); api.hinted(); api.notice(wrong >= 0 ? "This tower is wrong." : `A ${P.answer[i]} goes here.`); wake();
      } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    if (y >= padY && y <= padY + padU) { for (let v = 0; v <= N; v++) if (Math.abs(x - padXY(v)[0]) < padU / 2) put(v); return; }
    const cx = Math.floor((x - ox) / u), cy = Math.floor((y - oy) / u);
    if (cx >= 0 && cy >= 0 && cx < N && cy < N) { const i = cy * N + cx; if (P.given[i]) { api.sound("blocked", 0.4); return; } sel = i; api.sound("select", 0.4); wake(); }
  });
  const keys = (e: KeyboardEvent) => { if (api.paused || over) return; const v = Number(e.key); if (Number.isInteger(v) && v >= 1 && v <= N) put(v); else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") put(0); };
  addEventListener("keydown", keys);
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener("keydown", keys); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      const i = g.findIndex((v, k) => v !== P.answer[k]); if (i < 0) return null;
      if (sel !== i) { const [x, y] = cellXY(i); return [[x + u / 2, y + u / 2]]; }
      const [x, y] = padXY(P.answer[i]); return [[x, y + padU / 2]];
    },
  };
}

// Cross Sums: tap a square, then a digit. Each run of squares adds up to the clue before it, with no digit twice.
import { frameNow } from "../../arcade/clock";
import { slab, tray } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix } from "../../art";
import * as r from "./rules";

export function start(api: Api): Handle {
  const P = r.make(api.daily ? 20 : api.level, Math.floor(api.random() * 1e9)), n = P.w * P.h;
  const ok = (v: any) => v && Array.isArray(v.g) && v.g.length === n && v.g.every((x: any, i: number) => (P.given[i] ? x === P.given[i] : P.white[i] ? Number.isInteger(x) && x >= 0 && x <= 9 : x === 0));
  let g: number[] = ok(api.saved) ? api.saved.g.slice() : P.given.slice(), log: [number, number][] = [], over = false, frame = 0, last = 0, timer = 0, hint = -1, wave = -1;
  let sel = g.findIndex((v, i) => P.white[i] && !v);
  const pop = new Float32Array(n).fill(1);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 40, ox = 0, oy = 0, padY = 0, padU = 36;
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr;
    padU = Math.min(52, (api.width - 12) / 5.2); u = Math.min((api.width - 8) / P.w, (api.height - padU * 2 - 40) / P.h, 76);
    ox = (api.width - u * P.w) / 2; oy = Math.max(4, (api.height - padU * 2 - 30 - u * P.h) / 2); padY = oy + u * P.h + 18; wake();
  }
  // The pad: 1 to 9 in two rows, and clear.
  const padXY = (v: number): [number, number] => { const row = v === 0 || v > 5 ? 1 : 0, col = v === 0 ? 4 : row ? v - 6 : v - 1; return [api.width / 2 + (col - 2) * padU * 1.05, padY + row * (padU + 8)]; };
  const runState = (q: r.Run) => { const vals = q.cells.map((x) => g[x]), full = vals.every((v) => v), dup = new Set(vals.filter((v) => v)).size !== vals.filter((v) => v).length; return { full, dup, good: full && !dup && vals.reduce((a, b) => a + b, 0) === q.sum }; };
  function bad(i: number) { return P.runs.some((q) => q.cells.includes(i) && g[i] && q.cells.some((x) => x !== i && g[x] === g[i])); }
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height); tray(c, ox, oy, u * P.w, u * P.h, api.look.scheme.line, 4); c.textAlign = "center"; c.textBaseline = "middle";
    for (let i = 0; i < n; i++) {
      const x = ox + (i % P.w) * u, y = oy + Math.floor(i / P.w) * u;
      if (!P.white[i]) {
        c.fillStyle = S.light ? "#3A4456" : "#0E141E"; c.fillRect(x + 1, y + 1, u - 2, u - 2);
        const down = P.runs.find((q) => !q.across && q.head === i), across = P.runs.find((q) => q.across && q.head === i);
        if (down || across) { c.strokeStyle = "rgba(255,255,255,.25)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 2, y + 2); c.lineTo(x + u - 2, y + u - 2); c.stroke(); }
        c.font = `700 ${u * 0.27}px Figtree`;
        if (down) { const st = runState(down); c.fillStyle = st.good ? "#4FD8A8" : st.full ? "#FF8A9B" : "#fff"; c.fillText(`${down.sum}`, x + u * 0.3, y + u * 0.72); }
        if (across) { const st = runState(across); c.fillStyle = st.good ? "#4FD8A8" : st.full ? "#FF8A9B" : "#fff"; c.fillText(`${across.sum}`, x + u * 0.7, y + u * 0.3); }
        continue;
      }
      c.fillStyle = i === sel && !over ? mix(S.panel, "#FFD779", 0.35) : P.given[i] ? mix(S.panel, S.text, 0.08) : S.panel; c.fillRect(x + 1, y + 1, u - 2, u - 2);
      if (i === hint) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.strokeRect(x + 2.5, y + 2.5, u - 5, u - 5); }
      if (g[i]) { const k = 1 + Math.sin(Math.min(1, pop[i]) * Math.PI) * 0.2; c.font = `${P.given[i] ? 600 : 800} ${u * 0.5 * k}px Figtree`; c.fillStyle = bad(i) ? "#FF6B7F" : P.given[i] ? S.soft : S.text; c.fillText(`${g[i]}`, x + u / 2, y + u / 2 + 1); }
    }
    for (let v = 0; v <= 9; v++) { const [x, y] = padXY(v); slab(c, x - padU / 2, y, padU, padU, 8, S.panel, 1); c.fillStyle = S.text; c.font = `700 ${padU * 0.42}px Figtree`; c.fillText(v ? `${v}` : "✕", x, y + padU / 2 + 1); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; let more = false;
    for (let i = 0; i < n; i++) if (pop[i] < 1) { pop[i] = Math.min(1, pop[i] + dt * 5); more = true; }
    if (wave >= 0) { wave += dt * 9; for (let i = 0; i < n; i++) if (P.white[i] && Math.abs((i % P.w) + Math.floor(i / P.w) - wave) < 0.5 && pop[i] >= 1) pop[i] = 0.01; if (wave > P.w + P.h + 2) wave = -1; more = true; }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }
  function put(v: number) {
    if (over || sel < 0 || P.given[sel] || g[sel] === v) return;
    log.push([sel, g[sel]]); g[sel] = v; pop[sel] = 0.01; hint = -1; api.tone(v ? "pop" : "click", 0.8 + v * 0.04, 0.45); api.buzz(4);
    if (P.runs.some((q) => q.cells.includes(sel) && runState(q).good)) api.tone("chirp", 1.1, 0.3);
    api.save({ g }); bar(); wake();
    const done = P.white.every((w, i) => !w || g[i]) && P.runs.every((q) => runState(q).good);
    if (done) { over = true; wave = 0; api.sound("surge"); api.chime(10); api.burst(api.width / 2, oy + (u * P.h) / 2, 4, 1.5); api.reward(4, 1 + Math.floor(P.w / 2), api.width / 2, oy + (u * P.h) / 2); timer = window.setTimeout(() => api.end({ won: true, figures: [["Size", `${P.w} × ${P.h}`]] }), 1300); return; }
    if (P.white.every((w, i) => !w || g[i])) api.notice("Something doesn't add up: look for red numbers."); else api.notice("");
    if (v) { const k = [...Array(n).keys()].map((j) => (sel + j) % n).find((j) => P.white[j] && !g[j]); if (k !== undefined) sel = k; }
  }
  function bar() {
    api.status(`${P.white.filter((w, i) => w && !g[i]).length} empty`);
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length || over, act: () => { const l = log.pop(); if (!l || over) return; g[l[0]] = l[1]; sel = l[0]; api.sound("undo"); api.save({ g }); bar(); wake(); } },
      { icon: "hint", label: "Hint", off: over, act: () => { if (over) return; const wrong = g.findIndex((v, i) => v && v !== P.answer[i]), i = wrong >= 0 ? wrong : g.findIndex((v, k) => P.white[k] && !v); if (i < 0) return; hint = i; sel = i; api.sound("hint"); api.hinted(); api.notice(wrong >= 0 ? "This digit is wrong." : `A ${P.answer[i]} goes here.`); wake(); } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    for (let v = 0; v <= 9; v++) { const [px, py] = padXY(v); if (Math.abs(x - px) <= padU / 2 && y >= py && y <= py + padU) { put(v); return; } }
    const cx = Math.floor((x - ox) / u), cy = Math.floor((y - oy) / u);
    if (cx >= 0 && cy >= 0 && cx < P.w && cy < P.h) { const i = cy * P.w + cx; if (!P.white[i] || P.given[i]) { api.sound("blocked", 0.4); return; } sel = i; api.sound("select", 0.4); wake(); }
  });
  const keys = (e: KeyboardEvent) => { if (api.paused || over) return; const v = Number(e.key); if (Number.isInteger(v) && v >= 1 && v <= 9) put(v); else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") put(0); };
  addEventListener("keydown", keys);
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener("keydown", keys); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      const i = g.findIndex((v, k) => P.white[k] && v !== P.answer[k]); if (i < 0) return null;
      if (sel !== i) return [[ox + (i % P.w + 0.5) * u, oy + (Math.floor(i / P.w) + 0.5) * u]];
      const [x, y] = padXY(P.answer[i]); return [[x, y + padU / 2]];
    },
  };
}

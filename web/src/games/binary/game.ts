// Zero One: tap to place sapphires and rubies so the rows and columns follow the rules.
import { frameNow } from "../../arcade/clock";
import { slab, tray } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix } from "../../art";
import * as r from "./rules";

const GEM = [1, 2];

export function start(api: Api): Handle {
  const p = r.make(api.daily ? 20 : api.level, Math.floor(api.random() * 1e9)), N = p.N, n = N * N;
  const valid = (v: any) => v && Array.isArray(v.g) && v.g.length === n && v.g.every((x: any, i: number) => (p.clues[i] >= 0 ? x === p.clues[i] : x === -1 || x === 0 || x === 1)) && Array.isArray(v.log) && v.log.every((e: any) => Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0 && e[0] < n && p.clues[e[0]] < 0 && [-1, 0, 1].includes(e[1]));
  let g: number[] = valid(api.saved) ? api.saved.g : p.clues.slice(), log: [number, number][] = valid(api.saved) ? api.saved.log : [], over = false, frame = 0, last = 0, timer = 0, hint = -1, wave = -1;
  const pop = new Float32Array(n);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 40, ox = 0, oy = 0;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 16) / N, (api.height - 16) / N, 80); ox = (api.width - u * N) / 2; oy = (api.height - u * N) / 2; wake(); }
  /** Cells taking part in a broken rule. */
  function broken(): Set<number> {
    const out = new Set<number>();
    for (let k = 0; k < N; k++) for (const across of [true, false]) {
      const at = (i: number) => (across ? k * N + i : i * N + k);
      for (let i = 0; i + 2 < N; i++) { const a = g[at(i)]; if (a >= 0 && a === g[at(i + 1)] && a === g[at(i + 2)]) [i, i + 1, i + 2].forEach((j) => out.add(at(j))); }
      for (const v of [0, 1]) { const cells = Array.from({ length: N }, (_, i) => at(i)).filter((j) => g[j] === v); if (cells.length > N / 2) cells.forEach((j) => out.add(j)); }
    }
    for (const across of [true, false]) { const lines = Array.from({ length: N }, (_, k) => Array.from({ length: N }, (_, i) => (across ? k * N + i : i * N + k))); for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) if (lines[a].every((j, i) => g[j] >= 0 && g[j] === g[lines[b][i]])) [...lines[a], ...lines[b]].forEach((j) => out.add(j)); }
    return out;
  }
  function draw() {
    const S = api.look.scheme, bad = broken();
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height); tray(c, ox, oy, u * N, u * N, api.look.scheme.line, 7);
    for (let i = 0; i < n; i++) {
      const x = ox + (i % N) * u, y = oy + Math.floor(i / N) * u, given = p.clues[i] >= 0;
      slab(c, x + 2, y + 2, u - 4, u - 4, u * 0.14, bad.has(i) ? "rgba(230,60,80,.28)" : given ? mix(S.panel, S.text, 0.08) : S.panel);
      if (i === hint) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.stroke(); }
      if (g[i] >= 0) { const k = 1 + Math.sin(Math.min(1, pop[i]) * Math.PI) * 0.15; drawGem(c, GEM[g[i]], x + u / 2, y + u / 2, u * 0.32 * k); if (given) { c.fillStyle = S.light ? "rgba(0,0,0,.35)" : "rgba(255,255,255,.4)"; c.beginPath(); c.arc(x + u * 0.84, y + u * 0.16, u * 0.05, 0, 7); c.fill(); } }
    }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; let more = false;
    for (let i = 0; i < n; i++) if (pop[i] > 0 && pop[i] < 1) { pop[i] = Math.min(1, pop[i] + dt * 5); more = true; }
    if (wave >= 0) { wave += dt * 10; for (let i = 0; i < n; i++) { const d = (i % N) + Math.floor(i / N); if (Math.abs(d - wave) < 0.6 && pop[i] >= 1) pop[i] = 0.01; } if (wave > N * 2 + 2) wave = -1; more = true; }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }
  function set(i: number, v: number) {
    log = [...log, [i, g[i]] as [number, number]].slice(-300); g[i] = v; pop[i] = 0.01; hint = -1;
    api.tone(v < 0 ? "click" : "pop", v === 1 ? 1.2 : 0.95, 0.5); api.buzz(4);
    api.save({ g, log }); bar(); wake();
    if (g.every((x) => x >= 0) && r.fine(g, N)) {
      over = true; wave = 0; api.sound("surge"); api.chime(10); api.burst(api.width / 2, api.height / 2, GEM[0], 1.6); api.reward(GEM[1], 1 + Math.floor(N / 3), api.width / 2, api.height / 2);
      timer = window.setTimeout(() => api.end({ won: true, figures: [["Size", `${N} × ${N}`]] }), 1300);
    } else if (g.every((x) => x >= 0)) api.notice("Something breaks a rule: look for the red squares.");
    else api.notice("");
  }
  function tap(i: number) { if (over || p.clues[i] >= 0) return; set(i, g[i] === -1 ? 0 : g[i] === 0 ? 1 : -1); }
  function undo() { const last2 = log[log.length - 1]; if (!last2 || over) return; log = log.slice(0, -1); g[last2[0]] = last2[1]; api.sound("undo"); api.save({ g, log }); bar(); wake(); }
  function bar() {
    api.status(`${g.filter((x) => x < 0).length} empty`);
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length || over, act: undo },
      { icon: "hint", label: "Hint", off: over, act: () => {
        if (over) return;
        // A wrong gem first, else an empty square the answer fills.
        const wrong = g.findIndex((x, i) => x >= 0 && x !== p.answer[i]), empty = g.findIndex((x) => x < 0), i = wrong >= 0 ? wrong : empty;
        if (i < 0) return; hint = i; api.sound("hint"); api.hinted(); api.notice(wrong >= 0 ? "This gem cannot stay." : "Look here."); wake();
      } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => { if (api.paused) return; const rect = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - rect.x - ox) / u), y = Math.floor((e.clientY - rect.y - oy) / u); if (x >= 0 && y >= 0 && x < N && y < N) tap(y * N + x); });
  layout(); bar();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      const i = g.findIndex((x, k) => x !== p.answer[k]); if (i < 0) return null;
      return [[ox + (i % N + 0.5) * u, oy + (Math.floor(i / N) + 0.5) * u]];
    },
  };
}

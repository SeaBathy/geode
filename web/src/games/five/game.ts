// Five in a Row against the computer or a friend. Tap a point to place a gem.
import { frameNow } from "../../arcade/clock";
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { Board3D, type Piece3 } from "../../arcade/board3d";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

type Skill = "easy" | "medium" | "hard";
interface Saved { moves: number[]; first: number }
const GEM = [0, 1, 2];

export function start(api: Api): Handle {
  const friend = api.variant === "friend", skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as Skill, size = r.N * r.N;
  const replay = (moves: number[], first: number) => { const b = Array(size).fill(0); let who = first, won: number[] = []; for (const m of moves) { if (!Number.isInteger(m) || m < 0 || m >= size || b[m] || won.length) return null; b[m] = who; won = r.line(b, m); who = 3 - who; } return { b, who, won }; };
  const fresh = (): Saved => ({ moves: [], first: friend ? 1 : runOf(runKey("five", api.variant)).plays % 2 ? 2 : 1 });
  let k: Saved = api.saved && Array.isArray(api.saved.moves) && (api.saved.first === 1 || api.saved.first === 2) && replay(api.saved.moves, api.saved.first) ? api.saved : fresh();
  let { b, who, won } = replay(k.moves, k.first)!;
  let dropAt = 0, thinking = 0, timer = 0, over = false, frame = 0, last = 0, hint = -1, glow = 0, loaded = true;
  const full = () => k.moves.length >= size, mine = () => !over && !thinking && !won.length && !full() && (friend || who === 1);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  // A real wooden board with glossy gem stones, where the phone can draw it.
  const d3 = Board3D.make(api.host, canvas, r.N, r.N, "#5A3A20");
  let dpr = 1, u = 26, ox = 0, oy = 0;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 20) / r.N, (api.height - 70) / r.N, 60); ox = (api.width - u * r.N) / 2; oy = (api.height - u * r.N) / 2 + 14;
    if (d3) { d3.resize(api.width, api.height, 50, 12); const [l, t, w] = d3.outline(); ox = l; oy = t; u = w / r.N; }
    wake(); }
  const mid = (i: number): [number, number] => d3 ? d3.screen(i % r.N, Math.floor(i / r.N)) : [ox + (i % r.N + 0.5) * u, oy + (Math.floor(i / r.N) + 0.5) * u];
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    const lastMove = k.moves.at(-1);
    if (d3) {
      d3.paint(`${lastMove} ${hint} ${S.light}`, (g, px) => {
        const wood = g.createLinearGradient(0, 0, px * r.N, px * r.N); wood.addColorStop(0, "#D9AE6E"); wood.addColorStop(1, "#C09050"); g.fillStyle = wood; g.fillRect(0, 0, px * r.N, px * r.N);
        g.globalAlpha = 0.08; for (let y = 0; y < px * r.N; y += 6) { g.fillStyle = (y / 6) % 3 ? "#6B4520" : "#FFF0D0"; g.fillRect(0, y + Math.sin(y * 0.05) * 2, px * r.N, 2); } g.globalAlpha = 1;
        g.strokeStyle = "rgba(45,25,8,.85)"; g.lineWidth = 5;
        for (let i = 0; i < r.N; i++) { g.beginPath(); g.moveTo(px / 2, (i + 0.5) * px); g.lineTo((r.N - 0.5) * px, (i + 0.5) * px); g.moveTo((i + 0.5) * px, px / 2); g.lineTo((i + 0.5) * px, (r.N - 0.5) * px); g.stroke(); }
        g.fillStyle = "rgba(50,30,10,.8)"; for (const [a, bb] of [[3, 3], [3, 9], [9, 3], [9, 9], [6, 6]]) { g.beginPath(); g.arc((a + 0.5) * px, (bb + 0.5) * px, 7, 0, 7); g.fill(); }
        const ring = (i: number, w: number) => { g.strokeStyle = "#FFD84A"; g.lineWidth = w; g.beginPath(); g.arc((i % r.N + 0.5) * px, (Math.floor(i / r.N) + 0.5) * px, px * 0.47, 0, 7); g.stroke(); };
        if (lastMove !== undefined) ring(lastMove, 6); if (hint >= 0) ring(hint, 10);
      });
      const list: Piece3[] = [];
      for (let i = 0; i < size; i++) if (b[i]) { const win = won.includes(i), fresh = i === lastMove ? Math.max(0, 1 - (performance.now() - dropAt) / 260) : 0;
        list.push({ kind: "stone", col: i % r.N, row: Math.floor(i / r.N), colour: mix(ramps[GEM[b[i]]][1], "#000", 0.1), lift: fresh * fresh * 2.5 + (win ? 0.15 + 0.15 * Math.sin(glow * 10 + i) : 0), scale: api.look.colourblind && b[i] === 2 ? 0.85 : 1 }); }
      d3.draw(list);
    } else {
    c.beginPath(); c.roundRect(ox - 6, oy - 6, u * r.N + 12, u * r.N + 12, 12); c.fillStyle = S.light ? "#D9B77E" : "#6B4E2E"; c.fill();
    c.strokeStyle = S.light ? "rgba(60,40,20,.55)" : "rgba(255,230,190,.35)"; c.lineWidth = 1;
    for (let i = 0; i < r.N; i++) { c.beginPath(); c.moveTo(ox + u / 2, oy + (i + 0.5) * u); c.lineTo(ox + (r.N - 0.5) * u, oy + (i + 0.5) * u); c.moveTo(ox + (i + 0.5) * u, oy + u / 2); c.lineTo(ox + (i + 0.5) * u, oy + (r.N - 0.5) * u); c.stroke(); }
    for (let i = 0; i < size; i++) {
      if (!b[i]) continue; const [x, y] = mid(i), win = won.includes(i);
      c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.arc(x, y + 2, u * 0.42, 0, 7); c.fill();
      drawGem(c, GEM[b[i]], x, y, u * (0.42 + (win ? 0.06 * Math.sin(glow * 10) : 0)));
      if (api.look.colourblind && b[i] === 2) { c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, u * 0.46, 0, 7); c.stroke(); }
      if (i === lastMove && !win) { c.strokeStyle = "#FFE27A"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, u * 0.5, 0, 7); c.stroke(); }
    }
    if (hint >= 0) { const [x, y] = mid(hint); c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.beginPath(); c.arc(x, y, u * 0.4, 0, 7); c.stroke(); }
    }
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = "600 15px Figtree"; c.fillStyle = S.soft;
    c.fillText(over ? "" : friend ? (who === 1 ? "Sapphire to play" : "Ruby to play") : thinking || who === 2 ? "Thinking…" : "Your move · five in a line wins", api.width / 2, oy - 22);
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; if (won.length) glow += dt; draw(); if ((won.length && glow < 3 || performance.now() - dropAt < 300) && !frame) frame = requestAnimationFrame(tick); }
  function play(i: number) {
    b[i] = who; k.moves.push(i); dropAt = performance.now(); won = r.line(b, i); hint = -1;
    const [x, y] = mid(i); api.sound("select", 0.6); api.buzz(5); if (!friend && who === 1) api.burst(x, y, GEM[1], 0.2);
    who = 3 - who; api.save(k); next();
  }
  function next() {
    bar(); wake();
    if (won.length || full()) return finish();
    if (!friend && who === 2) { thinking = window.setTimeout(() => { thinking = 0; play(r.choose(b, 2, skill, Math.random)); }, (api.look.calm ? 120 : 420) + (loaded ? 1200 : 0)); loaded = false; }
  }
  function finish() {
    over = true; bar(); glow = 0; wake();
    const winner = won.length ? b[won[0]] : 0, fig: [string, string][] = [["Moves", `${Math.ceil(k.moves.length / 2)}`]];
    won.forEach((i, n) => setTimeout(() => { const [x, y] = mid(i); api.burst(x, y, GEM[winner], 0.9); api.chime(4 + n); }, 100 + n * 110));
    if (friend) { timer = window.setTimeout(() => api.end({ won: false, title: !winner ? "A draw" : winner === 1 ? "Sapphire wins!" : "Ruby wins!", figures: fig }), 1300); return; }
    if (winner === 1) api.reward(GEM[1], skill === "hard" ? 5 : skill === "medium" ? 3 : 2, api.width / 2, api.height / 2);
    timer = window.setTimeout(() => api.end(winner === 1 ? { won: true, figures: fig, perfect: k.moves.length <= 30 } : { won: false, title: winner ? "The computer wins" : "A draw", text: "Block any open line of three before it grows.", figures: fig, undo }), 1300);
  }
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); thinking = 0;
    let n = k.moves.length - 1;
    while (!friend && n >= 0 && replay(k.moves.slice(0, n), k.first)!.who !== 1) n--;
    if (n < 0) return;
    k.moves = k.moves.slice(0, n); ({ b, who, won } = replay(k.moves, k.first)!); over = false; hint = -1;
    api.sound("undo"); api.save(k); next();
  }
  function bar() {
    api.status("");
    api.tools([
      { icon: "undo", label: "Undo", off: over || !k.moves.length, act: undo },
      { icon: "hint", label: "Hint", off: !mine(), act: () => { if (!mine()) return; hint = r.choose(b, who, "hard", () => 0.5); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!mine() || api.paused) return;
    const rect = canvas.getBoundingClientRect(), cell = d3 ? d3.cellAt(e.clientX - rect.x, e.clientY - rect.y) : null, x = d3 ? (cell ? cell[0] : -1) : Math.floor((e.clientX - rect.x - ox) / u), y = d3 ? (cell ? cell[1] : -1) : Math.floor((e.clientY - rect.y - oy) / u);
    if (x < 0 || y < 0 || x >= r.N || y >= r.N || b[y * r.N + x]) return;
    play(y * r.N + x);
  });
  layout(); next();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); d3?.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null { return mine() ? [mid(r.choose(b, who, "hard", Math.random))] : null; },
  };
}

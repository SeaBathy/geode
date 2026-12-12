// Five in a Row against the computer or a friend. Tap a point to place a gem.
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem } from "../../art";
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
  let thinking = 0, timer = 0, over = false, frame = 0, last = 0, hint = -1, glow = 0, loaded = true;
  const full = () => k.moves.length >= size, mine = () => !over && !thinking && !won.length && !full() && (friend || who === 1);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 26, ox = 0, oy = 0;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 20) / r.N, (api.height - 70) / r.N, 60); ox = (api.width - u * r.N) / 2; oy = (api.height - u * r.N) / 2 + 14; wake(); }
  const mid = (i: number): [number, number] => [ox + (i % r.N + 0.5) * u, oy + (Math.floor(i / r.N) + 0.5) * u];
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    c.beginPath(); c.roundRect(ox - 6, oy - 6, u * r.N + 12, u * r.N + 12, 12); c.fillStyle = S.light ? "#D9B77E" : "#6B4E2E"; c.fill();
    c.strokeStyle = S.light ? "rgba(60,40,20,.55)" : "rgba(255,230,190,.35)"; c.lineWidth = 1;
    for (let i = 0; i < r.N; i++) { c.beginPath(); c.moveTo(ox + u / 2, oy + (i + 0.5) * u); c.lineTo(ox + (r.N - 0.5) * u, oy + (i + 0.5) * u); c.moveTo(ox + (i + 0.5) * u, oy + u / 2); c.lineTo(ox + (i + 0.5) * u, oy + (r.N - 0.5) * u); c.stroke(); }
    const lastMove = k.moves.at(-1);
    for (let i = 0; i < size; i++) {
      if (!b[i]) continue; const [x, y] = mid(i), win = won.includes(i);
      c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.arc(x, y + 2, u * 0.42, 0, 7); c.fill();
      drawGem(c, GEM[b[i]], x, y, u * (0.42 + (win ? 0.06 * Math.sin(glow * 10) : 0)));
      if (api.look.colourblind && b[i] === 2) { c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, u * 0.46, 0, 7); c.stroke(); }
      if (i === lastMove && !win) { c.strokeStyle = "#FFE27A"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, u * 0.5, 0, 7); c.stroke(); }
    }
    if (hint >= 0) { const [x, y] = mid(hint); c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.beginPath(); c.arc(x, y, u * 0.4, 0, 7); c.stroke(); }
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = "600 15px Figtree"; c.fillStyle = S.soft;
    c.fillText(over ? "" : friend ? (who === 1 ? "Sapphire to play" : "Ruby to play") : thinking || who === 2 ? "Thinking…" : "Your move · five in a line wins", api.width / 2, oy - 22);
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0; if (won.length) glow += dt; draw(); if ((won.length && glow < 3) && !frame) frame = requestAnimationFrame(tick); }
  function play(i: number) {
    b[i] = who; k.moves.push(i); won = r.line(b, i); hint = -1;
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
    const rect = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - rect.x - ox) / u), y = Math.floor((e.clientY - rect.y - oy) / u);
    if (x < 0 || y < 0 || x >= r.N || y >= r.N || b[y * r.N + x]) return;
    play(y * r.N + x);
  });
  layout(); next();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null { return mine() ? [mid(r.choose(b, who, "hard", Math.random))] : null; },
  };
}

// Nine Boards against the computer or a friend. Win three small boards in a row.
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

interface Saved { moves: number[]; first: number }
const GEM = [0, 0, 2];

export function start(api: Api): Handle {
  const friend = api.variant === "friend", skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as r.Skill;
  const NAMES = friend ? ["", "Sapphire", "Ruby"] : ["", "You", "Computer"], human = (p: number) => p === 1 || friend;
  const kept = api.saved as Saved | undefined;
  let k: Saved = kept && (kept.first === 1 || kept.first === 2) && r.replay(kept.first, kept.moves) ? kept : { moves: [], first: runOf(runKey("nine", api.variant)).plays % 2 ? 2 : 1 };
  let s = r.replay(k.first, k.moves)!; if (r.winner(s)) { k = { moves: [], first: k.first }; s = r.begin(k.first); }
  let over = false, thinking = 0, timer = 0, loaded = true, frame = 0, last = 0, hint = -1, lastMove = k.moves[k.moves.length - 1] ?? -1;
  const pop = new Float32Array(81).fill(1);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let dpr = 1, u = 36, ox = 0, oy = 0, gap = 6;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; gap = 8; u = Math.min((api.width - 12 - gap * 2) / 9, (api.height - 70 - gap * 2) / 9, 56); ox = (api.width - u * 9 - gap * 2) / 2; oy = (api.height - u * 9 - gap * 2) / 2 + 14; wake(); }
  const cellXY = (i: number): [number, number] => { const b = Math.floor(i / 9), q = i % 9, bx = b % 3, by = Math.floor(b / 3); return [ox + bx * (u * 3 + gap) + (q % 3) * u, oy + by * (u * 3 + gap) + Math.floor(q / 3) * u]; };
  const ready = () => !over && !thinking && !timer && human(s.turn);
  function draw() {
    const S = api.look.scheme, open = new Set(r.moves(s).map((m) => Math.floor(m / 9)));
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height); c.textAlign = "center"; c.textBaseline = "middle";
    for (let b = 0; b < 9; b++) {
      const [x, y] = cellXY(b * 9), live = ready() && open.has(b);
      c.fillStyle = live ? mix(S.panel, ramps[GEM[s.turn]][1], 0.22) : S.panel; c.beginPath(); c.roundRect(x - 2, y - 2, u * 3 + 4, u * 3 + 4, 8); c.fill();
      if (live) { c.strokeStyle = ramps[GEM[s.turn]][2]; c.lineWidth = 2; c.stroke(); }
      c.strokeStyle = S.line; c.lineWidth = 1; for (let k2 = 1; k2 < 3; k2++) { c.beginPath(); c.moveTo(x + k2 * u, y + 4); c.lineTo(x + k2 * u, y + u * 3 - 4); c.moveTo(x + 4, y + k2 * u); c.lineTo(x + u * 3 - 4, y + k2 * u); c.stroke(); }
    }
    for (let i = 0; i < 81; i++) {
      const v = s.cells[i]; const [x, y] = cellXY(i);
      if (i === hint) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.strokeRect(x + 3, y + 3, u - 6, u - 6); }
      if (!v) continue;
      const k2 = 1 + Math.sin(Math.min(1, pop[i]) * Math.PI) * 0.25; c.globalAlpha = s.boards[Math.floor(i / 9)] ? 0.35 : 1; drawGem(c, GEM[v], x + u / 2, y + u / 2, u * 0.32 * k2); c.globalAlpha = 1;
      if (i === lastMove) { c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 2; c.beginPath(); c.arc(x + u / 2, y + u / 2, u * 0.42, 0, 7); c.stroke(); }
    }
    // Won boards wear one big gem.
    for (let b = 0; b < 9; b++) { const w = s.boards[b]; if (!w || w === 3) continue; const [x, y] = cellXY(b * 9); drawGem(c, GEM[w], x + u * 1.5, y + u * 1.5, u * 1.15); }
    c.font = "600 15px Figtree"; c.fillStyle = S.soft;
    c.fillText(over ? "" : thinking ? "Thinking…" : friend ? `${NAMES[s.turn]} to play` : s.turn === 1 ? "Your move" : "", api.width / 2, oy - 22);
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0; let more = false; for (let i = 0; i < 81; i++) if (pop[i] < 1) { pop[i] = Math.min(1, pop[i] + dt * 4); more = true; } draw(); if ((more) && !frame) frame = requestAnimationFrame(tick); }
  function move(i: number) {
    const by = s.turn, before = s.boards.slice(); s = r.play(s, i); k.moves.push(i); lastMove = i; pop[i] = 0.01; hint = -1; api.save(k);
    api.tone("pop", by === 1 ? 1 : 0.85, 0.5); api.buzz(4);
    const b = Math.floor(i / 9);
    if (s.boards[b] && !before[b] && s.boards[b] !== 3) { const [x, y] = cellXY(b * 9); api.tone("sparkle", 1.1, 0.6); api.burst(x + u * 1.5, y + u * 1.5, GEM[by], 0.8); if (human(by) && !friend) { api.say("Board won!", x + u * 1.5, y, GEM[by]); api.reward(GEM[by], 1, x + u * 1.5, y + u * 1.5); } }
    if (r.winner(s)) { finish(); return; }
    next();
  }
  function next() {
    bar(); wake();
    if (!human(s.turn)) { thinking = window.setTimeout(() => { thinking = 0; move(r.choose(s, skill, Math.random)); }, (api.look.calm ? 200 : 600) + (loaded ? 1200 : 0)); bar(); }
    loaded = false;
  }
  function finish() {
    over = true; bar(); wake(); const w = r.winner(s), boards = (p: number) => s.boards.filter((b) => b === p).length, figures: [string, string][] = [[NAMES[1], `${boards(1)} boards`], [NAMES[2], `${boards(2)} boards`]];
    if (friend) { api.sound("surge"); timer = window.setTimeout(() => api.end({ won: false, title: w === 3 ? "A draw" : `${NAMES[w]} wins!`, figures }), 1200); return; }
    if (w === 1) { api.sound("surge"); for (let q = 0; q < 5; q++) setTimeout(() => api.burst(api.width * (0.15 + q * 0.17), api.height * 0.4, GEM[1], 1), q * 90); api.reward(4, skill === "hard" ? 6 : skill === "medium" ? 4 : 2, api.width / 2, api.height / 2); timer = window.setTimeout(() => api.end({ won: true, figures, perfect: boards(2) === 0 }), 1200); }
    else timer = window.setTimeout(() => api.end(w === 3 ? { won: false, title: "A draw", figures } : { won: false, title: "The computer wins", text: "Every move picks your opponent's next board. Don't send them somewhere they can win.", figures, undo }), 1200);
  }
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); thinking = 0; timer = 0;
    let i = k.moves.length - 1; const who = (n: number) => r.replay(k.first, k.moves.slice(0, n))!.turn; while (i >= 0 && !human(who(i))) i--; if (i < 0) return;
    k.moves = k.moves.slice(0, i); s = r.replay(k.first, k.moves)!; lastMove = k.moves[k.moves.length - 1] ?? -1; over = false; api.sound("undo"); api.save(k); next();
  }
  function bar() {
    api.status("");
    api.tools([
      { icon: "undo", label: "Undo", off: friend || !k.moves.length || (over && r.winner(s) === 1), act: undo },
      { icon: "hint", label: "Hint", off: friend || !ready(), act: () => { if (!ready()) return; hint = r.choose(s, "hard", () => 0.5); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!ready() || api.paused) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    for (let i = 0; i < 81; i++) { const [cx, cy] = cellXY(i); if (x >= cx && x < cx + u && y >= cy && y < cy + u) { if (r.moves(s).includes(i)) move(i); else { api.sound("blocked", 0.5); api.notice(s.next >= 0 && !s.boards[s.next] ? "You must play in the lit board." : "That square is taken."); } return; } }
  });
  layout(); next();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null { if (!ready()) return null; const i = r.choose(s, "medium", Math.random), [x, y] = cellXY(i); return [[x + u / 2, y + u / 2]]; },
  };
}

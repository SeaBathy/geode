// Nine Boards against the computer or a friend. Win three small boards in a row.
import { frameNow } from "../../arcade/clock";
import { type C, Prints, grit, linear, radial, words } from "../../arcade/paint";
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
  let dpr = 1, u = 36, ox = 0, oy = 0, gap = 6, W = 360, H = 600, base: HTMLCanvasElement | null = null;
  const prints = new Prints(), PAD = 13;
  function layout() { prints.clear(); W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; base = null; gap = 11; const flat = W > H * 1.3; u = Math.min((W - 8 - PAD * 2 - gap * 2) / 9, (H - (flat ? 14 : 48) - PAD * 2 - gap * 2) / 9, 66); ox = (W - u * 9 - gap * 2) / 2; oy = (H - u * 9 - gap * 2) / 2 + (flat ? 0 : 13); wake(); }
  const cellXY = (i: number): [number, number] => { const b = Math.floor(i / 9), q = i % 9, bx = b % 3, by = Math.floor(b / 3); return [ox + bx * (u * 3 + gap) + (q % 3) * u, oy + by * (u * 3 + gap) + Math.floor(q / 3) * u]; };
  const ready = () => !over && !thinking && !timer && human(s.turn);
  /** One small board: nine marble squares let into a gold frame. bright: it can be played in. */
  function marble(g: C, bright: boolean) {
    const n = u * 3, r = 7; g.translate(-n / 2, -n / 2); g.fillStyle = linear(g, 0, 0, n, n, [0, "#FFE9A8"], [0.45, "#C98F2E"], [1, "#77500F"]); g.beginPath(); g.roundRect(-3.5, -3.5, n + 7, n + 7, r); g.fill(); g.fillStyle = "#3C2708"; g.beginPath(); g.roundRect(-1, -1, n + 2, n + 2, r - 2); g.fill();
    for (let i = 0; i < 9; i++) { const x = (i % 3) * u + 1.2, y = Math.floor(i / 3) * u + 1.2, z = u - 2.4; g.save(); g.beginPath(); g.roundRect(x, y, z, z, 3.5); g.clip(); const a = bright ? (i % 2 ? "#FFFDF6" : "#F3EBDA") : i % 2 ? "#DDCFB0" : "#CDBC97"; g.fillStyle = a; g.fillRect(x, y, z, z); g.strokeStyle = "rgba(120,110,90,.22)"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x + z * ((i * 0.37) % 1), y); g.bezierCurveTo(x + z * 0.8, y + z * 0.3, x + z * 0.1, y + z * 0.6, x + z * ((i * 0.61 + 0.2) % 1), y + z); g.stroke(); grit(g, x, y, z, z, 1, i + 3, 0.04); g.fillStyle = "rgba(255,255,255,.65)"; g.fillRect(x, y, z, 1.4); g.fillStyle = "rgba(70,50,20,.28)"; g.fillRect(x, y + z - 1.8, z, 1.8); g.restore(); }
  }
  /** The lacquered table board the nine are set in. */
  function table() {
    if (base) return base; base = document.createElement("canvas"); base.width = W * dpr; base.height = H * dpr; const g = base.getContext("2d")!; g.scale(dpr, dpr); const n = u * 9 + gap * 2, x = ox - PAD, y = oy - PAD, z = n + PAD * 2;
    g.shadowColor = "rgba(0,0,0,.65)"; g.shadowBlur = 20 * dpr; g.shadowOffsetY = 7 * dpr; g.fillStyle = "#050B22"; g.beginPath(); g.roundRect(x, y + 5, z, z, 14); g.fill(); g.shadowColor = "transparent"; g.fillStyle = linear(g, x, y, x + z * 0.5, y + z, [0, "#36509A"], [0.4, "#1B2C68"], [1, "#0D1740"]); g.beginPath(); g.roundRect(x, y, z, z, 14); g.fill(); g.strokeStyle = "rgba(190,210,255,.5)"; g.lineWidth = 1.2; g.stroke(); g.strokeStyle = "#D9A441"; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x + 4, y + 4, z - 8, z - 8, 10); g.stroke();
    return base;
  }
  function piece(v: number, x: number, y: number, R: number) { prints.put(c, "shade", x + R * 0.12, y + R * 0.75, R * 2.2, R * 0.9, (g) => { g.scale(1, 0.4); g.fillStyle = radial(g, 0, 0, 0, R * 1.05, [0, "rgba(60,40,10,.6)"], [1, "rgba(60,40,10,0)"]); g.fillRect(-R * 2, -R * 2, R * 4, R * 4); }); prints.gem(c, GEM[v], x, y, R, u * 0.4); }
  function draw() {
    const open = new Set(r.moves(s).map((m) => Math.floor(m / 9)));
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); prints.at(dpr); c.drawImage(table(), 0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    for (let b = 0; b < 9; b++) {
      const [x, y] = cellXY(b * 9), n = u * 3, live = !over && !s.boards[b] && open.has(b), q = ramps[GEM[s.turn]];
      if (live) { c.fillStyle = q[2]; c.beginPath(); c.roundRect(x - 7, y - 7, n + 14, n + 14, 10); c.fill(); }
      prints.put(c, `board${live ? 1 : 0} ${u.toFixed(1)}`, x + n / 2, y + n / 2, n + 8, n + 8, (g) => marble(g, live));
    }
    for (let i = 0; i < 81; i++) {
      const v = s.cells[i], [x, y] = cellXY(i), won = s.boards[Math.floor(i / 9)];
      if (i === hint) { c.fillStyle = "rgba(255,200,40,.55)"; c.strokeStyle = "#E89A00"; c.lineWidth = 3; c.beginPath(); c.roundRect(x + 2.5, y + 2.5, u - 5, u - 5, 4); c.fill(); c.stroke(); }
      if (!v || (won && won !== 3)) continue;
      if (i === lastMove) { c.fillStyle = mix(ramps[GEM[v]][2], "#ffffff", 0.35); c.beginPath(); c.roundRect(x + 1.5, y + 1.5, u - 3, u - 3, 4); c.fill(); }
      c.globalAlpha = won ? 0.45 : 1; piece(v, x + u / 2, y + u / 2, u * 0.4 * (1 + Math.sin(Math.min(1, pop[i]) * Math.PI) * 0.22)); c.globalAlpha = 1;
    }
    // Won boards are covered by an enamel plate with one big gem.
    for (let b = 0; b < 9; b++) {
      const w = s.boards[b]; if (!w || w === 3) continue; const [x, y] = cellXY(b * 9), n = u * 3;
      prints.put(c, `won${w} ${u.toFixed(1)}`, x + n / 2, y + n / 2, n + 8, n + 8, (g) => { const q = ramps[GEM[w]]; g.fillStyle = linear(g, -n / 2, -n / 2, n / 2, n / 2, [0, "#FFE9A8"], [0.5, "#C98F2E"], [1, "#77500F"]); g.beginPath(); g.roundRect(-n / 2 - 3.5, -n / 2 - 3.5, n + 7, n + 7, 8); g.fill(); g.fillStyle = radial(g, -n * 0.15, -n * 0.2, 2, n * 0.8, [0, mix(q[1], "#ffffff", 0.3)], [0.5, mix(q[1], "#000000", 0.12)], [1, q[0]]); g.beginPath(); g.roundRect(-n / 2 + 1, -n / 2 + 1, n - 2, n - 2, 6); g.fill(); g.strokeStyle = "rgba(255,235,180,.5)"; g.lineWidth = 1.4; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * n * 0.4, Math.sin(a) * n * 0.4); g.lineTo(Math.cos(a) * n * 0.47, Math.sin(a) * n * 0.47); g.stroke(); } g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.arc(0, n * 0.02, n * 0.39, 0, 7); g.fill(); drawGem(g, GEM[w], 0, 0, n * 0.37); });
    }
    c.font = "700 18px Figtree"; words(c, over ? "" : thinking ? "Thinking…" : friend ? `${NAMES[s.turn]} to play` : s.turn === 1 ? "Your move" : "", W > H * 1.3 ? (ox - PAD) / 2 : W / 2, W > H * 1.3 ? H / 2 : oy - PAD - 15, friend ? ramps[GEM[s.turn]][2] : "#FFF6E0", "rgba(0,0,0,.6)", 4);
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; let more = false; for (let i = 0; i < 81; i++) if (pop[i] < 1) { pop[i] = Math.min(1, pop[i] + dt * 4); more = true; } draw(); if ((more) && !frame) frame = requestAnimationFrame(tick); }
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
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook() { prints.clear(); wake(); },
    demo(): Gesture | null { if (!ready()) return null; const i = r.choose(s, "medium", Math.random), [x, y] = cellXY(i); return [[x + u / 2, y + u / 2]]; },
  };
}

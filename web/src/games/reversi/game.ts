// Reversi against the computer: tap a square to place a gem; every gem it closes in turns to your colour.
import { frameNow } from "../../arcade/clock";
import { runKey, runOf } from "../../arcade/arcade";
import { Board3D, type Piece3 } from "../../arcade/board3d";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

type Skill = "easy" | "medium" | "hard";
interface Saved { moves: number[]; first: number }
const GEM = [0, 0, 2];

export function start(api: Api): Handle {
  /** Two people on one phone: no computer, no gems. */
  const friend = api.variant === "friend";
  const skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as Skill;
  const ok = (v: any): v is Saved => v && Array.isArray(v.moves) && v.moves.every((m: any) => Number.isInteger(m) && m >= -1 && m < 64) && (v.first === r.ME || v.first === r.IT);
  let s: Saved = ok(api.saved) ? api.saved : { moves: [], first: runOf(runKey("reversi", api.variant)).plays % 2 ? r.IT : r.ME };
  /** The board after the moves, and whose turn it is. -1 in the list is a pass. */
  const replay = (moves: number[]) => { let b = r.begin(), who = s.first; for (const m of moves) { if (m >= 0) b = r.play(b, m, who); who = 3 - who; } return { b, who }; };
  let { b, who } = replay(s.moves);
  if (s.moves.some((m, i) => m >= 0 && !r.flips(replay(s.moves.slice(0, i)).b, m, replay(s.moves.slice(0, i)).who).length)) { s = { moves: [], first: s.first }; ({ b, who } = replay([])); }
  /** Just opened: the computer takes a moment before carrying on. */
  let loaded = true;
  let over = false, thinking = 0, timer = 0, frame = 0, last = 0, hint = -1, undos = 0;
  /** How far each square has turned, 0 to 1, for the flip. */
  const turn = Array(64).fill(1), was = b.slice();

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  // A real 3D board with discs that flip over, where the phone can draw them.
  const d3 = Board3D.make(api.host, canvas, 8, 8, "#173F31");
  let u = 40, ox = 0, oy = 0, dpr = 1;
  function layout() { dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr; u = Math.min((api.width - 16) / 8, (api.height - 70) / 8, 80); ox = (api.width - u * 8) / 2; oy = (api.height - u * 8) / 2 + 18;
    if (d3) { d3.resize(api.width, api.height, 56, 16); const [l, t, w] = d3.outline(); ox = l; oy = t; u = w / 8; }
    wake(); }
  const mid = (i: number): [number, number] => (d3 ? d3.screen(i % 8, Math.floor(i / 8)) : [ox + (i % 8 + 0.5) * u, oy + (Math.floor(i / 8) + 0.5) * u]);

  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    if (d3) {
      const mine3 = !over && !thinking && (friend || who === r.ME) ? r.legal(b, who) : [], side = (k: number) => mix(ramps[GEM[k === r.ME ? 1 : 2]][1], "#000", 0.15);
      d3.paint([...mine3, hint].join(","), (g, px) => { for (let i = 0; i < 64; i++) { const x = (i % 8) * px, y = Math.floor(i / 8) * px; g.fillStyle = (i + Math.floor(i / 8)) % 2 ? "#174634" : "#1B4F3B"; g.fillRect(x, y, px, px); g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, px - 2, px - 2); } for (const i of mine3) { g.fillStyle = i === hint ? "#FFE27A" : "rgba(255,255,255,.35)"; g.beginPath(); g.arc((i % 8 + 0.5) * px, (Math.floor(i / 8) + 0.5) * px, px * 0.13, 0, 7); g.fill(); } });
      const list: Piece3[] = [];
      for (let i = 0; i < 64; i++) { if (!b[i]) continue; const t = turn[i], from = was[i] || b[i], other = b[i] === r.ME ? r.IT : r.ME;
        list.push(from === b[i] || t >= 1 ? { kind: "flip", col: i % 8, row: Math.floor(i / 8), colour: side(b[i]), back: side(other), turn: 0, lift: t < 1 && from === b[i] ? (1 - t) * 0.6 : 0 } : { kind: "flip", col: i % 8, row: Math.floor(i / 8), colour: side(from), back: side(b[i]), turn: Math.max(0, t) }); }
      d3.draw(list);
    } else {
    c.beginPath(); c.roundRect(ox - 8, oy - 8, u * 8 + 16, u * 8 + 16, 14); c.fillStyle = S.light ? "#2F6B55" : "#1B4A3B"; c.fill();
    for (let i = 0; i < 64; i++) { const x = ox + (i % 8) * u, y = oy + Math.floor(i / 8) * u; c.fillStyle = (i + Math.floor(i / 8)) % 2 ? "#174634" : "#1B4F3B"; c.fillRect(x + 1, y + 1, u - 2, u - 2); }
    const mine = !over && !thinking && (friend || who === r.ME) ? r.legal(b, who) : [];
    for (const i of mine) { const [x, y] = mid(i); c.beginPath(); c.arc(x, y, u * 0.13, 0, 7); c.fillStyle = i === hint ? "#FFE27A" : "rgba(255,255,255,.28)"; c.fill(); }
    for (let i = 0; i < 64; i++) {
      if (!b[i]) continue;
      const [x, y] = mid(i), t = turn[i], from = was[i] || b[i], k = t < 0.5 ? from : b[i], squash = Math.abs(1 - 2 * Math.min(1, t));
      c.save(); c.translate(x, y); c.scale(Math.max(0.08, squash), 1);
      c.beginPath(); c.arc(0, u * 0.04, u * 0.41, 0, 7); c.fillStyle = "rgba(0,0,0,.35)"; c.fill();
      c.beginPath(); c.arc(0, 0, u * 0.41, 0, 7); c.fillStyle = k === r.ME ? mix(ramps[GEM[1]][1], "#000", 0.25) : mix(ramps[GEM[2]][1], "#000", 0.25); c.fill();
      drawGem(c, GEM[k], 0, 0, u * 0.32);
      if (api.look.colourblind && k === r.IT) { c.strokeStyle = "#fff"; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, u * 0.37, 0, 7); c.stroke(); }
      c.restore();
    }
    }
    const me = r.count(b, r.ME), it = r.count(b, r.IT);
    c.textBaseline = "middle"; c.font = "700 18px Figtree"; c.textAlign = "left"; drawGem(c, GEM[1], ox + 12, oy - 26, 11); c.fillStyle = S.text; c.fillText(`${me}`, ox + 28, oy - 25);
    c.textAlign = "right"; drawGem(c, GEM[2], ox + u * 8 - 12, oy - 26, 11); c.fillText(`${it}`, ox + u * 8 - 28, oy - 25);
    c.textAlign = "center"; c.font = "600 15px Figtree"; c.fillStyle = S.soft; c.fillText(over ? "" : thinking ? "Thinking…" : friend ? (who === r.ME ? "Sapphire to play" : "Ruby to play") : who === r.ME ? "Your move" : "", api.width / 2, oy - 25);
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; let more = false;
    for (let i = 0; i < 64; i++) if (turn[i] < 1) { turn[i] = Math.min(1, turn[i] + dt * (api.look.calm ? 20 : 4.5)); more = true; if (turn[i] >= 1) was[i] = b[i]; }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }

  function move(i: number) {
    const flipped = i >= 0 ? r.flips(b, i, who) : [], by = who;
    for (let j = 0; j < 64; j++) was[j] = b[j];
    if (i >= 0) { b = r.play(b, i, who); turn[i] = 0.5; was[i] = who; flipped.forEach((j, k) => { turn[j] = -k * 0.12; }); }
    s.moves.push(i); who = 3 - who; hint = -1;
    if (i >= 0) {
      const [x, y] = mid(i); api.sound("select", 0.7); api.buzz(by === r.ME ? 8 : 4);
      if (by === r.ME && !friend) { api.chime(Math.min(12, flipped.length + 1)); if (flipped.length >= 5) { api.say(`${flipped.length} turned`, x, y - u * 0.6, GEM[1]); api.reward(GEM[1], 1, x, y); } if ([0, 7, 56, 63].includes(i)) { api.say("Corner!", x, y - u * 0.6, 4); api.burst(x, y, 4, 0.8); api.reward(4, 1, x, y); } }
    }
    api.save(s); api.score(r.count(b, r.ME)); wake(); next();
  }
  /** Whoever has no move passes; the game ends when neither has one. */
  function next() {
    bar();
    if (r.over(b)) return finish();
    if (!r.legal(b, who).length) { timer = window.setTimeout(() => { timer = 0; api.notice(friend ? `${who === r.ME ? "Sapphire" : "Ruby"} has no move and passes.` : who === r.ME ? "You have no move, so you pass." : "The computer has no move and passes."); move(-1); }, 500); return; }
    api.notice("");
    if (who === r.IT && !friend) { thinking = window.setTimeout(() => { thinking = 0; move(r.choose(b, r.IT, skill, Math.random)); }, (api.look.calm ? 200 : 650) + (loaded ? 1200 : 0)); loaded = false; bar(); }
  }
  function finish() {
    over = true; bar();
    const me = r.count(b, r.ME), it = r.count(b, r.IT), win = me > it;
    if (friend) { api.sound("surge"); api.burst(api.width / 2, api.height * 0.4, me >= it ? GEM[1] : GEM[2], 1.6); timer = window.setTimeout(() => api.end({ won: false, title: me === it ? "A draw" : me > it ? "Sapphire wins!" : "Ruby wins!", figures: [["Sapphire", `${me}`], ["Ruby", `${it}`]] }), 1200); return; }
    if (win) { for (let k = 0; k < 6; k++) setTimeout(() => api.burst(api.width * (0.2 + 0.12 * k), api.height * 0.4, GEM[1], 1.1), k * 90); api.reward(GEM[1], skill === "hard" ? 6 : skill === "medium" ? 4 : 2, api.width / 2, api.height / 2); api.sound("surge"); }
    timer = window.setTimeout(() => api.end(win ? { won: true, figures: [["Yours", `${me}`], ["Computer", `${it}`]], perfect: it === 0 || me - it >= 20 } : me === it ? { won: false, title: "A draw", figures: [["Yours", `${me}`], ["Computer", `${it}`]] } : { won: false, title: "The computer wins", text: "Corners are worth a lot. Take back a move and try another way.", figures: [["Yours", `${me}`], ["Computer", `${it}`]], undo }), 1200);
  }
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); thinking = 0;
    // Back to the last time it was your turn, before your move.
    let k = s.moves.length - 1;
    while (k >= 0) { const at = replay(s.moves.slice(0, k)); if ((friend || at.who === r.ME) && s.moves[k] >= 0) break; k--; }
    if (k < 0) return;
    s.moves = s.moves.slice(0, k); ({ b, who } = replay(s.moves)); over = false; undos++;
    for (let j = 0; j < 64; j++) { was[j] = b[j]; turn[j] = 1; }
    api.sound("undo"); api.save(s); api.score(r.count(b, r.ME)); next(); wake();
  }
  const ready = () => !over && !thinking && (friend || who === r.ME) && !timer;
  function bar() {
    api.status("");
    api.tools([
      { icon: "undo", label: "Undo", off: !s.moves.some((m, i) => m >= 0 && (friend || replay(s.moves.slice(0, i)).who === r.ME)) || over, act: undo },
      { icon: "hint", label: "Hint", off: !ready(), act: () => { if (!ready()) return; hint = r.choose(b, who, "hard", () => 0.5); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!ready() || api.paused) return;
    const rect = canvas.getBoundingClientRect(), cell = d3 ? d3.cellAt(e.clientX - rect.x, e.clientY - rect.y) : null, x = d3 ? (cell ? cell[0] : -1) : Math.floor((e.clientX - rect.x - ox) / u), y = d3 ? (cell ? cell[1] : -1) : Math.floor((e.clientY - rect.y - oy) / u);
    if (x < 0 || y < 0 || x > 7 || y > 7) return;
    const i = y * 8 + x; if (!r.flips(b, i, who).length) { api.sound("blocked", 0.6); return; }
    move(i);
  });
  layout(); bar(); api.score(r.count(b, r.ME)); next();
  void undos;

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); d3?.destroy(); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null { if (!ready()) return null; const i = r.choose(b, who, "medium", Math.random); return i >= 0 ? [mid(i)] : null; },
  };
}

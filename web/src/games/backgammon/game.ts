// Backgammon against the computer or a friend. Tap the dice to roll, a gem to pick it up, then where it goes.
import { runKey, runOf } from "../../arcade/arcade";
import { Dice3D } from "../../arcade/dice3d";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

interface Saved { seed: number; first: number; turns: r.Move[][] }
const GEM = [0, 2], PIPS: number[][][] = [[], [[1, 1]], [[0, 0], [2, 2]], [[0, 0], [1, 1], [2, 2]], [[0, 0], [2, 0], [0, 2], [2, 2]], [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]];

export function start(api: Api): Handle {
  const friend = api.variant === "friend", skill: r.Skill = api.variant === "hard" ? "hard" : "easy";
  const NAMES = friend ? ["Sapphire", "Ruby"] : ["You", "Computer"], human = (p: number) => p === 0 || friend;
  const fresh = (): Saved => ({ seed: Math.floor(api.random() * 2 ** 31), first: runOf(runKey("backgammon", api.variant)).plays % 2, turns: [] });
  const kept = api.saved as Saved | undefined;
  let k: Saved = kept && Number.isInteger(kept.seed) && (kept.first === 0 || kept.first === 1) && r.replay(kept.seed, kept.first, kept.turns) ? kept : fresh();
  let s = r.replay(k.seed, k.first, k.turns)!; if (r.winner(s) >= 0) { k = fresh(); s = r.replay(k.seed, k.first, k.turns)!; }
  /** The turn being played: the state when the dice were rolled, the moves so far, and every legal whole turn. */
  let rolled: r.State | null = null, part: r.Move[] = [], legal: r.Move[][] = [], picked: number | null = null;
  let rolls = 0, over = false, thinking = 0, timer = 0, loaded = true, frame = 0, last = 0, spin = 0, t = 0, hint: r.Move | null = null, wantHint = false;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const d3 = Dice3D.make(api.host);
  let W = 360, H = 600, dpr = 1, bx = 4, by = 40, bw = 350, bh = 300, pw = 26, bar = 20, tray = 28, cr = 12;
  function layout() { queueMicrotask(() => d3?.resize(api.width, api.height));
    W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr;
    bw = Math.min(W - 8, (H - 120) * 1.25, 640); tray = bw * 0.075; bar = bw * 0.06; pw = (bw - tray - bar) / 12; cr = Math.min(pw * 0.46, 22); bh = Math.min(H - 130, Math.max(cr * 2 * 10 + 30, bw * 0.75));
    bx = (W - bw) / 2; by = Math.max(30, (H - bh - 70) / 2); wake();
  }
  /** Column and row of point i, seen from Sapphire's side: point 0 bottom right, point 23 top right. */
  const colX = (i: number) => { const col = i < 12 ? 11 - i : i - 12; return bx + col * pw + (col >= 6 ? bar : 0); };
  const isTop = (i: number) => i >= 12;
  function stackPos(i: number, j: number, n: number): [number, number] {
    const x = colX(i) + pw / 2, room = bh / 2 - 14, step = n > 1 ? Math.min(cr * 2, (room - cr * 2) / (n - 1)) : 0;
    return [x, isTop(i) ? by + cr + 4 + j * step : by + bh - cr - 4 - j * step];
  }
  const barX = bx + 6 * pw + bar / 2, trayX = bx + bw - tray / 2;
  const mineNow = () => !over && !thinking && !timer && human(s.turn) && r.winner(s) < 0;
  /** Moves you could make next, given what you've done this turn. */
  function nextMoves(): r.Move[] { const key = (m: r.Move) => m.join(">"); return legal.filter((l) => l.length > part.length && part.every((m, i) => key(m) === key(l[i]))).map((l) => l[part.length]); }
  function draw() {
    const S = api.look.scheme, cur = rolled ? play() : s;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = S.light ? "#C9A77A" : "#4A3524"; c.beginPath(); c.roundRect(bx - 4, by - 4, bw + 8, bh + 8, 10); c.fill();
    c.fillStyle = S.light ? "#EEDDBF" : "#2C3A2E"; c.fillRect(bx, by, bw - tray, bh);
    c.fillStyle = S.light ? "#B48A5C" : "#3A2A1C"; c.fillRect(bx + 6 * pw, by, bar, bh); c.fillRect(bx + bw - tray, by, tray, bh);
    const can = mineNow() && rolled ? nextMoves() : [], from = new Set(can.map((m) => m[0])), to = picked !== null ? new Set(can.filter((m) => m[0] === picked).map((m) => m[1])) : new Set<number>();
    for (let i = 0; i < 24; i++) {
      const x = colX(i), top = isTop(i), tip = top ? by + bh * 0.42 : by + bh * 0.58;
      c.fillStyle = i % 2 ? (S.light ? "#A0523A" : "#7A3B2C") : S.light ? "#3E6E86" : "#2E5468"; c.beginPath(); c.moveTo(x + 1, top ? by : by + bh); c.lineTo(x + pw - 1, top ? by : by + bh); c.lineTo(x + pw / 2, tip); c.fill();
      if (to.has(i)) { c.fillStyle = "rgba(255,226,122,.45)"; c.beginPath(); c.moveTo(x + 1, top ? by : by + bh); c.lineTo(x + pw - 1, top ? by : by + bh); c.lineTo(x + pw / 2, tip); c.fill(); }
      const n = r.count(cur, i), p = cur.board[i] > 0 ? 0 : 1;
      for (let j = 0; j < n; j++) { const [gx, gy] = stackPos(i, j, n); disc(gx, gy, p, picked === i && j === n - 1, from.has(i) && j === n - 1 && picked === null, hint && hint[0] === i && j === n - 1); }
    }
    // The bar and the trays.
    for (const p of [0, 1]) for (let j = 0; j < cur.bar[p]; j++) disc(barX, by + bh / 2 + (p === 0 ? 1 : -1) * (cr + 4 + j * cr * 1.2), p, picked === r.BAR && p === cur.turn && j === cur.bar[p] - 1, from.has(r.BAR) && p === cur.turn && j === cur.bar[p] - 1 && picked === null, false);
    for (const p of [0, 1]) { const n = cur.off[p]; for (let j = 0; j < n; j++) { const y = p === 0 ? by + bh - 6 - j * (bh * 0.42 / 15) : by + 6 + j * (bh * 0.42 / 15); c.fillStyle = ramps[GEM[p]][1]; c.fillRect(trayX - tray * 0.35, y - 3, tray * 0.7, 5); } }
    if (to.has(r.OFF)) { c.strokeStyle = "#FFE27A"; c.lineWidth = 3; c.strokeRect(bx + bw - tray + 2, cur.turn === 0 ? by + bh / 2 : by + 2, tray - 4, bh / 2 - 4); }
    // Dice, under the board.
    const dy = by + bh + 34, ds = 34, dice = rolled ? rolled.dice : [], left = rolled ? play().dice : [];
    if (!rolled && mineNow()) { c.fillStyle = mix(S.panel, ramps[GEM[s.turn]][1], 0.4); c.beginPath(); c.roundRect(W / 2 - 70, dy - 20, 140, 40, 10); c.fill(); c.fillStyle = S.text; c.font = "700 16px Figtree"; c.fillText(spin ? "…" : "Roll the dice", W / 2, dy); }
    if (d3) { const spare = new Map<number, number>(); for (const d of left) spare.set(d, (spare.get(d) ?? 0) + 1); d3.show([0, 1, 2, 3].map((i) => { const d = dice[i] ?? 0, used = !(spare.get(d) ?? 0); if (!used) spare.set(d, spare.get(d)! - 1); return { x: W / 2 + (i - (dice.length - 1) / 2) * (ds + 10), y: dy, size: ds * 0.9, value: d || 1, hidden: !d, dim: !!d && used }; }), rolls, [W / 2 - 60, dy - 70], api.look.calm, 0.5); }
    if (rolled || !mineNow()) if (!d3) { const spare = new Map<number, number>(); for (const d of left) spare.set(d, (spare.get(d) ?? 0) + 1); dice.forEach((d, i) => {
      const used = !(spare.get(d) ?? 0); if (!used) spare.set(d, spare.get(d)! - 1);
      const x = W / 2 + (i - (dice.length - 1) / 2) * (ds + 10), face = spin > 0 ? 1 + Math.floor((t * 20 + i) % 6) : d;
      c.globalAlpha = used ? 0.35 : 1; c.fillStyle = "#FBF6EA"; c.beginPath(); c.roundRect(x - ds / 2, dy - ds / 2, ds, ds, 6); c.fill(); c.fillStyle = "#23304F";
      for (const [px, py] of PIPS[face]) { c.beginPath(); c.arc(x - ds / 2 + ds * (0.25 + px * 0.25), dy - ds / 2 + ds * (0.25 + py * 0.25), ds * 0.08, 0, 7); c.fill(); } c.globalAlpha = 1;
    }); }
    c.font = "700 14px Figtree"; c.fillStyle = over ? S.text : ramps[GEM[s.turn]][2];
    c.fillText(over ? "" : thinking ? "The computer is thinking…" : friend ? `${NAMES[s.turn]} to play` : s.turn === 0 ? "Your turn" : "", W / 2, by - 16);
    c.font = "600 12px Figtree"; c.fillStyle = S.soft; c.fillText(`${NAMES[0]}: ${r.pips(cur, 0)} to go    ${NAMES[1]}: ${r.pips(cur, 1)} to go`, W / 2, dy + 34);
  }
  function disc(x: number, y: number, p: number, lifted: boolean, can: boolean, hinted: boolean | null) {
    const k = lifted ? 1.12 : 1; c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.arc(x + 1.5, y + 2, cr * k, 0, 7); c.fill();
    c.fillStyle = mix(ramps[GEM[p]][1], "#000", 0.15); c.beginPath(); c.arc(x, y, cr * k, 0, 7); c.fill(); drawGem(c, GEM[p], x, y, cr * 0.72 * k);
    if (can || lifted || hinted) { c.strokeStyle = hinted ? "#FFE27A" : lifted ? "#fff" : "rgba(255,255,255,.65)"; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, cr * k + 2, 0, 7); c.stroke(); }
  }
  /** The board with this turn's moves so far. */
  function play(): r.State { let x = rolled!; for (const m of part) x = r.apply(x, m, r.dieFor(x, m)); return x; }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0; t += dt; spin = Math.max(0, spin - dt); draw(); if ((spin > 0) && !frame) frame = requestAnimationFrame(tick); }
  function doRoll() {
    rolled = r.roll(s); part = []; picked = null; hint = null; legal = r.turns(rolled); spin = 0.5; rolls++; api.tone("pluck", 0.7, 0.5); api.sound("shuffle", 0.4); wake();
    timer = window.setTimeout(() => {
      timer = 0;
      if (!legal[0].length) { wantHint = false; api.notice(`${NAMES[s.turn]} can't move.`); timer = window.setTimeout(() => { timer = 0; finishTurn(); }, 1100); return; }
      if (!human(s.turn)) computer(); else { api.notice(""); if (wantHint) { wantHint = false; showHint(); } bar2(); wake(); }
    }, 550);
  }
  function computer() {
    const plan = r.choose(rolled!, skill, Math.random);
    const stepOne = (i: number) => { if (i >= plan.length) { timer = window.setTimeout(() => { timer = 0; finishTurn(); }, 350); return; } timer = window.setTimeout(() => { timer = 0; move(plan[i]); stepOne(i + 1); }, 520); };
    stepOne(0);
  }
  function move(m: r.Move) {
    const before = play(); part.push(m); picked = null; hint = null;
    const after = play(), hit = after.bar[1 - before.turn] > before.bar[1 - before.turn];
    api.tone("thud", 1.3 + Math.random() * 0.2, 0.5); api.buzz(5);
    if (hit) { api.tone("hit", 1.2, 0.6); api.buzz(16); const [x, y] = stackPos(m[1], 0, 1); api.say("Hit!", x, y, GEM[before.turn]); if (human(before.turn) && !friend) api.reward(GEM[0], 1, x, y); }
    if (m[1] === r.OFF) { api.tone("chirp", 1 + after.off[before.turn] * 0.03, 0.4); if (human(before.turn) && !friend) api.burst(trayX, by + bh * 0.75, GEM[0], 0.3); }
    bar2(); wake();
    if (human(before.turn) && !nextMoves().length) timer = window.setTimeout(() => { timer = 0; finishTurn(); }, 450);
  }
  function finishTurn() {
    if (!rolled) return;
    k.turns.push(part.slice()); s = r.endTurn(play()); rolled = null; part = []; picked = null; legal = []; api.save(k);
    if (r.winner(s) >= 0) { finish(); return; }
    next();
  }
  function next() {
    bar2(); wake();
    if (!human(s.turn)) { thinking = window.setTimeout(() => { thinking = 0; doRoll(); }, (api.look.calm ? 300 : 600) + (loaded ? 1200 : 0)); bar2(); }
    loaded = false;
  }
  function finish() {
    over = true; bar2(); wake(); const w = r.winner(s), pts = r.points(s), kind = pts === 3 ? "a backgammon" : pts === 2 ? "a gammon" : "";
    const figures: [string, string][] = [[NAMES[0], `${s.off[0]} of 15 off`], [NAMES[1], `${s.off[1]} of 15 off`]];
    if (friend) { api.sound("surge"); timer = window.setTimeout(() => api.end({ won: false, title: `${NAMES[w]} wins${kind ? ` with ${kind}` : ""}!`, figures }), 1200); return; }
    if (w === 0) { api.sound("surge"); for (let i = 0; i < 5; i++) setTimeout(() => api.burst(W * (0.15 + i * 0.17), H * 0.4, GEM[0], 1), i * 90); api.reward(4, (skill === "hard" ? 4 : 2) * pts, W / 2, H / 2); timer = window.setTimeout(() => api.end({ won: true, title: kind ? `You won ${kind}!` : "You won!", figures, perfect: pts >= 2 }), 1200); }
    else timer = window.setTimeout(() => api.end({ won: false, title: `The computer won${kind ? ` ${kind}` : ""}`, text: "Keep your gems in pairs where they can be hit, and build points in your home.", figures }), 1200);
  }
  function bar2() {
    api.status("");
    api.tools([
      { icon: "undo", label: "Undo", off: !mineNow() || !part.length, act: () => { if (!mineNow() || !part.length) return; part.pop(); picked = null; api.sound("undo"); bar2(); wake(); } },
      { icon: "hint", label: "Hint", off: friend || !mineNow() || (!!rolled && !nextMoves().length), act: () => { if (!mineNow()) return; if (!rolled) { wantHint = true; doRoll(); return; } showHint(); } },
    ]);
  }
  /** Points at the best next move; before the roll, the hint rolls for you first. */
  function showHint() { if (!rolled || !nextMoves().length) return; const plan = r.choose(play(), "hard", () => 0.5); hint = plan[0] ?? null; api.sound("hint"); api.hinted(); bar2(); wake(); }
  /** Which point (or the bar, or the tray) a touch is on. */
  function spotAt(x: number, y: number): number | null {
    if (x >= bx + bw - tray) return r.OFF;
    if (x >= bx + 6 * pw && x <= bx + 6 * pw + bar) return r.BAR;
    if (x < bx || y < by || y > by + bh) return null;
    let col = (x - bx) / pw; if (col >= 6) col = (x - bx - bar) / pw; col = Math.floor(col); if (col < 0 || col > 11) return null;
    return y < by + bh / 2 ? 12 + col : 11 - col;
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!mineNow() || api.paused) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    if (!rolled) { if (y > by + bh) { doRoll(); } else api.notice("Tap the dice under the board to roll."); return; }
    const can = nextMoves(), at = spotAt(x, y); if (at === null) return;
    if (picked !== null) { const m = can.find((q) => q[0] === picked && q[1] === at); if (m) { move(m); return; } }
    if (can.some((q) => q[0] === at)) {
      const goes = can.filter((q) => q[0] === at);
      // One place to go: just go.
      if (new Set(goes.map((q) => q[1])).size === 1) { move(goes[0]); return; }
      picked = at; api.sound("select", 0.5); wake(); return;
    }
    picked = null; wake();
  });
  layout(); next();

  return {
    destroy() { d3?.destroy(); cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (!mineNow()) return null;
      if (!rolled) return [[W / 2, by + bh + 34]];
      const can = nextMoves(); if (!can.length) return null;
      const m = picked !== null ? can.find((q) => q[0] === picked) ?? can[0] : can[0];
      const point = (i: number): [number, number] => (i === r.OFF ? [trayX, s.turn === 0 ? by + bh * 0.75 : by + bh * 0.25] : i === r.BAR ? [barX, by + bh / 2] : [colX(i) + pw / 2, isTop(i) ? by + cr + 4 : by + bh - cr - 4]);
      return [picked === null ? point(m[0]) : point(m[1])];
    },
  };
}

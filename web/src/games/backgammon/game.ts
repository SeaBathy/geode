// Backgammon against the computer or a friend. Tap the dice to roll, a gem to pick it up, then where it goes.
import { frameNow } from "../../arcade/clock";
import { runKey, runOf } from "../../arcade/arcade";
import { Dice3D } from "../../arcade/dice3d";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import { slab } from "../../arcade/solid";
import { Prints, grit, linear, radial, shape, wood, words } from "../../arcade/paint";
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
  let W = 360, H = 600, dpr = 1, bx = 4, by = 40, bw = 350, bh = 300, pw = 26, bar = 20, tray = 28, cr = 12, flat = false, dx = 180, dy = 500;
  const prints = new Prints(); let table: HTMLCanvasElement | null = null;
  function layout() { queueMicrotask(() => d3?.resize(api.width, api.height));
    W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr;
    // Sideways, the dice stand beside the board instead of under it.
    flat = W > H * 1.35; const roomH = flat ? H - 58 : H - 146; bw = flat ? Math.min(W - 260, roomH * 2.1, 860) : Math.min(W - 22, (H - 130) * 1.3, 820); tray = bw * 0.07; bar = bw * 0.055; pw = (bw - tray - bar) / 12; cr = Math.min(pw * 0.49, (roomH - 10) / 21, 27); bh = flat ? roomH : Math.min(roomH, Math.max(cr * 2 * 10 + 34, W < H ? bw * 1.18 : bw * 0.7)); table = null;
    bx = flat ? (W - bw - 216) / 2 : (W - bw) / 2; by = flat ? 42 : Math.max(38, (H - bh - 72) / 2); dx = flat ? bx + bw + 124 : W / 2; dy = flat ? by + bh / 2 : by + bh + 41; wake();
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
  /** The open case: walnut with brass, a suede field and inlaid points. Painted once per size. */
  function board() {
    if (table) return table; const m = 11, e = (table = document.createElement("canvas")); e.width = W * dpr; e.height = H * dpr; const g = e.getContext("2d")!; g.scale(dpr, dpr);
    g.shadowColor = "rgba(0,0,0,.65)"; g.shadowBlur = 20 * dpr; g.shadowOffsetY = 7 * dpr; g.fillStyle = "#3A1B0C"; g.beginPath(); g.roundRect(bx - m, by - m, bw + m * 2, bh + m * 2, 12); g.fill(); g.shadowColor = "transparent"; g.save(); g.clip();
    wood(g, bx - m, by - m, bw + m * 2, bh + m * 2, "#7A3F1E", 1.1, 8, true); g.fillStyle = linear(g, bx, by - m, bx + bw * 0.3, by + bh + m, [0, "rgba(255,220,170,.35)"], [0.3, "rgba(255,220,170,.04)"], [1, "rgba(0,0,0,.4)"]); g.fillRect(bx - m, by - m, bw + m * 2, bh + m * 2); g.restore();
    g.strokeStyle = "#D9A441"; g.lineWidth = 1.6; g.beginPath(); g.roundRect(bx - m + 3, by - m + 3, bw + m * 2 - 6, bh + m * 2 - 6, 9); g.stroke();
    const half = 6 * pw;
    for (const x0 of [bx, bx + half + bar]) {
      g.save(); g.beginPath(); g.roundRect(x0, by, half, bh, 3); g.clip(); g.fillStyle = radial(g, x0 + half * 0.4, by + bh * 0.3, 10, bh * 0.85, [0, "#F6E6C2"], [0.6, "#E6CC9B"], [1, "#C9A56C"]); g.fillRect(x0, by, half, bh); grit(g, x0, by, half, bh, 1.3, 4, 0.05);
      for (let col = 0; col < 6; col++) for (const top of [true, false]) {
        const x = x0 + col * pw, base = top ? by : by + bh, tip = top ? by + bh * 0.43 : by + bh * 0.57, dark = (col + (top ? 0 : 1)) % 2 === 0;
        const inset = (k: number): [number, number][] => [[x + 1.5 + k, base], [x + pw - 1.5 - k, base], [x + pw / 2, tip + (top ? -1 : 1) * k * 5]];
        shape(g, inset(0)); g.fillStyle = "#B98A34"; g.fill(); shape(g, inset(1.3)); g.fillStyle = dark ? linear(g, x, 0, x + pw, 0, [0, "#A23531"], [0.5, "#8A2527"], [0.51, "#6F1A1E"], [1, "#7F2024"]) : linear(g, x, 0, x + pw, 0, [0, "#2F7565"], [0.5, "#205A4E"], [0.51, "#154238"], [1, "#1B4E43"]); g.fill();
      }
      // The frame throws a shadow on the field.
      g.shadowColor = "rgba(40,16,0,.75)"; g.shadowBlur = 12 * dpr; g.shadowOffsetY = 3 * dpr; g.strokeStyle = "#3A1B0C"; g.lineWidth = 4; g.beginPath(); g.rect(x0 - 2, by - 2, half + 4, bh + 4); g.stroke(); g.restore();
    }
    // The middle bar with its hinges, and the tray for gems borne off.
    const mx = bx + half; g.fillStyle = linear(g, mx, 0, mx + bar, 0, [0, "rgba(0,0,0,.4)"], [0.25, "rgba(255,220,170,.22)"], [0.5, "rgba(0,0,0,.35)"], [0.56, "rgba(255,220,170,.2)"], [1, "rgba(0,0,0,.4)"]); g.fillRect(mx, by, bar, bh);
    for (const y of [by + bh * 0.16, by + bh * 0.84]) { g.fillStyle = linear(g, mx, 0, mx + bar, 0, [0, "#8A5C14"], [0.4, "#FFE39A"], [1, "#9A6818"]); g.beginPath(); g.roundRect(mx + bar * 0.12, y - 15, bar * 0.76, 30, 3); g.fill(); g.fillStyle = "#5C3A08"; for (const d of [-9, 0, 9]) { g.beginPath(); g.arc(mx + bar / 2, y + d, 1.8, 0, 7); g.fill(); } }
    const tx = bx + bw - tray + 3; for (const y of [by + 1, by + bh / 2 + 3]) { g.fillStyle = "#2A1207"; g.beginPath(); g.roundRect(tx, y, tray - 4, bh / 2 - 4, 4); g.fill(); g.strokeStyle = "rgba(255,210,150,.25)"; g.lineWidth = 1; g.stroke(); }
    return e;
  }
  const diceY = () => dy;
  function draw() {
    const S = api.look.scheme, cur = rolled ? play() : s;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); prints.at(dpr); c.drawImage(board(), 0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    const can = mineNow() && rolled ? nextMoves() : [], from = new Set(can.map((m) => m[0])), to = picked !== null ? new Set(can.filter((m) => m[0] === picked).map((m) => m[1])) : new Set<number>();
    for (let i = 0; i < 24; i++) {
      const x = colX(i), top = isTop(i), tip = top ? by + bh * 0.43 : by + bh * 0.57;
      if (to.has(i)) { shape(c, [[x + 1, top ? by : by + bh], [x + pw - 1, top ? by : by + bh], [x + pw / 2, tip]]); c.fillStyle = "rgba(255,214,64,.75)"; c.fill(); c.strokeStyle = "#FFF3B8"; c.lineWidth = 2; c.stroke(); }
      const n = r.count(cur, i), p = cur.board[i] > 0 ? 0 : 1;
      for (let j = 0; j < n; j++) { const [gx, gy] = stackPos(i, j, n); disc(gx, gy, p, picked === i && j === n - 1, from.has(i) && j === n - 1 && picked === null, hint && hint[0] === i && j === n - 1); }
    }
    // The bar and the trays.
    for (const p of [0, 1]) for (let j = 0; j < cur.bar[p]; j++) disc(barX, by + bh / 2 + (p === 0 ? 1 : -1) * (cr + 4 + j * cr * 1.2), p, picked === r.BAR && p === cur.turn && j === cur.bar[p] - 1, from.has(r.BAR) && p === cur.turn && j === cur.bar[p] - 1 && picked === null, false);
    const edge = Math.min(bh * 0.46 / 15, 11); for (const p of [0, 1]) for (let j = 0; j < cur.off[p]; j++) { const y = p === 0 ? by + bh - 4 - edge / 2 - j * edge : by + 4 + edge / 2 + j * edge, q = ramps[GEM[p]]; prints.put(c, `off${p} ${tray.toFixed(1)}`, trayX + 1, y, tray, edge, (g) => { g.fillStyle = linear(g, -tray * 0.4, 0, tray * 0.4, 0, [0, q[0]], [0.35, q[2]], [0.6, q[1]], [1, q[0]]); g.beginPath(); g.roundRect(-tray * 0.38, -edge * 0.42, tray * 0.76, edge * 0.84, 2); g.fill(); }); }
    if (to.has(r.OFF)) { c.strokeStyle = "#FFD23F"; c.lineWidth = 3; c.beginPath(); c.roundRect(bx + bw - tray + 2, cur.turn === 0 ? by + bh / 2 + 2 : by + 1, tray - 3, bh / 2 - 3, 4); c.stroke(); }
    // Dice, in a tray under the board.
    const ds = 36, wide = Math.min(200, W - 176), dice = rolled ? rolled.dice : [], left = rolled ? play().dice : [], dg = Math.min(ds + 10, (wide - 8) / Math.max(2, dice.length));
    if (!rolled && mineNow()) { slab(c, dx - wide * 0.42, dy - 21, wide * 0.84, 42, 10, "#8E2B2B", 1); c.fillStyle = "#FFF6E0"; c.font = "700 18px Figtree"; c.fillText(spin ? "…" : "Roll the dice", dx, dy, wide * 0.8); } else slab(c, dx - wide / 2, dy - 24, wide, 48, 12, "#4A2212");
    if (d3) { const spare = new Map<number, number>(); for (const d of left) spare.set(d, (spare.get(d) ?? 0) + 1); d3.show([0, 1, 2, 3].map((i) => { const d = dice[i] ?? 0, used = !(spare.get(d) ?? 0); if (!used) spare.set(d, spare.get(d)! - 1); return { x: dx + (i - (dice.length - 1) / 2) * dg, y: dy, size: ds * 0.9, value: d || 1, hidden: !d, dim: !!d && used }; }), rolls, [dx - 60, dy - 70], api.look.calm, 0.5); }
    if (rolled || !mineNow()) if (!d3) { const spare = new Map<number, number>(); for (const d of left) spare.set(d, (spare.get(d) ?? 0) + 1); dice.forEach((d, i) => {
      const used = !(spare.get(d) ?? 0); if (!used) spare.set(d, spare.get(d)! - 1);
      const x = dx + (i - (dice.length - 1) / 2) * dg, face = spin > 0 ? 1 + Math.floor((t * 20 + i) % 6) : d;
      c.globalAlpha = used ? 0.35 : 1; c.fillStyle = "#FBF6EA"; c.beginPath(); c.roundRect(x - ds / 2, dy - ds / 2, ds, ds, 6); c.fill(); c.fillStyle = "#23304F";
      for (const [px, py] of PIPS[face]) { c.beginPath(); c.arc(x - ds / 2 + ds * (0.25 + px * 0.25), dy - ds / 2 + ds * (0.25 + py * 0.25), ds * 0.08, 0, 7); c.fill(); } c.globalAlpha = 1;
    }); }
    c.font = "700 17px Figtree"; words(c, over ? "" : thinking ? "The computer is thinking…" : friend ? `${NAMES[s.turn]} to play` : s.turn === 0 ? "Your turn" : "", bx + bw / 2, by - 24, ramps[GEM[s.turn]][2], "rgba(0,0,0,.6)", 4);
    // How far each side has to go, on its own side of the dice.
    for (const p of [0, 1]) { const x = flat ? dx : dx + (p ? 1 : -1) * Math.min(W * 0.5 - 42, 150 + Math.min(50, W * 0.05)), dy = flat ? by + bh * (p ? 0.12 : 0.88) : diceY(); c.font = "700 15px Figtree"; c.fillStyle = p ? "#FFB3BE" : "#A9CDFF"; c.fillText(NAMES[p], x, dy - 9, 76); c.fillStyle = S.text; c.font = "600 13px Figtree"; c.fillText(`${r.pips(cur, p)} to go`, x, dy + 10, 76); }
  }
  /** A turned piece: a coloured rim with a groove, and a gem set in the middle. */
  function disc(x: number, y: number, p: number, lifted: boolean, can: boolean, hinted: boolean | null) {
    const q = ramps[GEM[p]], k = lifted ? 1.14 : 1, w = cr * 2.8;
    if (can || lifted || hinted) { c.fillStyle = hinted ? "#FFD23F" : lifted ? "#FFFFFF" : "rgba(255,247,205,.95)"; c.beginPath(); c.arc(x, y, cr * k + 2.6, 0, 7); c.fill(); }
    prints.put(c, `disc${p} ${cr.toFixed(1)}`, x, y - (lifted ? 3 : 0), w, w, (g) => {
      g.shadowColor = "rgba(30,8,0,.6)"; g.shadowBlur = cr * 0.3 * dpr; g.shadowOffsetY = cr * 0.16 * dpr; g.fillStyle = q[0]; g.beginPath(); g.arc(0, cr * 0.08, cr * 0.97, 0, 7); g.fill(); g.shadowColor = "transparent";
      g.fillStyle = linear(g, -cr * 0.6, -cr, cr * 0.6, cr, [0, mix(q[2], "#ffffff", 0.35)], [0.4, q[1]], [1, mix(q[0], "#000000", 0.15)]); g.beginPath(); g.arc(0, 0, cr * 0.97, 0, 7); g.fill();
      g.fillStyle = linear(g, -cr * 0.6, -cr, cr * 0.6, cr, [0, mix(q[0], "#000000", 0.25)], [1, mix(q[1], "#ffffff", 0.35)]); g.beginPath(); g.arc(0, 0, cr * 0.76, 0, 7); g.fill(); g.fillStyle = "#E7BE62"; g.beginPath(); g.arc(0, 0, cr * 0.7, 0, 7); g.fill(); g.fillStyle = mix(q[0], "#000000", 0.3); g.beginPath(); g.arc(0, 0, cr * 0.64, 0, 7); g.fill(); drawGem(g, GEM[p], 0, 0, cr * 0.62);
      if (api.look.colourblind && p) { g.strokeStyle = "#ffffff"; g.lineWidth = cr * 0.16; g.beginPath(); g.moveTo(-cr * 0.35, 0); g.lineTo(cr * 0.35, 0); g.stroke(); }
    }, 0, k);
  }
  /** The board with this turn's moves so far. */
  function play(): r.State { let x = rolled!; for (const m of part) x = r.apply(x, m, r.dieFor(x, m)); return x; }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; t += dt; spin = Math.max(0, spin - dt); draw(); if ((spin > 0) && !frame) frame = requestAnimationFrame(tick); }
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
    if (!rolled) { if (flat ? x > bx + bw + 12 : y > by + bh) { doRoll(); } else api.notice(flat ? "Tap the dice beside the board to roll." : "Tap the dice under the board to roll."); return; }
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
    destroy() { d3?.destroy(); cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook() { prints.clear(); wake(); },
    demo(): Gesture | null {
      if (!mineNow()) return null;
      if (!rolled) return [[dx, dy]];
      const can = nextMoves(); if (!can.length) return null;
      const m = picked !== null ? can.find((q) => q[0] === picked) ?? can[0] : can[0];
      const point = (i: number): [number, number] => (i === r.OFF ? [trayX, s.turn === 0 ? by + bh * 0.75 : by + bh * 0.25] : i === r.BAR ? [barX, by + bh / 2] : [colX(i) + pw / 2, isTop(i) ? by + cr + 4 : by + bh - cr - 4]);
      return [picked === null ? point(m[0]) : point(m[1])];
    },
  };
}

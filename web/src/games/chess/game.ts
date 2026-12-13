// Chess against the computer. chess.js keeps the rules; engine.worker.ts thinks; this file is the board.
import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { piece } from "./pieces";
import { ChessScene, type Shown } from "./scene";
import { type Answer, type Ask, place, strengths, think } from "./strength";

interface Saved { me: Color; moves: string[] }
const LAST = "geode.chess.side", worth: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, gemOf: Record<string, number> = { p: 6, n: 1, b: 3, r: 0, q: 2, k: 4 };
const choices: PieceSymbol[] = ["q", "r", "b", "n"], code = (m: Move) => m.from + m.to + (m.promotion ?? "");
const parts = (m: string) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] || "q" });

export function start(api: Api): Handle {
  /** Two people on one phone: white at the bottom, no computer, no gems. */
  const friend = api.variant === "friend";
  let game = new Chess(), me: Color = "w";
  // White and Black take turns from one finished game to the next.
  try { if (!friend && localStorage.getItem(LAST) === "w") me = "b"; } catch { /* private window: always White */ }
  const v = api.saved as Saved | null;
  if (v && (v.me === "w" || v.me === "b") && Array.isArray(v.moves)) try { for (const m of v.moves) game.move(parts(m)); me = v.me; } catch { game = new Chess(); }
  const foe: Color = me === "w" ? "b" : "w", name = ({ beginner: "Beginner", casual: "Casual", club: "Club", strong: "Strong" } as Record<string, string>)[api.variant] ?? "Computer";

  let picked: Square | null = null, targets: Move[] = [], asking: { from: Square; to: Square } | null = null, hint: [string, string] | null = null;
  let over = false, ending = 0, frame = 0, until = 0, fallen = 0;
  let drag: { x: number; y: number; sx: number; sy: number; on: boolean; again: boolean } | null = null;
  const slides = new Map<string, { x: number; y: number; at: number }>();
  let ghost: { type: string; white: boolean; sq: string; at: number } | null = null;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);
  // The board and pieces in real 3D where the phone can draw them; this canvas then carries what lies on top.
  const sc = ChessScene.make(api.host, canvas);

  // ---- thinking -------------------------------------------------------------------------------

  let worker: Worker | null = null, ask = 0, waiting: { id: number; then(move: string): void; guard: number; sofar: string } | null = null, reply = 0;
  function hire() {
    worker?.terminate();
    try {
      worker = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (e: MessageEvent<Answer>) => { if (waiting?.id !== e.data.id) return; if (!e.data.done) waiting.sofar = e.data.move; else { const w = waiting; clearTimeout(w.guard); waiting = null; w.then(e.data.move); } };
      worker.onerror = () => { worker = null; rescue(); };
    } catch { worker = null; }
  }
  const question = (strength: string): Omit<Ask, "id"> => ({ fen: game.fen(), seen: game.history({ verbose: true }).slice(-16).map((m) => place(m.after)), strength });
  /** No worker, or it is taking too long: its best move so far, or a quick look on the page itself. */
  function rescue() { if (!waiting) return; const w = waiting; clearTimeout(w.guard); waiting = null; w.then(w.sofar || think(question(strengths[api.variant]?.level === 1 ? "beginner" : "casual"))); }
  function consult(strength: string, then: (move: string) => void) {
    if (waiting) clearTimeout(waiting.guard);
    const id = ++ask; waiting = { id, then, sofar: "", guard: window.setTimeout(() => { if (worker) hire(); rescue(); }, worker ? 5000 : 30) };
    worker?.postMessage({ id, ...question(strength) } satisfies Ask);
  }
  /** Drops a question that no longer matters. The worker can't be interrupted, so it is replaced. */
  function forget() { clearTimeout(reply); if (waiting) { clearTimeout(waiting.guard); waiting = null; hire(); } }
  function answer() {
    if (friend || over || game.turn() !== foe) return;
    const asked = performance.now(); bar();
    consult(api.variant, (m) => {
      // A moment's pause even when the answer is instant, so the eye can follow.
      reply = window.setTimeout(() => { let legal = m; try { new Chess(game.fen()).move(parts(m)); } catch { legal = code(game.moves({ verbose: true })[0]); } play(legal, true); }, Math.max(0, 420 - (performance.now() - asked)));
    });
  }

  // ---- layout and drawing ---------------------------------------------------------------------

  let q = 44, bx = 0, by = 0, side = false;
  function layout() {
    const W = api.width, H = api.height, d = Math.min(devicePixelRatio || 1, 3), strip = 40;
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    const upright = Math.min(W - 8, H - strip * 2 - 8), across = Math.min(H - 8, W - 2 * 150);
    side = across > upright; q = Math.floor(Math.min(side ? across : upright, 720) / 8);
    bx = Math.round((W - q * 8) / 2); by = Math.round((H - q * 8) / 2);
    if (sc) { sc.resize(W, H, me === "b"); const [ox, oy, ow, oh] = sc.outline(); bx = ox; by = oy; q = oh / 8; void ow; }
    wake();
  }
  const middle = (s: string): [number, number] => { if (sc) { const [x, z] = sc.middle(s); return sc.screen(x, z); } return middle2(s); };
  const middle2 = (s: string): [number, number] => { const f = s.charCodeAt(0) - 97, r = +s[1] - 1; return [bx + ((me === "w" ? f : 7 - f) + 0.5) * q, by + ((me === "w" ? 7 - r : r) + 0.5) * q]; };
  const squareAt = (x: number, y: number): Square | null => (sc ? (sc.squareAt(x, y) as Square | null) : squareAt2(x, y));
  const squareAt2 = (x: number, y: number): Square | null => { const i = Math.floor((x - bx) / q), j = Math.floor((y - by) / q); return i < 0 || j < 0 || i > 7 || j > 7 ? null : (`${"abcdefgh"[me === "w" ? i : 7 - i]}${me === "w" ? 8 - j : j + 1}` as Square); };
  /** The four promotion pieces, in a row across the middle of the board. */
  const offer = (k: number): [number, number] => [bx + q * 4 + (k - 1.5) * q * 1.35, by + q * 4];
  const kingOf = (who: Color) => game.findPiece({ type: "k", color: who })[0];

  function draw(now: number) {
    const S = api.look.scheme, W = api.width, calm = api.look.calm, log = game.history({ verbose: true }), last = log.at(-1), B = q * 8;
    const pale = S.light ? "#F0F2E9" : mix(S.soft, "#FFFFFF", 0.58), deep = S.light ? "#93AB9F" : mix(S.soft, S.panel, 0.42);
    c.clearRect(0, 0, W, api.height);
    if (sc) { draw3d(now, log, last, pale, deep); for (const who of [foe, me]) taken(who, log, who === foe); if (asking) promo(); return; }
    c.save(); c.beginPath(); c.roundRect(bx, by, B, B, 6); c.clip();
    for (let i = 0; i < 64; i++) {
      const x = bx + (i % 8) * q, y = by + Math.floor(i / 8) * q, s = squareAt(x + q / 2, y + q / 2)!, dark = (i % 8 + Math.floor(i / 8)) % 2 === 1, base = dark ? deep : pale;
      const tint = s === picked ? 0.75 : hint?.includes(s) ? 0.8 : last && (s === last.from || s === last.to) ? 0.42 : 0;
      c.fillStyle = tint ? mix(base, hint?.includes(s) ? ramps[6][1] : S.light ? ramps[4][1] : ramps[4][1], tint) : base; c.fillRect(x, y, q, q);
      c.fillStyle = dark ? pale : mix(deep, "#000000", 0.35); c.font = `600 ${Math.max(11, q * 0.2)}px Figtree, sans-serif`;
      if (q >= 34 && i % 8 === 0) { c.textAlign = "left"; c.textBaseline = "top"; c.fillText(s[1], x + 3, y + 3); }
      if (q >= 34 && i > 55) { c.textAlign = "right"; c.textBaseline = "bottom"; c.fillText(s[0], x + q - 3, y + q - 1); }
    }
    c.restore();
    c.strokeStyle = S.light ? "#5D7268" : mix(S.soft, S.bottom, 0.35); c.lineWidth = 2; c.beginPath(); c.roundRect(bx, by, B, B, 6); c.stroke();
    if (game.inCheck()) { const [x, y] = middle(kingOf(game.turn())); c.fillStyle = ramps[2][1]; c.globalAlpha = 0.55; c.beginPath(); c.arc(x, y, q * 0.48, 0, 7); c.fill(); c.globalAlpha = 1; c.strokeStyle = ramps[2][0]; c.lineWidth = 3; c.stroke(); }
    if (ghost) { const t = (now - ghost.at) / 200; if (t < 1) { c.globalAlpha = 1 - t; piece(c, ghost.type, ghost.white, ...middle(ghost.sq), q * (0.92 - t * 0.25)); c.globalAlpha = 1; } else ghost = null; }
    const moving: [string, boolean, number, number, number][] = [];
    for (const row of game.board()) for (const p of row) {
      if (!p || (drag?.on && p.square === picked)) continue;
      // A pawn waiting for its new rank stands on the last row already.
      const at = asking?.from === p.square ? asking.to : p.square, [x, y] = middle(at), s = slides.get(p.square), turn = fallen && p.type === "k" && p.color === game.turn() ? Math.min(1, (now - fallen) / 350) ** 2 * 1.35 : 0;
      if (s) { const t = Math.min(1, (now - s.at) / (calm ? 90 : 210)), e = 1 - (1 - t) ** 3; if (t < 1) { moving.push([p.type, p.color === "w", s.x + (x - s.x) * e, s.y + (y - s.y) * e, 1 + Math.sin(t * Math.PI) * 0.08]); continue; } slides.delete(p.square); }
      piece(c, p.type, p.color === "w", x, y, q * 0.92, turn);
    }
    for (const t of targets) {
      const [x, y] = middle(t.to);
      c.strokeStyle = c.fillStyle = S.light ? "#1F4F42" : "#173A34"; c.globalAlpha = 0.72;
      if (t.captured) { c.lineWidth = q * 0.075; c.beginPath(); c.arc(x, y, q * 0.44, 0, 7); c.stroke(); } else { c.beginPath(); c.arc(x, y, q * 0.15, 0, 7); c.fill(); }
      c.globalAlpha = 1;
    }
    for (const [t, w, x, y, k] of moving) piece(c, t, w, x, y, q * 0.92 * k);
    if (drag?.on && picked) { const p = game.get(picked)!, over = squareAt(drag.x, drag.y); if (over && targets.some((t) => t.to === over)) { const [x, y] = middle(over); c.strokeStyle = S.accent; c.lineWidth = 4; c.strokeRect(x - q / 2 + 2, y - q / 2 + 2, q - 4, q - 4); } piece(c, p.type, p.color === "w", drag.x, drag.y - q * 0.35, q * 1.25); }
    for (const who of [foe, me]) taken(who, log, who === foe);
    if (asking) promo();
  }
  function promo() {
    const S = api.look.scheme, B = q * 8, pale = S.light ? "#F0F2E9" : mix(S.soft, "#FFFFFF", 0.58), deep = S.light ? "#93AB9F" : mix(S.soft, S.panel, 0.42); void pale;
    {
      c.fillStyle = S.shade; c.globalAlpha = 0.6; c.beginPath(); c.roundRect(bx, by, B, B, 6); c.fill(); c.globalAlpha = 1;
      c.fillStyle = S.panel; c.beginPath(); c.roundRect(bx + q * 1.1, by + q * 2.45, q * 5.8, q * 2.5, 12); c.fill(); c.strokeStyle = S.line; c.lineWidth = 2; c.stroke();
      c.fillStyle = S.text; c.font = `700 ${Math.max(16, Math.min(22, q * 0.4))}px Figtree, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Choose a piece", bx + q * 4, by + q * 2.92);
      choices.forEach((t, k) => { const [x, y] = offer(k); c.fillStyle = k ? deep : S.accent; c.beginPath(); c.roundRect(x - q * 0.6, y - q * 0.6, q * 1.2, q * 1.2, 8); c.fill(); piece(c, t, mover() === "w", x, y, q * 1.05); });
    }
  }
  /** The 3D board: squares tinted for the last move, the chosen piece and hints, dots for moves, and every piece. */
  function draw3d(now: number, log: Move[], last: Move | undefined, pale: string, deep: string) {
    const calm = api.look.calm, check = game.inCheck() ? kingOf(game.turn()) : null;
    const key = [picked, hint?.join(), last?.from, last?.to, check, targets.map((t) => t.to).join(), pale, deep].join("|");
    sc!.squares(key, pale, deep, (sqr) => (sqr === check ? ramps[2][1] : sqr === picked ? mix(ramps[4][1], pale, 0.25) : hint?.includes(sqr) ? ramps[6][1] : last && (sqr === last.from || sqr === last.to) ? mix(ramps[4][1], deep, 0.45) : null), targets.map((t) => [t.to, !!t.captured]));
    const list: Shown[] = [];
    for (const row of game.board()) for (const p of row) {
      if (!p) continue; const at = asking?.from === p.square ? asking.to : p.square, [x, z] = sc!.middle(at), sl = slides.get(p.square), fall = fallen && p.type === "k" && p.color === game.turn() ? Math.min(1, Math.max(0, (now - fallen) / 350)) ** 2 * 1.35 : 0;
      if (drag?.on && p.square === picked) { const w = sc!.world(drag.x, drag.y) ?? [x, z]; list.push({ type: p.type, white: p.color === "w", x: w[0], z: w[1], lift: 0.45 }); continue; }
      if (sl) { const t = Math.min(1, (now - sl.at) / (calm ? 90 : 260)), e = 1 - (1 - t) ** 3, from = sc!.world(sl.x, sl.y) ?? [x, z]; if (t < 1) { list.push({ type: p.type, white: p.color === "w", x: from[0] + (x - from[0]) * e, z: from[1] + (z - from[1]) * e, lift: Math.sin(t * Math.PI) * 0.35 }); continue; } slides.delete(p.square); }
      list.push({ type: p.type, white: p.color === "w", x, z, tip: fall });
    }
    if (ghost) { const t = (now - ghost.at) / 240; if (t < 1) { const [x, z] = sc!.middle(ghost.sq); list.push({ type: ghost.type, white: ghost.white, x, z, lift: -t * 0.3, scale: 1 - t * 0.6 }); } else ghost = null; }
    sc!.draw(list);
    if ([...slides.values()].some((sl) => now - sl.at < 300) || ghost || (fallen && now - fallen < 600)) wake(30);
  }
  /** Who is playing, what they have captured, and by how much they lead. */
  function taken(who: Color, log: Move[], above: boolean) {
    const S = api.look.scheme, got = log.filter((m) => m.color === who && m.captured).map((m) => m.captured!).sort((a, b) => worth[b] - worth[a]), lead = game.board().flat().reduce((n, p) => n + (p ? worth[p.type] * (p.color === who ? 1 : -1) : 0), 0), text = friend ? (above ? "Black" : "White") : above ? name : "You", tail = lead > 0 ? `+${lead}` : "";
    c.textBaseline = "middle"; c.textAlign = "left"; c.fillStyle = S.text; c.font = "700 17px Figtree, sans-serif";
    if (side) {
      const x = bx + q * 8 + 16, y = above ? by + 14 : by + q * 8 - 14, dir = above ? 1 : -1;
      c.fillText(text, x, y); if (tail) { c.fillStyle = S.accent; c.fillText(tail, x + 92, y); }
      got.forEach((t, i) => piece(c, t, who !== "w", x + 12 + (i % 5) * 24, y + dir * (28 + Math.floor(i / 5) * 27), 28)); return;
    }
    const y = above ? by - 20 : by + q * 8 + 21, x0 = bx + 4, label = c.measureText(text).width; c.fillText(text, x0, y);
    const room = q * 8 - label - 64, gap = Math.min(19, room / Math.max(1, got.length)); got.forEach((t, i) => piece(c, t, who !== "w", x0 + label + 22 + i * gap, y - 1, 27));
    if (tail) { c.textAlign = "right"; c.fillStyle = S.accent; c.fillText(tail, bx + q * 8 - 4, y); }
  }
  function wake(ms = 0) { until = Math.max(until, performance.now() + ms); frame ||= requestAnimationFrame(step); }
  function step(now: number) { frame = 0; draw(now); if ((now < until) && !frame) frame = requestAnimationFrame(step); }

  // ---- playing --------------------------------------------------------------------------------

  const mine = () => !over && (friend || game.turn() === me);
  /** Whose pieces a touch may move. */
  const mover = () => (friend ? game.turn() : me);
  function bar() {
    const n = game.history().length;
    api.status(over ? "" : friend ? `${game.inCheck() ? "Check. " : ""}${game.turn() === "w" ? "White" : "Black"} to play` : !mine() ? "Thinking" : game.inCheck() ? "Check. Your move" : "Your move");
    api.tools([
      { icon: "undo", label: "Undo", off: n < (friend || me === "w" ? 1 : 2), act: () => { if (!over) undo(); } },
      { icon: "hint", label: "Hint", off: !mine(), act: () => { if (!mine() || waiting || asking) return; drop(); api.sound("hint"); consult("club", (m) => { if (mine()) { hint = [m.slice(0, 2), m.slice(2, 4)]; api.hinted(); wake(); } }); } },
    ]);
  }
  const store = () => api.save({ me, moves: game.history({ verbose: true }).map(code) } satisfies Saved);
  function drop() { picked = null; targets = []; drag = null; wake(); }
  function pick(s: Square) { picked = s; targets = game.moves({ square: s, verbose: true }).filter((m, i, all) => all.findIndex((x) => x.to === m.to) === i); api.sound("select", 0.7); api.buzz(5); wake(); }

  function play(m: string, slide: boolean) {
    const now = performance.now(), from = middle(m.slice(0, 2)), done = game.move(parts(m)), mineNow = !friend && done.color === me, [x, y] = middle(done.to);
    hint = null; asking = null; drop(); slides.clear();
    if (slide) slides.set(done.to, { x: from[0], y: from[1], at: now });
    if (done.isKingsideCastle() || done.isQueensideCastle()) { const r = done.to[1], k = done.isKingsideCastle(), [a, b] = middle((k ? "h" : "a") + r); slides.set((k ? "f" : "d") + r, { x: a, y: b, at: now }); }
    if (done.captured) ghost = { type: done.captured, white: done.color !== "w", sq: done.isEnPassant() ? done.to[0] + done.from[1] : done.to, at: now };
    wake(260); store();
    if (done.captured && mineNow) { const g = gemOf[done.captured], v = worth[done.captured]; api.burst(x, y, g, 0.5 + v / 8); api.reward(g, 1 + Math.floor(v / 3), x, y); api.chime(2 + v); api.buzz(14); }
    else if (done.promotion && mineNow) { api.burst(x, y, 4, 1.2); api.chime(9); api.reward(4, 2, x, y); }
    else { api.sound(done.captured ? "deselect" : "select"); api.buzz(8); }
    if (game.isGameOver()) return finish();
    if (game.inCheck()) api.say("Check", ...middle(kingOf(game.turn())), mineNow ? 4 : 2);
    bar(); if (friend || !mineNow) return;
    answer();
  }
  function finish() {
    if (friend) {
      const mate = game.isCheckmate(), winner = game.turn() === "w" ? "Black" : "White"; over = true; bar();
      if (mate) { fallen = performance.now() + 220; wake(800); const [x, y] = middle(kingOf(game.turn())); api.burst(x, y, 4, 1.8); api.say("Checkmate", x, y - q, 4); }
      ending = window.setTimeout(() => api.end({ won: false, title: mate ? `${winner} wins!` : "A draw", figures: [["Moves", `${Math.ceil(game.history().length / 2)}`]] }), 1000); return;
    }
    const mate = game.isCheckmate(), won = mate && game.turn() === foe, moves = Math.ceil(game.history().length / 2), [x, y] = middle(kingOf(game.turn()));
    over = true; bar();
    try { localStorage.setItem(LAST, me); } catch { /* fine */ }
    if (mate) { fallen = performance.now() + 220; wake(800); }
    if (won) { api.burst(x, y, 4, 2.2); api.say("Checkmate", x, y - q, 4); api.reward(4, 6, x, y); api.chime(12); api.buzz(20); }
    const text = won ? `You beat ${name} in ${moves} moves.` : mate ? "Your king is attacked and has nowhere to go."
      : game.isStalemate() ? `Stalemate: ${game.turn() === me ? "you have" : `${name} has`} no legal move but ${game.turn() === me ? "are" : "is"} not in check.`
      : game.isThreefoldRepetition() ? "The same position came up three times." : game.isInsufficientMaterial() ? "Neither side has enough pieces left to checkmate." : "Fifty moves each without a capture or a pawn move.";
    ending = window.setTimeout(() => api.end({ won, title: won ? "Checkmate, you win" : mate ? "Checkmate" : "A draw", text, figures: [["Moves", `${moves}`]], ...(won ? {} : { undo: () => { over = false; fallen = 0; undo(); } }) }), won ? 1100 : 900);
  }
  /** Back to before your last move, whether or not the reply has come. */
  function undo() {
    if (game.history().length < (friend || me === "w" ? 1 : 2)) { if (friend || game.turn() === me) return; }
    forget(); slides.clear(); ghost = null; hint = null; asking = null; drop();
    do { const m = game.undo(); if (!m) break; const [x, y] = middle(m.to); slides.delete(m.to); slides.set(m.from, { x, y, at: performance.now() }); } while (!friend && game.turn() !== me);
    api.sound("undo"); store(); bar(); wake(260);
    if (!friend && game.turn() !== me) answer();
  }
  function go(to: Square, slide: boolean) { const m = targets.find((t) => t.to === to)!; if (m.promotion) { asking = { from: m.from, to }; drop(); api.sound("select"); } else play(code(m), slide); }

  const spot = (e: PointerEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.x, e.clientY - r.y]; };
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || !mine()) return;
    const [x, y] = spot(e), s = squareAt(x, y);
    if (asking) {
      const k = choices.findIndex((_, i) => Math.abs(x - offer(i)[0]) < q * 0.67 && Math.abs(y - offer(i)[1]) < q * 0.75);
      if (k >= 0) play(asking.from + asking.to + choices[k], false); else { asking = null; api.sound("deselect"); wake(); }
      return;
    }
    if (hint) { hint = null; wake(); }
    if (!s) return drop();
    if (picked && targets.some((t) => t.to === s)) return go(s, true);
    if (game.get(s)?.color === mover()) { const again = picked === s; if (!again) pick(s); canvas.setPointerCapture(e.pointerId); drag = { x, y, sx: x, sy: y, on: false, again }; }
    else if (picked) { drop(); api.sound("deselect"); }
  };
  const move = (e: PointerEvent) => { if (!drag) return; [drag.x, drag.y] = spot(e); if (Math.hypot(drag.x - drag.sx, drag.y - drag.sy) > 8) drag.on = true; if (drag.on) wake(); };
  const up = (e: PointerEvent) => {
    if (!drag) return;
    const d = drag, s = squareAt(d.x, d.y); drag = null; wake();
    if (!d.on) { if (d.again) { drop(); api.sound("deselect"); } return; }
    if (e.type === "pointerup" && s && mine() && targets.some((t) => t.to === s)) return go(s, false);
    // Let go anywhere else: the piece glides home and stays chosen.
    if (picked) { slides.set(picked, { x: d.x, y: d.y - q * 0.35, at: performance.now() }); wake(260); if (s !== picked) api.sound("blocked", 0.5); }
  };
  const type = (e: KeyboardEvent) => { if (!over && !api.host.closest("[inert]") && ((e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey)) || e.key === "u")) { e.preventDefault(); api.press("undo"); } };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); addEventListener("keydown", type);
  hire(); layout(); bar();
  if (game.isGameOver()) finish(); else answer();

  let idea: [fen: string, move: string] | null = null;
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(ending); clearTimeout(reply); if (waiting) clearTimeout(waiting.guard); waiting = null; worker?.terminate(); removeEventListener("keydown", type); sc?.destroy(); canvas.remove(); },
    resize: layout, relook: () => wake(),
    demo(): Gesture | null {
      if (!mine() || waiting || drag) return null;
      if (asking) return [offer(0)];
      const fen = game.fen();
      if (idea?.[0] !== fen) idea = [fen, think(question("casual"))];
      const from = idea[1].slice(0, 2) as Square, to = idea[1].slice(2, 4) as Square;
      // Tap and tap on even moves, drag on odd ones, so both ways are tried.
      return picked === from ? [middle(to)] : game.moveNumber() % 2 ? [middle(from), middle(to)] : [middle(from)];
    },
  };
}

// Dominoes against the computer, or two players on one phone. Tap a tile that matches an end of the line.
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import * as r from "./rules";

interface Saved { seed: number; first: number; moves: number[] }
const SPOTS: number[][][] = [[], [[1, 1]], [[0, 0], [2, 2]], [[0, 0], [1, 1], [2, 2]], [[0, 0], [2, 0], [0, 2], [2, 2]], [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]];

export function start(api: Api): Handle {
  const friend = api.variant === "friend", skill: r.Skill = api.variant === "hard" ? "hard" : "easy";
  const NAMES = friend ? ["Sapphire", "Ruby"] : ["You", "Computer"], human = (p: number) => p === 0 || friend;
  const fresh = (): Saved => ({ seed: Math.floor(api.random() * 2 ** 31), first: runOf(runKey("dominoes", api.variant)).plays % 2, moves: [] });
  const kept = api.saved as Saved | undefined;
  let k: Saved = kept && Number.isInteger(kept.seed) && (kept.first === 0 || kept.first === 1) && r.replay(kept.seed, kept.first, kept.moves) ? kept : fresh();
  let s = r.replay(k.seed, k.first, k.moves)!; if (r.over(s)) { k = fresh(); s = r.replay(k.seed, k.first, k.moves)!; }
  let over = false, thinking = 0, timer = 0, loaded = true, picked = -1, curtain = friend && k.moves.length > 0, view = friend ? s.turn : 0, frame = 0, last = 0, popT = 1, popTile = -1, hint = -1;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let W = 360, H = 640, dpr = 1, u = 20, handY = 500, lineY = 150, per = 6;
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; u = Math.min(26, (W - 16) / 15, H / 26); per = Math.max(3, Math.floor((W - 16 - u * 3) / (u * 2 + 4))); handY = H - u * 2 - 18; lineY = u * 2 + 44; wake(); }
  const mine = () => !over && !thinking && !timer && !curtain && human(s.turn) && (!friend || s.turn === view);
  const me = () => (friend ? view : 0);
  function domino(x: number, y: number, t: number, left: number, flat: boolean, size: number, up = true, glow = false, dim = false) {
    const S = api.look.scheme, w = flat ? size * 2 : size, h = flat ? size : size * 2;
    c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.roundRect(x + 1.5, y + 2.5, w, h, size * 0.18); c.fill();
    c.fillStyle = up ? (dim ? "#CFC8B8" : "#FBF6EA") : S.light ? "#2E5E6E" : "#24495A"; c.beginPath(); c.roundRect(x, y, w, h, size * 0.18); c.fill();
    if (glow) { c.strokeStyle = "#FFD779"; c.lineWidth = 3; c.stroke(); }
    if (!up) { c.strokeStyle = "rgba(255,255,255,.18)"; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x + size * 0.15, y + size * 0.15, w - size * 0.3, h - size * 0.3, size * 0.1); c.stroke(); return; }
    c.strokeStyle = "#B8AE98"; c.lineWidth = 1.2; c.beginPath(); if (flat) { c.moveTo(x + size, y + size * 0.15); c.lineTo(x + size, y + size * 0.85); } else { c.moveTo(x + size * 0.15, y + size); c.lineTo(x + size * 0.85, y + size); } c.stroke();
    const [a, b] = r.TILES[t], right = a + b - left;
    [left, right].forEach((v, half) => {
      const ox = flat ? x + half * size : x, oy = flat ? y : y + half * size;
      c.fillStyle = ["#333", "#2B6CB0", "#C0283A", "#1E8A5A", "#7A4BB8", "#D97A00", "#23304F"][v];
      for (const [px, py] of SPOTS[v]) { c.beginPath(); c.arc(ox + size * (0.25 + px * 0.25), oy + size * (0.25 + py * 0.25), size * 0.085, 0, 7); c.fill(); }
    });
  }
  /** Where line tile i sits: rows of tiles, read left to right. */
  const linePos = (i: number): [number, number] => { const row = Math.floor(i / per), col = i % per, n = Math.min(per, s.line.length - row * per); return [W / 2 - (n * (u * 2 + 4)) / 2 + col * (u * 2 + 4), lineY + row * (u + 10)]; };
  /** The two drop places: just before the first tile and just after the last. */
  const endPos = (e: number): [number, number] => {
    if (!s.line.length) return [W / 2 - u, lineY];
    if (e === 0) { const [x, y] = linePos(0); return [x - u * 2 - 8, y]; }
    const [x, y] = linePos(s.line.length - 1); return [x + u * 2 + 8, y];
  };
  const handPos = (i: number, n: number): [number, number] => { const gap = Math.min(u * 1.25, (W - 16 - u) / Math.max(1, n - 1)); return [W / 2 - ((n - 1) * gap + u) / 2 + i * gap, handY]; };
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    // The other hand, face down.
    const them = s.hands[1 - me()], tg = Math.min(u * 0.7, (W - 60) / Math.max(1, them.length));
    them.forEach((t, i) => domino(W / 2 - (them.length * tg) / 2 + i * tg, 8, t, r.TILES[t][0], false, u * 0.6, false));
    c.font = "700 13px Figtree"; c.fillStyle = s.turn !== me() && !over ? "#FFD779" : S.soft; c.fillText(`${NAMES[1 - me()]} · ${them.length}${thinking ? "  thinking…" : ""}`, W / 2, u * 1.2 + 22);
    // The line.
    s.line.forEach((x, i) => { const [px, py] = linePos(i), k = x.t === popTile ? 1 + Math.sin(popT * Math.PI) * 0.15 : 1; c.save(); c.translate(px + u, py + u / 2); c.scale(k, k); domino(-u, -u / 2, x.t, x.left, true, u); c.restore(); });
    // Drop places for the picked tile.
    if (picked >= 0) for (const e of [0, 1]) if (r.fits(s, picked, e)) { const [x, y] = endPos(e); c.strokeStyle = "#FFD779"; c.setLineDash([5, 4]); c.lineWidth = 2.5; c.beginPath(); c.roundRect(x, y, u * 2, u, u * 0.18); c.stroke(); c.setLineDash([]); }
    // The pile.
    const py = handY - u * 3.2; if (s.pile.length) { domino(12, py, 0, 0, true, u * 0.8, false); c.font = "600 12px Figtree"; c.fillStyle = S.soft; c.fillText(`${s.pile.length} left`, 12 + u * 0.8, py + u * 0.8 + 14); }
    c.font = "600 12px Figtree"; c.fillStyle = S.soft; c.fillText(s.line.length ? `Ends: ${s.ends[0]} and ${s.ends[1]}` : "", W - 60, py + u * 0.4);
    // Your hand.
    const hand = s.hands[me()].slice().sort((a, b) => r.pips(a) - r.pips(b)), can = mine() ? r.moves(s).map(r.tileOf) : [];
    hand.forEach((t, i) => { const [x, y] = handPos(i, hand.length), lift = picked === t ? u * 0.5 : can.includes(t) ? u * 0.22 : 0; domino(x, y - lift, t, r.TILES[t][0], false, u, !curtain, picked === t || hint === t, mine() && !can.includes(t)); });
    if (friend && !over && !curtain) { c.font = "700 14px Figtree"; c.fillStyle = "#FFD779"; c.fillText(`${NAMES[s.turn]} to play`, W / 2, handY - u * 0.9); }
    if (curtain && !over) {
      c.fillStyle = S.light ? "rgba(240,240,235,.94)" : "rgba(10,18,28,.92)"; c.fillRect(0, handY - u * 1.4, W, H);
      c.fillStyle = S.text; c.font = "700 19px Figtree"; c.fillText(`${NAMES[s.turn]}'s turn`, W / 2, handY + u * 0.3); c.fillStyle = S.soft; c.font = "600 13px Figtree"; c.fillText("Pass the phone, then tap to see your tiles", W / 2, handY + u * 0.3 + 24);
    }
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = 0; popT = Math.min(1, popT + dt * 4); draw(); if ((popT < 1) && !frame) frame = requestAnimationFrame(tick); }

  function act(m: number) {
    if (!r.legal(s, m)) return;
    const who = s.turn; s = r.play(s, m); k.moves.push(m); api.save(k); picked = -1; hint = -1;
    if (m === r.DRAW) api.sound("deal", 0.5);
    else if (m === r.PASS) { api.sound("deselect", 0.5); api.notice(`${NAMES[who]} can't go and the pile is empty: pass.`); }
    else {
      popTile = r.tileOf(m); popT = 0; const [x, y] = linePos(s.line.findIndex((q) => q.t === popTile));
      api.tone("thud", 1.3 + Math.random() * 0.2, 0.6); api.buzz(6);
      if (r.TILES[popTile][0] === r.TILES[popTile][1]) api.tone("pluck", 1.4, 0.4);
      if (human(who)) api.burst(x + u, y + u / 2, [0, 1, 2, 4, 5, 3, 0][r.TILES[popTile][1]], 0.3);
    }
    if (friend && s.turn !== who && !r.over(s)) curtain = true; else if (friend) view = s.turn;
    next();
  }
  function next() {
    bar(); wake();
    if (r.over(s)) { finish(); return; }
    if (!human(s.turn)) thinking = window.setTimeout(() => { thinking = 0; act(r.choose(s, skill, Math.random)); }, (api.look.calm ? 300 : s.hands[s.turn].length && r.moves(s).length ? 800 : 450) + (loaded ? 1200 : 0));
    loaded = false; bar();
  }
  function finish() {
    over = true; curtain = false; bar(); wake();
    const w = r.leader(s), out = r.winner(s) >= 0, pts = r.points(s), figures: [string, string][] = s.hands.map((h, p) => [friend ? NAMES[p] : p ? "Computer" : "You", `${h.length} tile${h.length === 1 ? "" : "s"}, ${h.reduce((x, t) => x + r.pips(t), 0)} spots`]);
    const why = out ? "" : "Nobody could go on, so the lighter hand won.";
    if (friend) { api.sound("surge"); timer = window.setTimeout(() => api.end({ won: false, title: w < 0 ? "A tie" : `${NAMES[w]} wins!`, text: why, figures }), 1200); return; }
    if (w === 0) { api.sound("surge"); api.burst(W / 2, H * 0.4, 4, 1.5); api.reward(4, skill === "hard" ? 5 : 3, W / 2, H / 2); timer = window.setTimeout(() => api.end({ won: true, title: out ? "Domino!" : "Lighter hand wins", text: why, figures: [...figures, ["Points", `${pts}`]], perfect: out && s.hands[1].length >= 4 }), 1200); }
    else timer = window.setTimeout(() => api.end({ won: false, title: w < 0 ? "A tie" : "The computer wins", text: why || "Lay your heavy tiles early, and keep numbers you can follow.", figures, undo }), 1200);
  }
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); thinking = 0; timer = 0;
    let t = r.begin(k.seed, k.first); const turns: number[] = []; for (const m of k.moves) { turns.push(t.turn); t = r.play(t, m); }
    let i = k.moves.length - 1; while (i >= 0 && !human(turns[i])) i--; while (i > 0 && human(turns[i - 1]) && k.moves[i - 1] === r.DRAW) i--;
    if (i < 0) return;
    k.moves = k.moves.slice(0, i); s = r.replay(k.seed, k.first, k.moves)!; over = false; picked = -1; api.sound("undo"); api.save(k); next();
  }
  function bar() {
    api.notice(mine() ? (!r.moves(s).length ? (s.pile.length ? "Nothing fits: tap the pile to draw." : "Nothing fits and the pile is empty: tap the line to pass.") : "") : "");
    api.status("");
    api.tools([
      { icon: "undo", label: "Undo", off: friend || !k.moves.length || over, act: undo },
      { icon: "hint", label: "Hint", off: friend || !mine(), act: () => { if (!mine()) return; const m = r.choose(s, "hard", () => 0.5); if (m < 0) return; hint = r.tileOf(m); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y;
    if (curtain) { curtain = false; view = s.turn; api.sound("deal", 0.4); bar(); wake(); return; }
    if (!mine()) return;
    const ms = r.moves(s);
    if (!ms.length) { if (r.legal(s, r.DRAW)) act(r.DRAW); else act(r.PASS); return; }
    // A drop place for the picked tile.
    if (picked >= 0) for (const en of [0, 1]) { const [px, py] = endPos(en); if (r.fits(s, picked, en) && x >= px - 6 && x <= px + u * 2 + 6 && y >= py - 8 && y <= py + u + 8) { act(r.move(picked, en)); return; } }
    const hand = s.hands[me()].slice().sort((a, b2) => r.pips(a) - r.pips(b2));
    for (let i = hand.length - 1; i >= 0; i--) {
      const [hx, hy] = handPos(i, hand.length), t = hand[i];
      if (x >= hx && x <= hx + u && y >= hy - u * 0.6 && y <= hy + u * 2) {
        const ends = ms.filter((m) => r.tileOf(m) === t);
        if (!ends.length) { api.sound("blocked", 0.5); return; }
        if (ends.length === 1) { act(ends[0]); return; }
        picked = picked === t ? -1 : t; api.sound("select", 0.5); api.notice(picked >= 0 ? "It fits both ends: tap where it goes." : ""); wake(); return;
      }
    }
    picked = -1; wake();
  });
  layout(); next();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      if (curtain) return [[W / 2, handY + u]];
      if (!mine()) return null;
      const m = r.choose(s, "easy", Math.random);
      if (m < 0) return [[W / 2, lineY]];
      const t = r.tileOf(m), ends = r.moves(s).filter((q) => r.tileOf(q) === t);
      if (picked === t) { const [x, y] = endPos(r.endOf(m)); return [[x + u, y + u / 2]]; }
      const hand = s.hands[me()].slice().sort((a, b) => r.pips(a) - r.pips(b)), [x, y] = handPos(hand.indexOf(t), hand.length);
      void ends; return [[x + u / 2, y + u]];
    },
  };
}

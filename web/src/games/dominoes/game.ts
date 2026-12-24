// Dominoes against the computer, or two players on one phone. Tap a tile that matches an end of the line.
import { frameNow } from "../../arcade/clock";
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix } from "../../art";
import { Prints, grit, linear, wood, words } from "../../arcade/paint";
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
  let W = 360, H = 640, dpr = 1, hs = 40, table: HTMLCanvasElement | null = null, tableKey = "";
  const prints = new Prints(), slide = new Map<number, [number, number]>();
  function layout() { prints.clear(); W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; hs = Math.min(50, (W - 24) / 7.9, H / 11.5); slide.clear(); wake(); }
  /** Your rack: one row of big tiles, or two of smaller ones once you have drawn a lot. */
  function rack(n: number) {
    const room = Math.min(W - 24, 760), fits = Math.floor((room + 5) / (hs + 5)), rows = n > fits ? 2 : 1, size = rows > 1 ? hs * 0.8 : hs, per = rows > 1 ? Math.ceil(n / 2) : n, gap = Math.min(size + 5, (room - size) / Math.max(1, per - 1));
    return { rows, size, per, gap, top: H - rows * (size * 2 + 7) - 9 };
  }
  /** The mat between the two racks. */
  const mat = () => { const w = Math.min(W - 12, 900), top = hs * 1.18 + 30; return { x: (W - w) / 2, y: top, w, h: rack(s.hands[me()].length).top - hs * 0.42 - top }; };
  const mine = () => !over && !thinking && !timer && !curtain && human(s.turn) && (!friend || s.turn === view);
  const me = () => (friend ? view : 0);
  /** A bone: ivory on a dark back, a groove with a brass pin, and drilled spots. Painted once for each size and way round. */
  function domino(x: number, y: number, t: number, left: number, flat: boolean, size: number, up = true, glow = false, dim = false) {
    const w = flat ? size * 2 : size, h = flat ? size : size * 2, deep = size * 0.13, pw = w + size * 0.6, ph = h + size * 0.6, rad = size * 0.16;
    prints.put(c, `${up ? `${t} ${left}` : "back"} ${flat ? 1 : 0} ${size.toFixed(1)} ${dim ? 1 : 0}`, x + w / 2, y + h / 2, pw, ph, (g) => {
      g.translate(-w / 2, -h / 2); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = size * 0.16 * dpr; g.shadowOffsetY = size * 0.08 * dpr; g.fillStyle = up ? "#5B3B20" : "#1C0F08"; g.beginPath(); g.roundRect(0, deep, w, h, rad); g.fill(); g.shadowColor = "transparent";
      g.fillStyle = up ? "#CDBB93" : "#2B170C"; g.beginPath(); g.roundRect(0, deep * 0.45, w, h, rad); g.fill();
      g.fillStyle = up ? linear(g, 0, 0, w * 0.3, h, [0, "#FFFDF4"], [0.6, "#F6ECD3"], [1, "#E6D6B2"]) : linear(g, 0, 0, w * 0.4, h, [0, "#7A3A22"], [0.5, "#5A2615"], [1, "#421A0E"]); g.beginPath(); g.roundRect(0, 0, w, h, rad); g.fill();
      g.strokeStyle = up ? "rgba(255,255,255,.9)" : "rgba(255,190,140,.35)"; g.lineWidth = size * 0.03; g.beginPath(); g.roundRect(size * 0.025, size * 0.025, w - size * 0.05, h - size * 0.05, rad); g.stroke();
      if (!up) { g.strokeStyle = "#D9A441"; g.lineWidth = size * 0.035; g.beginPath(); g.roundRect(size * 0.13, size * 0.13, w - size * 0.26, h - size * 0.26, rad * 0.7); g.stroke(); g.translate(w / 2, h / 2); for (const k of [0.3, 0.17]) { g.beginPath(); g.moveTo(0, -size * k); g.lineTo(size * k * 0.7, 0); g.lineTo(0, size * k); g.lineTo(-size * k * 0.7, 0); g.closePath(); g.stroke(); } return; }
      const [a, b] = r.TILES[t], right = a + b - left, ln = (o: number, col: string) => { g.strokeStyle = col; g.lineWidth = size * 0.035; g.beginPath(); if (flat) { g.moveTo(size + o, size * 0.12); g.lineTo(size + o, size * 0.88); } else { g.moveTo(size * 0.12, size + o); g.lineTo(size * 0.88, size + o); } g.stroke(); }; ln(size * 0.03, "rgba(255,255,255,.9)"); ln(0, "#A08C62");
      [left, right].forEach((v, half) => {
        const ox = flat ? half * size : 0, oy = flat ? 0 : half * size, ink = ["#333333", "#1D63B8", "#C0283A", "#17804F", "#7038B4", "#CF6A00", "#22304F"][v];
        for (const [px, py] of SPOTS[v]) { const X = ox + size * (0.25 + px * 0.25), Y = oy + size * (0.25 + py * 0.25), R = size * 0.098; g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.arc(X, Y + R * 0.22, R, 0, 7); g.fill(); g.fillStyle = mix(ink, "#000000", 0.45); g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill(); g.fillStyle = ink; g.beginPath(); g.arc(X, Y + R * 0.18, R * 0.8, 0, 7); g.fill(); }
      });
      g.fillStyle = linear(g, w / 2 - size * 0.06, h / 2 - size * 0.06, w / 2 + size * 0.06, h / 2 + size * 0.06, [0, "#FFE9A8"], [1, "#A8741C"]); g.beginPath(); g.arc(w / 2, h / 2, size * 0.065, 0, 7); g.fill();
      if (dim) { g.fillStyle = "rgba(40,22,10,.4)"; g.beginPath(); g.roundRect(0, 0, w, h, rad); g.fill(); }
    });
    if (glow) { c.strokeStyle = "#FFD45E"; c.lineWidth = Math.max(3, size * 0.09); c.beginPath(); c.roundRect(x - 1, y - 1, w + 2, h + 2, rad); c.stroke(); }
  }
  interface Lay { x: number; y: number; w: number; h: number; flat: boolean; first: number }
  /** The line winds back and forth like on a real table: doubles lie crosswise and the last tile of a row turns the corner. One empty place is kept at each end. */
  function lay(): { u: number; at: Lay[]; ends: [Lay, Lay] } {
    const M = mat(), wide = M.w - 28, tall = M.h - hs * 0.95 - 22, seq = [null, ...s.line, null];
    for (let u = Math.min(52, hs * 1.15); ; u *= 0.94) {
      const g = u * 0.06, out: Lay[] = []; let x = 0, y = 0, dir = 1, turned = false, low = 1e9, high = -1e9, l = 1e9, rr = -1e9;
      seq.forEach((q, i) => {
        const dbl = !turned && !!q && r.TILES[q.t][0] === r.TILES[q.t][1], len = dbl ? u : u * 2, left = dir > 0 ? wide - x : x, last = i === seq.length - 1; let b: Lay;
        if (left < len + (last ? 0 : u + g)) { b = { x: dir > 0 ? x : x - u, y: y - u / 2, w: u, h: u * 2, flat: false, first: q ? q.left : 0 }; x = dir > 0 ? x + u : x - u; dir = -dir; y += u * 2 + g; turned = true; }
        else { b = { x: dir > 0 ? x : x - len, y: dbl ? y - u : y - u / 2, w: len, h: dbl ? u * 2 : u, flat: !dbl, first: q ? (dir > 0 ? q.left : r.TILES[q.t][0] + r.TILES[q.t][1] - q.left) : 0 }; x += dir * (len + g); turned = false; }
        out.push(b); low = Math.min(low, b.y); high = Math.max(high, b.y + b.h); l = Math.min(l, b.x); rr = Math.max(rr, b.x + b.w);
      });
      if (high - low > tall && u > 9) continue;
      const dx = M.x + M.w / 2 - (l + rr) / 2, dy = M.y + 10 + tall / 2 - (low + high) / 2; for (const b of out) { b.x += dx; b.y += dy; }
      return { u, at: out.slice(1, -1), ends: [out[0], out[out.length - 1]] };
    }
  }
  /** The two drop places: just before the first tile and just after the last. */
  const endPos = (e: number): Lay => { const L = lay(); if (s.line.length) return L.ends[e]; const M = mat(), u = L.u; return { x: M.x + M.w / 2 - u, y: M.y + M.h / 2 - u / 2, w: u * 2, h: u, flat: true, first: 0 }; };
  const handPos = (i: number, n: number): [number, number] => { const q = rack(n), row = Math.floor(i / q.per), inRow = Math.min(q.per, n - row * q.per); return [W / 2 - ((inRow - 1) * q.gap + q.size) / 2 + (i % q.per) * q.gap, q.top + row * (q.size * 2 + 7)]; };
  /** The leather mat with its stitching and brass corners, and the two racks. */
  function setting() {
    const M = mat(), q = rack(s.hands[me()].length), key = `${W} ${H} ${dpr} ${Math.round(M.h)} ${q.rows}`; if (table && key === tableKey) return table; tableKey = key;
    table ??= document.createElement("canvas"); table.width = W * dpr; table.height = H * dpr; const g = table.getContext("2d")!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 16 * dpr; g.shadowOffsetY = 5 * dpr; g.fillStyle = "#123B3F"; g.beginPath(); g.roundRect(M.x, M.y, M.w, M.h, 14); g.fill(); g.shadowColor = "transparent"; g.save(); g.clip();
    const pool = g.createRadialGradient(M.x + M.w * 0.35, M.y + M.h * 0.25, 10, M.x + M.w / 2, M.y + M.h / 2, Math.max(M.w, M.h) * 0.75); pool.addColorStop(0, "#2F7F7B"); pool.addColorStop(0.55, "#1D5A5C"); pool.addColorStop(1, "#103A40"); g.fillStyle = pool; g.fillRect(M.x, M.y, M.w, M.h); grit(g, M.x, M.y, M.w, M.h, 1.4, 9, 0.08); g.restore();
    g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 3; g.beginPath(); g.roundRect(M.x + 7, M.y + 7, M.w - 14, M.h - 14, 9); g.stroke(); g.strokeStyle = "#E8C98A"; g.lineWidth = 1.4; g.setLineDash([6, 4]); g.stroke(); g.setLineDash([]);
    for (const [x, y, a] of [[M.x, M.y, 0], [M.x + M.w, M.y, 1], [M.x + M.w, M.y + M.h, 2], [M.x, M.y + M.h, 3]]) { g.save(); g.translate(x, y); g.rotate((a * Math.PI) / 2); g.fillStyle = linear(g, 0, 0, 24, 24, [0, "#FFE6A0"], [0.5, "#C98F2E"], [1, "#7E5512"]); g.beginPath(); g.moveTo(-1, 14); g.quadraticCurveTo(-1, -1, 14, -1); g.lineTo(26, -1); g.quadraticCurveTo(18, 18, -1, 26); g.fill(); g.fillStyle = "rgba(70,40,0,.6)"; g.beginPath(); g.arc(8, 8, 2, 0, 7); g.fill(); g.restore(); }
    // Wooden racks for both players.
    const bar = (y: number, h: number, w: number) => { g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 9 * dpr; g.shadowOffsetY = 4 * dpr; g.fillStyle = "#4A2412"; g.beginPath(); g.roundRect((W - w) / 2, y, w, h, 7); g.fill(); g.shadowColor = "transparent"; g.save(); g.clip(); wood(g, (W - w) / 2, y, w, h, "#9A5A2C", 1.1, 4); g.fillStyle = linear(g, 0, y, 0, y + h, [0, "rgba(255,230,190,.4)"], [0.18, "rgba(255,230,190,0)"], [1, "rgba(0,0,0,.35)"]); g.fillRect(0, y, W, h); g.restore(); };
    const w = Math.min(W - 12, 780); for (let i = 0; i < q.rows; i++) bar(q.top + q.size * 1.1 + i * (q.size * 2 + 7), q.size * 0.98, w); bar(8 + hs * 0.55, hs * 0.62, Math.min(W - 60, 420)); return table;
  }
  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); prints.at(dpr); c.drawImage(setting(), 0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    const M = mat(), L = lay(), u = L.u;
    // The other hand, face down in its rack.
    const them = s.hands[1 - me()], os = hs * 0.5, tg = Math.min(os * 1.12, (Math.min(W - 76, 404) - os) / Math.max(1, them.length - 1));
    them.forEach((t, i) => domino(W / 2 - ((them.length - 1) * tg + os) / 2 + i * tg, 6, t, r.TILES[t][0], false, os, false));
    c.font = "700 14px Figtree"; words(c, `${NAMES[1 - me()]} · ${them.length}${thinking ? "  thinking…" : ""}`, W / 2, hs * 1.18 + 17, s.turn !== me() && !over ? "#FFD779" : "#FFF4E2", "rgba(20,8,0,.75)", 4);
    // The line, each tile gliding to its place.
    s.line.forEach((q, i) => { const b = L.at[i], p = slide.get(q.t) ?? [b.x + b.w / 2, b.y + b.h / 2]; slide.set(q.t, p); const lift = q.t === popTile ? 1 + Math.sin(popT * Math.PI) * 0.12 : 1; if (lift === 1) domino(p[0] - b.w / 2, p[1] - b.h / 2, q.t, b.first, b.flat, u, true); else { c.save(); c.translate(p[0], p[1]); c.scale(lift, lift); domino(-b.w / 2, -b.h / 2, q.t, b.first, b.flat, u, true); c.restore(); } });
    if (!s.line.length) { const e = endPos(0); c.strokeStyle = "rgba(255,240,205,.4)"; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.roundRect(e.x, e.y, e.w, e.h, 7); c.stroke(); c.setLineDash([]); }
    // Drop places for the picked tile.
    if (picked >= 0) for (const e of [0, 1]) if (r.fits(s, picked, e)) { const b = endPos(e); c.fillStyle = "rgba(255,215,94,.28)"; c.strokeStyle = "#FFD45E"; c.setLineDash([6, 4]); c.lineWidth = 3; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, u * 0.16); c.fill(); c.stroke(); c.setLineDash([]); }
    // The pile, heaped in the corner of the mat, and the two open numbers.
    const ps = hs * 0.52, py = M.y + M.h - ps - 17, few = Math.min(6, Math.ceil(s.pile.length / 2.4)); c.font = "700 14px Figtree"; c.textAlign = "left";
    for (let i = 0; i < few; i++) { c.save(); c.translate(M.x + 20 + ps + (i % 3) * ps * 0.62, py + ps * 0.55 - Math.floor(i / 3) * ps * 0.34); c.rotate([-0.12, 0.09, -0.05, 0.14, -0.1, 0.04][i]); domino(-ps, -ps / 2, 0, 0, true, ps, false); c.restore(); }
    if (s.pile.length) words(c, `${s.pile.length} left`, M.x + 26 + ps * 3.4, py + ps * 0.55, "#FFF4E2", "rgba(5,30,32,.8)", 4);
    if (s.line.length) { const es = ps * 1.05, ex = M.x + M.w - 18 - es * 2.2; c.textAlign = "right"; words(c, "Ends", ex - 8, py + ps * 0.55, "#FFF4E2", "rgba(5,30,32,.8)", 4); [0, 1].forEach((e) => { const x = ex + e * es * 1.15, v = s.ends[e]; prints.put(c, `end${v} ${es.toFixed(1)}`, x + es / 2, py + es / 2, es * 1.2, es * 1.2, (g) => { g.translate(-es / 2, -es / 2); g.fillStyle = "#B9A67C"; g.beginPath(); g.roundRect(0, es * 0.08, es, es, es * 0.16); g.fill(); g.fillStyle = "#FBF4DF"; g.beginPath(); g.roundRect(0, 0, es, es, es * 0.16); g.fill(); g.fillStyle = ["#333333", "#1D63B8", "#C0283A", "#17804F", "#7038B4", "#CF6A00", "#22304F"][v]; for (const [a, b] of SPOTS[v]) { g.beginPath(); g.arc(es * (0.25 + a * 0.25), es * (0.25 + b * 0.25), es * 0.1, 0, 7); g.fill(); } }); }); }
    c.textAlign = "center";
    // Your hand.
    const hand = s.hands[me()].slice().sort((a, b) => r.pips(a) - r.pips(b)), can = mine() ? r.moves(s).map(r.tileOf) : [], q = rack(hand.length);
    hand.forEach((t, i) => { const [x, y] = handPos(i, hand.length), lift = picked === t ? q.size * 0.4 : can.includes(t) ? q.size * 0.18 : 0; domino(x, y - lift, t, r.TILES[t][0], false, q.size, !curtain, picked === t || hint === t, mine() && !can.includes(t)); });
    if (friend && !over && !curtain) { c.font = "700 15px Figtree"; words(c, `${NAMES[s.turn]} to play`, W / 2, M.y + 22, "#FFD779", "rgba(5,30,32,.8)", 4); }
    if (curtain && !over) {
      const y = q.top - hs * 0.5; c.fillStyle = "rgba(36,16,6,.95)"; c.fillRect(0, y, W, H - y); c.fillStyle = "#D9A441"; c.fillRect(0, y, W, 3);
      c.fillStyle = "#FFF4E2"; c.font = "700 21px Figtree"; c.fillText(`${NAMES[s.turn]}'s turn`, W / 2, y + (H - y) * 0.36); c.fillStyle = "#E2C3A0"; c.font = "600 15px Figtree"; c.fillText("Pass the phone, then tap to see your tiles", W / 2, y + (H - y) * 0.36 + 28, W - 24);
    }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; popT = Math.min(1, popT + dt * 4); let more = popT < 1; const L = lay();
    s.line.forEach((q, i) => { const b = L.at[i], x = b.x + b.w / 2, y = b.y + b.h / 2, p = slide.get(q.t); if (!p) return; if (Math.abs(p[0] - x) + Math.abs(p[1] - y) < 0.4 || api.look.calm) { p[0] = x; p[1] = y; return; } const k = Math.min(1, dt * 13); p[0] += (x - p[0]) * k; p[1] += (y - p[1]) * k; more = true; });
    draw(); if (more && !frame) frame = requestAnimationFrame(tick);
  }

  function act(m: number) {
    if (!r.legal(s, m)) return;
    const who = s.turn, was = s.hands[me()].slice().sort((a, b) => r.pips(a) - r.pips(b)), hp = handPos(Math.max(0, was.indexOf(r.tileOf(m))), was.length), from = [hp[0] + hs / 2, hp[1] + hs]; s = r.play(s, m); k.moves.push(m); api.save(k); picked = -1; hint = -1;
    if (m === r.DRAW) api.sound("deal", 0.5);
    else if (m === r.PASS) { api.sound("deselect", 0.5); api.notice(`${NAMES[who]} can't go and the pile is empty: pass.`); }
    else {
      popTile = r.tileOf(m); popT = 0; const b = lay().at[s.line.findIndex((q) => q.t === popTile)], x = b.x + b.w / 2, y = b.y + b.h / 2; slide.set(popTile, who === me() ? [from[0], from[1]] : [W / 2, hs * 0.6]);
      api.tone("thud", 1.3 + Math.random() * 0.2, 0.6); api.buzz(6);
      if (r.TILES[popTile][0] === r.TILES[popTile][1]) api.tone("pluck", 1.4, 0.4);
      if (human(who)) api.burst(x, y, [0, 1, 2, 4, 5, 3, 0][r.TILES[popTile][1]], 0.3);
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
    const box = canvas.getBoundingClientRect(), x = e.clientX - box.x, y = e.clientY - box.y;
    if (curtain) { curtain = false; view = s.turn; api.sound("deal", 0.4); bar(); wake(); return; }
    if (!mine()) return;
    const ms = r.moves(s);
    if (!ms.length) { if (r.legal(s, r.DRAW)) act(r.DRAW); else act(r.PASS); return; }
    // A drop place for the picked tile.
    if (picked >= 0) for (const en of [0, 1]) { const b = endPos(en); if (r.fits(s, picked, en) && x >= b.x - 10 && x <= b.x + b.w + 10 && y >= b.y - 10 && y <= b.y + b.h + 10) { act(r.move(picked, en)); return; } }
    const hand = s.hands[me()].slice().sort((a, b2) => r.pips(a) - r.pips(b2));
    for (let i = hand.length - 1; i >= 0; i--) {
      const [hx, hy] = handPos(i, hand.length), t = hand[i];
      const hq = rack(hand.length).size; if (x >= hx && x <= hx + hq && y >= hy - hq * 0.45 && y <= hy + hq * 2 + 3) {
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
      if (curtain) return [[W / 2, H - hs]];
      if (!mine()) return null;
      const m = r.choose(s, "easy", Math.random);
      if (m < 0) return [[W / 2, mat().y + 20]];
      const t = r.tileOf(m), ends = r.moves(s).filter((q) => r.tileOf(q) === t);
      if (picked === t) { const b = endPos(r.endOf(m)); return [[b.x + b.w / 2, b.y + b.h / 2]]; }
      const hand = s.hands[me()].slice().sort((a, b) => r.pips(a) - r.pips(b)), [x, y] = handPos(hand.indexOf(t), hand.length);
      void ends; const q = rack(hand.length); return [[x + Math.min(q.gap, q.size) / 2, y + q.size]];
    },
  };
}

// Liar's Dice against the computer, or friends passing one phone. Bid on the dice nobody can see, or call a liar.
import { framed } from "../../arcade/people";
import { frameNow } from "../../arcade/clock";
import { slab } from "../../arcade/solid";
import { runKey, runOf } from "../../arcade/arcade";
import { Dice3D } from "../../arcade/dice3d";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import * as r from "./rules";

interface Saved { seed: number; first: number; moves: number[] }
const GEM = [0, 2, 1, 4], NAME = ["Sapphire", "Ruby", "Emerald", "Citrine"], CPU = ["You", "Amber", "Jade", "Opal"];
const PIPS: number[][][] = [[], [[1, 1]], [[0, 0], [2, 2]], [[0, 0], [1, 1], [2, 2]], [[0, 0], [2, 0], [0, 2], [2, 2]], [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]];

export function start(api: Api): Handle {
  const v = api.variant, people = v === "friend" ? 2 : v === "party" ? 4 : 1, P = v === "easy" ? 2 : v === "friend" ? 2 : 4, skill: r.Skill = v === "hard" ? "hard" : "easy";
  const human = (p: number) => p < people, versus = people === 1, who = (p: number) => (versus ? CPU[p] : NAME[p]);
  const fresh = (): Saved => ({ seed: Math.floor(api.random() * 2 ** 31), first: runOf(runKey("liars", v)).plays % P, moves: [] });
  const kept = api.saved as Saved | undefined;
  let k: Saved = kept && Number.isInteger(kept.seed) && Number.isInteger(kept.first) && kept.first >= 0 && kept.first < P && r.replay(P, kept.seed, kept.first, kept.moves) ? kept : fresh();
  let s = r.replay(P, k.seed, k.first, k.moves)!; if (r.winner(s) >= 0) { k = fresh(); s = r.replay(P, k.seed, k.first, k.moves)!; }
  let over = false, thinking = 0, timer = 0, loaded = true, frame = 0, last = 0, reveal = 0, curtain = !versus, viewer = versus ? 0 : -1, pq = 1, pf = 2, plan = 0;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const d3 = Dice3D.make(api.host); let rollKey = 0, lastDice = "";
  let W = 360, H = 600, dpr = 1, ds = 40, myY = 480, pickY = 380;
  function layout() { queueMicrotask(() => d3?.resize(api.width, api.height)); W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; ds = Math.min(48, (W - 40) / 6); myY = H - ds / 2 - 12; pickY = myY - ds / 2 - 196; wake(); }
  const mine = () => !over && !thinking && !timer && reveal <= 0 && human(s.turn) && !curtain;
  /** The smallest bid above the current one. */
  function lowest() { if (!s.bid) return 12; const q = r.qty(s.bid), f = r.face(s.bid); return f < 6 ? q * 10 + f + 1 : (q + 1) * 10 + 2; }
  function resetPicker() { const b = lowest(); pq = r.qty(b); pf = r.face(b); }
  function die(x: number, y: number, size: number, val: number, glow = false, hidden = false, g = 0) {
    c.fillStyle = hidden ? mix(ramps[GEM[g]][0], "#000", 0.2) : glow ? "#FFF2C2" : "#FBF6EA"; c.beginPath(); c.roundRect(x - size / 2, y - size / 2, size, size, size * 0.18); c.fill();
    if (glow) { c.strokeStyle = "#FFB020"; c.lineWidth = 3; c.stroke(); }
    if (hidden) { c.fillStyle = "rgba(255,255,255,.25)"; c.font = `700 ${size * 0.5}px Figtree`; c.fillText("?", x, y + 1); return; }
    c.fillStyle = val === 1 ? "#C0283A" : "#23304F"; for (const [px, py] of PIPS[val]) { c.beginPath(); c.arc(x - size / 2 + size * (0.25 + px * 0.25), y - size / 2 + size * (0.25 + py * 0.25), size * 0.085, 0, 7); c.fill(); }
  }
  /** The rivals' portraits, and the green mat the bids are made on, each painted once. */
  const faces = new Map<number, HTMLCanvasElement>(); let felt: HTMLCanvasElement | null = null, feltKey = "";
  function face(p: number) { let e = faces.get(p); if (!e) { e = document.createElement("canvas"); e.width = e.height = 162; const g = e.getContext("2d")!; g.translate(81, 81); framed(g, [3, 0, 5, 2][p % 4], 69, ramps[GEM[p]][1]); faces.set(p, e); } return e; }
  function mat(x: number, y: number, w: number, h: number) {
    const key = `${w} ${h} ${dpr}`; if (!felt || feltKey !== key) {
      feltKey = key; felt = document.createElement("canvas"); felt.width = Math.ceil((w + 16) * dpr); felt.height = Math.ceil((h + 16) * dpr); const g = felt.getContext("2d")!; g.scale(dpr, dpr); g.translate(8, 8); g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 8 * dpr; g.shadowOffsetY = 3 * dpr; g.fillStyle = "#4A2A14"; g.beginPath(); g.roundRect(0, 0, w, h, 26); g.fill(); g.shadowColor = "transparent";
      const q = g.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h * 0.45, Math.max(w, h) * 0.75); q.addColorStop(0, "#2C7A5C"); q.addColorStop(1, "#0F3B2C"); g.fillStyle = q; g.beginPath(); g.roundRect(7, 7, w - 14, h - 14, 20); g.fill(); g.save(); g.clip(); let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 1400; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.04)" : "rgba(0,0,0,.08)"; g.fillRect(rnd() * w, rnd() * h, 1.3, 1.3); } g.restore();
      g.strokeStyle = "rgba(233,185,73,.75)"; g.lineWidth = 1.5; g.beginPath(); g.roundRect(13, 13, w - 26, h - 26, 15); g.stroke(); g.strokeStyle = "rgba(255,225,180,.35)"; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 25); g.stroke();
    }
    c.drawImage(felt, x - 8, y - 8, w + 16, h + 16);
  }
  const pickBoxes = () => ({ minus: [W / 2 - 120, pickY, 44, 44], plus: [W / 2 - 30, pickY, 44, 44], faces: [2, 3, 4, 5, 6].map((f, i) => [W / 2 - 150 + i * 62, pickY + 56, 50, 50, f]), bid: [W / 2 - 150, pickY + 116, 145, 44], liar: [W / 2 + 5, pickY + 116, 145, 44] });
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    const showAll = !!(reveal > 0 && s.last), dice = showAll ? s.last!.shown : s.dice, hit = showAll ? r.face(s.last!.bid) : 0;
    // Everyone else, round the top.
    const others = [...Array(P).keys()].filter((p) => p !== (viewer >= 0 ? viewer : 0) || !versus && viewer < 0);
    const tops = versus ? others : [...Array(P).keys()].filter((p) => p !== viewer);
    const matTop = 104, midY = Math.max(matTop + 74, Math.min(pickY - 66, H * 0.36));
    mat(8, matTop, W - 16, Math.max(150, pickY - matTop - 14));
    tops.forEach((p, i) => {
      const cx = W * (i + 0.5) / tops.length, y = 76, n = dice[p].length, sz = Math.min(22, (W / tops.length - 20) / 5.5);
      c.font = "700 13px Figtree"; c.fillStyle = s.turn === p && !over ? ramps[GEM[p]][2] : dice[p].length ? S.text : S.soft; const turn = s.turn === p && !over; c.globalAlpha = n ? 1 : 0.4; const f = face(p), F = 46;
      if (turn) { c.fillStyle = ramps[GEM[p]][2]; c.globalAlpha = 0.45; c.beginPath(); c.arc(cx, 30, F * 0.62, 0, 7); c.fill(); c.globalAlpha = 1; } c.drawImage(f, cx - F / 2 - 4, 30 - F / 2 - 4, F + 8, F + 8);
      const nm = `${who(p)}${n ? "" : " · out"}`, tw = c.measureText(nm).width + 14; c.fillStyle = "rgba(24,12,6,.82)"; c.beginPath(); c.roundRect(cx - tw / 2, y - 27, tw, 18, 9); c.fill(); c.fillStyle = turn ? ramps[GEM[p]][2] : "#FFF1DC"; c.fillText(nm, cx, y - 17.5); c.globalAlpha = 1;
      for (let j = 0; j < n; j++) die(cx + (j - (n - 1) / 2) * (sz + 4), y + 7, sz, dice[p][j], showAll && (dice[p][j] === hit || dice[p][j] === 1), !showAll, p);
    });
    // The bid on the table.
    if (s.bid) {
      // What they said, in a bubble that points at who said it.
      const at = tops.indexOf(s.bidder), px = at >= 0 ? W * (at + 0.5) / tops.length : W / 2, bw = 176, bh = 84, x = W / 2 - bw / 2, y = midY - 50, up = at >= 0, tip = Math.max(x + 26, Math.min(x + bw - 26, px));
      for (const [o, col] of [[4, "rgba(0,0,0,.35)"], [0, "#FFF8E8"]] as const) { c.fillStyle = col; c.beginPath(); c.roundRect(x, y + o, bw, bh, 18); c.fill(); c.beginPath(); if (up) { c.moveTo(tip - 12, y + o + 2); c.lineTo(tip + (px - tip) * 0.2, y + o - 16); c.lineTo(tip + 12, y + o + 2); } else { c.moveTo(tip - 12, y + bh + o - 2); c.lineTo(tip, y + bh + o + 16); c.lineTo(tip + 12, y + bh + o - 2); } c.fill(); }
      c.font = "700 13px Figtree"; c.fillStyle = "#8A5A34"; c.fillText(`${who(s.bidder)} bid${versus && s.bidder === 0 ? "" : "s"}`, W / 2, y + 17); c.font = "800 34px Figtree"; c.fillStyle = "#3A1F10"; c.textAlign = "right"; c.fillText(`${r.qty(s.bid)} ×`, W / 2 + 2, y + 53); c.textAlign = "center"; c.fillStyle = "#C9A77E"; c.beginPath(); c.roundRect(W / 2 + 12, y + 30, 44, 46, 9); c.fill(); die(W / 2 + 34, y + 52, 40, r.face(s.bid));
    }
    else if (!showAll) { c.font = "600 14px Figtree"; c.fillStyle = S.soft; c.fillText(`${who(s.turn)} ${versus && s.turn === 0 ? "open" : "opens"} the bidding`, W / 2, midY); }
    c.font = "600 12px Figtree"; c.fillStyle = S.soft; c.fillText(`${r.total(s)} dice on the table · ones count as any face`, W / 2, midY + 58);
    if (showAll) { const L = s.last!; c.font = "700 15px Figtree"; c.fillStyle = "#FFD779"; c.fillText(`${L.count} showing ${L.bid % 10}s or ones: ${who(L.loser)} lose${versus && L.loser === 0 ? "" : "s"} a die`, W / 2, midY + 80); }
    // Your dice and the bid buttons.
    const me = viewer >= 0 ? viewer : -1;
    if (me >= 0 && !curtain) { const n = dice[me].length; c.font = "700 13px Figtree"; c.fillStyle = S.text; c.fillText(versus ? "Your dice" : `${who(me)}'s dice`, W / 2, myY - ds / 2 - 14); if (d3) {
        // A new hand rolls in.
        const key = JSON.stringify(s.dice[me]); if (key !== lastDice && !showAll) { if (lastDice) rollKey++; lastDice = key; }
        d3.show([0, 1, 2, 3, 4].map((j) => ({ x: W / 2 + (j - (n - 1) / 2) * (ds + 8), y: myY, size: ds * 0.86, value: dice[me][j] ?? 1, hidden: j >= n, held: showAll && (dice[me][j] === hit || dice[me][j] === 1) })), rollKey, [W / 2, myY - ds * 2], api.look.calm, 0.55);
      } else for (let j = 0; j < n; j++) die(W / 2 + (j - (n - 1) / 2) * (ds + 8), myY, ds, dice[me][j], showAll && (dice[me][j] === hit || dice[me][j] === 1)); }
    else d3?.set([]);
    if (mine()) {
      const b = pickBoxes(), bid = pq * 10 + pf, ok = r.legal(s, bid);
      const box = (x: number, y: number, w: number, h: number, on: boolean) => { slab(c, x, y, w, h, 10, on ? mix(S.panel, ramps[GEM[s.turn]][1], 0.45) : S.panel, 1); };
      box(b.minus[0], b.minus[1], 44, 44, false); box(b.plus[0], b.plus[1], 44, 44, false); c.fillStyle = S.text; c.font = "700 24px Figtree"; c.fillText("−", b.minus[0] + 22, b.minus[1] + 22); c.fillText("+", b.plus[0] + 22, b.plus[1] + 22);
      c.font = "800 26px Figtree"; c.fillText(`${pq}`, W / 2 - 53, pickY + 22); c.font = "600 13px Figtree"; c.fillStyle = S.soft; c.textAlign = "left"; c.fillText("how many, then which face", W / 2 + 26, pickY + 22); c.textAlign = "center";
      for (const [x, y, w, , f] of b.faces) { box(x, y, w, w, f === pf); die(x + w / 2, y + w / 2, w * 0.7, f); }
      box(b.bid[0], b.bid[1], 145, 44, ok); c.fillStyle = ok ? S.text : S.soft; c.font = "700 16px Figtree"; c.fillText(ok ? `Bid ${pq} × ${pf}` : "Raise the bid", b.bid[0] + 72, b.bid[1] + 22);
      if (s.bid) { c.fillStyle = "#C0283A"; c.beginPath(); c.roundRect(b.liar[0], b.liar[1], 145, 44, 10); c.fill(); c.fillStyle = "#fff"; c.fillText("Liar!", b.liar[0] + 72, b.liar[1] + 22); }
    }
    if (curtain && !over) { c.fillStyle = S.light ? "rgba(240,240,235,.96)" : "rgba(10,18,28,.95)"; c.fillRect(0, pickY - 20, W, H); c.fillStyle = S.text; c.font = "700 20px Figtree"; c.fillText(`${who(s.turn)}'s turn`, W / 2, myY - 30); c.fillStyle = S.soft; c.font = "600 14px Figtree"; c.fillText("Pass the phone, then tap to see your dice", W / 2, myY); }
    if (thinking && !over) { c.font = "600 13px Figtree"; c.fillStyle = S.soft; c.fillText(`${who(s.turn)} is thinking…`, W / 2, pickY + 60); }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; draw(); void dt; }
  function act(m: number) {
    if (!r.legal(s, m)) return;
    const p = s.turn, before = s; s = r.play(s, m); k.moves.push(m); api.save(k);
    if (m === r.LIAR) {
      const L = s.last!; reveal = 1; api.tone("boom", 1.2, 0.6); api.buzz(20);
      api.say(L.count >= r.qty(L.bid) ? "It was true!" : "Caught bluffing!", W / 2, H * 0.4, L.loser === L.bidder ? 1 : 2);
      if (versus && L.loser !== 0 && (L.caller === 0 || L.bidder === 0)) { api.chime(8); api.reward(4, 1, W / 2, H * 0.4); }
      if (versus && L.loser === 0) api.tone("lose", 1.2, 0.5);
      timer = window.setTimeout(() => { timer = 0; reveal = 0; if (!versus) { curtain = true; viewer = -1; } resetPicker(); next(); }, api.look.calm ? 1500 : 3200);
      wake(); bar(); return;
    }
    api.tone("pluck", 0.8 + r.qty(m) * 0.03, 0.45); api.buzz(4); void before; void p;
    if (!versus) { curtain = true; viewer = -1; }
    resetPicker(); next();
  }
  function next() {
    bar(); wake();
    if (r.winner(s) >= 0) { finish(); return; }
    if (!human(s.turn) && !timer) { thinking = window.setTimeout(() => { thinking = 0; act(r.choose(s, skill, Math.random)); }, (api.look.calm ? 300 : 900) + (loaded ? 1200 : 0)); bar(); }
    loaded = false; plan = 0;
  }
  function finish() {
    over = true; curtain = false; bar(); wake(); const w = r.winner(s), figures: [string, string][] = [...Array(P).keys()].map((p) => [who(p), p === w ? `${s.dice[p].length} dice left` : "out"]);
    api.sound("surge");
    if (!versus) { timer = window.setTimeout(() => api.end({ won: false, title: `${who(w)} wins!`, figures }), 1400); return; }
    if (w === 0) { api.reward(4, P === 4 ? (skill === "hard" ? 6 : 4) : 3, W / 2, H / 2); timer = window.setTimeout(() => api.end({ won: true, title: "Last one standing!", figures, perfect: s.dice[0].length >= 4 }), 1400); }
    else timer = window.setTimeout(() => api.end({ won: false, title: `${who(w)} wins`, text: "Count your own dice first: they're the only ones you know. Call when a bid needs more than a third of the rest.", figures }), 1400);
  }
  function bar() {
    api.status("");
    api.tools([{ icon: "hint", label: "Hint", off: !versus || !mine(), act: () => { if (!mine()) return; const m = r.choose(s, "hard", () => 0.5); api.sound("hint"); api.hinted(); if (m === r.LIAR) api.notice("The odds say: call Liar!"); else { pq = r.qty(m); pf = r.face(m); api.notice(`The odds favour bidding ${pq} × ${pf}.`); } wake(); } }]);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return;
    if (curtain && human(s.turn) && reveal <= 0 && !timer) { curtain = false; viewer = s.turn; api.sound("deal", 0.4); bar(); wake(); return; }
    if (!mine()) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y, B = pickBoxes(), inBox = (q: number[]) => x >= q[0] && x <= q[0] + q[2] && y >= q[1] && y <= q[1] + q[3];
    if (inBox(B.minus)) { pq = Math.max(1, pq - 1); api.tone("click", 0.9, 0.3); }
    else if (inBox(B.plus)) { pq = Math.min(r.total(s), pq + 1); api.tone("click", 1.1, 0.3); }
    else if (inBox(B.bid)) { if (r.legal(s, pq * 10 + pf)) act(pq * 10 + pf); else api.sound("blocked", 0.4); return; }
    else if (s.bid && inBox(B.liar)) { act(r.LIAR); return; }
    else for (const q of B.faces) if (inBox(q)) { pf = q[4]; api.tone("click", 1, 0.3); }
    wake();
  });
  if (versus) viewer = 0;
  layout(); resetPicker(); next();

  return {
    destroy() { d3?.destroy(); cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over) return null;
      if (curtain && human(s.turn) && reveal <= 0 && !timer) return [[W / 2, myY]];
      if (!mine()) return null;
      plan ||= versus ? r.choose(s, "hard", Math.random) : r.choose(s, "hard", Math.random) === r.LIAR ? r.LIAR : pq * 10 + pf;
      const B = pickBoxes(), mid = (q: number[]): [number, number] => [q[0] + q[2] / 2, q[1] + q[3] / 2];
      if (plan === r.LIAR) return [mid(B.liar)];
      if (pq < r.qty(plan)) return [mid(B.plus)]; if (pq > r.qty(plan)) return [mid(B.minus)];
      if (pf !== r.face(plan)) return [mid(B.faces[r.face(plan) - 2])];
      return [mid(B.bid)];
    },
  };
}

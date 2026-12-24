// Race Home: tap the die, then a gem to move. Against the computer, or two to four people on one phone.
import { frameNow } from "../../arcade/clock";
import { slab } from "../../arcade/solid";
import { runKey, runOf } from "../../arcade/arcade";
import { Dice3D } from "../../arcade/dice3d";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

interface Saved { seed: number; first: number; moves: number[] }
const GEM = [0, 2, 1, 4], NAME = ["Sapphire", "Ruby", "Emerald", "Citrine"];
const PIPS: number[][][] = [[], [[1, 1]], [[0, 0], [2, 2]], [[0, 0], [1, 1], [2, 2]], [[0, 0], [2, 0], [0, 2], [2, 2]], [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]]];

export function start(api: Api): Handle {
  const v = api.variant, people = v === "party" ? 4 : v === "friend" ? 2 : 1, P = v === "hard" || v === "party" ? 4 : 2, skill: r.Skill = v === "hard" ? "hard" : "easy";
  const human = (p: number) => p < people, versus = people === 1;
  const who = (p: number) => (versus ? (p ? NAME[r.begin(P, 0, 0).seats[p]] : "You") : NAME[r.begin(P, 0, 0).seats[p]]);
  const fresh = (): Saved => ({ seed: Math.floor(api.random() * 2 ** 31), first: runOf(runKey("race", v)).plays % P, moves: [] });
  const kept = api.saved as Saved | undefined;
  let k: Saved = kept && Number.isInteger(kept.seed) && Number.isInteger(kept.first) && kept.first >= 0 && kept.first < P && r.replay(P, kept.seed, kept.first, kept.moves) ? kept : fresh();
  let s = r.replay(P, k.seed, k.first, k.moves)!; if (r.over(s)) { k = fresh(); s = r.replay(P, k.seed, k.first, k.moves)!; }
  let over = false, thinking = 0, timer = 0, loaded = true, frame = 0, last = 0, t = 0, spin = 0, hint = -1, wantHint = false, rolls = 0;
  let hop: { p: number; g: number; from: number; to: number; k: number } | null = null;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const d3 = Dice3D.make(api.host);
  let W = 360, H = 600, dpr = 1, S = 340, cx = 180, cy = 300, R = 120, q = 10;
  function layout() { queueMicrotask(() => d3?.resize(api.width, api.height)); W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; S = Math.min(W - 8, H - 70); cx = W / 2; cy = H / 2 + 14; R = S * 0.36; q = Math.min(R * 0.075, 16); wake(); }
  const angle = (sq: number) => Math.PI / 2 + (sq / r.RING) * Math.PI * 2;
  /** Screen position of player p's gem number g at progress prog. */
  function spot(p: number, g: number, prog: number): [number, number] {
    const seat = s.seats[p], a0 = angle(seat * 10);
    if (prog === -1) { const a = a0 - Math.PI / 4, bx = cx + Math.cos(a) * S * 0.45, by = cy + Math.sin(a) * S * 0.45; return [bx + ((g % 2) - 0.5) * q * 2.6, by + (Math.floor(g / 2) - 0.5) * q * 2.6]; }
    if (prog < r.RING) { const a = angle(r.square(s, p, prog)); return [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; }
    if (prog < r.HOME) { const a = angle(seat * 10 - 1 + r.RING), f = 0.8 - (prog - r.RING) * 0.15; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; }
    const a = a0 + ((g - 1.5) * 0.35); return [cx + Math.cos(a) * R * 0.14, cy + Math.sin(a) * R * 0.14];
  }
  const dieBox = (): [number, number, number] => [cx, cy, Math.min(R * 0.3, 46)];
  const mine = () => !over && !thinking && !timer && !hop && human(s.turn);
  function draw() {
    const K = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    slab(c, cx - S / 2, cy - S / 2, S, S, S * 0.12, "#B87A42", 1); slab(c, cx - R * 1.24, cy - R * 1.24, R * 2.48, R * 2.48, R * 1.24, "#F3DDB0");
    // Bases in the corners.
    for (let p = 0; p < P; p++) { const a = angle(s.seats[p] * 10) - Math.PI / 4, x = cx + Math.cos(a) * S * 0.45, y = cy + Math.sin(a) * S * 0.45; slab(c, x - q * 3, y - q * 3, q * 6, q * 6, q, mix("#8A5228", ramps[GEM[p]][1], s.turn === p && !over ? 0.95 : 0.6)); }
    // The ring.
    for (let i = 0; i < r.RING; i++) {
      const a = angle(i), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, start = r.SAFE.indexOf(i), owner = s.seats.indexOf(start);
      const hue = start >= 0 && owner >= 0 ? ramps[GEM[owner]][1] : "#FFFBF0"; c.fillStyle = "rgba(90,50,15,.45)"; c.beginPath(); c.arc(x, y + q * 0.16, q * 1.08, 0, 7); c.fill(); c.fillStyle = hue; c.beginPath(); c.arc(x, y, q * 1.0, 0, 7); c.fill(); c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = q * 0.12; c.beginPath(); c.arc(x, y, q * 0.8, 3.5, 5.6); c.stroke();
      if (start >= 0) { c.fillStyle = "#fff"; c.font = `${q}px Figtree`; c.fillText("★", x, y + 1); }
    }
    for (let p = 0; p < P; p++) for (let l = 0; l < r.LANE; l++) { const [x, y] = spot(p, 0, r.RING + l); c.fillStyle = mix(ramps[GEM[p]][1], "#ffffff", 0.35); c.beginPath(); c.arc(x, y, q * 0.95, 0, 7); c.fill(); c.strokeStyle = ramps[GEM[p]][0]; c.lineWidth = 1.5; c.stroke(); }
    // Gems; two on one square sit side by side.
    const at = new Map<string, number>();
    for (let p = 0; p < P; p++) s.gems[p].forEach((g0, g) => {
      let prog = g0, lift = 0;
      if (hop && hop.p === p && hop.g === g) { const f = Math.min(1, hop.k); prog = hop.from === -1 ? 0 : hop.from + Math.floor(f * (hop.to - hop.from)); lift = Math.sin((hop.k * (hop.to - Math.max(0, hop.from))) % 1 * Math.PI) * q; }
      let [x, y] = spot(p, g, prog); const key = `${Math.round(x)},${Math.round(y)}`, n = at.get(key) ?? 0; at.set(key, n + 1); x += n * q * 0.5; y -= n * q * 0.3;
      const can = mine() && r.movable(s).includes(g) && s.turn === p, pulse = can ? 1.08 : 1;
      if (can || (hint === g && s.turn === p)) { c.strokeStyle = hint === g ? "#FFE27A" : "rgba(255,255,255,.7)"; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y - lift, q * 1.1 * pulse, 0, 7); c.stroke(); }
      drawGem(c, GEM[p], x, y - lift, q * 0.85 * pulse);
    });
    // The die.
    const [dx, dy, ds] = dieBox(), face = d3 && s.roll ? 0 : spin > 0 ? 1 + Math.floor(t * 20) % 6 : s.roll;
    d3?.show([{ x: dx, y: dy, size: ds * 0.9, value: s.roll || 1, hidden: !s.roll }], rolls, [dx - ds * 1.5, dy - ds * 1.2], api.look.calm, 0.45);
    if (d3 && s.roll) { /* the 3D die shows it */ } else {
    c.save(); c.translate(dx, dy); c.rotate(spin > 0 ? Math.sin(t * 25) * 0.3 : 0);
    c.fillStyle = "#FBF6EA"; c.strokeStyle = !over && !s.roll && !hop ? ramps[GEM[s.turn]][1] : "rgba(0,0,0,.2)"; c.lineWidth = 4; c.beginPath(); c.roundRect(-ds / 2, -ds / 2, ds, ds, ds * 0.18); c.fill(); c.stroke();
    c.fillStyle = "#23304F"; for (const [px, py] of PIPS[face] ?? []) { c.beginPath(); c.arc(-ds / 2 + ds * (0.25 + px * 0.25), -ds / 2 + ds * (0.25 + py * 0.25), ds * 0.08, 0, 7); c.fill(); }
    if (!face) { c.font = `700 ${ds * 0.22}px Figtree`; c.fillText("Roll", 0, 1); }
    c.restore(); }
    c.font = "700 15px Figtree"; c.fillStyle = over ? K.text : ramps[GEM[s.turn]][2];
    c.fillText(over ? "" : thinking ? `${who(s.turn)} is thinking…` : human(s.turn) ? (versus ? (s.roll ? "Pick a gem to move" : "Tap the die") : `${who(s.turn)}: ${s.roll ? "pick a gem" : "tap the die"}`) : "", W / 2, 16);
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; t += dt; spin = Math.max(0, spin - dt);
    if (hop) { hop.k += dt / Math.max(0.25, 0.09 * Math.max(1, hop.to - Math.max(0, hop.from))); if (hop.k >= 1) { hop = null; next(); } }
    draw(); if ((hop || spin > 0) && !frame) frame = requestAnimationFrame(tick);
  }
  function act(m: number) {
    if (!r.legal(s, m)) return;
    const p = s.turn, o: r.Outcome = { took: [], home: false, entered: false }, before = s;
    s = r.play(s, m, o); k.moves.push(m); api.save(k); hint = -1;
    if (m === r.ROLL) { spin = 0.45; rolls++; api.tone("pluck", 0.7 + Math.random() * 0.2, 0.4); api.sound("shuffle", 0.4); timer = window.setTimeout(() => { timer = 0; if (s.sixes === 0 && before.sixes === 2 && s.turn !== p) api.notice(`Three sixes: ${who(p)} loses the turn.`); next(); }, 480); wake(); return; }
    if (m === r.PASS) { api.notice(`${who(p)} can't move.`); api.sound("deselect", 0.4); next(); return; }
    hop = { p, g: m, from: before.gems[p][m], to: s.gems[p][m], k: 0 }; api.tone("jump", 1.1, 0.35);
    const [x, y] = spot(p, m, s.gems[p][m]);
    if (o.took.length) { api.tone("boom", 1.5, 0.5); api.buzz(20); api.say("Sent back!", x, y - 24, GEM[p]); api.burst(x, y, GEM[o.took[0]], 0.8); if (versus && p === 0) api.reward(GEM[0], 1, x, y); }
    if (o.home) { api.tone("sparkle", 1.2, 0.6); api.burst(x, y, GEM[p], 0.6); if (versus && p === 0) { api.chime(6); api.reward(4, 1, x, y); } }
    if (o.entered && versus && p === 0) api.tone("rise", 1.2, 0.3);
    wake();
  }
  function next() {
    bar(); wake();
    if (r.over(s)) { finish(); return; }
    if (hop) return;
    if (!human(s.turn)) { thinking = window.setTimeout(() => { thinking = 0; act(r.choose(s, skill, Math.random)); }, (api.look.calm ? 150 : s.roll ? 350 : 300) + (loaded ? 1200 : 0)); loaded = false; bar(); return; }
    loaded = false;
    if (wantHint && s.roll) { wantHint = false; showHint(); }
    // Your turn with nothing to move, or one choice only: it goes by itself.
    if (s.roll) { const ms = r.movable(s); if (!ms.length) timer = window.setTimeout(() => { timer = 0; act(r.PASS); }, 900); else if (ms.length === 1 && new Set(ms.map((g) => s.gems[s.turn][g])).size === 1) timer = window.setTimeout(() => { timer = 0; act(ms[0]); }, 350); }
  }
  function finish() {
    over = true; bar(); wake(); const w = r.winner(s), figures: [string, string][] = Array.from({ length: P }, (_, p) => [who(p), `${s.gems[p].filter((g) => g === r.HOME).length} of 4 home`]);
    if (!versus) { api.sound("surge"); api.burst(W / 2, H / 2, GEM[w], 1.6); timer = window.setTimeout(() => api.end({ won: false, title: `${who(w)} wins!`, figures }), 1200); return; }
    if (w === 0) { api.sound("surge"); for (let i = 0; i < 4; i++) setTimeout(() => api.burst(W * (0.2 + i * 0.2), H * 0.4, GEM[i], 1), i * 90); api.reward(4, P === 4 ? 6 : 3, W / 2, H / 2); timer = window.setTimeout(() => api.end({ won: true, title: "All home!", figures, perfect: s.gems.every((g, p) => !p || g.filter((x) => x === r.HOME).length <= 1) }), 1200); }
    else timer = window.setTimeout(() => api.end({ won: false, title: `${who(w)} got home first`, text: "Send others back when you can, and don't stop just ahead of them.", figures, undo }), 1200);
  }
  /** Back to your last choice of gem, with the same roll. */
  function undo() {
    clearTimeout(timer); clearTimeout(thinking); thinking = 0; timer = 0;
    let t0 = r.begin(P, k.seed, k.first); const turns: number[] = []; for (const m of k.moves) { turns.push(t0.turn); t0 = r.play(t0, m); }
    let i = k.moves.length - 1; while (i >= 0 && !(human(turns[i]) && k.moves[i] >= 0)) i--;
    if (i < 0) return;
    k.moves = k.moves.slice(0, i); s = r.replay(P, k.seed, k.first, k.moves)!; over = false; hop = null; api.sound("undo"); api.save(k); next();
  }
  function bar() {
    api.status("");
    api.tools([
      { icon: "undo", label: "Undo", off: !versus || over || !k.moves.some((m) => m >= 0), act: undo },
      { icon: "hint", label: "Hint", off: !versus || !mine() || (s.roll > 0 && r.movable(s).length < 2), act: () => { if (!mine()) return; if (!s.roll) { wantHint = true; act(r.ROLL); return; } showHint(); } },
    ]);
  }
  /** Points at the best gem when there's a real choice; before the roll, the hint rolls for you first. */
  function showHint() { if (r.movable(s).length < 2 || !s.roll) return; hint = r.choose(s, "hard", () => 0.5); api.sound("hint"); api.hinted(); bar(); wake(); }
  canvas.addEventListener("pointerdown", (e) => {
    if (!mine() || api.paused) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.x, y = e.clientY - b.y, [dx, dy, ds] = dieBox();
    if (!s.roll) { if (Math.abs(x - dx) < ds && Math.abs(y - dy) < ds) act(r.ROLL); else api.notice("Tap the die to roll."); return; }
    const ms = r.movable(s); let best = -1, d = q * 2.2;
    for (const g of ms) { const [gx, gy] = spot(s.turn, g, s.gems[s.turn][g]), e2 = Math.hypot(x - gx, y - gy); if (e2 < d) { d = e2; best = g; } }
    if (best >= 0) act(best); else if (ms.length) api.sound("blocked", 0.4);
  });
  layout(); next();

  return {
    destroy() { d3?.destroy(); cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(thinking); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (!mine()) return null;
      if (!s.roll) { const [dx, dy] = dieBox(); return [[dx, dy]]; }
      const m = r.choose(s, "hard", Math.random); if (m < 0) return null;
      return [spot(s.turn, m, s.gems[s.turn][m])];
    },
  };
}

// Sketch Guess: take turns drawing a secret word while everyone else shouts out guesses. One phone, two to eight people.
import { slab } from "../../arcade/solid";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { CATEGORIES } from "../outsider/words";

type Phase = "setup" | "pass" | "choose" | "draw" | "who";
interface Saved { players: number; round: number; scores: number[]; phase: Phase; seed: number }
interface Button { x: number; y: number; w: number; h: number; label: string; act: () => void; gem?: number; strong?: boolean }
const DRAWABLE = ["Animals", "Food", "At home", "Places", "Transport", "Things outside", "Things you wear", "Jobs", "Sports"].flatMap((k) => CATEGORIES[k]);
const INKS = ["#1B1B1B", "#C0283A", "#2B6CB0", "#1E8A5A", "#D97A00", "#7A4BB8"], TIME = 80;

export function start(api: Api): Handle {
  const ok = (v: any): v is Saved => v && Number.isInteger(v.players) && v.players >= 2 && v.players <= 8 && Number.isInteger(v.round) && Array.isArray(v.scores) && v.scores.length === v.players && ["setup", "pass", "choose", "draw", "who"].includes(v.phase) && Number.isInteger(v.seed);
  let k: Saved = ok(api.saved) ? api.saved : { players: 3, round: 0, scores: [0, 0, 0], phase: "setup", seed: Math.floor(api.random() * 2 ** 31) };
  // A drawing can't be saved, so a reloaded round starts again from choosing a word.
  if (k.phase === "draw" || k.phase === "who") k.phase = "pass";
  let buttons: Button[] = [], word = "", options: string[] = [], left = TIME, clock = 0, over = false, timer = 0, ink = 0, strokes: { ink: number; pts: [number, number][] }[] = [], drawing = false;
  const name = (p: number) => `Player ${p + 1}`, drawer = () => k.round % k.players, gemOf = (p: number) => [0, 2, 1, 4, 5, 3, 0, 2][p];
  const rng = (seed: number) => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let W = 360, H = 600, dpr = 1, pad = { x: 10, y: 50, w: 340, h: 420 };
  function layout() { W = api.width; H = api.height; dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = W * dpr; canvas.height = H * dpr; pad = { x: 8, y: 54, w: W - 16, h: H - 54 - 130 }; draw(); }
  /** A drawing can't be kept, so the saved game says the round is still waiting to start. */
  function go(phase: Phase) { k.phase = phase; api.save({ ...k, phase: phase === "draw" || phase === "who" ? "pass" : phase }); draw(); }
  function text(t: string, y: number, size: number, colour: string, weight = 700) {
    c.font = `${weight} ${size}px Figtree`; c.fillStyle = colour; const words = t.split(" "), lines: string[] = []; let line = "";
    for (const w of words) { const tryLine = line ? `${line} ${w}` : w; if (c.measureText(tryLine).width > W - 40 && line) { lines.push(line); line = w; } else line = tryLine; } lines.push(line);
    lines.forEach((l, i) => c.fillText(l, W / 2, y + i * size * 1.3)); return y + lines.length * size * 1.3;
  }
  function pickWords() { const r = rng(k.seed + k.round * 7919), pool = DRAWABLE.slice(); options = []; while (options.length < 3) { const w = pool.splice(Math.floor(r() * pool.length), 1)[0]; options.push(w); } }
  function startDrawing(w: string) {
    word = w; strokes = []; left = TIME; api.sound("select", 0.5); go("draw");
    clearInterval(clock); clock = window.setInterval(() => { if (api.paused) return; left--; if (left <= 5 && left > 0) api.tone("click", 1.6, 0.4); if (left <= 0) { clearInterval(clock); api.tone("lose", 1.2, 0.5); go("who"); } else draw(); }, 1000);
  }
  function scored(p: number) {
    clearInterval(clock);
    if (p >= 0) { k.scores[p]++; k.scores[drawer()]++; api.sound("surge"); api.burst(W / 2, H * 0.3, gemOf(p), 1.2); sfx.made(); jc.stars(W / 2, H * 0.3, 50, 10); api.say(`${name(p)} got it!`, W / 2, H * 0.3, gemOf(p)); } else api.tone("lose", 1, 0.4);
    k.round++; if (k.round >= k.players * 2) { finish(); return; } go("pass");
  }
  function finish() {
    over = true; api.save(k); const best = Math.max(...k.scores), top = k.scores.map((s, p) => (s === best ? p : -1)).filter((p) => p >= 0);
    timer = window.setTimeout(() => api.end({ won: false, title: top.length > 1 ? "A tie at the top!" : `${name(top[0])} wins!`, figures: k.scores.map((s, p) => [name(p), `${s} point${s === 1 ? "" : "s"}`]) }), 900);
  }
  function draw() {
    const S = api.look.scheme; buttons = [];
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = "center"; c.textBaseline = "middle";
    const big = (label: string, y: number, act: () => void, gem = 4) => buttons.push({ x: W / 2 - 130, y, w: 260, h: 56, label, act, gem, strong: true });
    if (k.phase === "setup") {
      let y = text("Sketch Guess", H * 0.12, 30, S.text, 800); text("Take turns drawing a secret word. Everyone else shouts out guesses. Each of you draws twice.", y + 8, 15, S.soft, 600);
      text(`${k.players} players`, H * 0.44, 28, S.text, 800);
      buttons.push({ x: W / 2 - 150, y: H * 0.44 - 28, w: 56, h: 56, label: "−", act: () => { k.players = Math.max(2, k.players - 1); k.scores = Array(k.players).fill(0); draw(); } });
      buttons.push({ x: W / 2 + 94, y: H * 0.44 - 28, w: 56, h: 56, label: "+", act: () => { k.players = Math.min(8, k.players + 1); k.scores = Array(k.players).fill(0); draw(); } });
      big("Start", H * 0.62, () => { k.round = 0; k.scores = Array(k.players).fill(0); go("pass"); });
    } else if (k.phase === "pass") {
      let y = text(`Round ${k.round + 1} of ${k.players * 2}`, H * 0.12, 15, S.soft, 600); y = text(`${name(drawer())} draws`, y + 20, 28, S.text, 800); text("Everyone else, look away while they pick a word!", y + 6, 15, S.soft, 600);
      big("Show me the words", H * 0.55, () => { pickWords(); go("choose"); }, gemOf(drawer()));
      k.scores.forEach((s, p) => { c.font = "600 13px Figtree"; c.fillStyle = S.soft; c.fillText(`${name(p)}: ${s}`, W * ((p % 4) + 0.5) / 4, H * 0.78 + Math.floor(p / 4) * 22); });
    } else if (k.phase === "choose") {
      text(`${name(drawer())}, pick one to draw`, H * 0.14, 20, S.text, 800);
      options.forEach((w, i) => buttons.push({ x: W / 2 - 130, y: H * 0.26 + i * 72, w: 260, h: 60, label: w, gem: [1, 0, 2][i], act: () => startDrawing(w) }));
    } else if (k.phase === "draw") {
      c.font = "700 15px Figtree"; c.fillStyle = S.soft; c.fillText(`${name(drawer())} draws · ${left}s`, W / 2, 18);
      c.font = "600 12px Figtree"; c.fillText(`(only you can see: ${word})`, W / 2, 38);
      c.fillStyle = "#FBF8F0"; c.beginPath(); c.roundRect(pad.x, pad.y, pad.w, pad.h, 12); c.fill();
      c.lineCap = "round"; c.lineJoin = "round";
      for (const s2 of strokes) { c.strokeStyle = s2.ink < 0 ? "#FBF8F0" : INKS[s2.ink]; c.lineWidth = s2.ink < 0 ? 22 : 5; c.beginPath(); s2.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (s2.pts.length === 1) c.lineTo(s2.pts[0][0] + 0.1, s2.pts[0][1]); c.stroke(); }
      const py = pad.y + pad.h + 12;
      [...INKS.keys(), -1].forEach((i, n) => { const x = 24 + n * 40; c.fillStyle = i < 0 ? S.panel : INKS[i]; c.beginPath(); c.arc(x, py + 16, 15, 0, 7); c.fill(); if (i === ink) { c.strokeStyle = "#FFD779"; c.lineWidth = 3; c.stroke(); } if (i < 0) { c.fillStyle = S.text; c.font = "700 11px Figtree"; c.fillText("rub", x, py + 17); } buttons.push({ x: x - 16, y: py, w: 32, h: 32, label: "", act: () => { ink = i; draw(); } }); });
      buttons.push({ x: W - 74, y: py, w: 62, h: 32, label: "Clear", act: () => { strokes = []; draw(); } });
      buttons.push({ x: 12, y: py + 44, w: W / 2 - 18, h: 48, label: "Nobody got it", act: () => { clearInterval(clock); go("who"); } });
      buttons.push({ x: W / 2 + 6, y: py + 44, w: W / 2 - 18, h: 48, label: "Someone got it!", gem: 1, strong: true, act: () => { clearInterval(clock); go("who"); } });
    } else if (k.phase === "who") {
      let y = text(`The word was ${word.toUpperCase()}`, H * 0.1, 20, S.text, 800); text("Who guessed it first?", y + 4, 15, S.soft, 600);
      const cols = 2, bw = (W - 60) / cols; let n = 0;
      for (let p = 0; p < k.players; p++) { if (p === drawer()) continue; const i = n++; buttons.push({ x: 20 + (i % cols) * (bw + 20), y: H * 0.24 + Math.floor(i / cols) * 64, w: bw, h: 54, label: name(p), gem: gemOf(p), act: () => scored(p) }); }
      buttons.push({ x: W / 2 - 110, y: H * 0.24 + Math.ceil(n / cols) * 64 + 10, w: 220, h: 50, label: "Nobody", act: () => scored(-1) });
    }
    for (const b of buttons) { if (!b.label) continue; slab(c, b.x, b.y, b.w, b.h, 12, b.strong ? mix(S.panel, ramps[b.gem ?? 4][1], 0.5) : b.gem !== undefined ? mix(S.panel, ramps[b.gem][1], 0.25) : S.panel, 1); c.fillStyle = S.text; c.font = `700 ${b.label.length > 14 ? 14 : 17}px Figtree`; c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1); }
  }
  const point = (e: PointerEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  const inPad = ([x, y]: [number, number]) => x >= pad.x && x <= pad.x + pad.w && y >= pad.y && y <= pad.y + pad.h;
  canvas.addEventListener("pointerdown", (e) => {
    if (over || api.paused) return; const p = point(e);
    if (k.phase === "draw" && inPad(p)) { drawing = true; strokes.push({ ink, pts: [p] }); canvas.setPointerCapture?.(e.pointerId); draw(); return; }
    buttons.find((q) => p[0] >= q.x && p[0] <= q.x + q.w && p[1] >= q.y && p[1] <= q.y + q.h)?.act();
  });
  canvas.addEventListener("pointermove", (e) => { if (!drawing) return; const p = point(e); if (!inPad(p)) return; strokes[strokes.length - 1].pts.push(p); draw(); });
  const up = () => { drawing = false; }; canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  api.status(""); api.tools([]); layout();

  return {
    destroy() { clearInterval(clock); clearTimeout(timer); jc.destroy(); canvas.remove(); }, resize: layout, relook: draw,
    demo(): Gesture | null {
      if (over || !buttons.length) return null;
      // A quick scribble, then someone guesses it.
      if (k.phase === "draw") { if (strokes.length < 2) { const cx = pad.x + pad.w / 2, cy = pad.y + pad.h / 2; return [[cx - 60, cy], [cx, cy - 50 + strokes.length * 60], [cx + 60, cy]]; } const b = buttons.find((q) => q.strong)!; return [[b.x + b.w / 2, b.y + b.h / 2]]; }
      const b = buttons.find((q) => q.strong) ?? buttons.find((q) => q.label) ?? buttons[0]; return [[b.x + b.w / 2, b.y + b.h / 2]];
    },
  };
}

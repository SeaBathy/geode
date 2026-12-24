// Pairs: turn two cards; a match stays found. Clear the table in as few turns as you can.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";

type C = CanvasRenderingContext2D;
/** Pictures: a shape in a gem colour. */
const SHAPES = ["gem", "star", "heart", "moon", "leaf", "drop", "sun", "bolt"] as const;
interface Saved { gone: number[]; moves: number; seen: number[]; up: number }

/** Columns and rows for level n: bigger tables as you go, an easier one now and then. */
export function size(n: number): [number, number] {
  const e = n > 10 && n % 5 === 1 ? Math.floor(n * 0.5) : n;
  const list: [number, number][] = [[3, 2], [4, 3], [4, 4], [5, 4], [6, 4], [6, 5], [6, 6], [7, 6], [8, 6], [8, 7]];
  return list[Math.min(list.length - 1, Math.floor(Math.max(0, e - 1) / 4))];
}

function picture(c: C, k: number, x: number, y: number, r: number, cb: boolean) {
  const g = k % 8, shape = SHAPES[Math.floor(k / 8) % SHAPES.length], q = ramps[g];
  c.save(); c.translate(x, y); c.fillStyle = q[1]; c.strokeStyle = q[0]; c.lineWidth = r * 0.08;
  const path = () => {
    c.beginPath();
    if (shape === "star") for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, d = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    else if (shape === "heart") { c.moveTo(0, r * 0.85); c.bezierCurveTo(-r * 1.2, -r * 0.1, -r * 0.55, -r, 0, -r * 0.4); c.bezierCurveTo(r * 0.55, -r, r * 1.2, -r * 0.1, 0, r * 0.85); }
    else if (shape === "moon") { c.arc(0, 0, r * 0.9, 0.6, Math.PI * 2 - 0.6); c.arc(r * 0.45, 0, r * 0.62, Math.PI * 2 - 1.05, 1.05, true); }
    else if (shape === "leaf") { c.moveTo(0, -r); c.quadraticCurveTo(r, 0, 0, r); c.quadraticCurveTo(-r, 0, 0, -r); }
    else if (shape === "drop") { c.moveTo(0, -r); c.quadraticCurveTo(r * 0.95, r * 0.2, 0, r * 0.9); c.quadraticCurveTo(-r * 0.95, r * 0.2, 0, -r); }
    else if (shape === "sun") { for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, d = i % 2 ? r * 0.7 : r; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } }
    else if (shape === "bolt") { for (const [a, b] of [[0.2, -1], [-0.5, 0.1], [0, 0.1], [-0.2, 1], [0.5, -0.1], [0, -0.1]]) c.lineTo(a * r, b * r); }
    c.closePath();
  };
  if (shape === "gem") drawGem(c, g, 0, 0, r * 0.9); else { path(); c.fill(); c.stroke(); c.fillStyle = q[3]; c.globalAlpha = 0.5; c.beginPath(); c.arc(-r * 0.25, -r * 0.3, r * 0.18, 0, 7); c.fill(); c.globalAlpha = 1; }
  if (cb) { c.fillStyle = "#000"; c.font = `700 ${r * 0.5}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${g + 1}`, r * 0.85, r * 0.8); }
  c.restore();
}

export function start(api: Api): Handle {
  const [cols, rows] = size(api.daily ? 14 : api.level), n = cols * rows, kinds = Array.from({ length: 64 }, (_, i) => i);
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(api.random() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const deck = Array.from({ length: n }, (_, i) => kinds[i >> 1]);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(api.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const valid = (v: any): v is Saved => v && [v.gone, v.seen].every((a) => Array.isArray(a) && a.every((i: any) => Number.isInteger(i) && i >= 0 && i < n)) && Number.isInteger(v.moves) && Number.isInteger(v.up);
  let s: Saved = valid(api.saved) ? api.saved : { gone: [], moves: 0, seen: [], up: -1 };
  /** The two cards face up after a miss, turned back after a moment. */
  let pair: [number, number] | null = null, timer = 0, over = false, frame = 0, last = 0, streak = 0;
  const turn = new Float32Array(n).fill(0), fade = new Float32Array(n).fill(0);
  for (const i of s.gone) fade[i] = 1; if (s.up >= 0) turn[s.up] = 1;

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  let w = 60, h = 80, gap = 8, ox = 0, oy = 0, dpr = 1, flipCols = cols, flipRows = rows;
  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = api.width * dpr; canvas.height = api.height * dpr;
    // Lie the table on its side when that makes the cards bigger.
    const fit = (a: number, b: number) => Math.min((api.width - 16) / (a * 1.1), (api.height - 16) / (b * 1.1 * 1.25));
    [flipCols, flipRows] = fit(rows, cols) > fit(cols, rows) * 1.1 ? [rows, cols] : [cols, rows];
    w = Math.min(fit(flipCols, flipRows), 110); h = w * 1.25; gap = w * 0.1;
    ox = (api.width - flipCols * (w + gap) + gap) / 2; oy = (api.height - flipRows * (h + gap) + gap) / 2; wake();
  }
  const spot = (i: number): [number, number] => { const col = i % flipCols, row = Math.floor(i / flipCols); return [ox + col * (w + gap), oy + row * (h + gap)]; };
  function draw() {
    const S = api.look.scheme;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    for (let i = 0; i < n; i++) {
      if (fade[i] >= 1) continue;
      const [x, y] = spot(i), t = turn[i], k = Math.abs(Math.cos(t * Math.PI)), face = t > 0.5, a = 1 - fade[i], grow = 1 + fade[i] * 0.25;
      c.save(); c.globalAlpha = a; c.translate(x + w / 2, y + h / 2); c.scale(Math.max(0.04, k) * grow, grow);
      c.beginPath(); c.roundRect(-w / 2, -h / 2 + 3, w, h, w * 0.14); c.fillStyle = "rgba(0,0,0,.3)"; c.fill();
      c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, w * 0.14);
      if (face) { c.fillStyle = "#FBF8F1"; c.fill(); picture(c, deck[i], 0, 0, w * 0.32, api.look.colourblind); }
      else { c.fillStyle = mix(S.accent, S.panel, 0.55); c.fill(); c.lineWidth = 2; c.strokeStyle = mix(S.accent, "#fff", 0.3); c.stroke(); c.globalAlpha = a * 0.35; drawGem(c, 4, 0, 0, w * 0.18); }
      c.restore();
    }
  }
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; frame = 0; let more = false;
    for (let i = 0; i < n; i++) {
      const want = s.gone.includes(i) || s.up === i || pair?.includes(i) ? 1 : 0;
      if (turn[i] !== want) { turn[i] += Math.sign(want - turn[i]) * dt * (api.look.calm ? 30 : 5); if (Math.abs(turn[i] - want) < 0.05) turn[i] = want; more = true; }
      if (s.gone.includes(i) && turn[i] >= 1 && fade[i] < 1) { fade[i] = Math.min(1, fade[i] + dt * 2.5); more = true; }
    }
    draw(); if ((more) && !frame) frame = requestAnimationFrame(tick);
  }
  function tap(i: number) {
    if (over || pair || s.gone.includes(i) || i === s.up || turn[i] > 0.01 && turn[i] < 0.99) return;
    if (!s.seen.includes(i)) s.seen.push(i);
    api.sound("select", 0.5); api.buzz(4);
    if (s.up < 0) { s.up = i; api.save(s); wake(); return; }
    const a = s.up; s.up = -1; s.moves++;
    if (deck[a] === deck[i]) {
      s.gone.push(a, i); streak++;
      const [x, y] = spot(i); api.chime(Math.min(12, streak + 1)); api.burst(x + w / 2, y + h / 2, deck[i] % 8, 0.4 + streak * 0.15); api.buzz(10);
      if (streak >= 3) api.say(`${streak} in a row`, x + w / 2, y, deck[i] % 8);
      if (streak % 2 === 0) api.reward(deck[i] % 8, 1, x + w / 2, y + h / 2);
      if (s.gone.length === n) { over = true; const perfect = s.moves <= Math.ceil(n * 0.75); timer = window.setTimeout(() => api.end({ won: true, figures: [["Turns", `${s.moves}`], ["Pairs", `${n / 2}`]], perfect }), 900); }
    } else { streak = 0; pair = [a, i]; timer = window.setTimeout(() => { pair = null; api.sound("deselect", 0.5); wake(); }, api.look.calm ? 500 : 900); }
    api.save(s); bar(); wake();
  }
  function bar() { api.status(`${s.moves} turns`); api.tools([]); }
  canvas.addEventListener("pointerdown", (e) => {
    if (api.paused) return;
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y;
    for (let i = 0; i < n; i++) { const [cx, cy] = spot(i); if (x >= cx && x <= cx + w && y >= cy && y <= cy + h) return tap(i); }
  });
  layout(); bar();

  /** A good memory: a known pair first, then an unknown card, then its partner if it was seen. */
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); canvas.remove(); }, resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || pair) return null;
      const open = Array.from({ length: n }, (_, i) => i).filter((i) => !s.gone.includes(i) && i !== s.up), known = open.filter((i) => s.seen.includes(i)), centre = (i: number): [number, number] => { const [x, y] = spot(i); return [x + w / 2, y + h / 2]; };
      if (s.up >= 0) { const twin = known.find((i) => deck[i] === deck[s.up]); return [centre(twin ?? open.find((i) => !s.seen.includes(i)) ?? open[0])]; }
      const pairUp = known.find((i) => known.some((j) => j !== i && deck[j] === deck[i]));
      return [centre(pairUp ?? open.find((i) => !s.seen.includes(i)) ?? open[0])];
    },
  };
}

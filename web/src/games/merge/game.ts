// Number Merge. The rules are in rules.ts; this is drawing, touch and celebration.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { advise, type Board, canMove, type Slid, slide, spawn, VECTORS } from "./rules";

type C = CanvasRenderingContext2D;
/** Gem colour of each power of two. From 512 on, the stones are set in gold. */
const TINT = [7, 7, 6, 0, 3, 5, 2, 4, 1, 6, 3, 2, 1, 0, 5, 4];
const tint = (v: number) => TINT[v] ?? v % 7;

/** A cut stone filling a w x w square at the origin. */
function drawStone(c: C, v: number, w: number) {
  const r = ramps[tint(v)], gold = v >= 9, k = w * 0.13, cut = w * (v % 3 === 0 ? 0.3 : v % 3 === 1 ? 0.2 : 0.25), e = w * 0.045;
  const ring = (i: number, q: number): [number, number][] => [[q, i], [w - q, i], [w - i, q], [w - i, w - q], [w - q, w - i], [q, w - i], [i, w - q], [i, q]];
  const fill = (p: [number, number][], col: string) => { c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fillStyle = c.strokeStyle = col; c.lineWidth = 0.6; c.fill(); c.stroke(); };
  c.save(); c.beginPath(); c.roundRect(0, 0, w, w, w * 0.13); c.clip();
  if (gold) { c.fillStyle = ramps[4][1]; c.fillRect(0, 0, w, w); c.fillStyle = ramps[4][2]; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(0, w); c.fill(); } else { c.fillStyle = r[1]; c.fillRect(0, 0, w, w); }
  const i0 = gold ? e * 1.3 : 0, o = ring(i0, cut), t = ring(i0 + k, cut + k * 0.45);
  const light = [mix(r[2], r[3], 0.45), mix(r[1], r[2], 0.75), mix(r[1], r[0], 0.25), mix(r[1], r[0], 0.5), mix(r[0], r[1], 0.3), mix(r[1], r[0], 0.3), mix(r[1], r[2], 0.45), r[2]];
  const corner = [[w, 0], [w, w], [0, w], [0, 0]];
  if (!gold) [1, 3, 5, 7].forEach((j, n) => fill([o[j], corner[n] as [number, number], o[(j + 1) % 8]], mix(light[j], r[1], 0.5)));
  for (let j = 0; j < 8; j++) fill([o[j], o[(j + 1) % 8], t[(j + 1) % 8], t[j]], light[j]);
  fill(t, pale(v) ? mix(r[1], r[2], 0.55) : r[1]);
  // One broad reflection across the table.
  c.beginPath(); t.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.clip();
  c.globalAlpha = 0.22; c.fillStyle = r[3]; c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.72, 0); c.lineTo(0, w * 0.86); c.fill();
  c.restore();
  const s = `${2 ** v}`, size = w * [0.5, 0.5, 0.46, 0.38, 0.31, 0.25, 0.21][Math.min(6, s.length)];
  c.font = `700 ${size}px Figtree`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineJoin = "round";
  const m = c.measureText(s), y = w / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  if (!pale(v)) { c.strokeStyle = r[0]; c.lineWidth = size * 0.14; c.strokeText(s, w / 2, y); }
  c.fillStyle = pale(v) ? mix(r[0], "#000000", 0.55) : "#FFFFFF"; c.fillText(s, w / 2, y);
}
const pale = (v: number) => tint(v) >= 4;

interface Snap { b: Board; score: number; rolled: number }
interface Saved extends Snap { top: number; moves: number; history: Snap[] }
const whole = (v: unknown, max = 1e12) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;
const okSnap = (s: any, n: number) => !!s && Array.isArray(s.b) && s.b.length === n * n && s.b.every((v: unknown) => whole(v, 30)) && s.b.some(Boolean) && whole(s.score) && whole(s.rolled, 1e6);

const HISTORY = 500, MOVE = 0.13, POP = 0.17;

export function start(api: Api): Handle {
  const n = api.variant === "5" ? 5 : 4;
  // Rolls are counted, so a reload or an undo carries on with the same luck.
  const rolls: number[] = [];
  let rolled = 0;
  const roll = () => { while (rolls.length <= rolled) rolls.push(api.random()); return rolls[rolled++]; };
  let s: Saved;
  if (okSnap(api.saved, n) && whole(api.saved.top, 30) && whole(api.saved.moves) && Array.isArray(api.saved.history) && api.saved.history.every((h: any) => okSnap(h, n))) { s = api.saved; rolled = s.rolled; }
  else { const b = Array<number>(n * n).fill(0); spawn(b, roll); spawn(b, roll); s = { b, score: 0, rolled, top: 2, moves: 0, history: [] }; }

  let anim: { slid: Slid; born: number; t: number; landed: boolean } | null = null, over = false, hint = -1, frame = 0, timer = 0, nudge = { dir: 0, t: 0 }, wave: { at: number; t: number } | null = null, deal = 0;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  let u = 80, gap = 8, bx = 0, by = 0, size = 300, dpr = 1, art = new Map<string, HTMLCanvasElement>();
  function layout() {
    const w = api.width, h = api.height, tall = h > w;
    dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = w * dpr; canvas.height = h * dpr;
    size = Math.min(w - 6, h - 8, 560); const head = tall && h - size > 84 ? 78 : 0;
    gap = size * (n === 5 ? 0.02 : 0.024); u = (size - gap * (n + 1)) / n; bx = (w - size) / 2; by = head + (h - head - size) / 2; art = new Map(); wake();
  }
  const cell = (i: number): [number, number] => [bx + gap + (i % n) * (u + gap), by + gap + Math.floor(i / n) * (u + gap)];
  const mid = (i: number): [number, number] => { const [x, y] = cell(i); return [x + u / 2, y + u / 2]; };
  function stone(v: number, x: number, y: number, w = u, scale = 1) {
    const px = Math.ceil(w * dpr), id = `${v} ${px}`;
    let e = art.get(id);
    if (!e) { e = document.createElement("canvas"); e.width = e.height = px; drawStone(e.getContext("2d")!, v, px); art.set(id, e); }
    const q = w * scale; c.drawImage(e, x + (w - q) / 2, y + (w - q) / 2, q, q);
  }

  function draw() {
    const S = api.look.scheme, calm = api.look.calm, w = api.width;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, api.height);
    c.textBaseline = "middle"; c.font = "600 17px Figtree"; c.fillStyle = S.soft; c.strokeStyle = S.soft; c.lineWidth = 3; c.lineCap = c.lineJoin = "round";
    const aside = by > 80 && api.height > w, side = !aside && bx > 120;
    if (aside || side) {
      // What you have reached, and what comes next.
      const q = 52, x = aside ? w / 2 : bx / 2, y = aside ? by - 40 : api.height / 2;
      if (aside) { c.textAlign = "right"; c.fillText("Highest", x - q - 34, y); c.textAlign = "left"; c.fillText("Next", x + q + 34, y); } else { c.textAlign = "center"; c.fillText("Highest and next", x, y - q / 2 - 20); }
      stone(s.top, x - q - 20, y - q / 2, q); c.globalAlpha = 0.45; stone(s.top + 1, x + 20, y - q / 2, q); c.globalAlpha = 1;
      c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.moveTo(x + 3, y - 6); c.lineTo(x + 9, y); c.lineTo(x + 3, y + 6); c.stroke();
    }
    c.save();
    if (nudge.t > 0 && !calm) { const k = Math.sin(nudge.t * Math.PI) * 5; c.translate(VECTORS[nudge.dir][0] * k, VECTORS[nudge.dir][1] * k); }
    c.fillStyle = S.light ? "rgba(0,0,0,.16)" : "rgba(0,0,0,.28)"; c.beginPath(); c.roundRect(bx, by, size, size, u * 0.16); c.fill();
    c.fillStyle = S.light ? "rgba(255,255,255,.38)" : "rgba(255,255,255,.07)";
    for (let i = 0; i < n * n; i++) { const [x, y] = cell(i); c.beginPath(); c.roundRect(x, y, u, u, u * 0.13); c.fill(); }
    const lift = (i: number) => { if (!wave || calm) return 1; const a = mid(i), o = mid(wave.at), q = wave.t * 2.4 - Math.hypot(a[0] - o[0], a[1] - o[1]) / size * 1.2; return q > 0 && q < 1 ? 1 + Math.sin(q * Math.PI) * 0.09 : 1; };
    if (anim && anim.t < MOVE) {
      const q = 1 - (1 - anim.t / MOVE) ** 3;
      for (const p of anim.slid.paths) { const [x, y] = cell(p.from), [z, t] = cell(p.to); stone(p.v, x + (z - x) * q, y + (t - y) * q); }
    } else s.b.forEach((v, i) => {
      if (!v) return;
      const [x, y] = cell(i), joined = anim?.slid.joins.some((j) => j.at === i), t = anim ? Math.min(1, (anim.t - MOVE) / POP) : 1;
      let k = lift(i);
      if (anim && i === anim.born) k = calm ? 1 : 0.3 + 0.7 * (1 - (1 - t) ** 3);
      else if (joined) k = calm ? 1 : 1 + Math.sin(t * Math.PI) * 0.14;
      if (deal > 0 && !calm) k *= 1 - deal * 0.5;
      stone(v, x, y, u, k);
      if (joined && t < 1) { const q = u * k; c.globalAlpha = (1 - t) * 0.5; c.fillStyle = "#fff"; c.beginPath(); c.roundRect(x + (u - q) / 2, y + (u - q) / 2, q, q, q * 0.13); c.fill(); c.globalAlpha = 1; }
    });
    c.restore();
    if (hint >= 0) {
      const [dx, dy] = VECTORS[hint];
      c.save(); c.translate(bx + size / 2, by + size / 2); c.rotate(Math.atan2(dy, dx)); const q = size * 0.2;
      const arrow = () => { c.beginPath(); c.moveTo(-q, 0); c.lineTo(q, 0); c.moveTo(q * 0.4, -q * 0.6); c.lineTo(q, 0); c.lineTo(q * 0.4, q * 0.6); c.stroke(); };
      c.strokeStyle = S.shade; c.lineWidth = 22; arrow(); c.strokeStyle = S.light ? "#FFFFFF" : S.accent; c.lineWidth = 12; arrow(); c.restore();
    }
  }

  let last = 0;
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; frame = 0;
    if (anim) { anim.t += api.look.calm ? dt * 1.6 : dt; if (anim.t >= MOVE && !anim.landed) land(); if (anim.t >= MOVE + POP) anim = null; }
    nudge.t = Math.max(0, nudge.t - dt * 6); deal = Math.max(0, deal - dt * 5); if (wave && (wave.t += dt) > 1) wave = null;
    draw();
    if ((anim || nudge.t > 0 || wave || deal > 0) && !frame) frame = requestAnimationFrame(step);
  }

  let peak = 0;
  function land() {
    if (!anim || anim.landed) return;
    anim.landed = true;
    const joins = [...anim.slid.joins].sort((a, b) => b.v - a.v);
    if (!joins.length) return;
    const big = joins[0], [x, y] = mid(big.at);
    joins.forEach((j) => { const [jx, jy] = mid(j.at); if (j.v >= 3) api.burst(jx, jy, tint(j.v), Math.min(1.6, 0.15 + j.v * 0.1)); });
    api.chime(Math.min(12, big.v + joins.length - 1)); api.buzz(Math.min(18, 5 + big.v)); sfx.burst(Math.min(9, big.v - 1)); joins.forEach((q) => { const [qx, qy] = mid(q.at); jc.gem(qx, qy, tint(q.v), u * 0.45, 0.5 + q.v * 0.06); });
    if (big.v >= 4) api.reward(tint(big.v), 1, x, y);
    if (peak) {
      const v = peak; peak = 0;
      api.say(`${2 ** v}!`, x, y - u * 0.4, tint(v)); api.burst(x, y, 4, Math.min(2.5, v / 4)); wave = { at: big.at, t: 0 }; sfx.made(); jc.ring(x, y, u * 1.4); jc.stars(x, y, u, 8); if (v >= 9) { sfx.combo(); jc.shake(6); jc.confetti(x, y - u, u * 4); }
      if (v >= 7) { api.sound(v >= 10 ? "diamond" : "surge", 0.8); api.reward(7, v - 6, x, y); }
      if (v === 11) for (let i = 0; i < 4; i++) api.burst(...mid([0, n - 1, n * n - n, n * n - 1][i]), [2, 4, 0, 1][i], 2);
    } else if (joins.length >= 3) api.say(`×${joins.length}`, x, y, tint(big.v));
  }

  function bar() {
    api.score(s.score); api.status(s.moves ? `${s.moves} ${s.moves === 1 ? "move" : "moves"}` : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !s.history.length || over, act: undo },
      { icon: "hint", label: "Hint", off: over, act: () => { if (over) return; hint = advise(s.b, n); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  /** Shatter: takes one stone off the board. */
  let aim: (() => void) | null = null;
  function power() {
    api.notice(aim ? "Tap a stone to shatter it." : "");
    api.power({ icon: "hammer", label: "Shatter", need: 10, armed: !!aim, act: (spend) => { if (over) return; aim = aim ? null : spend; power(); } });
  }
  function shatter(x: number, y: number) {
    const i = s.b.findIndex((v, k) => { const [a, b] = cell(k); return v > 0 && x >= a && y >= b && x <= a + u && y <= b + u; });
    if (i < 0 || s.b.filter(Boolean).length < 2) { aim = null; power(); return; }
    if (anim) { land(); anim = null; }
    api.burst(...mid(i), tint(s.b[i]), 1.6); hint = -1;
    s = { ...s, b: s.b.map((v, k) => (k === i ? 0 : v)), moves: s.moves + 1, history: [...s.history, { b: s.b, score: s.score, rolled }].slice(-HISTORY) };
    aim!(); aim = null; power(); api.save(s); bar(); wake();
  }
  function undo() {
    const h = s.history.at(-1);
    if (!h || timer) return;
    over = false; anim = null; peak = 0; hint = -1; wave = null; rolled = h.rolled;
    s = { ...h, top: Math.max(2, ...h.b), moves: s.moves - 1, history: s.history.slice(0, -1) };
    deal = 0.35; api.sound("undo"); api.save(s); bar(); wake();
  }
  function check() {
    if (canMove(s.b, n)) return;
    over = true; bar();
    sfx.lose(); timer = window.setTimeout(() => { timer = 0; api.end({ won: false, title: "No moves left", figures: [["Highest", `${2 ** s.top}`], ["Moves", `${s.moves}`]], undo: s.history.length ? undo : undefined }); }, 900);
  }
  function go(dir: number) {
    if (over) return;
    // A quick player never waits: the move being shown is finished at once.
    if (anim) { land(); anim = null; }
    hint = -1;
    const r = slide(s.b, n, dir);
    if (!r.moved) { nudge = { dir, t: 1 }; sfx.nope(); wake(); return; }
    const before: Snap = { b: s.b, score: s.score, rolled }, b = [...r.board], born = spawn(b, roll), top = Math.max(s.top, ...r.board);
    if (top > s.top && top >= 4) peak = top;
    s = { b, score: s.score + r.gain, rolled, top, moves: s.moves + 1, history: [...s.history, before].slice(-HISTORY) };
    anim = { slid: r, born, t: 0, landed: false };
    sfx.swap(); api.save(s); bar(); check(); wake();
  }

  let from: [number, number] | null = null;
  const down = (e: PointerEvent) => { if (aim) { const b = canvas.getBoundingClientRect(); shatter(e.clientX - b.x, e.clientY - b.y); return; } from = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (!from) return;
    const x = e.clientX - from[0], y = e.clientY - from[1];
    if (Math.max(Math.abs(x), Math.abs(y)) < 22) return;
    from = null; go(Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0);
  };
  const up = () => { from = null; };
  const key = (e: KeyboardEvent) => {
    const k = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].indexOf(e.key);
    if (k < 0 || api.host.closest("[inert]")) return;
    e.preventDefault(); go(k);
  };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); addEventListener("keydown", key);
  layout(); bar(); power(); check();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener("keydown", key); jc.destroy(); canvas.remove(); },
    resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || anim) return null;
      const d = advise(s.b, n), x = api.width / 2, y = api.height / 2;
      return d < 0 ? null : [[x, y], [x + VECTORS[d][0] * 70, y + VECTORS[d][1] * 70]];
    },
  };
}

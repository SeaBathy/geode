// Path Link: drawing and touch. Boards come from data.ts, each with its only solution.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import { boards } from "./data";
import { beside, flip, unpack } from "./rules";

type P = [number, number];
type Lines = number[][];

export function start(api: Api): Handle {
  const r = api.random, N0 = boards.length;
  // Past the last board, and on daily games, a random one comes back turned or mirrored with other colours.
  const board = api.daily ? flip(unpack(boards[30 + Math.floor(r() * 110)]), Math.floor(r() * 8)) : api.level <= N0 ? unpack(boards[api.level - 1]) : flip(unpack(boards[Math.floor(N0 * (api.level % 5 === 1 ? 0.35 : 0.7) + r() * N0 * 0.3)]), 1 + Math.floor(r() * 7));
  const { n, paths: answer } = board, k = answer.length;
  const gems = [2, 0, 4, 1, 3, 6, 5, 7].slice(0, k); for (let i = k - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [gems[i], gems[j]] = [gems[j], gems[i]]; }
  const ends = new Map<number, number>(); answer.forEach((p, i) => { ends.set(p[0], i); ends.set(p.at(-1)!, i); });

  const blank = (): Lines => answer.map(() => []);
  const write = (l: Lines) => l.map((p) => String.fromCharCode(...p.map((c) => c + 40))).join(" ");
  /** Lines from storage, or null if they break any rule. */
  function readLines(s: unknown): Lines | null {
    if (typeof s !== "string") return null;
    const l = s.split(" ").map((p) => [...p].map((c) => c.charCodeAt(0) - 40)), used = new Set<number>();
    if (l.length !== k) return null;
    for (let i = 0; i < k; i++) for (let j = 0; j < l[i].length; j++) { const c = l[i][j], e = ends.get(c); if (!(c >= 0 && c < n * n) || used.has(c) || (j ? !beside(n, c, l[i][j - 1]) || (e !== undefined && (e !== i || j < l[i].length - 1)) : e !== i)) return null; used.add(c); }
    return l;
  }
  const kept = api.saved, was = readLines(kept?.lines);
  let lines: Lines = was ?? blank(), drawn: number = was && Number.isInteger(kept.drawn) ? Math.max(0, kept.drawn) : 0;
  let history: Lines[] = was && Array.isArray(kept.history) ? kept.history.map(readLines).filter((l: Lines | null): l is Lines => !!l) : [];
  const joined = (i: number, l = lines) => l[i].length > 1 && ends.get(l[i].at(-1)!) === i;
  const covered = () => lines.reduce((s, p) => s + p.length, 0) + answer.reduce((s, p, i) => s + (lines[i].includes(p[0]) ? 0 : 1) + (lines[i].includes(p.at(-1)!) ? 0 : 1), 0);

  let hints: number = was && Number.isInteger(kept.hints) ? Math.max(0, kept.hints) : 0;
  let frame = 0, last = 0, over = false, timer = 0, finale = -1;
  /** The line being drawn, what everything looked like before, and where the finger is. */
  let drag: { i: number; id: number; before: Lines; x: number; y: number } | null = null;
  const shown = lines.map((l) => Math.max(0, l.length - 1)), pulse = lines.map(() => 0), tint = new Float32Array(n * n), tintBy = new Int8Array(n * n), paid = new Set<number>();

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let u = 40, ox = 0, oy = 0;
  function layout() {
    const W = api.width, H = api.height, d = Math.min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    u = Math.min((W - 10) / n, (H - 10) / n, 92); ox = (W - n * u) / 2; oy = (H - n * u) / 2; wake();
  }
  const spot = (q: number): P => [ox + (q % n + 0.5) * u, oy + (Math.floor(q / n) + 0.5) * u];

  /** Traces a line from one distance along it to another, in cells, with soft corners. */
  function trace(l: number[], from: number, to: number) {
    const at = (s: number): P => { const i = Math.min(l.length - 1, Math.floor(s)), f = s - i, p = spot(l[i]), q = spot(l[Math.min(l.length - 1, i + 1)]); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
    const pts: P[] = [at(from)]; for (let i = Math.floor(from) + 1; i < to; i++) pts.push(spot(l[i])); pts.push(at(to));
    c.beginPath(); c.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) { const a = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), b = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); c.arcTo(...pts[i], ...pts[i + 1], Math.min(u * 0.36, a, b)); }
    c.lineTo(...pts.at(-1)!);
  }
  const face = (g: number) => (api.look.scheme.light ? mix(ramps[g][1], ramps[g][0], g === 7 || g === 4 || g === 5 ? 0.3 : 0.12) : mix(ramps[g][1], ramps[g][2], g === 7 ? 0 : 0.18));

  function draw() {
    const S = api.look.scheme;
    c.clearRect(0, 0, api.width, api.height);
    for (let q = 0; q < n * n; q++) {
      const [x, y] = spot(q), h = u / 2 - Math.max(1, u * 0.03);
      c.fillStyle = S.light ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.07)"; c.beginPath(); c.roundRect(x - h, y - h, h * 2, h * 2, u * 0.16); c.fill();
      if (tint[q] > 0.01) { c.globalAlpha = tint[q] * (S.light ? 0.26 : 0.24); c.fillStyle = face(gems[tintBy[q]]); c.fill(); c.globalAlpha = 1; }
    }
    c.lineCap = c.lineJoin = "round";
    lines.forEach((l, i) => {
      if (l.length < 2) return;
      const g = gems[i], to = Math.min(l.length - 1, shown[i]), full = joined(i) && to > l.length - 1.1;
      if (to <= 0) return;
      trace(l, 0, to);
      if (full) { c.strokeStyle = S.light ? face(g) : ramps[g][2]; c.globalAlpha = 0.22 + 0.4 * pulse[i]; c.lineWidth = u * (0.66 + 0.12 * pulse[i]); c.stroke(); c.globalAlpha = 1; }
      c.strokeStyle = face(g); c.lineWidth = u * (full ? 0.46 : 0.38); c.stroke();
      if (full) { c.strokeStyle = ramps[g][S.light ? 2 : 3]; c.globalAlpha = S.light ? 0.5 : 0.36; c.lineWidth = u * 0.13; c.stroke(); c.globalAlpha = 1; }
      if (pulse[i] > 0 && full) { const s = (1 - pulse[i]) * (to + 2) - 1; trace(l, Math.max(0, Math.min(to, s - 1)), Math.max(0, Math.min(to, s + 1))); c.strokeStyle = `rgba(255,255,255,${0.75 * Math.sin(pulse[i] * Math.PI)})`; c.lineWidth = u * 0.3; c.stroke(); }
    });
    answer.forEach((p, i) => [p[0], p.at(-1)!].forEach((q) => {
      const [x, y] = spot(q), g = gems[i], big = 1 + 0.16 * pulse[i] + (drag?.i === i ? 0.07 : 0);
      c.fillStyle = face(g); c.beginPath(); c.arc(x, y, u * 0.385 * big, 0, 7); c.fill();
      c.fillStyle = mix(ramps[g][0], "#000000", 0.15); c.beginPath(); c.arc(x, y, u * 0.315 * big, 0, 7); c.fill();
      drawGem(c, g, x, y, u * 0.265 * big);
    }));
    // With stronger marks on, the loose end of a line shows its gem too.
    if (api.look.colourblind) lines.forEach((l, i) => { if (l.length > 1 && !joined(i)) drawGem(c, gems[i], ...spot(l.at(-1)!), u * 0.17); });
    if (drag) { c.fillStyle = ramps[gems[drag.i]][S.light ? 1 : 2]; c.globalAlpha = 0.22; c.beginPath(); c.arc(drag.x, drag.y, Math.max(34, u * 0.75), 0, 7); c.fill(); c.globalAlpha = 1; }
  }

  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; frame = 0;
    let busy = false;
    const who = new Int8Array(n * n).fill(-1);
    lines.forEach((l, i) => {
      const goal = Math.max(0, l.length - 1);
      if (shown[i] > goal) shown[i] = goal;
      if (shown[i] < goal) { shown[i] = Math.min(goal, shown[i] + dt * (api.look.calm ? 200 : Math.max(26, (goal - shown[i]) * 16))); busy = true; }
      if (pulse[i] > 0) { pulse[i] = Math.max(0, pulse[i] - dt * 1.7); busy = true; }
      l.forEach((q, j) => { if (j <= shown[i] + 0.5) who[q] = i; });
    });
    for (let q = 0; q < n * n; q++) { const want = who[q] < 0 ? 0 : 1; if (want) tintBy[q] = who[q]; if (tint[q] !== want) { tint[q] += (want - tint[q]) * Math.min(1, dt * 14); if (Math.abs(want - tint[q]) < 0.02) tint[q] = want; busy = true; } }
    if (finale >= 0) { const f = finale; finale += dt; for (let i = 0; i < k; i++) if (f <= i * 0.07 && finale > i * 0.07) { pulse[i] = 1; const [x, y] = spot(answer[i][answer[i].length >> 1]); api.burst(x, y, gems[i], 0.7); } busy ||= finale < 1; }
    draw();
    if ((busy) && !frame) frame = requestAnimationFrame(step);
  }

  function bar() {
    const done = answer.filter((_, i) => joined(i)).length, fill = covered();
    api.status(`${done} of ${k} joined  ·  ${Math.floor((fill / (n * n)) * 100)}% filled`);
    // Not while a finger is down: the board moves a little when the notice comes or goes.
    if (!drag) api.notice(!over && done === k && fill < n * n ? "All joined. Now find a way to fill every square." : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !history.length || over, act: () => { if (over || drag || !history.length) return; lines = history.pop()!; api.sound("undo"); changed(); } },
      { icon: "hint", label: "Hint", off: over, act: hint },
    ]);
  }
  function changed() { if (!over) api.save({ lines: write(lines), drawn, hints, history: history.map(write) }); bar(); wake(); }
  const same = (a: number[], b: number[]) => a.length === b.length && (a.every((q, j) => q === b[j]) || a.every((q, j) => q === b[b.length - 1 - j]));
  /** Pairs not yet joined the right way, unjoined ones first and short ones before long. */
  const wrong = () => answer.map((_, i) => i).filter((i) => !same(lines[i], answer[i])).sort((a, b) => +joined(a) - +joined(b) || answer[a].length - answer[b].length);
  function cut(from: Lines, i: number, l: number[]): Lines { const mine = new Set(l); return from.map((o, j) => { if (j === i) return l; const at = o.findIndex((q) => mine.has(q)); return at < 0 ? o : at < 2 ? [] : o.slice(0, at); }); }
  function hint() {
    if (over || drag) return;
    const i = wrong()[0]; if (i === undefined) return;
    api.sound("hint"); api.hinted(); hints++; history = [...history, lines].slice(-200); lines = cut(lines, i, [...answer[i]]); shown[i] = 0; drawn++; landed(i); changed();
  }

  function landed(i: number) {
    const done = answer.filter((_, j) => joined(j)).length, [x, y] = spot(lines[i].at(-1)!);
    pulse[i] = 1; api.chime(done); api.buzz(14); api.burst(x, y, gems[i], 0.8); sfx.made(); jc.ring(x, y, 50);
    if (!paid.has(i)) { paid.add(i); api.reward(gems[i], 2, x, y); }
    if (done === k && covered() === n * n) win();
  }
  function win() {
    if (over) return;
    if (drag) { history = [...history, drag.before].slice(-200); drawn++; drag = null; }
    changed(); over = true; finale = 0; bar(); wake();
    api.buzz(22); const clean = drawn <= k && !hints;
    timer = window.setTimeout(() => { api.chime(12); timer = window.setTimeout(() => api.end({ won: true, perfect: clean, title: clean ? "Perfect" : undefined, text: clean ? "Every line right the first time." : undefined, figures: [["Pairs", `${k}`], ["Lines drawn", `${drawn}`]] }), 350); }, 450);
  }

  // ---- touch ----
  const cellAt = (x: number, y: number) => { const a = Math.floor((x - ox) / u), b = Math.floor((y - oy) / u); return a < 0 || b < 0 || a >= n || b >= n ? -1 : b * n + a; };
  /** Moves the tip of the line one cell, if the rules allow. */
  function tip(q: number) {
    const i = drag!.i, l = lines[i], back = l.indexOf(q);
    if (back >= 0) { set(l.slice(0, back + 1)); return true; }
    if (joined(i) || !beside(n, q, l.at(-1)!)) return false;
    const e = ends.get(q); if (e !== undefined && e !== i) return false;
    set([...l, q]); api.buzz(4);
    if (e === i) landed(i); else api.sound("select", 0.22);
    return true;
  }
  // Lines that were cut grow back if the finger goes back, so always start from how things were.
  const set = (l: number[]) => { lines = cut(drag!.before, drag!.i, l); };
  function follow(x: number, y: number) {
    const a = Math.min(n - 1, Math.max(0, Math.floor((x - ox) / u))), b = Math.min(n - 1, Math.max(0, Math.floor((y - oy) / u))), to = b * n + a;
    for (let guard = 0; guard < 40 && drag; guard++) {
      const l = lines[drag.i], t = l.at(-1)!; if (t === to) return;
      if (l.includes(to)) { tip(to); return; }
      const dx = a - (t % n), dy = b - Math.floor(t / n), sx = t + Math.sign(dx), sy = t + Math.sign(dy) * n, first = Math.abs(dx) >= Math.abs(dy);
      if (!((first ? dx && tip(sx) : dy && tip(sy)) || (first ? dy && tip(sy) : dx && tip(sx)))) return;
    }
  }
  const place = (e: PointerEvent): P => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  const down = (e: PointerEvent) => {
    if (over || drag) return;
    const [x, y] = place(e); let q = cellAt(x, y);
    const line = (p: number) => ends.get(p) ?? lines.findIndex((l) => l.includes(p));
    // A near miss still counts for ends and loose tips.
    if (q < 0 || line(q) < 0) { let near = u * 0.95; q = -1; for (const p of [...ends.keys(), ...lines.flatMap((l) => l.slice(-1))]) { const [px, py] = spot(p), d = Math.hypot(px - x, py - y); if (d < near) { near = d; q = p; } } }
    if (q < 0) return;
    const i = line(q);
    drag = { i, id: e.pointerId, before: lines, x, y };
    set(ends.get(q) === i ? [q] : lines[i].slice(0, lines[i].indexOf(q) + 1));
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the touch may already be over */ }
    api.sound("select"); api.buzz(6); bar(); wake();
  };
  const move = (e: PointerEvent) => { if (!drag || e.pointerId !== drag.id) return; [drag.x, drag.y] = place(e); follow(drag.x, drag.y); wake(); };
  const up = (e: PointerEvent) => { if (drag && e.pointerId === drag.id) drop(); };
  function drop() {
    const d = drag!; drag = null;
    if (lines[d.i].length < 2) lines = lines.map((l, j) => (j === d.i ? [] : l));
    if (write(lines) !== write(d.before)) { history = [...history, d.before].slice(-200); if (lines[d.i].length > 1) drawn++; }
    changed();
  }
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  layout(); bar();
  if (answer.every((_, i) => joined(i)) && covered() === n * n) win();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); jc.destroy(); canvas.remove(); },
    resize() { if (drag) drop(); layout(); }, relook: wake,
    demo(): Gesture | null { const i = over || drag ? undefined : wrong()[0]; return i === undefined ? null : answer[i].map(spot); },
  };
}

// Arrow Escape: drawing and touch. Boards come from rules.ts.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { ahead, DX, DY, make, occupy } from "./rules";

type P = [number, number];
/** An arrow's whole way out in pixels: its body from tail to head, then straight on past the edge. */
interface Track { pts: P[]; sum: number[]; body: number }

export function start(api: Api): Handle {
  const b = make(api.level, api.random), n = b.arrows.length;
  const kept = api.saved, ok = kept && Array.isArray(kept.gone) && kept.gone.every((i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < n);
  const gone = new Set<number>(ok ? kept.gone : []);
  let slips: number = ok && Number.isInteger(kept.slips) ? Math.max(0, kept.slips) : 0;
  let there = occupy(b, (i) => gone.has(i)), lines = !!(ok && kept.lines);
  let frame = 0, last = 0, over = false, hint = -1, streak = 0, hintT = 0, timer = 0;
  /** Seconds since it set off, for arrows on their way out, and whether the crystals have flown. */
  const leaving = new Map<number, { t: number; popped: boolean }>();
  const bump = new Map<number, { t: number; gap: number; hit: number }>(), struck = new Map<number, number>();
  let intro = ok || api.look.calm ? 1 : 0, finale = -1, lastOut: P = [0, 0];

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  let u = 30, ox = 0, oy = 0, turned = false, tracks: Track[] = [];
  const spot = (cell: number): P => { const x = cell % b.w, y = Math.floor(cell / b.w); return turned ? [ox + (b.h - y - 0.5) * u, oy + (x + 0.5) * u] : [ox + (x + 0.5) * u, oy + (y + 0.5) * u]; };
  const way = (d: number): P => (turned ? [-DY[d], DX[d]] : [DX[d], DY[d]]);

  function track(i: number): Track {
    const a = b.arrows[i], way1 = way(a.d), raw = [...a.cells].reverse().map(spot), head = raw.at(-1)!;
    const far = (way1[0] > 0 ? api.width - head[0] : way1[0] < 0 ? head[0] : way1[1] > 0 ? api.height - head[1] : head[1]) + u;
    const body = (a.cells.length - 1) * u, r = u * 0.42, pts: P[] = [raw[0]];
    for (let k = 1; k < raw.length - 1; k++) {
      const [p, q, s] = [raw[k - 1], raw[k], raw[k + 1]], i1: P = [(q[0] - p[0]) / u, (q[1] - p[1]) / u], o1: P = [(s[0] - q[0]) / u, (s[1] - q[1]) / u];
      if (i1[0] === o1[0] && i1[1] === o1[1]) continue;
      for (let j = 0; j <= 6; j++) { const t = j / 6, m = 1 - t; pts.push([q[0] - i1[0] * r * m * m + o1[0] * r * t * t, q[1] - i1[1] * r * m * m + o1[1] * r * t * t]); }
    }
    pts.push(head);
    const sum = [0]; for (let k = 1; k < pts.length; k++) sum.push(sum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const length = sum.at(-1)!;
    pts.push([head[0] + way1[0] * (far + body), head[1] + way1[1] * (far + body)]); sum.push(length + far + body);
    return { pts, sum, body: length };
  }

  function layout() {
    const W = api.width, H = api.height, d = Math.min(devicePixelRatio || 1, 3), m = 12;
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    const up = Math.min((W - m) / b.w, (H - m) / b.h), side = Math.min((W - m) / b.h, (H - m) / b.w);
    turned = side > up * 1.2; u = Math.min(64, turned ? side : up);
    ox = (W - (turned ? b.h : b.w) * u) / 2; oy = (H - (turned ? b.w : b.h) * u) / 2;
    tracks = b.arrows.map((_, i) => track(i));
    wake();
  }

  /** The stretch of a track between two distances from its start, and the way it points at the far end. */
  function stretch(t: Track, from: number, to: number) {
    const at = (s: number): [P, number] => { let k = 1; while (k < t.sum.length - 1 && t.sum[k] < s) k++; const f = (s - t.sum[k - 1]) / Math.max(1e-6, t.sum[k] - t.sum[k - 1]), p = t.pts[k - 1], q = t.pts[k]; return [[p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], k]; };
    const [p, i] = at(from), [q, j] = at(to), e = t.pts[j], s = t.pts[j - 1];
    return { pts: [p, ...t.pts.slice(i, j), q], angle: Math.atan2(e[1] - s[1], e[0] - s[0]) };
  }

  function arrow(i: number, from: number, to: number, white: number, thick = 1) {
    const S = api.look.scheme, r = ramps[b.arrows[i].gem], t = tracks[i], { pts, angle } = stretch(t, from, to), tip = pts.at(-1)!;
    const main = mix(S.light ? mix(r[1], r[0], 0.22) : mix(r[1], r[2], 0.3), S.light ? "#000000" : "#FFFFFF", white * 0.7), edge = S.light ? r[0] : mix(r[0], S.shade, 0.35);
    const head = () => { const k = u * 0.4 * thick; c.save(); c.translate(tip[0], tip[1]); c.rotate(angle); c.beginPath(); c.moveTo(k * 0.95, 0); c.lineTo(-k * 0.5, -k * 0.82); c.lineTo(-k * 0.5, k * 0.82); c.closePath(); c.restore(); };
    const line = () => { c.beginPath(); pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); };
    c.lineCap = c.lineJoin = "round";
    const lw = u * 0.28 * thick, rim = Math.max(1.5, u * 0.07);
    c.strokeStyle = c.fillStyle = edge; c.lineWidth = lw + rim * 2; line(); c.stroke(); c.lineWidth = rim * 3.4; head(); c.stroke();
    c.strokeStyle = c.fillStyle = main; c.lineWidth = lw; line(); c.stroke(); c.lineWidth = rim * 1.4; head(); c.stroke(); c.fill();
  }

  const speed = () => u * 9, pace = (t: number) => speed() * t + 0.5 * u * 70 * t * t;
  function draw() {
    const S = api.look.scheme, W = api.width, H = api.height;
    c.clearRect(0, 0, W, H);
    c.fillStyle = S.light ? "rgba(255,255,255,.4)" : "rgba(255,255,255,.055)"; c.beginPath();
    b.area.forEach((v, i) => { if (v) { const [x, y] = spot(i); c.roundRect(x - u * 0.58, y - u * 0.58, u * 1.16, u * 1.16, u * 0.3); for (const j of [(i + 1) % b.w && i + 1, i + b.w]) if (j && b.area[j]) { const [p, q] = spot(j), l = Math.min(x, p), t = Math.min(y, q); if (p === x) c.rect(x - u * 0.58, t, u * 1.16, u); else c.rect(l, y - u * 0.58, u, u * 1.16); } } }); c.fill();
    // The shape itself, as dots that show once the arrows have gone.
    b.inside.forEach((v, i) => {
      if (!v || (there[i] >= 0 && !leaving.size && !bump.has(there[i]) && intro >= 1)) return;
      const [x, y] = spot(i); let r = u * 0.07, col = S.light ? "rgba(0,0,0,.28)" : "rgba(255,255,255,.28)";
      if (finale >= 0) { const q = finale * 2.6 - Math.hypot(x - lastOut[0], y - lastOut[1]) / Math.max(W, H) * 1.6, k = Math.max(0, Math.sin(Math.min(1, Math.max(0, q)) * Math.PI)); if (q > 0) { r = u * (0.12 + 0.26 * k); const o = b.arrows.findIndex((a) => a.cells.includes(i)); col = ramps[b.arrows[o].gem][S.light ? 1 : 2]; } }
      c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    });
    if (lines && finale < 0) {
      c.lineWidth = Math.max(1.5, u * 0.05); c.setLineDash([u * 0.1, u * 0.24]); c.lineCap = "round"; c.strokeStyle = S.light ? "rgba(0,0,0,.4)" : "rgba(255,255,255,.42)";
      b.arrows.forEach((a, i) => { if (gone.has(i)) return; const [x, y] = spot(a.cells[0]), [dx, dy] = way(a.d), k = ahead(b, there, a).steps + 0.45; if (k > 1) { c.beginPath(); c.moveTo(x + dx * u * 0.6, y + dy * u * 0.6); c.lineTo(x + dx * k * u, y + dy * k * u); c.stroke(); } });
      c.setLineDash([]);
    }
    const glow = 0.5 + 0.5 * Math.sin(hintT * 7);
    b.arrows.forEach((_, i) => {
      if (gone.has(i)) return;
      const t = tracks[i], q = bump.get(i); let s = 0;
      if (q) { const k = q.t / 0.3, reach = (q.gap + 0.16) * u; s = (k < 0.45 ? Math.pow(k / 0.45, 1.5) : 1 - Math.pow((k - 0.45) / 0.55, 0.7)) * reach; }
      const grown = intro >= 1 ? 1 : Math.min(1, Math.max(0, intro * 2 - i / n)), e = 1 - (1 - grown) ** 3;
      if (e > 0) arrow(i, s, s + t.body * e, i === hint ? glow * 0.9 : (struck.get(i) ?? 0), i === hint ? 1 + glow * 0.16 : 1);
    });
    leaving.forEach((q, i) => { const s = pace(q.t), end = tracks[i].sum.at(-1)!; if (s < end - 1) arrow(i, s, Math.min(end, s + tracks[i].body), 0.12); });
  }

  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; frame = 0;
    if (intro < 1) intro = Math.min(1, intro + dt / 0.55);
    if (hint >= 0) hintT += dt;
    leaving.forEach((q, i) => {
      q.t += dt;
      const a = b.arrows[i], [x, y] = spot(a.cells[0]), [dx, dy] = way(a.d), s = pace(q.t);
      const edge = (dx ? (dx > 0 ? ox + (turned ? b.h : b.w) * u - x : x - ox) : dy > 0 ? oy + (turned ? b.w : b.h) * u - y : y - oy);
      if (!q.popped && s >= edge) { q.popped = true; lastOut = [x + dx * edge, y + dy * edge]; api.burst(...lastOut, a.gem, n - gone.size ? 0.45 : 1.6); sfx.swap(); jc.gem(...lastOut, a.gem, 22, 0.7); api.reward(a.gem, 1, ...lastOut); if (gone.size === n && ![...leaving.values()].some((o) => !o.popped)) finish(); }
      if (s >= tracks[i].sum.at(-1)!) leaving.delete(i);
    });
    bump.forEach((q, i) => { const was = q.t; q.t += dt; if (was < 0.135 && q.t >= 0.135) struck.set(q.hit, 1); if (q.t >= 0.3) bump.delete(i); });
    struck.forEach((v, i) => { if (v <= dt * 3) struck.delete(i); else struck.set(i, v - dt * 3); });
    if (finale >= 0) finale = Math.min(1, finale + dt / 0.8);
    draw();
    if ((intro < 1 || leaving.size || bump.size || struck.size || (hint >= 0 && hintT < 4) || (finale >= 0 && finale < 1)) && !frame) frame = requestAnimationFrame(step);
    else if (hint >= 0) { hint = -1; draw(); }
  }

  function finish() {
    if (over) return;
    over = true; finale = 0; api.chime(12); api.buzz(20); wake();
    const name = b.shape ? `You cleared the ${b.shape}.` : undefined;
    timer = window.setTimeout(() => api.end({ won: true, perfect: !slips, title: slips ? undefined : "Clean run", text: slips ? name : `${name ? `${name} ` : ""}Not one wrong tap.`, figures: [["Arrows", `${n}`], ["Wrong taps", `${slips}`]] }), 850);
  }

  function bar() {
    const k = n - gone.size;
    api.status(k ? `${k} left${slips ? `, ${slips} wrong` : ""}` : "");
    api.tools([
      { icon: "eye", label: lines ? "Hide lines" : "Show lines", act: () => { lines = !lines; api.sound(lines ? "select" : "deselect"); save(); bar(); wake(); } },
      { icon: "hint", label: "Hint", off: !k, act: () => { const i = next(); if (i < 0) return; hint = i; hintT = 0; api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  const save = () => api.save({ gone: [...gone], slips, lines });
  /** An arrow that can leave now; the one that frees the most comes first. */
  function next() {
    let best = -1, most = -1;
    b.arrows.forEach((a, i) => {
      if (gone.has(i) || ahead(b, there, a).hit >= 0) return;
      const frees = b.arrows.reduce((k, o, j) => k + (j !== i && !gone.has(j) && ahead(b, there, o).hit === i ? 1 : 0), 0);
      if (frees > most) { most = frees; best = i; }
    });
    return best;
  }

  function tap(x: number, y: number) {
    if (over) return;
    // The nearest arrow within about a cell; heads win ties.
    let i = -1, near = Math.max(u * 1.15, 24);
    b.arrows.forEach((a, k) => { if (!gone.has(k)) a.cells.forEach((cell, j) => { const [px, py] = spot(cell), q = Math.hypot(px - x, py - y) - (j ? 0 : u * 0.12); if (q < near) { near = q; i = k; } }); });
    if (i < 0 || bump.has(i)) return;
    const a = b.arrows[i], [hx, hy] = spot(a.cells[0]), { steps, hit } = ahead(b, there, a);
    hint = -1;
    if (hit >= 0) {
      slips++; streak = 0; api.sound("blocked"); api.buzz(12);
      if (api.look.calm) { struck.set(i, 0.6); struck.set(hit, 1); } else bump.set(i, { t: 0, gap: steps, hit });
    } else {
      gone.add(i); for (const q of a.cells) there[q] = -1;
      leaving.set(i, { t: 0, popped: false }); streak++;
      api.chime(1 + ((streak - 1) % 12)); api.buzz(7);
      if (gone.size < n && streak % 12 === 0) api.say(["Smooth", "On a roll", "Brilliant", "Unstoppable"][Math.min(3, streak / 12 - 1)], hx, hy, a.gem);
    }
    save(); bar(); wake();
  }
  const down = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); tap(e.clientX - r.x, e.clientY - r.y); };
  canvas.addEventListener("pointerdown", down);
  layout(); bar();
  if (gone.size === n) { lastOut = [api.width / 2, api.height / 2]; finish(); }

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); jc.destroy(); canvas.remove(); },
    resize: layout, relook: wake,
    demo(): Gesture | null { const i = over ? -1 : next(); return i < 0 ? null : [spot(b.arrows[i].cells[0])]; },
  };
}

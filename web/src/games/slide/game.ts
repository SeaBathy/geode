// Slide Out. Rules and solver are in rules.ts; here are the dragging and the drawing.
import { frameNow } from "../../arcade/clock";
import { slab } from "../../arcade/solid";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import { LEVELS } from "./levels";
import { begin, decode, done, type Gate, gateFor, HIGH, type Level, mirror, nextOut, OUT, path, place, SHAPES, type State, taken, WIDE } from "./rules";

type P = [number, number];
type C = CanvasRenderingContext2D;

/** 300 made levels, then the hardest again as mirror images with other colours. */
function levelFor(n: number, random: () => number): Level {
  if (n <= LEVELS.length) return decode(LEVELS[n - 1]);
  const k = n - LEVELS.length - 1, round = Math.floor(k / 120) % 3, l = decode(LEVELS[LEVELS.length - 120 + (k % 120)]), bag = [0, 1, 2, 3, 4, 5, 6];
  for (let i = 6; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  const m = round === 0 ? mirror(l, true) : round === 1 ? mirror(l, false) : mirror(mirror(l, true), false);
  return { ...m, gates: m.gates.map((g) => ({ ...g, c: bag[g.c] })), blocks: m.blocks.map((b) => ({ ...b, c: b.c.map((c) => bag[c]) })) };
}

// ---- block art ------------------------------------------------------------------------------

/** Corners of a shape, clockwise. */
const OUTLINES: P[][] = SHAPES.map((cells) => {
  const has = new Set(cells.map((c) => c.join())), next = new Map<string, P>();
  for (const [x, y] of cells) {
    if (!has.has(`${x},${y - 1}`)) next.set(`${x},${y}`, [x + 1, y]); if (!has.has(`${x + 1},${y}`)) next.set(`${x + 1},${y}`, [x + 1, y + 1]);
    if (!has.has(`${x},${y + 1}`)) next.set(`${x + 1},${y + 1}`, [x, y + 1]); if (!has.has(`${x - 1},${y}`)) next.set(`${x},${y + 1}`, [x, y]);
  }
  const from = [...next.keys()][0], all: P[] = [];
  let k = from; do { const p = next.get(k)!; all.push(p); k = p.join(); } while (k !== from);
  return all.filter((p, i) => { const a = all.at(i - 1)!, b = all[(i + 1) % all.length]; return (a[0] === p[0]) !== (p[0] === b[0]); });
});
/** The outline moved inwards by d. */
const inset = (o: P[], d: number): P[] => o.map((p, i) => {
  const a = o.at(i - 1)!, b = o[(i + 1) % o.length], u = [Math.sign(p[0] - a[0]), Math.sign(p[1] - a[1])], v = [Math.sign(b[0] - p[0]), Math.sign(b[1] - p[1])];
  return [p[0] + (-u[1] - v[1]) * d, p[1] + (u[0] + v[0]) * d];
});
function trace(c: C, o: P[], r: number) {
  c.beginPath();
  o.forEach((p, i) => { const a = o.at(i - 1)!, b = o[(i + 1) % o.length]; if (!i) c.moveTo((a[0] + p[0]) / 2, (a[1] + p[1]) / 2); c.arcTo(p[0], p[1], (p[0] + b[0]) / 2, (p[1] + b[1]) / 2, r); });
  c.closePath();
}
/** One cut layer between two insets, lit from the upper left. */
function layer(c: C, o: P[], outer: number, inner: number, g: number, radius: number) {
  const r = ramps[g], a = inset(o, outer), b = inset(o, inner);
  c.save(); trace(c, a, radius); c.fillStyle = r[1]; c.fill(); c.clip();
  a.forEach((p, i) => {
    const j = (i + 1) % a.length, dx = a[j][0] - p[0], dy = a[j][1] - p[1];
    c.beginPath(); for (const q of [p, a[j], b[j], b[i]]) c.lineTo(q[0], q[1]); c.closePath();
    c.fillStyle = c.strokeStyle = dx > 0 ? mix(r[2], r[3], 0.3) : dx < 0 ? mix(r[0], r[1], 0.25) : dy < 0 ? mix(r[1], r[2], 0.7) : mix(r[0], r[1], 0.55);
    c.lineWidth = 0.01; c.fill(); c.stroke();
  });
  trace(c, b, radius * 0.5); c.fillStyle = r[1]; c.fill(); c.clip();
  const w = Math.max(...o.map((p) => p[0])), h = Math.max(...o.map((p) => p[1]));
  c.globalAlpha = 0.3; c.fillStyle = r[2];
  for (let k = 0.35; k < w + h; k += 1.5) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 0.55, 0); c.lineTo(k + 0.55 - h * 0.7, h); c.lineTo(k - h * 0.7, h); c.fill(); }
  c.restore();
}
/** The cell nearest the middle, for marks. */
const HEART: P[] = SHAPES.map((s, i) => {
  if (s.length === WIDE[i] * HIGH[i]) return [WIDE[i] / 2, HIGH[i] / 2];
  const near = ([x, y]: P) => Math.hypot(x + 0.5 - WIDE[i] / 2, y + 0.5 - HIGH[i] / 2), [x, y] = [...s].sort((a, b) => near(a) - near(b))[0];
  return [x + 0.5, y + 0.5];
});
function drawBlock(c: C, shape: number, axis: number, colours: number[], marks: boolean) {
  const o = OUTLINES[shape], two = colours.length > 1;
  layer(c, o, 0.035, 0.15, colours[0], 0.17);
  if (two) { trace(c, inset(o, 0.235), 0.1); c.fillStyle = "rgba(0,0,0,.5)"; c.fill(); layer(c, o, 0.26, 0.34, colours[1], 0.08); }
  const [x, y] = HEART[shape], last = colours.at(-1)!;
  if (axis) {
    // Small: a mark on the block, not a pointer to where it should go.
    const wide = axis === 1, half = 0.25;
    c.save(); c.translate(x, y); if (!wide) c.transform(0, 1, 1, 0, 0, 0);
    const arrow = () => { c.beginPath(); c.moveTo(-half, 0); c.lineTo(half, 0); for (const k of [-1, 1]) { c.moveTo(k * (half - 0.15), -0.15); c.lineTo(k * half, 0); c.lineTo(k * (half - 0.15), 0.15); } c.stroke(); };
    c.lineCap = c.lineJoin = "round"; c.strokeStyle = ramps[last][0]; c.lineWidth = 0.17; arrow(); c.strokeStyle = "#fff"; c.lineWidth = 0.085; arrow(); c.restore();
  }
  if (marks) {
    const seat = (g: number, u: number, v: number, r: number) => { c.fillStyle = "rgba(0,0,0,.45)"; c.beginPath(); c.arc(u, v, r * 1.25, 0, 7); c.fill(); drawGem(c, g, u, v, r); };
    const [u, v] = SHAPES[shape][0];
    if (two) { seat(colours[0], u + 0.24, v + 0.24, 0.16); seat(last, x + (SHAPES[shape].length === 1 ? 0.1 : 0), y + (SHAPES[shape].length === 1 ? 0.1 : 0), 0.18); }
    else if (axis) seat(last, u + 0.25, v + 0.25, 0.15); else seat(last, x, y, 0.26);
  }
}

// ---- the game -------------------------------------------------------------------------------

interface Saved extends State { moves: number; history: State[] }
const WALL = 0.42;

export function start(api: Api): Handle {
  const l = levelFor(api.level, api.random), n = l.blocks.length;
  const okState = (s: any): s is State => {
    if (!s || !Array.isArray(s.at) || !Array.isArray(s.lost) || s.at.length !== n || s.lost.length !== n) return false;
    const seen = new Set<number>();
    return l.blocks.every((b, i) => {
      const a = s.at[i], k = s.lost[i], x = a % l.w, y = Math.floor(a / l.w);
      if (!Number.isInteger(a) || !Number.isInteger(k) || a < -1 || k < 0 || k > b.c.length || (a < 0) !== (k === b.c.length)) return false;
      return a < 0 || SHAPES[b.shape].every(([u, v]) => { const q = (y + v) * l.w + x + u; if (x + u >= l.w || y + v >= l.h || seen.has(q)) return false; seen.add(q); return true; });
    });
  };
  let s: Saved = okState(api.saved) && Number.isInteger((api.saved as any).moves) && Array.isArray((api.saved as any).history) && (api.saved as any).history.every(okState) ? api.saved as unknown as Saved : { ...begin(l), moves: 0, history: [] };
  let over = false, frame = 0, timer = 0, hint: { i: number; cells: number[] } | null = null, tipped = false;
  /** Where blocks are drawn, in cells; they ease towards their places. */
  const pos: P[] = s.at.map((a) => [a % l.w, Math.floor(a / l.w)]), flash = l.blocks.map(() => 0), glow = l.gates.map(() => 0);
  /** A block held by a finger: where in it, in cells, and the taken cells around it. */
  let drag: { i: number; gx: number; gy: number; id: number; rows: number[]; from: number } | null = null;
  /** Blocks on their way out. */
  let leaving: { i: number; c: number[]; x: number; y: number; gate: Gate; t: number; puffs: number; step: number }[] = [];

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  // On a wide screen the board lies on its side: x and y change places on the way to the screen.
  let u = 40, ox = 0, oy = 0, turned = false, dpr = 1;
  const toScreen = (x: number, y: number): P => (turned ? [ox + y * u, oy + x * u] : [ox + x * u, oy + y * u]);
  const toBoard = (x: number, y: number): P => (turned ? [(y - oy) / u, (x - ox) / u] : [(x - ox) / u, (y - oy) / u]);
  function layout() {
    const w = api.width, h = api.height;
    dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = w * dpr; canvas.height = h * dpr;
    const size = (a: number, b: number) => Math.min((w - 4) / (a + WALL * 2), (h - 6) / (b + WALL * 2), 84);
    turned = size(l.h, l.w) > size(l.w, l.h) * 1.1; u = turned ? size(l.h, l.w) : size(l.w, l.h);
    ox = (w - (turned ? l.h : l.w) * u) / 2; oy = (h - (turned ? l.w : l.h) * u) / 2;
    if (drag) letGo(); wake();
  }

  function gateBox(g: Gate): [number, number, number, number] { return g.side === 0 ? [g.at, -WALL, g.len, WALL] : g.side === 2 ? [g.at, l.h, g.len, WALL] : g.side === 1 ? [l.w, g.at, WALL, g.len] : [-WALL, g.at, WALL, g.len]; }
  function draw() {
    const S = api.look.scheme, marks = api.look.colourblind;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    c.translate(ox, oy); if (turned) c.transform(0, u, u, 0, 0, 0); else c.scale(u, u);
    c.fillStyle = S.light ? mix(S.line, S.shade, 0.35) : mix(S.line, "#FFFFFF", 0.1); c.beginPath(); c.roundRect(-WALL, -WALL, l.w + WALL * 2, l.h + WALL * 2, 0.36); c.fill();
    slab(c, -0.03, -0.03, l.w + 0.06, l.h + 0.06, 0.12, S.light ? mix(S.panel, S.line, 0.25) : mix(S.shade, S.panel, 0.35));
    c.fillStyle = S.light ? "rgba(0,0,0,.055)" : "rgba(255,255,255,.045)";
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) { c.beginPath(); c.roundRect(x + 0.05, y + 0.05, 0.9, 0.9, 0.1); c.fill(); }

    l.gates.forEach((g, i) => {
      const [x, y, w, h] = gateBox(g), r = ramps[g.c], [dx, dy] = OUT[g.side], live = l.blocks.some((b, k) => s.at[k] >= 0 && b.c.slice(s.lost[k]).includes(g.c)) || leaving.some((v) => v.gate === g);
      c.save(); c.globalAlpha = live ? 1 : 0.3;
      c.beginPath(); c.roundRect(x + 0.03, y + 0.03, w - 0.06, h - 0.06, 0.09); c.fillStyle = r[1]; c.fill(); c.strokeStyle = r[2]; c.lineWidth = 0.045; c.stroke();
      if (glow[i] > 0) { c.globalAlpha = glow[i] * 0.8; c.fillStyle = r[3]; c.fill(); c.globalAlpha = 1; }
      for (let k = 0; k < g.len; k++) {
        const mx = g.side % 2 ? x + w / 2 : x + k + 0.5, my = g.side % 2 ? y + k + 0.5 : y + h / 2;
        if (marks) { drawGem(c, g.c, mx, my, 0.175); continue; }
        // Arrows on the gates only while the game is new.
        if (api.level > 3 || api.daily) continue;
        c.fillStyle = r[3]; c.beginPath(); c.moveTo(mx + dx * 0.1, my + dy * 0.1); c.lineTo(mx - dx * 0.07 - dy * 0.17, my - dy * 0.07 - dx * 0.17); c.lineTo(mx - dx * 0.07 + dy * 0.17, my - dy * 0.07 + dx * 0.17); c.fill();
      }
      c.restore();
    });

    const body = (i: number, x: number, y: number, cols: number[], up = false) => {
      const b = l.blocks[i];
      c.save(); c.translate(x, y);
      if (up) { c.save(); c.translate(0.06, 0.1); trace(c, inset(OUTLINES[b.shape], 0.02), 0.17); c.fillStyle = "rgba(0,0,0,.38)"; c.fill(); c.restore(); }
      drawBlock(c, b.shape, b.axis, cols, marks);
      if (flash[i] > 0) { trace(c, inset(OUTLINES[b.shape], 0.035), 0.17); c.globalAlpha = flash[i] * 0.7; c.fillStyle = "#fff"; c.fill(); c.globalAlpha = 1; }
      if (up || hint?.i === i) { trace(c, inset(OUTLINES[b.shape], 0.035), 0.17); c.strokeStyle = up ? "#fff" : S.light ? "#000" : S.accent; c.lineWidth = up ? 0.05 : 0.09; c.stroke(); }
      c.restore();
    };
    s.at.forEach((a, i) => { if (a >= 0 && drag?.i !== i) body(i, ...pos[i], l.blocks[i].c.slice(s.lost[i])); });
    for (const v of leaving) {
      const b = l.blocks[v.i], [dx, dy] = OUT[v.gate.side], far = (v.gate.side % 2 ? WIDE : HIGH)[b.shape] * v.t, jit = api.look.calm ? 0 : Math.sin(v.t * 70) * 0.018;
      c.save(); c.beginPath(); c.rect(0, 0, l.w, l.h); c.clip(); body(v.i, v.x + dx * far + dy * jit, v.y + dy * far + dx * jit, v.c); c.restore();
    }
    if (drag) body(drag.i, ...pos[drag.i], l.blocks[drag.i].c.slice(s.lost[drag.i]), true);
    if (hint) {
      const [hx, hy] = HEART[l.blocks[hint.i].shape], pts = hint.cells.map((q): P => [q % l.w + hx, Math.floor(q / l.w) + hy]), end = hint.cells.at(-1)!;
      c.save(); c.translate(end % l.w, Math.floor(end / l.w)); trace(c, inset(OUTLINES[l.blocks[hint.i].shape], 0.06), 0.15); c.setLineDash([0.16, 0.12]); c.strokeStyle = S.light ? "#000" : S.accent; c.lineWidth = 0.07; c.stroke(); c.restore();
      c.lineCap = c.lineJoin = "round";
      const line = () => { c.beginPath(); pts.forEach((p) => c.lineTo(p[0], p[1])); c.stroke(); };
      if (pts.length > 1) { c.strokeStyle = "rgba(0,0,0,.6)"; c.lineWidth = 0.2; line(); c.strokeStyle = "#fff"; c.lineWidth = 0.1; line(); }
      const p = pts.at(-1)!; c.fillStyle = "#fff"; c.strokeStyle = "rgba(0,0,0,.6)"; c.lineWidth = 0.05; c.beginPath(); c.arc(p[0], p[1], 0.17, 0, 7); c.fill(); c.stroke();
    }
  }

  let last = 0;
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; frame = 0;
    let busy = false;
    s.at.forEach((a, i) => {
      if (a < 0 || drag?.i === i) return;
      const t: P = [a % l.w, Math.floor(a / l.w)], p = pos[i], k = api.look.calm ? 1 : Math.min(1, dt * 22);
      for (const d of [0, 1]) { p[d] += (t[d] - p[d]) * k; if (Math.abs(t[d] - p[d]) < 0.004) p[d] = t[d]; else busy = true; }
    });
    flash.forEach((f, i) => { if (f > 0) { flash[i] = Math.max(0, f - dt * 4); busy = true; } });
    glow.forEach((f, i) => { if (f > 0) { glow[i] = Math.max(0, f - dt * 2.5); busy = true; } });
    for (const v of leaving) {
      const b = l.blocks[v.i], deep = (v.gate.side % 2 ? WIDE : HIGH)[b.shape];
      v.t = Math.min(1, v.t + dt / (0.14 + deep * 0.09)); glow[l.gates.indexOf(v.gate)] = 1;
      // Crystals spray from the gate, a little for each half cell.
      while (v.puffs < v.t * deep * 2) { v.puffs++; const [x, y] = mouth(v); api.burst(x, y, v.c[0], 0.5); }
      if (v.t >= 1) { const [x, y] = mouth(v); api.burst(x, y, v.c[0], 1.1 + SHAPES[b.shape].length * 0.12); sfx.made(); jc.ring(x, y, 60); jc.stars(x, y, 40, 6); api.reward(v.c[0], SHAPES[b.shape].length > 3 ? 2 : 1, x, y); api.chime(v.step); api.buzz(16); }
    }
    if (leaving.some((v) => v.t >= 1)) { leaving = leaving.filter((v) => v.t < 1); if (done(s) && !leaving.length) finish(); }
    draw();
    if ((busy || leaving.length) && !frame) frame = requestAnimationFrame(step);
  }
  /** Where a leaving block meets its gate, in pixels. */
  function mouth(v: { i: number; x: number; y: number; gate: Gate }): P {
    const b = l.blocks[v.i], x = v.x + WIDE[b.shape] / 2, y = v.y + HIGH[b.shape] / 2;
    return toScreen(v.gate.side === 3 ? 0 : v.gate.side === 1 ? l.w : x, v.gate.side === 0 ? 0 : v.gate.side === 2 ? l.h : y);
  }
  function finish() {
    if (over) return;
    over = true; api.sound("surge", 0.8);
    l.gates.forEach((g, i) => { const [x, y, w, h] = gateBox(g); glow[i] = 1; api.burst(...toScreen(x + w / 2, y + h / 2), g.c, 1.4); });
    timer = window.setTimeout(() => api.end({ won: true, figures: [["Slides", `${s.moves}`]] }), 650);
  }

  function bar() {
    const left = s.at.filter((a) => a >= 0).length;
    api.status(s.moves && left ? `${left} left` : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !s.history.length || over, act: () => {
        if (over || drag || !s.history.length || done(s)) return;
        const h = s.history.at(-1)!;
        h.at.forEach((a, i) => { if (a >= 0 && s.at[i] < 0) { pos[i] = [a % l.w, Math.floor(a / l.w)]; flash[i] = 0.6; leaving = leaving.filter((v) => v.i !== i); } });
        s = { at: h.at, lost: h.lost, moves: s.moves - 1, history: s.history.slice(0, -1) }; hint = null; api.sound("undo"); api.save(s); bar(); wake();
      } },
      { icon: "hint", label: "Hint", off: over, act: () => {
        if (over || drag || done(s)) return;
        const r = nextOut(l, s);
        if (!r) { api.notice("Too tangled to see a way. Undo a few slides."); return; }
        hint = { i: r.moves[0].i, cells: path(l, s, r.moves[0].i, r.moves[0].to) }; api.sound("hint"); api.hinted(); wake();
      } },
    ]);
  }

  // ---- dragging -----------------------------------------------------------------------------

  /** Can block i stand at a spot between cells? */
  function clear(i: number, x: number, y: number, rows: number[]) {
    const b = l.blocks[i].shape, e = 0.002;
    if (x < -e || y < -e || x + WIDE[b] > l.w + e || y + HIGH[b] > l.h + e) return false;
    const x0 = Math.floor(x + e), x1 = Math.ceil(x - e), y0 = Math.floor(y + e), y1 = Math.ceil(y - e);
    return SHAPES[b].every(([u, v]) => { for (let q = y0; q <= y1; q++) for (let p = x0; p <= x1; p++) if (rows[q + v] & (1 << (p + u))) return false; return true; });
  }
  /** Moves the held block towards the finger in small steps, sliding along whatever it meets. */
  function follow(tx: number, ty: number) {
    if (!drag) return;
    const { i, rows } = drag, p = pos[i], axis = l.blocks[i].axis, goal: P = [axis === 2 ? p[0] : tx, axis === 1 ? p[1] : ty], small = 0.1;
    const at = (d: number, v: number, o: number) => (d ? clear(i, o, v, rows) : clear(i, v, o, rows));
    for (let k = 0; k < 400; k++) {
      const gap = [goal[0] - p[0], goal[1] - p[1]], first = Math.abs(gap[0]) >= Math.abs(gap[1]) ? 0 : 1;
      let went = false;
      for (const d of [first, 1 - first]) {
        if (Math.abs(gap[d]) < 0.001) continue;
        const to = p[d] + Math.sign(gap[d]) * Math.min(small, Math.abs(gap[d])), o = p[1 - d], line = Math.round(o);
        if (at(d, to, o)) { p[d] = to; went = true; break; }
        // Nearly lined up with an opening: ease into it, so nobody has to aim exactly.
        if (d === first && !axis && Math.abs(o - line) > 0.001 && Math.abs(o - line) < 0.45 && at(d, p[d] + Math.sign(gap[d]) * 0.05, line)) { p[1 - d] = Math.abs(o - line) < small ? line : o + Math.sign(line - o) * small; went = true; break; }
        // Flush against whatever is in the way.
        const flat = Math.round(p[d]); if (Math.abs(flat - p[d]) < small && flat !== p[d] && at(d, flat, o)) p[d] = flat;
      }
      if (!went) break;
    }
    // Pushed into the wall at the right gate: out it goes without waiting for the finger to lift.
    const x = Math.round(p[0]), y = Math.round(p[1]), g = Math.abs(p[0] - x) + Math.abs(p[1] - y) < 0.5 && clear(i, x, y, rows) ? gateFor(l, i, x, y, s.lost[i], rows) : null;
    if (g) { const [dx, dy] = OUT[g.side], push = dx ? (tx - x) * dx : (ty - y) * dy; if (push > 0.18) letGo(); }
    wake();
  }
  function letGo() {
    if (!drag) return;
    const { i, from, rows } = drag, p = pos[i]; drag = null;
    let x = Math.round(p[0]), y = Math.round(p[1]);
    if (!clear(i, x, y, rows)) {
      const spots = [Math.floor(p[0]), Math.ceil(p[0])].flatMap((a) => [Math.floor(p[1]), Math.ceil(p[1])].map((b): P => [a, b])).filter(([a, b]) => clear(i, a, b, rows)).sort((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) - Math.hypot(b[0] - p[0], b[1] - p[1]));
      [x, y] = spots[0] ?? [from % l.w, Math.floor(from / l.w)];
    }
    const to = y * l.w + x, r = place(l, s, { i, to }), cols = l.blocks[i].c.slice(s.lost[i]);
    if (to === from && !r.gate) { api.sound("deselect", 0.6); wake(); return; }
    s = { ...r.state, moves: s.moves + 1, history: [...s.history, { at: s.at, lost: s.lost }].slice(-200) };
    const step = s.lost.reduce((a, b) => a + b, 0);
    if (r.gate && s.at[i] < 0) { leaving.push({ i, c: cols, x: p[0], y: p[1], gate: r.gate, t: 0, puffs: 0, step: Math.min(12, step) }); api.sound("gem", 0.6); api.buzz(8); }
    else if (r.gate) { const [gx, gy] = mouth({ i, x, y, gate: r.gate }), [hx, hy] = HEART[l.blocks[i].shape], [bx, by] = toScreen(x + hx, y + hy); flash[i] = 1; glow[l.gates.indexOf(r.gate)] = 1; api.burst(gx, gy, cols[0], 0.7); api.burst(bx, by, cols[0], 1.3); api.reward(cols[0], 1, bx, by); api.chime(Math.min(12, step)); api.buzz(14); }
    else { api.sound("deselect", 0.6); api.buzz(5); }
    if (tipped) { tipped = false; api.notice(""); }
    api.save(s); bar(); wake();
  }
  const spot = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return toBoard(e.clientX - r.x, e.clientY - r.y); };
  const down = (e: PointerEvent) => {
    if (over || drag) return;
    const [x, y] = spot(e);
    let i = -1, near = 0.35;
    s.at.forEach((a, k) => { if (a >= 0) for (const [u, v] of SHAPES[l.blocks[k].shape]) { const cx = a % l.w + u + 0.5, cy = Math.floor(a / l.w) + v + 0.5, d = Math.max(Math.abs(x - cx), Math.abs(y - cy)) - 0.5; if (d < near) { near = d; i = k; } } });
    if (hint) { hint = null; wake(); }
    if (i < 0) return;
    canvas.setPointerCapture(e.pointerId);
    pos[i] = [s.at[i] % l.w, Math.floor(s.at[i] / l.w)];
    drag = { i, gx: x - pos[i][0], gy: y - pos[i][1], id: e.pointerId, rows: taken(l, s.at, i), from: s.at[i] };
    api.sound("select", 0.6); api.buzz(5); wake();
  };
  const move = (e: PointerEvent) => { if (drag?.id === e.pointerId) { const [x, y] = spot(e); follow(x - drag.gx, y - drag.gy); } };
  const up = (e: PointerEvent) => { if (drag?.id === e.pointerId) letGo(); };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

  layout(); bar();
  if (!s.moves && !api.daily) {
    const tip = api.level === 1 ? "Drag each block to the gate of its colour." : api.level === 12 ? "A block with arrows moves only that way." : api.level === 25 ? "Two colours: visit the outer colour's gate first." : "";
    if (tip) { tipped = true; api.notice(tip); }
  }
  if (done(s)) finish();

  let plan: { at: number[]; moves: { i: number; to: number }[] } | null = null;
  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); jc.destroy(); canvas.remove(); },
    resize: layout, relook: wake,
    demo(): Gesture | null {
      if (over || drag || leaving.length || done(s)) return null;
      if (plan?.at !== s.at) { const r = nextOut(l, s); plan = r && { at: s.at, moves: r.moves }; }
      if (!plan) return null;
      const m = plan.moves[0], [cx, cy] = SHAPES[l.blocks[m.i].shape][0];
      const cells = path(l, s, m.i, m.to), turn = cells.filter((q, k) => !k || k === cells.length - 1 || cells[k + 1] - q !== q - cells[k - 1]);
      return turn.map((q) => toScreen(q % l.w + cx + 0.5, Math.floor(q / l.w) + cy + 0.5));
    },
  };
}

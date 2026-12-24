// Sudoku on one canvas: the board and its number pad. The thinking is in rules.ts.
import { slab } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { data } from "./data";
import { boxOf, clashes, colOf, digitsOf, done, explain, type Grid, make, peers, rowOf, units, unitsOf } from "./rules";

/** One cell as it was before a move: cell, digit, notes. */
type Was = [number, number, number];
interface Saved { grid: Grid; notes: number[]; history: Was[][]; hints: number }

const whole = (v: unknown, most: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= most;
function restore(v: any, given: Grid): Saved | null {
  const list = (x: any, most: number) => Array.isArray(x) && x.length === 81 && x.every((d) => whole(d, most));
  if (!v || !list(v.grid, 9) || !list(v.notes, 511) || given.some((d, i) => d && v.grid[i] !== d)) return null;
  const history = Array.isArray(v.history) && v.history.every((h: any) => Array.isArray(h) && h.every((w) => Array.isArray(w) && whole(w[0], 80) && whole(w[1], 9) && whole(w[2], 511))) ? v.history : [];
  return { grid: v.grid, notes: v.notes, history, hints: whole(v.hints, 1e6) ? v.hints : 0 };
}

export function start(api: Api): Handle {
  const { given, answer } = make(api.variant, api.level, api.random, data);
  let s: Saved = restore(api.saved, given) ?? { grid: [...given], notes: Array(81).fill(0), history: [], hints: 0 };
  /** Cell-first keeps a cell in `cell`; digit-first keeps a digit in `armed`. Never both. */
  let cell = -1, armed = 0, pencil = false, over = false, bad = clashes(s.grid);
  let hint: { cell: number; digit: number; cells: number[]; timer: number } | null = null;
  let frame = 0, until = 0, ending = 0;
  const popped = new Map<number, number>(), lit = new Map<number, [at: number, gem: number]>(), pressed = new Map<number, number>();
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);

  // ---- layout ---------------------------------------------------------------------------------

  const born = performance.now();
  let q = 40, bx = 0, by = 0, wideWas = 0, tall = 0, keys: [x: number, y: number, w: number, h: number][] = [];
  function layout() {
    const W = api.width, H = api.height, d = Math.min(devicePixelRatio || 1, 3), gap = 6;
    // A notice makes the space shorter for a while. Keep the board where it was if it still fits.
    tall = W === wideWas && tall > H && tall - H < 110 && performance.now() - born > 400 ? tall : H; wideWas = W;
    const top = (total: number) => Math.max(4, Math.min((tall - total) / 2, H - total - 4));
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    // Pad below (two rows of five, the last place spare) or beside (three by three), whichever leaves the larger board.
    const below = Math.min(W - 8, H - 2 * 50 - gap * 3 - 8, 620), beside = Math.min(H - 8, W - 3 * 52 - gap * 5 - 8, 680);
    if (below >= beside) {
      q = Math.floor(below / 9); const size = q * 9, kh = Math.min(72, (H - size - 8 - gap * 3) / 2), wide = Math.min(W - 8, Math.max(size, 420)), kw = (wide - gap * 4) / 5, total = size + gap * 3 + kh * 2;
      bx = (W - size) / 2; by = top(total);
      keys = Array.from({ length: 9 }, (_, i) => { const r = i < 5 ? 0 : 1, n = r ? 4 : 5; return [W / 2 - (n * (kw + gap) - gap) / 2 + (r ? i - 5 : i) * (kw + gap), by + size + gap * 2 + r * (kh + gap), kw, kh]; });
    } else {
      q = Math.floor(beside / 9); const size = q * 9, k = Math.min(92, (H - 8 - gap * 2) / 3, (W - size - gap * 5 - 8) / 3), kh = Math.min(k, (H - 8 - gap * 2) / 3), total = size + gap * 4 + k * 3 + gap * 2;
      bx = (W - total) / 2; by = top(size);
      keys = Array.from({ length: 9 }, (_, i) => [bx + size + gap * 4 + (i % 3) * (k + gap), by + size / 2 + (Math.floor(i / 3) - 1.5) * (kh + gap) + gap / 2, k, kh]);
    }
    wake();
  }
  const middle = (i: number): [number, number] => [bx + (colOf(i) + 0.5) * q, by + (rowOf(i) + 0.5) * q];
  const key = (d: number): [number, number] => [keys[d - 1][0] + keys[d - 1][2] / 2, keys[d - 1][1] + keys[d - 1][3] / 2];
  const left = (d: number) => 9 - s.grid.filter((x) => x === d).length;

  // ---- drawing --------------------------------------------------------------------------------

  function draw(now: number) {
    const S = api.look.scheme, size = q * 9, shown = armed || (cell >= 0 ? s.grid[cell] : 0);
    const face = S.light ? "#F7F8F4" : mix(S.panel, S.bottom, 0.45), near = mix(face, S.text, S.light ? 0.08 : 0.07), same = mix(face, S.accent, S.light ? 0.3 : 0.36), thin = mix(face, S.text, 0.2), thick = mix(face, S.text, S.light ? 0.75 : 0.62), red = S.light ? "#B3202F" : "#FF8F9B";
    c.clearRect(0, 0, api.width, api.height);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.save(); c.beginPath(); c.roundRect(bx, by, size, size, 8); c.fillStyle = face; c.fill(); c.clip();
    for (let i = 0; i < 81; i++) {
      const x = bx + colOf(i) * q, y = by + rowOf(i) * q, d = s.grid[i];
      const tone = i === cell || hint?.cell === i ? mix(face, S.accent, S.light ? 0.5 : 0.62) : shown && d === shown ? same : hint ? (hint.cells.includes(i) ? same : "") : cell >= 0 && peers[cell].includes(i) ? near : "";
      if (tone) { c.fillStyle = tone; c.fillRect(x, y, q, q); }
      const l = lit.get(i);
      if (l) { const t = (now - l[0]) / 520; if (t > 0 && t < 1) { c.globalAlpha = Math.sin(t * Math.PI) * 0.85; c.fillStyle = ramps[l[1]][S.light ? 1 : 2]; c.fillRect(x, y, q, q); c.globalAlpha = 1; } else if (t >= 1) lit.delete(i); }
    }
    c.strokeStyle = thin; c.lineWidth = 1; c.beginPath();
    for (let k = 1; k < 9; k++) if (k % 3) { c.moveTo(bx + k * q + 0.5, by); c.lineTo(bx + k * q + 0.5, by + size); c.moveTo(bx, by + k * q + 0.5); c.lineTo(bx + size, by + k * q + 0.5); }
    c.stroke(); c.restore();
    c.strokeStyle = thick; c.lineWidth = 2; c.beginPath();
    for (const k of [3, 6]) { c.moveTo(bx + k * q, by); c.lineTo(bx + k * q, by + size); c.moveTo(bx, by + k * q); c.lineTo(bx + size, by + k * q); }
    c.roundRect(bx, by, size, size, 8); c.stroke();
    if (cell >= 0) { c.strokeStyle = S.accent; c.lineWidth = 3; c.strokeRect(bx + colOf(cell) * q + 1.5, by + rowOf(cell) * q + 1.5, q - 3, q - 3); }
    for (let i = 0; i < 81; i++) {
      const [x, y] = middle(i), d = s.grid[i];
      if (d) {
        const t = Math.min(1, (now - (popped.get(i) ?? -1e9)) / 180), k = api.look.calm ? 1 : 1 + 0.45 * (1 - t) ** 2 * (t < 1 ? 1 : 0);
        if (t >= 1) popped.delete(i);
        c.font = `${given[i] ? 700 : 600} ${q * 0.66 * k}px Figtree, sans-serif`;
        c.fillStyle = bad.has(i) ? red : given[i] || i === cell ? S.text : S.light ? S.accent : mix(S.accent, "#ffffff", 0.2); c.fillText(`${d}`, x, y + q * 0.04);
        if (bad.has(i) && !given[i]) { c.beginPath(); c.arc(x + q * 0.34, y - q * 0.34, Math.max(2.5, q * 0.07), 0, 7); c.fill(); }
      } else for (const n of digitsOf(s.notes[i])) {
        const hot = n === shown; c.font = `${hot ? 800 : 600} ${q * 0.31}px Figtree, sans-serif`; c.fillStyle = hot ? S.accent : mix(S.soft, S.text, 0.35);
        c.fillText(`${n}`, x + ((n - 1) % 3 - 1) * q * 0.3, y + (Math.floor((n - 1) / 3) - 1) * q * 0.3 + q * 0.02);
      }
    }
    keys.forEach(([x, y, w, h], k) => {
      const d = k + 1, n = left(d), on = armed === d, t = Math.min(1, (now - (pressed.get(d) ?? -1e9)) / 160), dip = api.look.calm ? 0 : (1 - t) * 2.5;
      c.globalAlpha = n > 0 ? 1 : 0.35;
      slab(c, x + dip, y + dip, w - dip * 2, h - dip * 2, 10, on ? S.accent : S.panel, 1);
      if (!on) { c.strokeStyle = pencil ? S.accent : S.line; c.lineWidth = 1.5; if (pencil) c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]); }
      const f = Math.min(34, h * 0.56, w * 0.6); c.fillStyle = on ? S.onAccent : S.text;
      const tight = h < 58;
      c.font = `700 ${f}px Figtree, sans-serif`; c.fillText(`${d}`, x + w / 2 - (tight ? w * 0.12 : 0), y + h * (tight ? 0.53 : 0.4));
      c.font = "600 16px Figtree, sans-serif"; c.fillStyle = on ? S.onAccent : S.soft; if (n > 0) c.fillText(`${n}`, x + w * (tight ? 0.76 : 0.5), y + h * (tight ? 0.55 : 0.8));
      c.globalAlpha = 1;
    });
  }
  function wake(ms = 0) { until = Math.max(until, performance.now() + ms); frame ||= requestAnimationFrame(step); }
  function step(now: number) { frame = 0; draw(now); if ((now < until) && !frame) frame = requestAnimationFrame(step); }

  // ---- playing --------------------------------------------------------------------------------

  function bar() {
    const gaps = s.grid.filter((d) => !d).length;
    api.status(gaps ? `${gaps} to fill` : "");
    if (!hint) api.notice(!gaps && bad.size ? "Nearly. Some digits repeat: look for the marked ones." : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !s.history.length, act: undo },
      { icon: "erase", label: "Erase", off: cell < 0 || !!given[cell] || !(s.grid[cell] || s.notes[cell]), act: erase },
      { icon: "pencil", label: "Notes", strong: pencil, act: () => { pencil = !pencil; api.sound("select"); bar(); wake(); } },
      { icon: "hint", label: "Hint", act: help },
    ]);
  }
  /** Applies new values, keeping the old ones for undo. */
  function change(list: Was[]) {
    const was = list.map(([i]) => [i, s.grid[i], s.notes[i]] as Was), grid = [...s.grid], notes = [...s.notes];
    for (const [i, d, n] of list) { grid[i] = d; notes[i] = n; }
    s = { ...s, grid, notes, history: [...s.history, was].slice(-200) }; bad = clashes(grid);
    api.save(s); bar(); wake(200);
  }
  function write(i: number, d: number) {
    if (given[i] || over) return;
    if (s.grid[i] === d) { change([[i, 0, 0]]); api.sound("deselect"); return; }
    const bit = 1 << (d - 1);
    change([[i, d, 0], ...peers[i].filter((j) => s.notes[j] & bit).map((j) => [j, s.grid[j], s.notes[j] & ~bit] as Was)]);
    popped.set(i, performance.now());
    if (bad.has(i)) { api.sound("blocked", 0.6); return; }
    api.sound("select"); api.buzz(6);
    const full = unitsOf[i].filter((u) => new Set(units[u].map((j) => s.grid[j])).size === 9 && units[u].every((j) => s.grid[j] && !bad.has(j)));
    if (done(s.grid)) return finish(i);
    if (full.length) {
      const gem = (d - 1) % 8, [x, y] = middle(i);
      ripple(full.flatMap((u) => units[u]), i, gem);
      api.burst(x, y, gem, 0.6 + full.length * 0.4); api.reward(gem, full.length, x, y); api.buzz(14);
      api.chime(units.filter((u) => u.every((j) => s.grid[j])).length / 2.4);
      if (full.length > 2) api.say("Triple", x, y - q, gem);
    }
    if (!left(d) && armed === d) { armed = 0; wake(); }
  }
  function ripple(cells: number[], from: number, gem: number) {
    const now = performance.now(), lag = api.look.calm ? 0 : 42;
    for (const j of cells) lit.set(j, [now + lag * Math.hypot(rowOf(j) - rowOf(from), colOf(j) - colOf(from)), gem]);
    wake(1100);
  }
  function finish(i: number) {
    over = true; cell = -1; armed = 0; bar();
    const now = performance.now(), [x, y] = middle(i);
    for (let j = 0; j < 81; j++) lit.set(j, [now + (api.look.calm ? 0 : 50 * Math.hypot(rowOf(j) - rowOf(i), colOf(j) - colOf(i))), boxOf(j) % 8]);
    wake(1300); api.burst(x, y, 4, 2); api.reward(4, 3, x, y); api.chime(12); api.buzz(20);
    ending = window.setTimeout(() => api.end({ won: true, figures: [["Filled in", `${given.filter((d) => !d).length}`], ["Hints", `${s.hints}`]] }), 900);
  }
  function note(i: number, d: number) {
    if (given[i] || s.grid[i] || over) { api.sound("blocked", 0.5); return; }
    change([[i, 0, s.notes[i] ^ (1 << (d - 1))]]); api.sound("select", 0.6);
  }
  const enter = (i: number, d: number) => (pencil ? note(i, d) : write(i, d));
  /** A hint being read out fills itself in; any other touch fills it at once and carries on. */
  function settle() { if (!hint) return; const { cell: i, digit, timer } = hint; clearTimeout(timer); hint = null; if (digit) { write(i, digit); } else change([[i, 0, 0]]); }
  function undo() {
    if (over) return;
    if (hint) { clearTimeout(hint.timer); hint = null; bar(); wake(); return; }
    const was = s.history.at(-1);
    if (!was) return;
    const grid = [...s.grid], notes = [...s.notes];
    for (const [i, d, n] of was) if (!given[i]) { grid[i] = d; notes[i] = n; }
    s = { ...s, grid, notes, history: s.history.slice(0, -1) }; bad = clashes(grid);
    if (!armed) cell = was[0]?.[0] ?? -1;
    api.sound("undo"); api.save(s); bar(); wake();
  }
  function erase() { if (over || cell < 0 || given[cell] || !(s.grid[cell] || s.notes[cell])) return; change([[cell, 0, 0]]); api.sound("deselect"); }
  function help() {
    if (over) return;
    if (hint) return settle();
    const wrong = s.grid.findIndex((d, i) => d && d !== answer[i]), e = wrong < 0 ? explain(s.grid) : null;
    if (wrong < 0 && !e) return;
    const at = e ? e.cell : wrong, digit = e ? e.digit : 0;
    s = { ...s, hints: s.hints + 1 }; cell = at; armed = 0;
    hint = { cell: at, digit, cells: e?.cells ?? [], timer: window.setTimeout(() => { const text = e?.text ?? ""; settle(); if (!over) api.notice(text); }, 1700) };
    bar(); api.notice(e ? e.text : `This ${s.grid[at]} can't go here, so it comes out.`); api.sound("hint"); api.hinted(); wake();
  }
  function tapCell(i: number) {
    if (armed) {
      if (given[i] || (s.grid[i] && s.grid[i] !== armed)) { armed = 0; cell = i; api.sound("select", 0.6); } else enter(i, armed);
    } else { cell = cell === i ? -1 : i; api.sound(cell < 0 ? "deselect" : "select", 0.6); }
    bar(); wake();
  }
  function tapKey(d: number) {
    pressed.set(d, performance.now()); wake(180);
    if (cell >= 0 && !given[cell]) { enter(cell, d); return; }
    if (!left(d)) { api.sound("blocked", 0.5); return; }
    cell = -1; armed = armed === d ? 0 : d; api.sound("select"); bar();
  }
  const down = (e: PointerEvent) => {
    if (over || !e.isPrimary) return;
    settle(); if (over) return;
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y, i = Math.floor((x - bx) / q), j = Math.floor((y - by) / q);
    if (i >= 0 && j >= 0 && i < 9 && j < 9) return tapCell(j * 9 + i);
    const k = keys.findIndex(([a, b, w, h]) => x >= a - 3 && x <= a + w + 3 && y >= b - 3 && y <= b + h + 3);
    if (k >= 0) return tapKey(k + 1);
    cell = -1; armed = 0; bar(); wake();
  };
  const type = (e: KeyboardEvent) => {
    if (over || e.altKey || api.host.closest("[inert]")) return;
    const arrow = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 } as Record<string, number>)[e.key];
    if (e.ctrlKey || e.metaKey) { if (e.key.toLowerCase() === "z") { e.preventDefault(); api.press("undo"); } return; }
    if (arrow) { e.preventDefault(); settle(); if (over) return; armed = 0; cell = cell < 0 ? 40 : Math.abs(arrow) === 9 ? (cell + arrow + 81) % 81 : rowOf(cell) * 9 + (colOf(cell) + arrow + 9) % 9; bar(); wake(); }
    else if (/^[1-9]$/.test(e.key)) { settle(); if (!over) tapKey(+e.key); }
    else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") { settle(); erase(); }
    else if (e.key === "n") { pencil = !pencil; bar(); wake(); }
    else if (e.key === "h") api.press("hint");
    else if (e.key === "u") api.press("undo");
  };
  canvas.addEventListener("pointerdown", down); addEventListener("keydown", type);
  layout(); bar();
  // Closed in the moment between the last digit and the end sheet.
  if (done(s.grid)) finish(40);

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(ending); if (hint) clearTimeout(hint.timer); removeEventListener("keydown", type); canvas.remove(); },
    resize: layout, relook: () => wake(),
    demo(): Gesture | null {
      if (over || hint) return null;
      if (armed) return [key(armed)];
      const wrong = s.grid.findIndex((d, i) => d && d !== answer[i]), e = wrong < 0 ? explain(s.grid) : { cell: wrong, digit: s.grid[wrong] };
      if (!e || pencil) return null;
      return [cell === e.cell ? key(e.digit) : middle(e.cell)];
    },
  };
}

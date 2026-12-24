// Minefield: board, touch and celebrations. The thinking is in rules.ts.
import { material } from "../../arcade/worlds";
import { slab, tray } from "../../arcade/solid";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import { flag, mineArt } from "./draw";
import { around, counts, fieldOf, lay, next, spread } from "./rules";

/** A step is a list of opened cells, or one flag put up or taken down: -1 - cell. */
interface Saved { first: number; open: number[]; flags: number[]; history: number[][]; boom: number; slips: number; hints: number }

export function start(api: Api): Handle {
  const f = fieldOf(api.variant, api.level), { w, h } = f, size = w * h, near = around(f), seed = Math.floor(api.random() * 4294967296);
  const cellsOk = (x: any, lo = 0) => Array.isArray(x) && x.every((i) => Number.isInteger(i) && i >= lo && i < size);
  const fine = (v: any): v is Saved => !!v && Number.isInteger(v.first) && v.first >= -1 && v.first < size && cellsOk(v.open) && cellsOk(v.flags) && Array.isArray(v.history) && v.history.every((x: any) => cellsOk(x, -size)) && Number.isInteger(v.boom) && v.boom >= -1 && v.boom < size && Number.isFinite(v.slips) && Number.isFinite(v.hints) && (v.first >= 0 || !v.open.length);
  const s: Saved = fine(api.saved) ? api.saved : { first: -1, open: [], flags: [], history: [], boom: -1, slips: 0, hints: 0 };
  let mine: boolean[] = Array(size).fill(false), count: number[] = Array(size).fill(0);
  const dig = () => { mine = lay(f, s.first, seed); count = counts(f, mine); };
  if (s.first >= 0) dig();
  const open = Array<boolean>(size).fill(false), flags = Array<boolean>(size).fill(false);
  for (const i of s.open) open[i] = true;
  for (const i of s.flags) flags[i] = true;

  let flagging = false, over = false, ending = 0, frame = 0, until = 0, gleam = 0;
  let hint: { cells: number[]; from: number[]; apply(): void; text: string; timer: number } | null = null;
  let touch: { id: number; x: number; y: number; ox: number; oy: number; cell: number; pan: boolean; held: boolean; timer: number } | null = null;
  const openAt = new Map<number, number>(), flagAt = new Map<number, number>(), timers = new Set<number>();
  const later = (ms: number, act: () => void) => { const t = window.setTimeout(() => { timers.delete(t); act(); }, ms); timers.add(t); };
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);

  // ---- layout and drawing ---------------------------------------------------------------------

  let q = 36, ox = 0, oy = 0, lowX = 0, lowY = 0, highX = 0, highY = 0, wideWas = 0, tall = 0;
  const born = performance.now();
  const clampView = () => { ox = Math.min(highX, Math.max(lowX, ox)); oy = Math.min(highY, Math.max(lowY, oy)); };
  function layout() {
    const W = api.width, H = api.height, d = Math.min(devicePixelRatio || 1, 3), middleX = (W / 2 - ox) / q, middleY = (H / 2 - oy) / q;
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    // A notice makes the space shorter for a while. Size the cells as if it were not there, so nothing jumps.
    const fresh = !wideWas, again = W === wideWas;
    tall = again && tall > H && tall - H < 110 && performance.now() - born > 400 ? tall : H; wideWas = W;
    const fit = Math.min((W - 10) / w, (tall - 8) / h, 60);
    q = Math.floor(fit >= 30 ? fit : Math.min(44, Math.max(30, (W - 10) / w)));
    const bw = q * w, bh = q * h, roomX = W - bw, roomY = tall - bh;
    // Where the board may sit: centred if it fits, otherwise anywhere that leaves no empty edge.
    [lowX, highX] = roomX >= 0 ? [roomX / 2, roomX / 2] : [roomX - 6, 6];
    [lowY, highY] = roomY >= 0 && H - bh >= 8 ? [Math.min(roomY / 2, H - bh - 4), Math.min(roomY / 2, H - bh - 4)] : [H - bh - 6, 6];
    if (fresh) { ox = (lowX + highX) / 2; oy = (lowY + highY) / 2; } else if (!again) { ox = W / 2 - middleX * q; oy = H / 2 - middleY * q; }
    clampView(); wake();
  }
  const scrolls = () => lowX < highX || lowY < highY;
  const middle = (i: number): [number, number] => [ox + (i % w + 0.5) * q, oy + (Math.floor(i / w) + 0.5) * q];
  const ink = (n: number) => { const g = [0, 0, 1, 2, 3, 4, 6, 5, 7][n]; return api.look.scheme.light ? mix(ramps[g][0], ramps[g][1], 0.35) : mix(ramps[g][2], ramps[g][3], 0.15); };

  /** One steel lid (or the socket under it), drawn once at the size in use, with a rivet in each corner. */
  const PAD = 6, lids = new Map<string, HTMLCanvasElement>();
  function lidOf(col: string, up = 1) {
    const d = Math.min(3, devicePixelRatio || 1), key = `${q} ${col} ${up} ${material()}`; let e = lids.get(key); if (e) return e; if (lids.size > 12) lids.clear();
    e = document.createElement("canvas"); e.width = e.height = Math.ceil((q + PAD * 2) * d); const g = e.getContext("2d")!; g.scale(d, d); slab(g, PAD + 1, PAD + 1, q - 2, q - 2 - (up ? 2 : 0), Math.min(8, q * 0.18), col, up);
    if (up && q > 22) for (const a of [0.19, 0.81]) for (const b of [0.19, 0.77]) { const x = PAD + q * a, y = PAD + q * b, z = Math.max(1, q * 0.045); g.fillStyle = "rgba(0,0,0,.38)"; g.beginPath(); g.arc(x, y + z * 0.4, z, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.arc(x, y, z * 0.75, 0, 7); g.fill(); }
    lids.set(key, e); return e;
  }
  function draw(now: number) {
    const S = api.look.scheme, calm = api.look.calm, W = api.width, H = api.height;
    const lid = S.light ? "#93A99F" : mix(S.soft, S.panel, 0.45),  floor = S.light ? "#F1F3ED" : mix(S.bottom, S.panel, 0.45);
    c.clearRect(0, 0, W, H);
    tray(c, ox, oy, q * w, q * h, floor, 7); const plate = lidOf(lid), hole = lidOf(floor, 0);
    c.textAlign = "center"; c.textBaseline = "middle";
    const pressing = touch && !touch.pan && !touch.held && touch.cell >= 0 ? touch.cell : -1, pressed = new Set(pressing < 0 ? [] : open[pressing] ? near[pressing].filter((j) => !open[j] && !flags[j]) : [pressing]);
    for (let i = 0; i < size; i++) {
      const [x, y] = middle(i), l = x - q / 2, t = y - q / 2;
      if (x < -q || y < -q || x > W + q || y > H + q) continue;
      const age = open[i] ? (calm ? 1 : Math.min(1, Math.max(0, (now - (openAt.get(i) ?? -1e9)) / 190))) : 0;
      if (open[i]) {
        c.drawImage(hole, l - PAD, t - PAD, q + PAD * 2, q + PAD * 2);
        if (i === s.boom) { c.fillStyle = ramps[2][1]; c.beginPath(); c.roundRect(l + 2, t + 2, q - 4, q - 4, 5); c.fill(); mineArt(c, x, y, q * 0.34); }
        else if (count[i] && age > 0) {
          const met = near[i].filter((j) => flags[j]).length === count[i] || near[i].every((j) => open[j] || flags[j]);
          c.globalAlpha = age * (met ? 0.62 : 1); c.fillStyle = ink(count[i]); c.font = `700 ${Math.max(20, q * 0.6)}px Figtree, sans-serif`; c.fillText(`${count[i]}`, x, y + q * 0.04); c.globalAlpha = 1;
        }
      }
      if (age < 1) {
        // The lid: whole when closed, shrinking away as the wave reaches it.
        const k = open[i] ? 1 - age * age : 1, e = (q - 2) * k, down = pressed.has(i), r = Math.min(6, q * 0.14);
        c.globalAlpha = open[i] ? 1 - age : 1;
        const z = (down ? 0.93 : 1) * k * (q + PAD * 2); c.drawImage(plate, x - z / 2, y - z / 2 + (down ? 1.5 : 0), z, z); if (down) { c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.roundRect(x - e / 2, y - e / 2, e, e, r); c.fill(); }
        c.globalAlpha = 1;
        if (gleam) { const g = (now - gleam - (calm ? 0 : (i % w + Math.floor(i / w)) * 38)) / 260; if (g > 0) drawGem(c, i * 7 % 8, x, y, q * 0.36 * Math.min(1, g)); else if (flags[i]) flag(c, x, y, q * 0.32, 1); }
        else if (flags[i]) { const a = calm ? 1 : Math.min(1, (now - (flagAt.get(i) ?? -1e9)) / 180), z = a - 1; flag(c, x, y, q * 0.32, 1 + 2.6 * z * z * z + 1.6 * z * z); }
      }
      if (hint?.cells.includes(i)) { c.strokeStyle = S.accent; c.lineWidth = 3; c.beginPath(); c.arc(x, y, q * 0.38, 0, 7); c.stroke(); }
      if (hint?.from.includes(i)) { c.strokeStyle = S.text; c.lineWidth = 3; c.strokeRect(l + 2, t + 2, q - 4, q - 4); }
    }
    if (scrolls()) {
      c.fillStyle = S.accent; c.globalAlpha = 0.75;
      if (lowY < highY) { const len = (H * H) / (q * h + 12), p = (highY - oy) / (highY - lowY); c.beginPath(); c.roundRect(W - 5, p * (H - len), 4, len, 2); c.fill(); }
      if (lowX < highX) { const len = (W * W) / (q * w + 12), p = (highX - ox) / (highX - lowX); c.beginPath(); c.roundRect(p * (W - len), H - 5, len, 4, 2); c.fill(); }
      c.globalAlpha = 1;
    }
  }
  function wake(ms = 0) { until = Math.max(until, performance.now() + ms); frame ||= requestAnimationFrame(step); }
  function step(now: number) { frame = 0; draw(now); if ((now < until) && !frame) frame = requestAnimationFrame(step); }

  // ---- playing --------------------------------------------------------------------------------

  function bar() {
    const k = f.mines - flags.filter(Boolean).length;
    api.status(s.first < 0 ? "Tap anywhere to begin" : k < 0 ? `${-k} flags too many` : `${k} ${k === 1 ? "mine" : "mines"} left`);
    if (!hint) api.notice(s.boom >= 0 ? api.chances ? `That was a mine. Undo it and carry on (${api.chances} left).` : "" : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !s.history.length, strong: s.boom >= 0, act: undo },
      { icon: "flag", label: "Flag", strong: flagging && s.boom < 0, off: s.boom >= 0, act: () => { flagging = !flagging; api.sound(flagging ? "select" : "deselect"); bar(); } },
      { icon: "hint", label: "Hint", off: s.boom >= 0, act: help },
    ]);
  }
  function keep(step: number[]) {
    s.history = [...s.history, step].slice(-200); store();
  }
  function store() { s.open = open.flatMap((o, i) => (o ? [i] : [])); s.flags = flags.flatMap((o, i) => (o ? [i] : [])); api.save({ ...s }); bar(); wake(260); }
  const opened = () => open.filter(Boolean).length;

  /** Opens cells and everything that follows from them, as a wave from the cell touched. */
  function reveal(list: number[], from: number) {
    const now = performance.now(), done: number[] = [], before = opened();
    const hit = list.find((i) => mine[i]);
    if (hit !== undefined) {
      open[hit] = true; s.boom = hit; s.slips++; flagging = false; keep([hit]);
      const [x, y] = middle(hit); api.burst(x, y, 2, 1.2); api.sound("blocked"); api.buzz(40); boomed(); return;
    }
    for (const i of list) if (!open[i]) for (const [j, d] of spread(f, count, open, i, (k) => flags[k])) if (!open[j]) { open[j] = true; done.push(j); openAt.set(j, now + (list.length > 1 ? 1 : d) * (api.look.calm ? 0 : 34)); }
    if (!done.length) return;
    keep(done); wake(Math.max(...done.map((j) => openAt.get(j)! - now)) + 300);
    if (open.every((o, i) => o || mine[i])) return finish(from);
    const [x, y] = middle(from), safe = size - f.mines, g = count[from] ? [0, 0, 1, 2, 3, 4, 6, 5, 7][count[from]] : 6;
    api.buzz(done.length > 4 ? 12 : 6);
    // Steps along the way, so clearing the field keeps climbing whether it goes cell by cell or in one sweep.
    const mark = Math.floor((opened() / safe) * 24) - Math.floor((before / safe) * 24);
    if (done.length >= 8) { api.burst(x, y, g, Math.min(2, 0.5 + done.length / 25)); api.chime(3 + (opened() / safe) * 8); api.reward(g, Math.min(4, 1 + Math.floor(done.length / 14)), x, y); if (done.length >= 20) api.say(`${done.length} clear`, x, y - q, g); }
    else if (mark) { api.burst(x, y, g, 0.5); api.chime(1 + (opened() / safe) * 10); api.reward(g, 1, x, y); } else api.sound("select", 0.8);
  }
  function finish(from: number) {
    over = true; bar(); gleam = performance.now() + (api.look.calm ? 0 : 260);
    const all = mine.flatMap((m, i) => (m ? [i] : [])).sort((a, b) => (a % w + Math.floor(a / w)) - (b % w + Math.floor(b / w))), [x, y] = middle(from);
    api.burst(x, y, 4, 1.2); api.buzz(20);
    // The mines turn into gems, corner to corner.
    all.filter((_, k) => k % Math.ceil(all.length / 10) === 0).forEach((i, k) => later(api.look.calm ? 0 : 260 + (i % w + Math.floor(i / w)) * 38, () => { const [a, b] = middle(i); api.burst(a, b, i * 7 % 8, 0.6); api.reward(i * 7 % 8, 1, a, b); api.chime(k + 3); }));
    const ms = api.look.calm ? 500 : 900 + (w + h) * 38; wake(ms + 100);
    ending = window.setTimeout(() => api.end({ won: true, perfect: !s.slips, figures: [["Mines", `${f.mines}`], ["Slips", `${s.slips}`], ["Hints", `${s.hints}`]] }), ms);
  }
  function plant(i: number) { if (open[i]) return; flags[i] = !flags[i]; flagAt.set(i, performance.now()); api.sound(flags[i] ? "select" : "deselect"); api.buzz(14); keep([-1 - i]); }
  function tap(i: number) {
    if (s.boom >= 0) { api.sound("blocked", 0.6); return; }
    if (s.first < 0) { s.first = i; flags.fill(false); s.history = []; dig(); reveal([i], i); return; }
    if (open[i]) {
      const rest = near[i].filter((j) => !open[j] && !flags[j]);
      if (!count[i] || !rest.length) return;
      if (near[i].filter((j) => flags[j]).length === count[i]) reveal(rest, i); else api.sound("deselect", 0.5);
    } else if (flagging || flags[i]) { if (flagging) plant(i); else api.sound("blocked", 0.5); } else reveal([i], i);
  }
  /** A third mine ends it. */
  function boomed() { if (s.boom < 0 || api.chances || over) return; over = true; ending = window.setTimeout(() => api.end({ won: false, title: "Boom", text: "That was one mine too many. Have another go.", figures: [["Mines", `${f.mines}`]], more: { label: "Take it back", act: () => { over = false; back(); } } }), 1100); }
  function undo() {
    if (over) return;
    if (hint) { clearTimeout(hint.timer); hint = null; bar(); wake(); return; }
    if (s.history.length && (s.boom < 0 || api.chance())) back();
  }
  function back() {
    const last = s.history.at(-1);
    if (!last) return;
    for (const i of last) if (i < 0) flags[-1 - i] = !flags[-1 - i]; else { open[i] = false; openAt.delete(i); }
    s.history = s.history.slice(0, -1); s.boom = -1;
    // Back to the start: the field is laid afresh, so the next first tap is safe too.
    if (!open.includes(true)) { s.first = -1; s.history = []; flags.fill(false); }
    api.sound("undo"); store();
  }
  function settle() { if (!hint) return; clearTimeout(hint.timer); const x = hint; hint = null; x.apply(); if (!over) api.notice(x.text); wake(); }
  function find() {
    const sure = Array<boolean>(size).fill(false);
    for (;;) { const n = next(f, count, open, sure); if (!n) return null; if (!n.mine || n.cells.some((i) => !flags[i])) return { ...n, sure }; for (const i of n.cells) sure[i] = true; }
  }
  /** The next cell that is certainly safe to open. */
  function safeCell() {
    if (!open.includes(true)) return Math.floor(h / 2) * w + Math.floor(w / 2);
    const sure = Array<boolean>(size).fill(false);
    for (;;) { const n = next(f, count, open, sure); if (!n) return -1; if (!n.mine) return n.cells[0]; for (const i of n.cells) sure[i] = true; }
  }
  function show(i: number) { const [x, y] = middle(i), m = q * 1.5; if (x < m) ox += m - x; if (y < m) oy += m - y; if (x > api.width - m) ox -= x - api.width + m; if (y > api.height - m) oy -= y - api.height + m; clampView(); }
  function help() {
    if (over || s.boom >= 0) return;
    if (hint) return settle();
    if (!open.includes(true)) { tap(safeCell()); return; }
    const wrong = flags.findIndex((x, i) => x && !mine[i]), n = wrong < 0 ? find() : null;
    if (wrong < 0 && !n) return;
    const cells = n ? (n.mine ? n.cells.filter((i) => !flags[i]) : n.cells) : [wrong];
    s.hints++; show(cells[0]); api.sound("hint"); api.hinted();
    hint = { cells, from: n?.from ?? [], text: n?.text ?? "There is no mine under this flag.", timer: window.setTimeout(settle, 2200), apply() { if (!n) plant(wrong); else if (!n.mine) reveal(cells, n.from[0] ?? cells[0]); else { for (const i of cells) { flags[i] = true; flagAt.set(i, performance.now()); } api.sound("select"); keep(cells.map((i) => -1 - i)); } } };
    api.notice(hint.text); wake();
  }

  const spot = (e: PointerEvent | WheelEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.x, e.clientY - r.y]; };
  const cellAt = (x: number, y: number) => { const i = Math.floor((x - ox) / q), j = Math.floor((y - oy) / q); return i >= 0 && j >= 0 && i < w && j < h ? j * w + i : -1; };
  const down = (e: PointerEvent) => {
    if (over || touch || !e.isPrimary) return;
    if (hint) { settle(); return; }
    const [x, y] = spot(e), cell = cellAt(x, y);
    if (e.button === 2) { if (cell >= 0 && s.first >= 0 && s.boom < 0) plant(cell); return; }
    canvas.setPointerCapture(e.pointerId);
    touch = { id: e.pointerId, x, y, ox, oy, cell, pan: false, held: false, timer: window.setTimeout(() => { if (touch && !touch.pan && cell >= 0 && !open[cell] && s.first >= 0 && s.boom < 0) { touch.held = true; plant(cell); } }, 330) };
    wake();
  };
  const move = (e: PointerEvent) => {
    if (!touch || touch.held || e.pointerId !== touch.id) return;
    const [x, y] = spot(e);
    if (scrolls() && (touch.pan || Math.hypot(x - touch.x, y - touch.y) > 10)) { touch.pan = true; clearTimeout(touch.timer); ox = touch.ox + x - touch.x; oy = touch.oy + y - touch.y; clampView(); wake(); }
    else if (!touch.pan && cellAt(x, y) !== touch.cell) { touch.cell = -1; clearTimeout(touch.timer); wake(); }
  };
  const up = (e: PointerEvent) => { if (!touch || e.pointerId !== touch.id) return; const t = touch; touch = null; clearTimeout(t.timer); wake(); if (e.type === "pointerup" && !t.pan && !t.held && t.cell >= 0) tap(t.cell); };
  const wheel = (e: WheelEvent) => { if (!scrolls()) return; e.preventDefault(); ox -= e.deltaX; oy -= e.deltaY; clampView(); wake(); };
  const noMenu = (e: Event) => e.preventDefault();
  const type = (e: KeyboardEvent) => { if (api.host.closest("[inert]")) return; if ((e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey)) || e.key === "u") { e.preventDefault(); api.press("undo"); } else if (e.key === "f" && s.boom < 0 && !over) { flagging = !flagging; bar(); } else if (e.key === "h") api.press("hint"); };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", wheel, { passive: false }); canvas.addEventListener("contextmenu", noMenu); addEventListener("keydown", type);
  layout(); bar();
  boomed();
  if (s.first >= 0 && s.boom < 0 && open.every((o, i) => o || mine[i])) finish(s.first);

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(ending); timers.forEach((t) => clearTimeout(t)); if (hint) clearTimeout(hint.timer); if (touch) clearTimeout(touch.timer); removeEventListener("keydown", type); canvas.remove(); },
    resize: layout, relook: () => wake(),
    demo(): Gesture | null {
      if (over || hint || touch || flagging || s.boom >= 0) return null;
      const i = safeCell();
      if (i < 0) return null;
      if (flags[i]) return null;
      const [x, y] = middle(i), W = api.width, H = api.height, m = q / 2;
      if (x >= m - 8 && y >= m - 8 && x <= W - m + 8 && y <= H - m + 8) return [[x, y]];
      // Out of sight: drag the board towards it.
      const dx = Math.max(-W * 0.6, Math.min(W * 0.6, W / 2 - x)), dy = Math.max(-H * 0.6, Math.min(H * 0.6, H / 2 - y));
      return [[W / 2 - dx / 2, H / 2 - dy / 2], [W / 2 + dx / 2, H / 2 + dy / 2]];
    },
  };
}

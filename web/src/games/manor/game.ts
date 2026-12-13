// Gem Manor: touch, movement and drawing. The rules play a whole move at once and hand back its steps; here each
// step is shown in turn: things burst, special pieces go off, then everything falls.
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem } from "../../art";
import { drawBox, drawLawn, drawManor, drawPiece, PIECES } from "./art";
import { MOVES } from "./data";
import * as r from "./rules";

interface Saved { v: 1; s: r.State; log: r.State[]; undone: boolean }
type Phase = { k: "swap"; a: number; b: number; back: boolean } | { k: "clear"; st: r.Step; n: number } | { k: "fall"; st: r.Step };
interface Pop { x: number; y: number; p: number; t: number }
interface Flash { f: r.Fx; t: number }

const { min, max, floor, sin, PI, hypot } = Math;
const ease = (t: number) => 1 - (1 - t) ** 3;

function usable(v: any, L: r.Level): v is Saved {
  const n = L.w * L.h, ok = (s: any) => s && [s.p, s.box, s.lawn].every((a: any) => Array.isArray(a) && a.length === n && a.every(Number.isInteger)) && Array.isArray(s.need) && s.need.length === 8 && Number.isInteger(s.moves) && Number.isInteger(s.seed);
  return v && v.v === 1 && ok(v.s) && Array.isArray(v.log) && v.log.every(ok);
}

export function start(api: Api): Handle {
  const L = r.level(api.level, api.random, MOVES), isNew = !usable(api.saved, L);
  let { s, log, undone }: Saved = isNew ? { v: 1, s: r.deal(L, api.random), log: [], undone: false } : structuredClone(api.saved);
  const built = api.daily ? -1 : api.level - 1, which = floor(max(0, built) / PIECES.length), done = max(0, built) % PIECES.length;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const back = document.createElement("canvas"), b = back.getContext("2d")!;

  let d = 1, cell = 40, ox = 0, oy = 0, band = 60, bar = 54, frame = 0, last = 0, time = 0, dead = false, over = false, armed = false;
  let shown = [...s.p], boxes = [...s.box], lawn = [...s.lawn], queue: Phase[] = [], cur: Phase | null = null, pt = 0, hint: number[] = [];
  let pops: Pop[] = [], flashes: Flash[] = [], offs = new Map<number, [number, number]>(), grow = new Map<number, number>(), knock = new Map<number, number>(), swapAt: [number, number, number] | null = null;
  let chain = 0, rise = -1, wantedBefore = s.need.reduce((a, n) => a + max(0, n), 0);
  const sprites = new Map<number, HTMLCanvasElement>(), boxArt = new Map<number, HTMLCanvasElement>();

  // ---- layout ---------------------------------------------------------------------------------

  function layout() {
    const W = api.width, H = api.height; d = min(devicePixelRatio || 1, 2.5); canvas.width = back.width = W * d; canvas.height = back.height = H * d;
    band = Math.round(max(44, min(84, H * 0.1))); bar = 52;
    cell = floor(min((W - 12) / L.w, (H - band - bar - 14) / L.h, 72)); ox = (W - cell * L.w) / 2; oy = band + bar + 4 + (H - band - bar - 8 - cell * L.h) / 2;
    sprites.clear(); boxArt.clear(); paintBack(); wake();
  }
  const at = (i: number): [number, number] => [ox + (i % L.w) * cell + cell / 2, oy + floor(i / L.w) * cell + cell / 2];
  function sprite(p: number) {
    let e = sprites.get(p); if (e) return e;
    e = document.createElement("canvas"); e.width = e.height = Math.ceil(cell * d); drawPiece(e.getContext("2d")!, p, e.width); sprites.set(p, e); return e;
  }
  function boxSprite(n: number) { let e = boxArt.get(n); if (e) return e; e = document.createElement("canvas"); e.width = e.height = Math.ceil(cell * d); drawBox(e.getContext("2d")!, n, e.width); boxArt.set(n, e); return e; }
  function paintBack() {
    const S = api.look.scheme, W = api.width; b.setTransform(d, 0, 0, d, 0, 0); b.clearRect(0, 0, W, api.height);
    if (built >= 0) drawManor(b, which, done, W, band, 1, !!S.light);
    else { b.fillStyle = S.panel; b.fillRect(0, 0, W, band); }
    // The board: a frame and a checked floor.
    b.fillStyle = S.light ? "rgba(40,60,80,.18)" : "rgba(0,0,0,.35)"; b.beginPath(); b.roundRect(ox - 6, oy - 6, cell * L.w + 12, cell * L.h + 12, 14); b.fill();
    for (let i = 0; i < L.w * L.h; i++) { if (!L.cells[i]) continue; const x = ox + (i % L.w) * cell, y = oy + floor(i / L.w) * cell; b.fillStyle = (i % L.w + floor(i / L.w)) % 2 ? (S.light ? "#DCE6EE" : "#2A3A4E") : (S.light ? "#E8F0F5" : "#33465C"); b.fillRect(x, y, cell, cell); }
  }

  // ---- drawing --------------------------------------------------------------------------------

  function drawGoals() {
    const S = api.look.scheme, W = api.width, y = band + 4, h = bar - 8;
    c.fillStyle = S.panel; c.beginPath(); c.roundRect(6, y, W - 12, h, 12); c.fill();
    // Moves on the right, goals on the left.
    const mx = W - 46; c.fillStyle = s.moves <= 3 && !over ? "#E0384E" : S.accent; c.beginPath(); c.roundRect(mx - 30, y + 4, 64, h - 8, 10); c.fill();
    c.fillStyle = s.moves <= 3 && !over ? "#fff" : S.onAccent; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "800 20px Figtree"; c.fillText(`${s.moves}`, mx + 2, y + h / 2 - 3); c.font = "600 9px Figtree"; c.fillText("MOVES", mx + 2, y + h - 10);
    L.goals.forEach(([k], j) => {
      const x = 30 + j * 78, cy = y + h / 2, left = max(0, s.need[k]);
      if (k < 6) drawGem(c, k, x, cy, 15); else if (k === r.BOXES) c.drawImage(boxSprite(1), x - 16, cy - 16, 32, 32); else drawLawn(c, x - 15, cy - 15, 30, 3);
      if (left) { c.fillStyle = S.text; c.font = "800 18px Figtree"; c.textAlign = "left"; c.fillText(`${left}`, x + 22, cy + 1); }
      else { c.strokeStyle = "#4FC36A"; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(x + 20, cy); c.lineTo(x + 27, cy + 7); c.lineTo(x + 40, cy - 8); c.stroke(); }
    });
  }
  function piece(p: number, x: number, y: number, size: number) {
    if (p < 0) return;
    if (r.kind(p) > r.PLAIN) { c.save(); c.translate(x - size / 2, y - size / 2); c.scale(size / cell, size / cell); drawPiece(c, p, cell, api.look.calm ? 0 : time); c.restore(); return; }
    c.drawImage(sprite(p), x - size / 2, y - size / 2, size, size);
  }
  function draw() {
    const W = api.width; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(back, 0, 0); c.setTransform(d, 0, 0, d, 0, 0);
    if (rise >= 0) { drawManor(c, which, done + 1, W, band, min(1, rise), !!api.look.scheme.light); }
    drawGoals();
    // Lawn, crates and gems. A falling gem is clipped to the board so new ones slide in from its top.
    for (let i = 0; i < shown.length; i++) if (lawn[i]) drawLawn(c, ox + (i % L.w) * cell, oy + floor(i / L.w) * cell, cell, i);
    for (let i = 0; i < shown.length; i++) if (boxes[i] > 0 && shown[i] === r.BOX) { const [x, y] = at(i), k = knock.get(i) ?? 0, j = k > 0 ? sin(k * 30) * k * cell * 0.08 : 0; c.drawImage(boxSprite(boxes[i]), x - cell / 2 + j, y - cell / 2, cell, cell); }
    c.save(); c.beginPath(); c.rect(ox, oy, cell * L.w, cell * L.h); c.clip();
    for (let i = 0; i < shown.length; i++) {
      const p = shown[i]; if (p < 0) continue; let [x, y] = at(i), size = cell;
      const o = offs.get(i); if (o && cur?.k === "fall") { const q = fallT(); x += (o[0] - (i % L.w)) * cell * (1 - q); y += (o[1] - floor(i / L.w)) * cell * (1 - q); }
      if (swapAt && (i === swapAt[0] || i === swapAt[1])) { const [a2, b2, q] = swapAt, other = i === a2 ? b2 : a2, [u, v] = at(other); x += (u - x) * q; y += (v - y) * q; size *= 1 + sin(q * PI) * (i === a2 ? 0.12 : -0.08); }
      const g = grow.get(i); if (g !== undefined) size *= 0.4 + 0.6 * ease(min(1, g));
      piece(p, x, y, size);
      if (hint.includes(i) && !api.look.calm) { c.strokeStyle = `rgba(255,220,120,${0.6 + sin(time * 8) * 0.3})`; c.lineWidth = 3; c.beginPath(); c.roundRect(x - cell / 2 + 3, y - cell / 2 + 3, cell - 6, cell - 6, 8); c.stroke(); }
    }
    c.restore();
    // Bursting gems swell and fade.
    for (const q of pops) { const k = min(1, q.t / 0.22); c.globalAlpha = 1 - k; piece(q.p, q.x, q.y, cell * (1 + k * 0.4)); c.globalAlpha = 1; }
    for (const f of flashes) drawFlash(f);
    if (armed) { c.fillStyle = "rgba(255,212,90,.9)"; c.font = "700 14px Figtree"; c.textAlign = "center"; c.fillText("Tap a gem or crate to smash it", W / 2, oy - 8); }
  }
  function drawFlash({ f, t }: Flash) {
    const [x, y] = at(f.i), k = min(1, t / 0.4), a = 1 - k;
    if (a <= 0) return; c.save(); c.globalAlpha = a;
    if (f.k === "row" || f.k === "col") { const wide = cell * (0.5 + f.r) * (1 - k * 0.5), g = c.createLinearGradient(0, 0, 1, 1); void g; c.fillStyle = "rgba(255,240,180,.85)"; if (f.k === "row") c.fillRect(ox, y - wide / 2, cell * L.w, wide); else c.fillRect(x - wide / 2, oy, wide, cell * L.h); }
    else if (f.k === "bomb") { c.strokeStyle = "rgba(255,200,90,.9)"; c.lineWidth = cell * 0.3 * a; c.beginPath(); c.arc(x, y, cell * (0.5 + (f.r + 0.5) * ease(k)), 0, 7); c.stroke(); }
    else if (f.k === "dart" && f.r) { const [u, v] = at(f.to), q = min(1, t / 0.45); c.globalAlpha = 1; if (q < 1) { const px = x + (u - x) * ease(q), py = y + (v - y) * ease(q) - sin(q * PI) * cell * 1.2; c.save(); c.translate(px - cell * 0.4, py - cell * 0.4); c.scale(0.8, 0.8); drawPiece(c, r.DART * 8 + 4, cell, time); c.restore(); } }
    else if (f.k === "prism") { c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 3; for (let i = 0; i < shown.length; i++) { const p = cur?.k === "clear" ? cur.st.gone.find((g) => g[0] === i) : undefined; if (!p) continue; const [u, v] = at(i); c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke(); } }
    c.restore();
  }

  // ---- playing out a move ---------------------------------------------------------------------

  const fallLen = (st: r.Step) => 0.12 + min(0.5, max(0, ...st.fall.map(([i, fx, fy]) => hypot((i % L.w) - fx, floor(i / L.w) - fy))) * 0.055);
  const fallT = () => { if (cur?.k !== "fall") return 1; const q = min(1, pt / fallLen(cur.st)); return q * q; };
  const clearLen = (st: r.Step) => max(0.18, ...st.gone.map((g) => g[2] + 0.12), ...st.boxes.map(() => 0.2)) + (st.fx.some((f) => f.k === "dart" && f.r) ? 0.25 : 0) + 0.06;
  function begin(p: Phase) {
    cur = p; pt = 0;
    if (p.k === "clear") {
      chain = p.n; const st = p.st;
      for (const f of st.fx) { flashes.push({ f, t: 0 }); api.tone(f.k === "bomb" ? "boom" : f.k === "prism" ? "sparkle" : f.k === "dart" ? "whoosh" : "zap", f.k === "row" || f.k === "col" ? 1.2 : 1, 0.6); }
      if (st.fx.length) api.buzz(st.fx.some((f) => f.k === "bomb" || f.k === "prism") ? 30 : 15);
      api.chime(min(12, 1 + chain * 2)); if (chain >= 2) { const [x, y] = at(st.gone[0]?.[0] ?? 0); api.say(chain >= 4 ? `Splendid ×${chain + 1}` : `×${chain + 1}`, x, y - cell / 2, 4); }
    } else if (p.k === "fall") { offs = new Map(p.st.fall.map(([i, fx, fy]) => [i, [fx, fy]])); shown = [...p.st.after]; }
    else if (p.k === "swap") swapAt = [p.a, p.b, 0];
  }
  function finish(p: Phase) {
    if (p.k === "swap") { swapAt = null; if (!p.back) [shown[p.a], shown[p.b]] = [shown[p.b], shown[p.a]]; }
    else if (p.k === "clear") { for (const [i, , t] of p.st.gone) if (t >= 0) shown[i] = shown[i] === r.BOX ? shown[i] : r.EMPTY; for (const [i, left] of p.st.boxes) { boxes[i] = left; if (!left) shown[i] = r.EMPTY; } for (const [i, q] of p.st.made) shown[i] = q; }
    else if (p.k === "fall") offs.clear();
    cur = null;
  }
  function run(dt: number) {
    if (!cur && queue.length) begin(queue.shift()!);
    if (!cur) return;
    pt += dt; const p = cur;
    if (p.k === "swap") { const q = min(1, pt / 0.16); swapAt = [p.a, p.b, p.back ? sin(q * PI) * 0.5 : q]; if (q >= 1) finish(p); return; }
    if (p.k === "clear") {
      for (const g of p.st.gone) if (g[2] >= 0 && pt >= g[2]) { const [i, was] = g; const [x, y] = at(i); pops.push({ x, y, p: was, t: 0 }); if (r.kind(was) > 0 || (s.need[r.colour(was)] !== undefined && L.goals.some(([k]) => k === r.colour(was)) && Math.random() < 0.3)) api.burst(x, y, max(0, r.colour(was) === -1 ? 7 : r.colour(was)), r.kind(was) > 0 ? 1 : 0.4); shown[i] = r.EMPTY; g[2] = -1; if (lawn[i] && p.st.lawn.includes(i)) { lawn[i] = 0; api.burst(x, y, 1, 0.5); } }
      for (const [i] of p.st.boxes) if (!knock.has(i) && pt > 0.05) { knock.set(i, 1); const [x, y] = at(i); api.burst(x, y, 4, 0.5); api.tone("hit", 0.8, 0.5); }
      if (pt >= 0.1) for (const [i, q] of p.st.made) if (shown[i] !== q) { shown[i] = q; grow.set(i, 0); api.tone("sparkle", 1.3, 0.5); const [x, y] = at(i); api.reward(max(0, r.colour(q)), 1, x, y); }
      for (const i of p.st.lawn) if (lawn[i]) { lawn[i] = 0; }
      if (pt >= clearLen(p.st)) { for (const [i, left] of p.st.boxes) { boxes[i] = left; if (!left) shown[i] = r.EMPTY; } knock.clear(); finish(p); }
      return;
    }
    if (p.k === "fall" && pt >= fallLen(p.st)) { finish(p); if (!queue.length) api.sound("deselect", 0.25); }
  }
  /** Shows the steps of a move, after the swap if there was one. */
  function show(steps: r.Step[], swap: [number, number] | null) {
    if (swap) queue.push({ k: "swap", a: swap[0], b: swap[1], back: false });
    steps.forEach((st, n) => { if (st.gone.length || st.boxes.length || st.made.length) queue.push({ k: "clear", st, n }); queue.push({ k: "fall", st }); });
    wake();
  }

  // ---- time -----------------------------------------------------------------------------------

  const busy = () => !!cur || queue.length > 0;
  function wake() { if (!frame && !dead) { last = performance.now(); frame = requestAnimationFrame(step); } }
  const moving = () => busy() || pops.length > 0 || flashes.length > 0 || grow.size > 0 || (rise >= 0 && rise < 1.2) || (hint.length > 0 && !api.look.calm) || shown.some((p) => r.kind(p) > r.PLAIN && r.kind(p) !== r.COL && r.kind(p) !== r.ROW);
  function step(now: number) {
    const dt = min(0.04, max(0, now - last) / 1000); last = now; frame = 0;
    if (api.paused) { frame = window.setTimeout(() => { frame = 0; wake(); }, 250) as unknown as number; return; }
    time += dt; run(over ? dt * 2.2 : dt);
    pops = pops.filter((q) => (q.t += dt) < 0.22); flashes = flashes.filter((f) => (f.t += dt) < 0.6);
    for (const [i, g] of grow) if (g + dt * 5 >= 1) grow.delete(i); else grow.set(i, g + dt * 5);
    if (rise >= 0) rise += dt / 1.1;
    if (!busy()) settle();
    draw();
    // Special pieces turn slowly at rest; that needs fewer frames, so it doesn't heat the phone.
    if (moving() && !frame) frame = busy() || pops.length || flashes.length || grow.size || (rise >= 0 && rise < 1.2) ? requestAnimationFrame(step) : (window.setTimeout(() => { frame = 0; wake(); }, 80) as unknown as number);
  }
  function settle() {
    shown = [...s.p]; boxes = [...s.box]; lawn = [...s.lawn];
    if (over) return;
    const want = s.need.reduce((a, n) => a + max(0, n), 0); if (want < wantedBefore) { api.sound("gem", 0.6); } wantedBefore = want;
    if (r.won(s)) {
      over = true; api.sound("surge", 0.7); const spare = s.moves, perfect = !undone && spare >= max(3, L.moves * 0.25);
      if (built >= 0 && !api.look.calm) { rise = 0; window.setTimeout(() => { if (!dead) api.say(`Restored: ${PIECES[done]}`, api.width / 2, band + 20, 4); }, 300); }
      if (spare > 0) { const [t, steps] = r.finale(L, s); s = t; api.say(spare > 1 ? `${spare} moves left: rockets!` : "1 move left: a rocket!", api.width / 2, oy + cell * 2, 0); show(steps, null); }
      const wait = () => { if (dead) return; if (busy()) { window.setTimeout(wait, 200); return; } api.end({ won: true, perfect, figures: [["Moves left", `${spare}`], ["Moves used", `${L.moves - spare}`]] }); };
      window.setTimeout(wait, 1200); keep(); return;
    }
    if (s.moves <= 0) {
      over = true; api.sound("blocked"); keep();
      const left = L.goals.map(([k]) => max(0, s.need[k])).reduce((a, n) => a + n, 0);
      window.setTimeout(() => { if (!dead) api.end({ won: false, title: "Out of moves", text: `${left} more to go.`, more: { label: "Five more moves", act: () => { over = false; s.moves += 5; keep(); tools(); wake(); } } }); }, 500);
    }
  }

  // ---- moves ----------------------------------------------------------------------------------

  const keep = () => api.save(structuredClone({ v: 1, s, log, undone }));
  function act(a: number, bb: number) {
    if (over || busy()) return;
    if (bb >= 0 && !r.legal(L, s.p, a, bb)) { queue.push({ k: "swap", a, b: bb, back: true }); api.sound("blocked", 0.6); api.buzz(8); wake(); return; }
    log = [...log, s].slice(-3); hint = [];
    const [t, steps] = r.play(L, s, a, bb); s = t; api.sound("select", 0.7); api.buzz(6); keep(); tools(); show(steps, bb >= 0 ? [a, bb] : null);
  }
  function hammer(i: number) {
    if (over || busy() || (s.p[i] < 0 && s.p[i] !== r.BOX)) return false;
    log = [...log, s].slice(-3); hint = []; const [t, steps] = r.smash(L, s, i); s = t; api.tone("boom", 1.2, 0.7); api.buzz(25); keep(); tools(); show(steps, null); return true;
  }
  function power() {
    api.power({ icon: "hammer", label: "Hammer", need: 15, armed, act: (spend) => {
      if (over) return; if (armed) { armed = false; power(); wake(); return; }
      armed = true; spendIt = spend; power(); wake();
    } });
  }
  let spendIt: (() => void) | null = null;
  function tools() {
    api.status("");
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length || over, act: () => { if (over || busy() || !log.length) return; s = log.at(-1)!; log = log.slice(0, -1); undone = true; hint = []; shown = [...s.p]; boxes = [...s.box]; lawn = [...s.lawn]; api.sound("undo"); keep(); tools(); wake(); } },
      { icon: "shuffle", label: "Shuffle", act: () => { if (over || busy()) return; log = [...log, s].slice(-3); const t = r.clone(s), st = r.reshuffle(L, t); s = t; undone = true; api.sound("shuffle"); keep(); show([st], null); } },
      { icon: "hint", label: "Hint", act: () => { if (over || busy()) return; const m = r.best(L, s); if (!m) return; hint = m; api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }

  // ---- touch ----------------------------------------------------------------------------------

  let down: { i: number; x: number; y: number; moved: boolean } | null = null;
  const cellAt = (x: number, y: number) => { const u = floor((x - ox) / cell), v = floor((y - oy) / cell); return u >= 0 && u < L.w && v >= 0 && v < L.h && L.cells[v * L.w + u] ? v * L.w + u : -1; };
  canvas.addEventListener("pointerdown", (e) => {
    const q = canvas.getBoundingClientRect(), x = e.clientX - q.x, y = e.clientY - q.y, i = cellAt(x, y); if (i < 0) return;
    if (armed) { if (hammer(i)) { armed = false; spendIt?.(); spendIt = null; power(); } return; }
    down = { i, x, y, moved: false };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!down || down.moved) return; const q = canvas.getBoundingClientRect(), dx = e.clientX - q.x - down.x, dy = e.clientY - q.y - down.y;
    if (hypot(dx, dy) < cell * 0.35) return; down.moved = true;
    const u = down.i % L.w, v = floor(down.i / L.w), [tx, ty] = Math.abs(dx) > Math.abs(dy) ? [u + Math.sign(dx), v] : [u, v + Math.sign(dy)];
    if (tx >= 0 && tx < L.w && ty >= 0 && ty < L.h) act(down.i, ty * L.w + tx);
  });
  const up = () => { if (down && !down.moved && r.kind(s.p[down.i]) > r.PLAIN) act(down.i, -1); down = null; };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", () => (down = null));

  layout(); tools(); power();
  // New boards drop in from the top.
  if (isNew && !api.look.calm) { const st: r.Step = { gone: [], made: [], boxes: [], lawn: [], fx: [], fall: s.p.flatMap((p, i) => (p >= 0 ? [[i, i % L.w, floor(i / L.w) - L.h - 1] as [number, number, number]] : [])), after: [...s.p] }; queue.push({ k: "fall", st }); }
  wake();

  return {
    destroy() { dead = true; cancelAnimationFrame(frame); clearTimeout(frame); canvas.remove(); },
    resize: layout, relook: () => { sprites.clear(); paintBack(); wake(); },
    demo(): Gesture | null {
      if (over || busy()) return null;
      const m = r.best(L, s); if (!m) return null; const [ax, ay] = at(m[0]), [bx, by] = at(m[1]);
      return [[ax, ay], [(ax + bx) / 2, (ay + by) / 2], [bx, by]];
    },
  };
}

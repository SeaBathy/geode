// Four in a Line. The engine is in engine.ts; this is the board, the falling discs and the turns.
import { frameNow } from "../../arcade/clock";
import { runKey, runOf } from "../../arcade/arcade";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { FourScene, type Disc3 } from "./scene";
import { choose, COLS, line, ROWS, type Skill, think } from "./engine";

type C = CanvasRenderingContext2D;
const ME = 0, IT = 1, GEM = [2, 4];

/** A round cut disc. Red has a star in the middle, yellow a ring, so they differ by more than colour. */
function drawDisc(c: C, who: number, r: number, strong: boolean) {
  const q = ramps[GEM[who]], n = who === ME ? 10 : 12, at = (i: number, k: number): [number, number] => [Math.sin((2 * Math.PI * i) / n) * k, -Math.cos((2 * Math.PI * i) / n) * k];
  c.save(); c.scale(r, r);
  c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fillStyle = q[1]; c.fill(); c.clip();
  for (let i = 0; i < n; i++) {
    // Light from the upper left.
    const [x, y] = at(i + 0.5, 1), v = (-x * 0.55 - y * 0.83) * 0.5 + 0.5, col = v > 0.5 ? mix(q[1], q[2], (v - 0.5) * 2) : mix(q[0], q[1], 0.35 + v * 1.3);
    c.beginPath(); for (const p of [at(i, 1.1), at(i + 1, 1.1), at(i + 1, 0.7), at(i, 0.7)]) c.lineTo(p[0], p[1]); c.closePath(); c.fillStyle = c.strokeStyle = i % 2 ? col : mix(col, q[2], 0.2); c.lineWidth = 0.02; c.fill(); c.stroke();
  }
  c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(...at(i, 0.7)); c.closePath(); c.fillStyle = mix(q[1], q[who === ME ? 0 : 2], who === ME ? 0.12 : 0.2); c.fill(); c.strokeStyle = q[2]; c.lineWidth = 0.035; c.stroke();
  const ink = strong ? (who === ME ? "#FFFFFF" : "#2A1600") : who === ME ? q[2] : q[0];
  if (who === ME) { c.beginPath(); for (let i = 0; i < 10; i++) c.lineTo(...at(i, i % 2 ? 0.2 : 0.47)); c.closePath(); c.fillStyle = ink; c.fill(); }
  else { c.beginPath(); c.arc(0, 0, 0.34, 0, 7); c.strokeStyle = ink; c.globalAlpha = strong ? 1 : 0.75; c.lineWidth = 0.15; c.stroke(); c.globalAlpha = 1; }
  c.restore();
}

interface Saved { moves: number[]; first: number }
const valid = (s: any): s is Saved => !!s && (s.first === ME || s.first === IT) && Array.isArray(s.moves) && s.moves.length <= 42 && s.moves.every((m: unknown, i: number) => Number.isInteger(m) && (m as number) >= 0 && (m as number) < COLS && s.moves.slice(0, i).filter((k: unknown) => k === m).length < ROWS && !line(s.moves.slice(0, i)).length);

export function start(api: Api): Handle {
  /** Two people on one phone: no computer, no gems. */
  const friend = api.variant === "friend";
  const skill = (["easy", "medium", "hard"].includes(api.variant) ? api.variant : "easy") as Skill;
  // Rounds played so far decide who starts: the player, then the computer, and so on.
  let s: Saved = valid(api.saved) ? api.saved : { moves: [], first: runOf(runKey("four", api.variant)).plays % 2 ? IT : ME };
  /** How many of the moves are on screen. The rules may be ahead while discs fall. */
  let shown = s.moves.length, fall: { col: number; row: number; who: number; y: number; v: number; hits: number } | null = null, pause = 0;
  let aim = -1, aiming = false, slideX = 3, hint = -1, over = false, won: number[] = [], glow = 0, frame = 0, timer = 0, ask = 0, asked = 0, shut = 0, tools = "";
  const who = (i: number) => (i + s.first) % 2, height = (c: number, upTo = s.moves.length) => s.moves.slice(0, upTo).filter((m) => m === c).length;
  const ended = () => s.moves.length === 42 || line(s.moves).length > 0, mine = () => !over && !ended() && (friend || who(s.moves.length) === ME), ready = () => mine() && shown === s.moves.length && !fall;

  let worker: Worker | null = null;
  try {
    worker = new Worker(new URL("./think.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: number; col: number }>) => answer(e.data.id, e.data.col);
    worker.onerror = () => { worker = null; if (asked) { const id = asked; answer(id, choose(s.moves, skill)); } };
  } catch { /* no workers here: think on the main thread */ }
  function consult() {
    if (friend || over || ended() || who(s.moves.length) === ME) return;
    asked = ++ask;
    if (worker) worker.postMessage({ id: asked, moves: s.moves, skill });
    else { const id = asked; shut = window.setTimeout(() => answer(id, choose(s.moves, skill)), 30); }
  }
  function answer(id: number, col: number) { if (id !== asked) return; asked = 0; play(col); }

  function play(col: number) {
    s = { ...s, moves: [...s.moves, col] }; hint = -1;
    api.save(s); bar(); consult(); wake();
  }
  function undo() {
    if (timer || !s.moves.some((_, i) => friend || who(i) === ME)) return;
    const m = [...s.moves];
    while (!friend && who(m.length - 1) !== ME) m.pop();
    m.pop();
    s = { ...s, moves: m }; shown = m.length; fall = null; pause = 0; over = false; won = []; glow = 0; hint = -1; asked = 0;
    api.sound("undo"); api.save(s); bar(); wake();
  }
  function bar() {
    const turn = over || ended() ? "" : friend ? (who(s.moves.length) === ME ? "Red to play" : "Gold to play") : ready() ? "Your turn" : "", can = !over && s.moves.some((_, i) => friend || who(i) === ME), key = `${turn}${can}${over}`;
    api.status(turn);
    if (key === tools) return;
    tools = key;
    api.tools([
      { icon: "undo", label: "Undo", off: !can, act: () => { if (!over) undo(); } },
      { icon: "hint", label: "Hint", off: over, act: () => { if (!ready()) return; hint = strong(); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  let known = { key: "", col: 3 };
  function strong() { const key = s.moves.join(""); if (known.key !== key || !key) known = { key, col: s.moves.length ? think(s.moves, 160).best : 3 }; return known.col; }

  // ---- drawing ------------------------------------------------------------------------------

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);
  let u = 50, ox = 0, oy = 0, dpr = 1, art: HTMLCanvasElement[] = [], slab: HTMLCanvasElement | null = null;
  const pad = 0.14;
  // The frame and discs in real 3D, where the phone can draw them.
  const sc = FourScene.make(api.host, canvas, COLS, ROWS, pad, "#5F8494"); let built = "#5F8494";
  /** Middle of a cell in pixels; row 0 is the lowest, row 6 the space above the board. */
  const mid = (col: number, row: number): [number, number] => [ox + (col + 0.5) * u, oy + (ROWS - row + 0.5) * u];
  function layout() {
    const w = api.width, h = api.height;
    dpr = Math.min(devicePixelRatio || 1, 3); canvas.width = w * dpr; canvas.height = h * dpr;
    u = Math.min((w - 2) / (COLS + pad * 2), (h - 4) / (ROWS + 1 + pad * 2), 88); ox = (w - COLS * u) / 2; oy = (h - (ROWS + 1) * u) / 2 - pad * u * 0.5;
    paint(); wake();
  }
  function paint() {
    const S = api.look.scheme, make = (w: number, h: number) => { const e = document.createElement("canvas"); e.width = Math.ceil(w * dpr); e.height = Math.ceil(h * dpr); const x = e.getContext("2d")!; x.scale(dpr, dpr); return [e, x] as const; };
    art = [ME, IT].map((k) => { const [e, x] = make(u, u); x.translate(u / 2, u / 2); drawDisc(x, k, u * 0.435, api.look.colourblind); return e; });
    const W = (COLS + pad * 2) * u, H = (ROWS + pad * 2) * u, [e, x] = make(W, H), face = S.light ? "#5F8494" : mix(S.line, "#6E93AB", 0.45);
    // A slab of stone with round windows.
    x.fillStyle = mix(face, "#000000", 0.35); x.beginPath(); x.roundRect(0, 0, W, H, u * 0.26); x.fill();
    x.fillStyle = face; x.beginPath(); x.roundRect(0, 0, W, H - u * 0.09, u * 0.26); x.fill();
    x.strokeStyle = mix(face, "#FFFFFF", 0.4); x.lineWidth = 2; x.beginPath(); x.roundRect(1, 1, W - 2, H - u * 0.09 - 2, u * 0.25); x.stroke();
    for (let col = 0; col < COLS; col++) for (let r = 0; r < ROWS; r++) {
      const cx = (pad + col + 0.5) * u, cy = (pad + r + 0.5) * u;
      x.fillStyle = mix(face, "#000000", 0.32); x.beginPath(); x.arc(cx, cy - u * 0.015, u * 0.445, 0, 7); x.fill(); x.fillStyle = mix(face, "#FFFFFF", 0.25); x.beginPath(); x.arc(cx, cy + u * 0.02, u * 0.43, 0, 7); x.fill();
      x.globalCompositeOperation = "destination-out"; x.beginPath(); x.arc(cx, cy, u * 0.415, 0, 7); x.fill(); x.globalCompositeOperation = "source-over";
    }
    slab = e;
    if (sc) { if (face !== built) { built = face; sc.build(face); } sc.setFaces(`${u} ${dpr} ${api.look.colourblind}`, art, [ramps[GEM[ME]][1], ramps[GEM[IT]][1]]); }
  }
  const disc = (k: number, x: number, y: number) => c.drawImage(art[k], x - u / 2, y - u / 2, u, u);
  function draw() {
    const S = api.look.scheme, W = (COLS + pad * 2) * u, H = (ROWS + pad * 2) * u, bx = ox - pad * u, by = oy + u - pad * u * 0.2;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    const shift = by + pad * u - (oy + u);
    c.save(); c.translate(0, shift);
    if (!sc) { c.fillStyle = S.light ? mix(S.shade, S.line, 0.35) : mix(S.shade, "#000000", 0.25); c.beginPath(); c.roundRect(bx + 4, by - shift + 4, W - 8, H - 8 - u * 0.09, u * 0.24); c.fill(); }
    const lit = hint >= 0 ? hint : aiming ? aim : -1;
    if (lit >= 0 && ready()) {
      const row = height(lit);
      c.fillStyle = S.light ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.16)"; c.fillRect(ox + lit * u, oy + u, u, ROWS * u);
      if (row < ROWS && !sc) { c.globalAlpha = hint >= 0 ? 0.75 : 0.4; disc(ME, ...mid(lit, row)); c.globalAlpha = 1; }
    }
    if (sc) {
      const list: Disc3[] = [], h3 = Array<number>(COLS).fill(0);
      for (let i = 0; i < shown; i++) { const col = s.moves[i]; list.push({ k: who(i), x: col + 0.5, y: ROWS - h3[col]++ + 0.5 }); }
      if (fall) list.push({ k: fall.who, x: fall.col + 0.5, y: fall.y + 0.5 });
      if (lit >= 0 && ready() && height(lit) < ROWS) list.push({ k: ME, x: lit + 0.5, y: ROWS - height(lit) + 0.5, ghost: true });
      if (ready()) list.push({ k: ME, x: slideX + 0.5, y: 0.5 - shift * 0.5 / u, front: true });
      sc.draw({ scale: u, left: ox, top: oy + shift }, api.width, api.height, list);
    } else {
    const h = Array<number>(COLS).fill(0);
    for (let i = 0; i < shown; i++) { const col = s.moves[i], [x, y] = mid(col, h[col]++); disc(who(i), x, y); }
    if (fall) disc(fall.who, ox + (fall.col + 0.5) * u, oy + (fall.y + 0.5) * u);
    c.drawImage(slab!, bx, by - shift, W, H);
    if (ready()) disc(ME, ox + (slideX + 0.5) * u, oy + 0.5 * u - shift * 0.5);
    }
    if (won.length) {
      const pulse = api.look.calm ? 1 : 0.75 + 0.25 * Math.sin(glow * 9), cells = won.map((q) => mid(Math.floor(q / 7), q % 7)), done = Math.min(1, glow / 0.35);
      // Everything but the winning line steps back.
      c.globalAlpha = 0.5 * done; c.fillStyle = S.shade; const hole = new Path2D(); hole.roundRect(bx, by - shift, W, H, u * 0.26); cells.forEach(([x, y]) => { hole.moveTo(x + u * 0.43, y); hole.arc(x, y, u * 0.43, 0, 7); }); c.fill(hole, "evenodd"); c.globalAlpha = 1;
      c.strokeStyle = "#FFFFFF"; c.globalAlpha = done * pulse; c.lineWidth = u * 0.075; cells.forEach(([x, y]) => { c.beginPath(); c.arc(x, y, u * 0.43, 0, 7); c.stroke(); }); c.globalAlpha = 1;
    }
    c.restore();
  }

  let last = 0;
  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = Math.min(0.04, Math.max(0, now - last) / 1000); last = now; frame = 0;
    if (pause > 0) pause -= dt;
    if (!fall && shown < s.moves.length && pause <= 0) { const col = s.moves[shown]; fall = { col, row: height(col, shown), who: who(shown), y: 0, v: 2, hits: 0 }; }
    if (fall) {
      const floor = ROWS - fall.row; fall.v += dt * 62; fall.y += fall.v * dt;
      if (fall.y >= floor) {
        fall.y = floor; fall.hits++;
        if (fall.hits === 1) { api.sound("deselect", 0.9); api.buzz(fall.who === ME ? 10 : 6); }
        fall.v *= -0.3;
        if (Math.abs(fall.v) < 1.6 || fall.hits > 3 || api.look.calm) { const f = fall; fall = null; shown++; pause = 0.12; landed(f.col, f.row, f.who); }
      }
    }
    const goal = aim < 0 ? slideX : aim; slideX += (goal - slideX) * Math.min(1, dt * 30); if (Math.abs(goal - slideX) < 0.01) slideX = goal;
    if (won.length && over && glow < 1.6) glow += dt;
    bar(); draw();
    if ((fall || shown < s.moves.length || slideX !== goal || (won.length && glow < 1.6)) && !frame) frame = requestAnimationFrame(step);
  }

  function landed(col: number, row: number, k: number) {
    const [x, y] = mid(col, row), sofar = s.moves.slice(0, shown);
    if (shown === s.moves.length && ended()) { finish(); return; }
    if (k !== ME || friend) return;
    // A gem for a block. Swap the last disc's owner by playing a stone elsewhere first.
    const before = sofar.slice(0, -1), other = [0, 1, 2, 3, 4, 5, 6].find((q) => q !== col && height(q, shown) < ROWS);
    if (other !== undefined && line([...before, other, col]).length) { api.burst(x, y, GEM[ME], 0.7); api.reward(GEM[ME], 1, x, y); api.chime(4); api.say("Blocked", x, y - u * 0.4, GEM[ME]); } else api.burst(x, y, GEM[ME], 0.25);
  }
  function finish() {
    if (over) return;
    over = true; won = line(s.moves); glow = 0; bar(); wake();
    const win = !friend && won.length > 0 && who(s.moves.length - 1) === ME, moves = `${s.moves.filter((_, i) => who(i) === ME).length}`;
    won.forEach((q, i) => setTimeout(() => { if (!timer) return; const [x, y] = mid(Math.floor(q / 7), q % 7); if (win) { api.burst(x, y, GEM[ME], 1.1 + i * 0.2); api.chime(5 + i * 2); api.buzz(14); api.reward(GEM[ME], skill === "hard" ? 4 : skill === "medium" ? 2 : 1, x, y); } else api.burst(x, y, GEM[IT], 0.35); }, 120 + i * 130));
    timer = window.setTimeout(() => {
      timer = 0;
      if (friend) { api.end({ won: false, title: won.length ? (who(s.moves.length - 1) === ME ? "Red wins!" : "Gold wins!") : "A draw", figures: [["Discs", `${s.moves.length}`]] }); return; }
      api.end(win ? { won: true, figures: [["Discs", moves]] } : won.length ? { won: false, title: "The computer wins", text: "Take back a move and try another way.", figures: [["Discs", moves]], undo } : { won: false, title: "A draw", text: "The board is full and nobody has four.", undo });
    }, won.length ? 1400 : 600);
  }

  // ---- touch and keys -----------------------------------------------------------------------

  const point = (e: PointerEvent) => { aim = Math.min(COLS - 1, Math.max(0, Math.floor((e.clientX - canvas.getBoundingClientRect().x - ox) / u))); wake(); };
  const drop = () => { if (!ready() || aim < 0) return; if (height(aim) >= ROWS) { api.sound("blocked"); return; } slideX = aim; api.sound("select", 0.5); play(aim); };
  const down = (e: PointerEvent) => { if (over) return; aiming = true; hint = -1; canvas.setPointerCapture(e.pointerId); point(e); };
  const move = (e: PointerEvent) => { if (aiming || (e.pointerType === "mouse" && !over)) point(e); };
  const up = (e: PointerEvent) => { if (!aiming) return; point(e); aiming = false; drop(); };
  const cancel = () => { aiming = false; wake(); };
  const key = (e: KeyboardEvent) => {
    if (over || api.host.closest("[inert]")) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { aim = Math.min(COLS - 1, Math.max(0, (aim < 0 ? 3 : aim) + (e.key === "ArrowLeft" ? -1 : 1))); hint = -1; wake(); }
    else if (e.key >= "1" && e.key <= "7") { aim = +e.key - 1; drop(); }
    else if (e.key === "ArrowDown" || (e.key === " " && !(e.target as Element).closest?.("button"))) { if (aim < 0) aim = 3; drop(); }
    else return;
    e.preventDefault();
  };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", cancel); addEventListener("keydown", key);

  layout(); bar();
  if (ended()) finish(); else consult();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(shut); timer = asked = 0; worker?.terminate(); sc?.destroy(); removeEventListener("keydown", key); canvas.remove(); },
    resize: layout, relook() { paint(); wake(); },
    demo(): Gesture | null { return ready() ? [mid(strong(), 3)] : null; },
  };
}

// Hex Stack: touch, movement and drawing. The rules finish each move at once; the screen then acts it out in order.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import * as r from "./rules";

interface Saved { s: r.State; log: r.State[] }
const { min, max, floor, hypot, abs, sin, cos, atan2, PI } = Math;
const outBack = (t: number, k = 1.7) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };
const FLIP = 0.2, GAP = 0.05, TILT = 0.8, LIFT = 0.088; // seconds per tile, seconds between tiles, how far the board leans back, tile thickness in hex widths

const pile = (a: any) => Array.isArray(a) && a.every((c) => Number.isInteger(c) && c >= 0 && c < 8);
const good = (s: any, L: r.Level): s is r.State => s && Array.isArray(s.b) && s.b.length === L.cells.length && s.b.every(pile) && Array.isArray(s.hand) && s.hand.length === 3 && s.hand.some((h: any) => h) && s.hand.every((h: any) => h === null || (pile(h) && h.length > 0)) && [s.seed, s.got, s.used].every(Number.isInteger);

export function start(api: Api): Handle {
  const { L, s: first } = r.level(api.level, api.random), ok = api.saved && good(api.saved.s, L) && Array.isArray(api.saved.log) && api.saved.log.every((x: any) => good(x, L));
  let { s, log }: Saved = ok ? api.saved : { s: first, log: [] };
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  const xs = L.cells.map((q) => q[0]), rows = max(...L.cells.map((q) => q[1])) + 1, wide = (max(...xs) - min(...xs)) / 2 + 1;
  let d = 1, w = 60, cx = 0, top = 0, slots: { x: number; y: number; w: number; h: number; by: number }[] = [], gauge = { x: 0, y: 0, w: 0 };
  let tiles: HTMLCanvasElement[] = [], frame = 0, last = 0, over = false, timer = 0, chain = 0, notes = 0;
  /** What is on screen: it follows s as the queue is acted out. */
  let view = s.b.map((a) => [...a]), shown = s.got, bulge = 0, queue: r.Act[] = [], act: (r.Act & { t: number; sent: number; landed: number }) | null = null;
  const drop = L.cells.map(() => 1), arrive = ok ? [1, 1, 1] : [0, -0.3, -0.6];
  let drag: { slot: number; id: number; x: number; y: number; grow: number; at: number } | null = null, home: { slot: number; x: number; y: number; t: number } | null = null, hint: { slot: number; at: number } | null = null;

  const tall = () => w * 1.1547 * TILT, step = () => w * 0.866 * TILT, thick = () => w * LIFT;
  const spot = (i: number): [number, number] => [cx + (L.cells[i][0] * w) / 2, top + (L.cells[i][1] + 0.5) * step()];
  const raise = () => max(44, w * 0.75); // how far a held stack floats above the finger
  const busy = () => !!act || queue.length > 0;
  const dead = () => !busy() && !over && r.dead(L, s);

  // ---- layout ---------------------------------------------------------------------------------

  function layout() {
    const W = api.width, H = api.height, side = W > H * 1.1; d = min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d;
    // In hex widths: the board, headroom for tall stacks, and the tray.
    const board = (rows - 1) * 0.866 * TILT + 1.1547 * TILT + 0.25, room = 0.75, tray = 1.75, bar = 46;
    if (side) {
      w = min((H - bar - 10) / (board + room), (W - 40) / (wide + 2.1), (H - 10) / 3 / 1.25, 96);
      const all = w * (wide + 1.9), x = (W - all) / 2; cx = x + (wide * w) / 2; top = bar + (H - bar - w * (board + room)) / 2 + w * (room + 0.12);
      const sh = min(H / 3, w * 1.7); slots = [0, 1, 2].map((i) => ({ x: x + w * (wide + 0.5), y: H / 2 + (i - 1.5) * sh, w: w * 1.4, h: sh, by: H / 2 + (i - 0.5) * sh - w * 0.55 })); gauge = { x: cx, y: 22, w: min(wide * w, 300) };
    } else {
      w = min((W - 20) / max(wide, 3.6), (H - bar - 10) / (board + room + tray), 96);
      const all = bar + w * (board + room + tray), y = max(0, (H - all) / 2.4); cx = W / 2; top = y + bar + w * (room + 0.12);
      const sw = min(W / 3, w * 1.6), ty = y + bar + w * (room + board); slots = [0, 1, 2].map((i) => ({ x: cx + (i - 1.5) * sw, y: ty, w: sw, h: w * tray, by: ty + w * (tray - 0.6) })); gauge = { x: cx, y: y + 24, w: min(W - 40, 340) };
    }
    look();
  }
  const hex = (b: CanvasRenderingContext2D, x: number, y: number, k = 1) => { const a = (w / 2) * k, h = (w * 0.57735 * TILT) * k; b.beginPath(); b.moveTo(x, y - h); b.lineTo(x + a, y - h / 2); b.lineTo(x + a, y + h / 2); b.lineTo(x, y + h); b.lineTo(x - a, y + h / 2); b.lineTo(x - a, y - h / 2); b.closePath(); };
  function look() {
    tiles = ramps.map((q) => {
      const e = document.createElement("canvas"), z = thick(); e.width = Math.ceil((w + 4) * d); e.height = Math.ceil((tall() + z + 4) * d);
      const b = e.getContext("2d")!; b.scale(d, d); const x = w / 2 + 2, y = tall() / 2 + 2, k = 0.95, a = (w / 2) * k, h = w * 0.57735 * TILT * k;
      b.lineJoin = "round";
      b.beginPath(); b.moveTo(x - a, y - h / 2); b.lineTo(x - a, y + h / 2 + z); b.lineTo(x, y + h + z); b.lineTo(x + a, y + h / 2 + z); b.lineTo(x + a, y - h / 2); b.closePath(); b.fillStyle = mix(q[0], q[1], 0.5); b.fill();
      b.beginPath(); b.moveTo(x, y + h); b.lineTo(x, y + h + z); b.lineTo(x + a, y + h / 2 + z); b.lineTo(x + a, y + h / 2); b.closePath(); b.fillStyle = mix(q[0], q[1], 0.25); b.fill();
      hex(b, x, y, k); b.fillStyle = mix(q[1], q[2], 0.55); b.fill(); hex(b, x, y + 0.5, k * 0.88); b.fillStyle = mix(q[1], q[2], 0.12); b.fill();
      return e;
    });
    wake();
  }

  // ---- drawing --------------------------------------------------------------------------------

  const tile = (g: number, x: number, y: number) => c.drawImage(tiles[g], x - w / 2 - 2, y - tall() / 2 - 2 - thick(), w + 4, tall() + thick() + 4);
  function drawStack(a: number[], x: number, y: number, count: boolean) {
    const z = thick(); a.forEach((g, i) => tile(g, x, y - i * z));
    if (!a.length) return;
    const n = r.topRun(a), g = a[a.length - 1], ty = y - a.length * z, marks = api.look.colourblind;
    if (marks) {
      // Each band carries its gem on the front edge, and the top face shows the top one.
      for (let i = 0; i < a.length; ) { let k = 1; while (a[i + k] === a[i]) k++; if (i + k < a.length) drawGem(c, a[i], x, y - (i + k / 2) * z + tall() * 0.44, max(5, min(8, (k * z) / 2 + 1))); i += k; }
      drawGem(c, g, x - (count ? w * 0.18 : 0), ty, w * 0.16);
    }
    if (count) { c.textAlign = "center"; c.textBaseline = "middle"; c.font = `700 ${max(20, w * 0.3)}px Figtree`; c.lineWidth = 4; c.lineJoin = "round"; c.strokeStyle = ramps[g][0]; const tx = x + (marks ? w * 0.17 : 0); c.strokeText(`${n}`, tx, ty + 1); c.fillStyle = "#fff"; c.fillText(`${n}`, tx, ty + 1); }
  }
  const rest = (i: number): [number, number] => [slots[i].x + slots[i].w / 2, slots[i].by];

  function draw() {
    const S = api.look.scheme, z = thick();
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, api.width, api.height);
    // Progress towards the goal.
    const g = gauge, full = min(1, shown / L.goal), gh = 30 + bulge * 4;
    c.fillStyle = S.light ? "rgba(0,0,0,.12)" : mix(S.shade, S.bottom, 0.3); c.beginPath(); c.roundRect(g.x - g.w / 2, g.y - gh / 2, g.w, gh, gh / 2); c.fill();
    if (full > 0) { c.save(); c.clip(); c.fillStyle = S.accent; c.fillRect(g.x - g.w / 2, g.y - gh / 2, g.w * full, gh); c.restore(); }
    const text = `${min(shown, L.goal)} / ${L.goal}`; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 20px Figtree";
    c.fillStyle = S.text; c.fillText(text, g.x, g.y + 1);
    if (full > 0) { c.save(); c.beginPath(); c.rect(g.x - g.w / 2, g.y - gh / 2, g.w * full, gh); c.clip(); c.fillStyle = S.onAccent; c.fillText(text, g.x, g.y + 1); c.restore(); }

    L.cells.forEach((_, i) => { const [x, y] = spot(i); hex(c, x, y + 5, 1.08); c.fillStyle = S.light ? "#98A39B" : mix(S.shade, S.panel, 0.2); c.fill(); });
    L.cells.forEach((_, i) => {
      const [x, y] = spot(i), on = drag?.at === i || hint?.at === i;
      hex(c, x, y, 0.96); c.fillStyle = on ? mix(S.panel, S.accent, 0.35) : S.light ? "#E4E7E0" : S.panel; c.fill(); c.strokeStyle = on ? S.accent : S.line; c.lineWidth = on ? 3.5 : 1.5; c.stroke();
    });
    const pick = dead(), mid = new Set(act?.k === "move" ? [act.from, act.to] : []);
    // Back rows first, so near stacks stand in front of far ones.
    L.cells.forEach((_, i) => {
      const [x, y] = spot(i), a = view[i]; if (!a.length) return;
      const q = drop[i] < 1 ? (1 - outBack(drop[i], 1.2)) * w * 0.35 : 0;
      drawStack(a, x, y - q, !mid.has(i));
      if (pick) { hex(c, x, y - a.length * z, 0.95); c.strokeStyle = S.accent; c.lineWidth = 3; c.stroke(); }
    });
    if (act?.k === "move") {
      const [ax, ay] = spot(act.from), [bx, by] = spot(act.to), turn = atan2(by - ay, bx - ax), sh = view[act.from].length, th = view[act.to].length;
      for (let k = act.sent - 1; k >= act.landed; k--) {
        const q = min(1, (act.t - k * GAP) / FLIP), e = q * q * (3 - 2 * q), sy = ay - (sh + (act.sent - 1 - k)) * z, ty = by - (th + k - act.landed) * z, x = ax + (bx - ax) * e, y = sy + (ty - sy) * e - sin(q * PI) * w * 0.55, f = max(0.08, abs(cos(q * PI)));
        c.save(); c.translate(x, y - z); c.rotate(turn); c.scale(f, 1); c.rotate(-turn); tile(act.c, 0, z); c.restore();
      }
    }
    s.hand.forEach((h, i) => {
      if (!h || drag?.slot === i || home?.slot === i || arrive[i] <= 0) return;
      const [x, y] = rest(i), k = arrive[i] < 1 ? 1 - outBack(arrive[i], 1) : 0;
      if (hint?.slot === i) { hex(c, x, y, 1.12); c.strokeStyle = S.accent; c.lineWidth = 3.5; c.stroke(); }
      c.globalAlpha = min(1, arrive[i] * 2); drawStack(h, x, y + k * w * 0.8, false); c.globalAlpha = 1;
    });
    if (home && s.hand[home.slot]) { const e = 1 - (1 - min(1, home.t)) ** 3, [x, y] = rest(home.slot); drawStack(s.hand[home.slot]!, home.x + (x - home.x) * e, home.y + (y - home.y) * e, false); }
    if (drag) {
      const e = 1 - (1 - drag.grow) ** 3, [hx, hy] = rest(drag.slot), x = hx + (drag.x - hx) * e, y = hy + (drag.y - raise() - hy) * e;
      c.globalAlpha = 0.25; hex(c, x, y + 12, 0.95); c.fillStyle = "#000"; c.fill(); c.globalAlpha = 1; drawStack(s.hand[drag.slot]!, x, y, false);
    }
  }

  // ---- time -----------------------------------------------------------------------------------

  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(tick); } }
  function tick(now: number) {
    const real = min(0.04, max(0, now - last) / 1000), calm = api.look.calm, dt = calm ? real * 3 : real; last = now; frame = 0;
    let go = false;
    drop.forEach((x, i) => { if (x < 1) { drop[i] = min(1, x + dt / 0.18); go = true; } });
    arrive.forEach((x, i) => { if (x < 1) { arrive[i] = min(1, x + dt / 0.25); go = true; } });
    if (bulge > 0) { bulge = max(0, bulge - real * 4); go = true; }
    if (drag && drag.grow < 1) { drag.grow = min(1, drag.grow + real / 0.09); go = true; }
    if (home) { go = true; if ((home.t += dt / 0.2) >= 1) home = null; }
    if (!act && queue.length) { act = { ...queue.shift()!, t: 0, sent: 0, landed: 0 }; if (act.k === "move") { chain++; notes = 0; } else begin(act); }
    if (act) {
      // Long chains pick up speed, so nobody waits for one.
      act.t += dt * min(2, 1 + chain * 0.07);
      if (act.k === "move") {
        while (act.sent < act.n && act.t >= act.sent * GAP) { view[act.from].pop(); act.sent++; }
        while (act.landed < act.sent && act.t >= act.landed * GAP + FLIP) { view[act.to].push(act.c); act.landed++; api.sound("select", 0.35); if (act.landed === 1) { api.chime(min(12, chain)); api.buzz(6); } }
        if (act.landed === act.n) { drop[act.to] = 0.6; act = null; }
      } else {
        while (act.sent < act.n && act.t >= 0.14 + act.sent * 0.035) { const [x, y] = spot(act.at); api.burst(x, y - view[act.at].length * thick(), act.c, act.sent % 3 ? 0.22 : 0.6); view[act.at].pop(); act.sent++; shown++; bulge = 1; if (act.sent % 2) api.chime(min(12, 2 + ++notes)); }
        if (act.sent === act.n) { const [x, y] = spot(act.at); api.burst(x, y, act.c, 1.6); sfx.made(); jc.ring(x, y, 70); jc.stars(x, y, 40, 8); act = null; }
      }
      if (!busy()) settled();
      go = true;
    }
    draw();
    if (go) wake();
  }
  function begin(a: Extract<r.Act, { k: "clear" }>) {
    const [x, y] = spot(a.at); notes = 0; api.buzz(18); api.reward(a.c, a.n > 14 ? 4 : 3, x, y);
    clears++; api.say(clears > 1 ? `×${clears}` : a.n > 13 ? `${a.n} at once` : `${a.n}`, x, y - w * 0.8, a.c);
  }
  let clears = 0;
  function settled() {
    chain = 0; clears = 0; shown = s.got; bar();
    if (r.won(L, s) && !over) { over = true; api.sound("surge", 0.7); view.forEach((a, i) => { if (a.length) { const [x, y] = spot(i); api.burst(x, y - a.length * thick(), a[a.length - 1], 0.8); } }); view = view.map(() => []); timer = window.setTimeout(() => api.end({ won: true, figures: [["Stacks placed", `${s.used}`]] }), 650); wake(); }
    else if (r.dead(L, s) && api.chances) { api.sound("hint", 0.7); wake(); }
    else if (r.dead(L, s) && !over) { over = true; sfx.lose(); timer = window.setTimeout(() => api.end({ won: false, title: "The board is full", text: "So close. Have another go.", more: { label: "Clear the worst stack", act: () => { over = false; const i = r.worst(s), g = view[i].at(-1)!, [a, b] = spot(i); log = [...log, s].slice(-120); s = r.remove(s, i); view[i] = []; api.burst(a, b, g, 1.4); api.sound("deal"); api.save({ s, log }); bar(); wake(); } } }), 900); wake(); }
  }

  // ---- play -----------------------------------------------------------------------------------

  function bar() {
    api.notice(dead() ? api.chances ? `The board is full. Tap a stack to take it away (${api.chances} left).` : "" : hammer ? "Tap a stack to break it. Its tiles count." : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length, act: () => { if (over || drag || !log.length) return; s = log.at(-1)!; log = log.slice(0, -1); queue = []; act = null; chain = clears = 0; view = s.b.map((a) => [...a]); shown = s.got; hint = null; home = null; arrive.fill(1); api.sound("undo"); api.save({ s, log }); bar(); wake(); } },
      { icon: "hint", label: "Hint", act: () => { if (over || busy() || dead()) return; hint = r.best(L, s); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  /** Hammer: breaks a whole stack, and its tiles count. */
  let hammer: (() => void) | null = null;
  function power() { bar(); api.power({ icon: "hammer", label: "Hammer", need: 12, armed: !!hammer, act: (spend) => { if (over || drag || busy() || dead()) return; hammer = hammer ? null : spend; power(); } }); }
  function strike(x: number, y: number) {
    for (let i = L.cells.length - 1; i >= 0; i--) {
      const [a, b] = spot(i), h = view[i].length * thick();
      if (!view[i].length || abs(x - a) > w / 2 || y > b + tall() * 0.45 || y < b - h - tall() * 0.45) continue;
      log = [...log, s].slice(-120); const all = view[i];
      [...new Set(all)].forEach((g, k) => api.burst(a, b - (h * (k + 1)) / 4, g, 1.3));
      s = { ...r.remove(s, i), got: s.got + all.length }; view[i] = []; bulge = 1; hint = null; api.say(`+${all.length}`, a, b - h - 10, all.at(-1)!);
      hammer!(); hammer = null; power(); api.save({ s, log }); settled(); wake(); return;
    }
    hammer = null; power();
  }
  function place(slot: number, at: number) {
    const q = r.place(L, s, slot, at); log = [...log, s].slice(-120);
    view[at] = [...s.hand[slot]!]; drop[at] = 0; s = q.s; queue.push(...q.acts); hint = null;
    if (log.at(-1)!.hand.filter(Boolean).length === 1) { arrive[0] = -0.4; arrive[1] = -0.7; arrive[2] = -1; }
    api.sound("deselect", 0.9); api.buzz(8); api.save({ s, log }); bar(); if (!busy()) settled(); wake();
  }
  const where = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  /** The nearest free cell under the held stack. */
  function under(x: number, y: number) {
    let at = -1, near = w * 0.72;
    L.cells.forEach((_, i) => { if (view[i].length || s.b[i].length) return; const [a, b] = spot(i), e = hypot(a - x, (b - y) / TILT); if (e < near) { near = e; at = i; } });
    return at;
  }
  function down(e: PointerEvent) {
    if (over || drag) return;
    const [x, y] = where(e);
    if (dead()) {
      // Front stacks first: they hide the ones behind.
      for (let i = L.cells.length - 1; i >= 0; i--) { const [a, b] = spot(i), h = view[i].length * thick(); if (abs(x - a) > w / 2 || y > b + tall() * 0.45 || y < b - h - tall() * 0.45) continue; if (!api.chance()) return; log = [...log, s].slice(-120); const g = view[i].at(-1)!; s = r.remove(s, i); view[i] = []; api.burst(a, b - h / 2, g, 1.2); api.sound("deal"); api.buzz(12); api.save({ s, log }); bar(); wake(); return; }
      return;
    }
    if (hammer) { if (!busy()) strike(x, y); return; }
    const i = slots.findIndex((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h + 12);
    if (i < 0 || !s.hand[i]) return;
    canvas.setPointerCapture(e.pointerId); home = null; hint = null; arrive[i] = 1; drag = { slot: i, id: e.pointerId, x, y, grow: 0, at: -1 }; api.sound("select", 0.6); api.buzz(5); wake();
  }
  function move(e: PointerEvent) { if (drag?.id !== e.pointerId) return; [drag.x, drag.y] = where(e); const at = under(drag.x, drag.y - raise()); if (at !== drag.at && at >= 0) api.buzz(3); drag.at = at; wake(); }
  function up(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return;
    const g = drag; [g.x, g.y] = where(e); const at = e.type === "pointerup" ? under(g.x, g.y - raise()) : -1; drag = null;
    if (at >= 0) place(g.slot, at); else home = { slot: g.slot, x: g.x, y: g.y - raise(), t: 0 };
    wake();
  }
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

  layout(); power(); if (r.won(L, s) || (r.dead(L, s) && !api.chances)) settled();

  return {
    destroy() { cancelAnimationFrame(frame); frame = -1; clearTimeout(timer); jc.destroy(); canvas.remove(); },
    resize: layout, relook: look,
    demo(): Gesture | null {
      if (over || busy() || drag || home || arrive.some((x) => x < 1)) return null;
      if (dead()) { const [x, y] = spot(r.worst(s)); return [[x, y + tall() * 0.3]]; }
      const b = r.best(L, s);
      if (!b) return null;
      const t = slots[b.slot], [x, y] = spot(b.at);
      return [[t.x + t.w / 2, t.by - 4], [floor(x), floor(y + raise())]];
    },
  };
}

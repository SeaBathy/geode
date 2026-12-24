// Car Jam: drawing and touch. Solver and generator are in rules.ts, the first 240 levels in data.ts.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, RUBY } from "../../art";
import { drawCar } from "./art";
import { parks } from "./data";
import { advise, EXIT_ROW, explore, make, N, OUT, type Park, reach, unpack } from "./rules";

export function start(api: Api): Handle {
  const r = api.random, read = (s: string): Park => ({ ...unpack(s.slice(1)), best: parseInt(s[0], 36) });
  const park = api.daily ? read(parks[15 + Math.floor(r() * 60)]) : api.level <= parks.length ? read(parks[api.level - 1]) : make(api.level, parks.slice(90).map((s) => s.slice(1)), r);
  const { cars, best } = park, n = cars.length, map = explore(cars, [...park.at], 60000)!;
  // Colours: the marked car is the only red one; the rest take turns, starting anywhere.
  const paint = [0, 4, 1, 3, 7, 6], first = Math.floor(r() * 6), gems = cars.map((_, i) => (i ? paint[(first + i) % 6] : RUBY)), faces = cars.map((_, i) => (i && r() < 0.5 ? -1 : 1));

  const fits = (v: unknown): v is number[] => Array.isArray(v) && v.length === n && v.every((p) => Number.isInteger(p)) && map.left(v as number[]) !== undefined;
  const list = (s: unknown) => (typeof s === "string" ? [...s].map(Number) : []), kept = api.saved, ok = kept && fits(list(kept.at));
  let at: number[] = ok ? list(kept.at) : [...park.at], moves: number = ok && Number.isInteger(kept.moves) ? Math.max(0, kept.moves) : 0, lastCar: number = ok && Number.isInteger(kept.last) ? kept.last : -1;
  let history: number[][] = ok && Array.isArray(kept.history) ? kept.history.map(list).filter(fits) : [];
  let show = [...at], drag: { i: number; id: number; from: number; px: number; lo: number; hi: number; hit: boolean; x: number } | null = null;
  let hints: number = ok && Number.isInteger(kept.hints) ? Math.max(0, kept.hints) : 0;
  let frame = 0, last = 0, over = false, away = -1, timer = 0, glow = 0, inWay = blockers();

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let u = 50, ox = 0, oy = 0;
  function layout() {
    const W = api.width, H = api.height, d = Math.min(devicePixelRatio || 1, 3);
    canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    u = Math.min(W / 7.05, H / 6.6, 96); ox = (W - 6 * u) / 2 - Math.min(0.2 * u, (W - 6.6 * u) / 2); oy = (H - 6 * u) / 2;
    wake();
  }
  function blockers() { return cars.filter((o, i) => i && o.down && o.lane > at[0] + 1 && at[i] <= EXIT_ROW && at[i] + o.long > EXIT_ROW).length; }
  const middle = (i: number, p: number): [number, number] => { const o = cars[i], a = (p + o.long / 2) * u, b = (o.lane + 0.5) * u; return o.down ? [ox + b, oy + a] : [ox + a, oy + b]; };

  function ground() {
    const S = api.look.scheme, W = api.width, k = 0.16 * u, road = S.light ? "#8F978F" : mix(S.shade, S.panel, 0.45), kerb = S.light ? "#F4F5F0" : S.line, mark = "rgba(255,255,255,.3)";
    const x1 = ox + 6 * u, ey = oy + EXIT_ROW * u;
    c.fillStyle = road; c.beginPath(); c.roundRect(ox - k, oy - k, 6 * u + 2 * k, 6 * u + 2 * k, u * 0.22); c.fill();
    c.fillRect(x1, ey + 0.02 * u, W - x1, 0.96 * u);
    // Parking bays, just their corners.
    c.strokeStyle = mark; c.lineWidth = Math.max(1, u * 0.028); c.lineCap = "round"; c.beginPath();
    for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) { const px = ox + x * u, py = oy + y * u, q = u * 0.07; c.moveTo(px - q, py); c.lineTo(px + q, py); c.moveTo(px, py - q); c.lineTo(px, py + q); }
    c.stroke();
    // The kerb, open at the exit.
    c.strokeStyle = kerb; c.lineWidth = k; c.lineJoin = "round"; c.lineCap = "butt"; const e = k * 0.7, R = u * 0.2, L = ox - e, T = oy - e, B = oy + 6 * u + e, X = x1 + e;
    c.beginPath(); c.moveTo(W, ey - k * 0.4); c.lineTo(X, ey - k * 0.4); c.lineTo(X, T + R); c.arcTo(X, T, X - R, T, R); c.lineTo(L + R, T); c.arcTo(L, T, L, T + R, R); c.lineTo(L, B - R); c.arcTo(L, B, L + R, B, R); c.lineTo(X - R, B); c.arcTo(X, B, X, B - R, R); c.lineTo(X, ey + u + k * 0.4); c.lineTo(W, ey + u + k * 0.4); c.stroke();
    // Arrows on the way out.
    c.strokeStyle = S.light ? "#FFFFFF" : S.accent; c.lineWidth = u * 0.085; c.lineCap = "round";
    for (let i = 0; i < 12; i++) { const x = x1 + (0.2 + i * 0.3) * u; if (x > W - 0.15 * u) break; c.globalAlpha = Math.max(0.25, 1 - i * 0.14); c.beginPath(); c.moveTo(x, ey + 0.34 * u); c.lineTo(x + 0.14 * u, ey + 0.5 * u); c.lineTo(x, ey + 0.66 * u); c.stroke(); }
    c.globalAlpha = 1;
  }

  function draw() {
    c.clearRect(0, 0, api.width, api.height); ground();
    const order = cars.map((_, i) => i).sort((a, b) => +(a === drag?.i) - +(b === drag?.i));
    for (const i of order) {
      const o = cars[i], [x, y] = middle(i, show[i]), out = !i && away >= 0 ? (1.2 * away + 9 * away * away) * u : 0;
      drawCar(c, x + out, y, o.long * u, u, (o.down ? Math.PI / 2 : 0) + (faces[i] < 0 ? Math.PI : 0), gems[i], i, i === 0, drag?.i === i ? 1 : i === 0 && glow > 0 ? glow : 0, api.look.scheme.light ? 0.22 : 0.42);
    }
  }

  function wake() { if (!frame) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; frame = 0;
    let busy = false;
    for (let i = 0; i < n; i++) if (drag?.i !== i && show[i] !== at[i]) { show[i] += (at[i] - show[i]) * (1 - Math.exp(-dt * (api.look.calm ? 40 : 17))); if (Math.abs(show[i] - at[i]) < 0.008) show[i] = at[i]; else busy = true; }
    if (glow > 0) { glow = Math.max(0, glow - dt * 2); busy = true; }
    if (away >= 0 && away < 1) { away += dt; busy = true; }
    draw();
    if ((busy) && !frame) frame = requestAnimationFrame(step);
  }

  function bar() {
    api.status(`${moves === 1 ? "1 move" : `${moves} moves`}  ·  best ${best}`);
    api.tools([
      { icon: "undo", label: "Undo", off: !history.length || over, act: () => { if (over || drag || !history.length) return; at = history.pop()!; moves = Math.max(0, moves - 1); lastCar = -1; inWay = blockers(); api.sound("undo"); done(); } },
      { icon: "hint", label: "Hint", off: over, act: () => { if (over || drag) return; const a = advise(cars, at, map); if (a) { hints++; api.sound("hint"); api.hinted(); go(a.i, a.to); } } },
    ]);
  }
  function done() { if (!over) api.save({ at: at.join(""), moves, hints, last: lastCar, history: history.map((h) => h.join("")) }); bar(); wake(); }

  function go(i: number, to: number) {
    if (to === at[i]) { wake(); return; }
    // Sliding the same car again is still the same move, and putting it back takes the move away.
    if (i !== lastCar || !history.length) { history = [...history, [...at]].slice(-200); moves++; lastCar = i; }
    at = [...at]; at[i] = to;
    if (at.every((p, j) => p === history.at(-1)![j])) { history.pop(); moves = Math.max(0, moves - 1); lastCar = -1; }
    const now = blockers(), [x, y] = middle(i, to);
    if (!i && to === OUT) { win(); return; }
    if (now < inWay) { api.burst(x, y, gems[i], 0.7); api.reward(gems[i], 1, x, y); api.chime(4 - Math.min(3, now)); glow = 1; }
    inWay = now; api.buzz(8); done();
  }
  function win() {
    if (over) return;
    done(); over = true; away = 0; drag = null; bar();
    const x = ox + 6 * u, y = oy + (EXIT_ROW + 0.5) * u, perfect = moves <= best && !hints;
    api.chime(8); api.burst(x, y, RUBY, 1.2); sfx.rocket(); jc.flash(x, y, u * 2); jc.stars(x, y, u, 10); api.reward(RUBY, 2 + Math.round(best / 4), x, y); api.buzz(20);
    timer = window.setTimeout(() => { api.chime(12); if (perfect) api.say("Perfect", api.width / 2, oy + u, 4); api.burst(api.width / 2, oy + 3 * u, 4, 1.6); timer = window.setTimeout(() => api.end({ won: true, perfect, title: perfect ? "Perfect" : undefined, text: perfect ? "Nobody could do it in fewer moves." : undefined, figures: [["Moves", `${moves}`], ["Best possible", `${best}`]] }), 420); }, 330);
  }

  const place = (e: PointerEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  const down = (e: PointerEvent) => {
    if (over || drag) return;
    const [x, y] = place(e); let i = -1, near = u * 0.35;
    cars.forEach((o, k) => { const [mx, my] = middle(k, show[k]), hx = (o.down ? 0.5 : o.long / 2) * u, hy = (o.down ? o.long / 2 : 0.5) * u, q = Math.max(Math.abs(x - mx) - hx, Math.abs(y - my) - hy); if (q < near) { near = q; i = k; } });
    if (i < 0) return;
    const [lo, hi] = reach(cars, at, i);
    drag = { i, id: e.pointerId, from: show[i], px: cars[i].down ? y : x, lo, hi, hit: false, x: show[i] };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the touch may already be over */ }
    api.sound("select"); api.buzz(5); wake();
  };
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = place(e), want = drag.from + ((cars[drag.i].down ? y : x) - drag.px) / u, held = Math.min(drag.hi, Math.max(drag.lo, want)), past = want - held;
    if (Math.abs(past) > 0.25 && !drag.hit) { drag.hit = true; api.sound("blocked", 0.4); api.buzz(8); } else if (Math.abs(past) < 0.05) drag.hit = false;
    drag.x = held; show[drag.i] = held + (api.look.calm ? 0 : Math.sign(past) * Math.min(0.05, Math.abs(past) * 0.1));
    // Once its nose is out, the marked car needs no more help.
    if (!drag.i && held > OUT - 0.12) { drag = null; go(0, OUT); }
    wake();
  };
  const up = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { i, x, lo, hi } = drag, lean = x - at[i]; drag = null;
    go(i, Math.min(hi, Math.max(lo, Math.round(x + (Math.abs(lean) > 0.3 ? Math.sign(lean) * 0.15 : 0)))));
  };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  layout(); bar();
  if (at[0] === OUT) win();

  return {
    destroy() { cancelAnimationFrame(frame); clearTimeout(timer); jc.destroy(); canvas.remove(); },
    resize() { drag = null; layout(); }, relook: wake,
    demo(): Gesture | null {
      if (over || drag || show.some((p, i) => p !== at[i])) return null;
      const a = advise(cars, at, map); return a && [middle(a.i, at[a.i]), middle(a.i, a.to)];
    },
  };
}

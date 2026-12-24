// Ball Burst: touch, movement and drawing.
import { evenly, frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { PAR, POWER } from "./data";
import * as r from "./rules";
import { SHAPES } from "./shapes";

/** Volleys always end the same way, so a shot in the air is saved as the board before it and its direction. */
interface Saved { s: r.State; shot: r.Shot | null; fast: number }
const { abs, atan2, ceil, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
const outBack = (t: number, k = 1.4) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };
const int = (x: any, a: number, b: number) => Number.isInteger(x) && x >= a && x <= b;
const cell = (c: any) => c === null || (c && int(c.k, 0, 9) && int(c.hp, 1, 1e9) && int(c.max, 0, 1e9) && int(c.g, 0, 7));
const good = (q: any, w: number, h: number, endless: boolean): q is Saved => {
  const s = q?.s, t = q?.shot;
  return s && s.w === w && s.h === h && s.endless === endless && Array.isArray(s.g) && s.g.length === w * h && s.g.every(cell) && Array.isArray(s.queue) && s.queue.every((x: any) => Array.isArray(x) && x.length === w && x.every(cell))
    && int(s.balls, 1, 5000) && s.x >= 0.5 && s.x <= w - 0.5 && [s.volleys, s.hits, s.row].every((x) => int(x, 0, 1e9)) && Number.isInteger(s.seed) && int(q.fast, 0, 2) && (t === null || (t && t.angle > 0 && t.angle < PI && typeof t.fire === "boolean" && (t.stop === undefined || int(t.stop, 0, 1e5))));
};
const SPEEDS = [1, 2, 4], BELOW = 0.75;

export function start(api: Api): Handle {
  const endless = api.variant === "endless", pick = api.daily ? { n: 25 + floor(api.random() * 100), flip: api.random() < 0.5 } : r.which(api.level, POWER.length);
  const first = endless ? r.endless(floor(api.random() * 1e9)) : r.make(SHAPES, pick.n, POWER[pick.n - 1], pick.flip), target = ceil(PAR[pick.n - 1] * 1.25) + 1;
  const ok = good(api.saved, first.w, first.h, endless), { w: W, h: H } = first;
  let s = ok ? api.saved.s as r.State : first, fast = ok ? api.saved.fast as number : 0;
  if (ok && api.saved.shot) { const v = r.run(s, api.saved.shot); s = r.advance(v.result()); }

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);
  let d = 1, u = 40, ox = 0, oy = 0, frame = 0, timer = 0, last = 0, dead = false, over = false, card = 0, finale = -1;
  const tiles = new Map<number, HTMLCanvasElement>(), timers: number[] = [];
  let v: r.Volley | null = null, acc = 0, clock = 0, hurry = 0, slide = ok ? 0 : 3, launch = s.x, shake = 0;
  let aim: { angle: number; path: [number, number][] } | null = null, hint: [number, number][] | null = null, pointer = -1, dots = 0, fuse: (() => void) | null = null;
  const flash = new Float32Array(W * H), push = Array.from({ length: W * H }, () => [0, 0, 0]);
  let rings: { x: number; y: number; t: number; g: number; text: string }[] = [], beams: { i: number; k: number; t: number }[] = [];
  let notes = 0, sounded = 0, struck = 0, bursts = 0, blasts = 0, saidAt = 0, paid = 0, shown = -1;

  const X = (x: number) => ox + x * u, Y = (y: number) => oy + y * u;
  const busy = () => !!v || slide > 0 || finale >= 0;
  const stuck = () => !busy() && !over && r.lost(s), out = () => stuck() && api.chances > 0;
  const save = (shot: r.Shot | null = null) => api.save({ s, shot, fast });

  function layout() {
    const w = api.width, h = api.height; d = min(devicePixelRatio || 1, 3); canvas.width = w * d; canvas.height = h * d;
    u = min((w - 14) / W, (h - 12) / (H + BELOW), 64); ox = (w - u * W) / 2; oy = max(6, (h - u * (H + BELOW)) / 2); tiles.clear(); wake();
  }

  // ---- drawing --------------------------------------------------------------------------------

  const shape = (b: CanvasRenderingContext2D, k: number, inset: number) => {
    const p = r.outline[k < 5 ? k : 0], mx = p.reduce((a, q) => a + q[0], 0) / p.length, my = p.reduce((a, q) => a + q[1], 0) / p.length, q = p.map(([x, y]) => [mx + (x - mx) * (1 - inset * 2), my + (y - my) * (1 - inset * 2)]), n = q.length;
    b.beginPath(); b.moveTo((q[0][0] + q[n - 1][0]) / 2, (q[0][1] + q[n - 1][1]) / 2); q.forEach(([x, y], i) => { const t = q[(i + 1) % n]; b.arcTo(x, y, (x + t[0]) / 2, (y + t[1]) / 2, 0.11); }); b.closePath();
  };
  function tile(k: number, g: number) {
    const key = k * 10 + g; let e = tiles.get(key); if (e) return e;
    const z = ceil(u * d), q = ramps[g]; e = document.createElement("canvas"); e.width = e.height = z; const b = e.getContext("2d")!; b.scale(z, z); tiles.set(key, e);
    const dark = k >= r.BOMB && k <= r.COLUMN, lo = dark ? "#15131F" : mix(q[0], q[1], 0.25), mid = dark ? "#2C2940" : q[1], hi = dark ? "#4A4568" : mix(q[1], q[2], 0.65);
    shape(b, k, 0.025); b.fillStyle = lo; b.fill(); b.save(); b.clip();
    // A cut stone: light from the top left, and a flat table in the middle for the number.
    b.fillStyle = hi; b.beginPath(); b.moveTo(0, 0); b.lineTo(1, 0); b.lineTo(0, 1); b.fill();
    b.fillStyle = mix(mid, lo, 0.35); b.beginPath(); b.moveTo(1, 0); b.lineTo(0.5, 0.5); b.lineTo(1, 1); b.fill(); b.restore();
    shape(b, k, k > 0 && k < 5 ? 0.1 : 0.115); b.fillStyle = mid; b.fill(); b.save(); b.clip(); b.fillStyle = "rgba(255,255,255,.13)"; b.beginPath(); b.moveTo(0, 0); b.lineTo(0.75, 0); b.lineTo(0, 0.75); b.fill(); b.restore();
    if (k === r.BOMB) { b.strokeStyle = ramps[4][1]; b.lineWidth = 0.055; b.setLineDash([0.12, 0.085]); b.beginPath(); b.arc(0.5, 0.5, 0.385, 0, 7); b.stroke(); }
    if (k === r.ROW || k === r.COLUMN) { b.fillStyle = ramps[6][2]; b.translate(0.5, 0.5); if (k === r.COLUMN) b.rotate(PI / 2); for (const m of [-1, 1]) { b.beginPath(); b.moveTo(m * 0.46, 0); b.lineTo(m * 0.33, -0.17); b.lineTo(m * 0.33, 0.17); b.fill(); } }
    if (k === r.SPLIT) { b.fillStyle = q[3]; for (let i = 0; i < 8; i++) { b.beginPath(); b.arc(0.5 + 0.385 * cos((i + 0.5) * PI / 4), 0.5 + 0.385 * sin((i + 0.5) * PI / 4), 0.05, 0, 7); b.fill(); } }
    return e;
  }
  const ink = (q: r.Cell) => (q.k >= r.BOMB && q.k <= r.COLUMN ? "#fff" : q.g >= 4 ? mix(ramps[q.g][0], "#000000", 0.45) : "#fff");
  function along(path: [number, number][], far: number): [number, number] | null {
    for (let i = 1; i < path.length; i++) { const [a, b] = path[i - 1], [x, y] = path[i], l = hypot(x - a, y - b); if (far <= l) return [a + ((x - a) * far) / l, b + ((y - b) * far) / l]; far -= l; }
    return null;
  }
  function dotted(path: [number, number][], colour: string, size: number, from: number) {
    c.fillStyle = colour; c.beginPath(); for (let f = from; ; f += 0.36) { const p = along(path, f); if (!p) break; c.moveTo(X(p[0]) + size, Y(p[1])); c.arc(X(p[0]), Y(p[1]), size, 0, 7); } c.fill();
  }
  function button() { const w = min(260, api.width - 60); return { x: api.width / 2 - w / 2, y: Y(H * 0.42), w, h: 54 }; }

  function draw() {
    const S = api.look.scheme, calm = api.look.calm, g = v ? v.g : s.g, lift = slide > 0 ? -(slide * slide * (3 - 2 * min(1, slide))) : 0;
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, api.width, api.height);
    if (shake > 0 && !calm) c.translate(sin(shake * 60) * shake * 7, cos(shake * 47) * shake * 5);
    c.fillStyle = S.light ? "rgba(255,255,255,.45)" : mix(S.shade, S.bottom, 0.4); c.beginPath(); c.roundRect(X(0) - 4, Y(0) - 4, W * u + 8, (H + BELOW) * u + 6, 12); c.fill(); c.strokeStyle = S.line; c.lineWidth = 2.5; c.stroke();
    // Bricks must not get past this line.
    let low = 0; g.forEach((q, i) => { if (q && q.k !== r.EXTRA) low = max(low, floor(i / W)); });
    const near = low >= H - 2; c.strokeStyle = near ? (S.light ? "#B3262F" : "#FF7C84") : S.line; c.lineWidth = near ? 3 : 2; c.setLineDash([u * 0.16, u * 0.14]); c.beginPath(); c.moveTo(X(0), Y(H - 1)); c.lineTo(X(W), Y(H - 1)); c.stroke(); c.setLineDash([]);

    c.save(); c.beginPath(); c.rect(X(0), Y(0) - 2, W * u, (H + 1) * u); c.clip(); c.textAlign = "center"; c.textBaseline = "middle";
    for (let i = 0; i < g.length; i++) {
      const q = g[i]; if (!q) continue;
      let x = i % W, y = floor(i / W) + lift; if (y < -1) continue;
      if (q.k === r.EXTRA) {
        const px = X(x + 0.5), py = Y(y + 0.5), z = u * 0.35; c.strokeStyle = S.light ? ramps[1][0] : ramps[1][2]; c.lineWidth = max(2, u * 0.06); c.beginPath(); c.arc(px, py, z, 0, 7); c.stroke();
        c.fillStyle = S.light ? ramps[1][0] : "#fff"; c.font = `800 ${max(12, min(20, u * 0.42))}px Figtree`; c.fillText(`+${q.hp}`, px - u * 0.015, py + 1); continue;
      }
      const p = push[i]; if (p[2] > 0 && !calm) { x += p[0] * p[2] * 0.07; y += p[1] * p[2] * 0.07; }
      c.drawImage(tile(q.k, q.g), X(x), Y(y), u, u);
      const worn = q.hp / max(1, q.max);
      if (worn < 0.7 && q.max > 2) { // cracks spread as it wears
        c.strokeStyle = q.g === 7 ? "rgba(40,60,90,.5)" : "rgba(0,0,0,.34)"; c.lineWidth = max(1, u * 0.03); c.beginPath(); const t = (i * 7) % 4, dirs = worn < 0.35 ? [0, 1, 2, 3] : [0, 2];
        if (q.k === 0 || q.k > 4) for (const m of dirs) { const a = (m + t * 0.21 + 0.35) * PI / 2, ca = cos(a), sa = sin(a); c.moveTo(X(x + 0.5 + ca * 0.46), Y(y + 0.5 + sa * 0.46)); c.lineTo(X(x + 0.5 + ca * 0.36 - sa * 0.07), Y(y + 0.5 + sa * 0.36 + ca * 0.07)); c.lineTo(X(x + 0.5 + ca * 0.27 + sa * 0.04), Y(y + 0.5 + sa * 0.27 - ca * 0.04)); }
        c.stroke();
      }
      if (flash[i] > 0) { c.save(); c.translate(X(x), Y(y)); c.scale(u, u); shape(c, q.k, 0.025); c.globalAlpha = flash[i] * 0.6; c.fillStyle = "#fff"; c.fill(); c.restore(); }
      const o = [[0.5, 0.5], [0.36, 0.36], [0.64, 0.36], [0.64, 0.65], [0.36, 0.65]][q.k < 5 ? q.k : 0], text = `${q.hp}`, slim = q.k > 0 && q.k < 5;
      c.fillStyle = ink(q); c.font = `800 ${min(u * (text.length > 2 ? 0.42 : slim ? 0.44 : 0.52), 30)}px Figtree`; c.fillText(text, X(x + o[0]), Y(y + o[1]) + u * 0.02);
    }
    for (const b of beams) {
      const q = b.t / 0.3, bx = b.i % W, by = floor(b.i / W); c.globalAlpha = (1 - q) * 0.9; c.fillStyle = b.k === r.BOMB ? ramps[4][2] : ramps[6][3];
      if (b.k === r.BOMB) { c.beginPath(); c.arc(X(bx + 0.5), Y(by + 0.5), u * (0.5 + 1.2 * (1 - (1 - q) ** 3)), 0, 7); c.lineWidth = u * 0.3 * (1 - q); c.strokeStyle = ramps[4][2]; c.stroke(); }
      else { const t = u * 0.42 * (1 - q); if (b.k === r.ROW) c.fillRect(X(0), Y(by + 0.5) - t, W * u, t * 2); else c.fillRect(X(bx + 0.5) - t, Y(0), t * 2, (H - 1) * u); }
      c.globalAlpha = 1;
    }
    c.restore();

    const white = S.light ? "#24302C" : "#FFFFFF", hot = !!fuse || !!v?.shot.fire, ball = hot ? (S.light ? "#C8480A" : "#FFB04A") : white;
    if (hint) dotted(hint, S.accent, max(2.6, u * 0.075), 0.4);
    if (aim) { dotted(aim.path, ball, max(2, u * 0.058), 0.45 + dots); const e = aim.path[1]; if (aim.path.length > 2) { c.strokeStyle = ball; c.lineWidth = 2; c.beginPath(); c.arc(X(e[0]), Y(e[1]), u * r.R, 0, 7); c.stroke(); } }
    if (v) {
      if (!calm) { c.strokeStyle = ball; c.globalAlpha = hot ? 0.5 : 0.22; c.lineWidth = u * r.R * (hot ? 1.7 : 1.3); c.lineCap = "round"; c.beginPath(); for (const b of v.balls) if (b.on) { const k = hot ? 4 : 2.6; c.moveTo(X(b.x - (b.x - b.px) * k), Y(b.y - (b.y - b.py) * k)); c.lineTo(X(b.x), Y(b.y)); } c.stroke(); c.globalAlpha = 1; }
      c.fillStyle = ball; c.beginPath(); for (const b of v.balls) if (b.on) { c.moveTo(X(b.x) + u * r.R, Y(b.y)); c.arc(X(b.x), Y(b.y), u * r.R, 0, 7); } c.fill();
    }
    for (const q of rings) { const t = q.t / 0.8; c.globalAlpha = 1 - t; c.fillStyle = S.light ? ramps[q.g][0] : ramps[q.g][3]; c.font = `800 ${max(20, u * 0.5)}px Figtree`; c.textAlign = "center"; c.fillText(q.text, X(q.x), Y(q.y) - t * u * 0.8); c.globalAlpha = 1; }

    // The launcher sits on the floor; its number is the balls still to come.
    const floorY = Y(H) + 1, n = v ? v.left : s.balls; c.fillStyle = S.line; c.fillRect(X(0), floorY, W * u, 2);
    if (finale < 0) {
      const spots = v ? (v.landed === null ? [] : [v.landed]) : [launch]; if (v && v.left > 0) spots.push(v.s.x);
      c.fillStyle = ball; for (const x of spots) { c.beginPath(); c.arc(X(x), Y(H - r.R), u * r.R, 0, 7); c.fill(); }
      if (n > 0) { const x = v ? v.s.x : launch; c.fillStyle = S.text; c.font = `800 ${max(16, min(22, u * 0.5))}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`×${n}`, min(max(X(x), X(0) + 24), X(W) - 24), floorY + u * BELOW * 0.52); }
    }
    if (card > 0) {
      const b = button(), q = 0.8 + 0.2 * outBack(card, 1);
      c.save(); c.globalAlpha = card; c.translate(b.x + b.w / 2, b.y); c.scale(q, q); c.translate(-b.x - b.w / 2, -b.y); c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = S.panel; c.strokeStyle = S.line; c.lineWidth = 2; c.beginPath(); c.roundRect(b.x - 18, b.y - 66, b.w + 36, 138, 20); c.fill(); c.stroke();
      c.fillStyle = S.text; c.font = "700 22px Figtree"; c.fillText("The bricks got through", b.x + b.w / 2, b.y - 34); c.fillStyle = S.accent; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 16); c.fill(); c.fillStyle = S.onAccent; c.font = "700 20px Figtree"; c.fillText(`Clear two rows (${api.chances} left)`, b.x + b.w / 2, b.y + b.h / 2 + 1); c.restore();
    }
  }

  // ---- time -----------------------------------------------------------------------------------

  const covered = () => !!api.host.closest("[inert]");
  function wake() { if (!frame && !dead) { clearTimeout(timer); last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = min(0.1, max(0, now - last) / 1000), calm = api.look.calm; last = now; frame = 0;
    // With a sheet open the balls hang in the air.
    if (v && covered()) { draw(); clearTimeout(timer); timer = window.setTimeout(wake, 150); return; }
    if (v) {
      clock += dt; const rate = max(SPEEDS[fast], SPEEDS[hurry]) * (clock > 12 ? 3 : clock > 7 ? 1.6 : 1);
      struck = 0; bursts = 0; acc += evenly(dt, r.TICK) * rate; while (acc > r.TICK - 1e-6 && v && !v.over) { v.step(); acc -= r.TICK; if (finale >= 0) break; }
      if (struck && now - sounded > 85) { sounded = now; notes++; api.chime(min(12, 1 + min(8, floor(sqrt(v.hits) / 2)) + [0, 2, 1, 3][notes % 4])); }
      if (endless && v.hits !== shown && now % 250 < 60) { shown = v.hits; api.score(s.hits + v.hits); }
      if (finale >= 0) v.over = true; else if (v.over) landed();
    } else if (slide > 0 && finale < 0) { slide = calm ? 0 : max(0, slide - dt / 0.22 * max(1, slide)); if (slide < 0.02) { slide = 0; settled(); } }
    launch += (s.x - launch) * min(1, dt * 14); if (abs(launch - s.x) < 0.01) launch = s.x;
    let lively = false;
    for (let i = 0; i < flash.length; i++) { if (flash[i] > 0) { flash[i] = max(0, flash[i] - dt * 7); lively = true; } if (push[i][2] > 0) { push[i][2] = max(0, push[i][2] - dt * 9); lively = true; } }
    shake = max(0, shake - dt * 2.4); rings = rings.filter((q) => (q.t += dt) < 0.8); beams = beams.filter((b) => (b.t += dt) < 0.3);
    if (aim && pointer >= 0 && !calm) dots = (dots + dt * 0.8) % 0.36;
    if (finale >= 0) finish(dt);
    card = out() ? min(1, card + dt * 6) : 0;
    draw();
    if (busy() || lively || shake > 0 || rings.length || beams.length || launch !== s.x || (aim && pointer >= 0 && !calm) || card !== (out() ? 1 : 0)) wake();
  }

  function tell(h: r.Happening) {
    if (h.t === "land") return;
    const x = h.i % W + 0.5, y = floor(h.i / W) + 0.5;
    if (h.t === "hit") { struck++; flash[h.i] = 1; push[h.i] = [-h.nx, -h.ny, 1]; return; }
    if (h.t === "extra") { rings.push({ x, y, t: 0, g: 1, text: `+${h.c.hp}` }); api.burst(X(x), Y(y), 1, 0.4); api.sound("gem", 0.8); api.buzz(6); return; }
    if (h.t === "blast") {
      if (h.k === r.SPLIT) { api.burst(X(x), Y(y), 7, 1); api.sound("diamond", 0.6); jc.stars(X(x), Y(y), u, 6); return; }
      blasts++; beams.push({ ...h, t: 0 }); shake = min(1, shake + 0.45); api.burst(X(x), Y(y), h.k === r.BOMB ? 4 : 6, 1.5); if (h.k === r.BOMB) { sfx.bomb(); jc.ring(X(x), Y(y), u * 2.5); jc.smoke(X(x), Y(y), u, 6); } else { sfx.rocket(); jc.flash(X(x), Y(y), u * 2); } api.buzz(18); if (blasts > 1) api.say(`Chain ×${blasts}`, X(x), Y(y), 4); return;
    }
    struck++; flash[h.i] = 0; if (bursts++ < 7) { api.burst(X(x), Y(y), h.c.g, 0.45); jc.gem(X(x), Y(y), h.c.g, u * 0.5, 0.8); } api.buzz(7); paid++;
    const n = v!.broken + 1; if (paid % 4 === 0) api.reward(h.c.g, 1, X(x), Y(y));
    // Praise grows with the volley, and never twice in a breath.
    if (n % 10 === 0 && performance.now() - saidAt > 500) { saidAt = performance.now(); api.say(`${n} bricks`, X(x), Y(y), h.c.g); }
    if (!endless && !v!.s.queue.some((q) => q.some((a) => a && a.k !== r.EXTRA)) && !v!.g.some((a) => a && a.k !== r.EXTRA)) cleared(x, y, h.c.g);
    else if (!endless) bar();
  }
  function cleared(x: number, y: number, g: number) {
    finale = 0; api.burst(X(x), Y(y), g, 2.4); api.sound("diamond"); sfx.win(); jc.confetti(api.width / 2, api.height * 0.3, api.width); api.buzz(20); api.say("All clear", X(W / 2), Y(H * 0.4), 4); if (!api.look.calm) shake = 0.8;
  }
  /** Balls still in the air go off like fireworks. */
  function finish(dt: number) {
    const was = finale; finale += dt;
    if (v) { const up = v.balls.filter((b) => b.on), most = max(1, ceil(up.length / 8)); if (floor(finale / 0.09) > floor(was / 0.09)) { up.slice(0, most).forEach((b, i) => { b.on = false; if (i < 2) api.burst(X(b.x), Y(b.y), floor(b.x + b.y) % 7, 0.7); }); if (up.length) api.chime(min(12, 4 + floor(finale / 0.09))); } }
    if (finale > 1 && !over) { over = true; const n = s.volleys + 1; api.end({ won: true, perfect: n <= target && api.chances === 2, figures: [["Volleys", `${n}`], ["For three stars", `${target}`]] }); }
    if (over) { finale = -1; if (v) { s = { ...v.result(), g: s.g.map(() => null), queue: [] }; v = null; } }
  }
  function landed() {
    const q = v!.result(), broke = v!.broken; s = r.advance(q); slide = min(4, s.row - q.row); v = null; launch = q.x;
    if (broke >= 5) api.reward(4, broke >= 20 ? 3 : broke >= 10 ? 2 : 1, X(s.x), Y(H - 1));
    if (endless) api.score(s.hits);
    api.sound("deselect", 0.6); bar(); if (!slide) settled();
  }
  function clear() {
    over = false; const q = r.rescue(s); s = q.s; q.gone.forEach((i) => api.burst(X(i % W + 0.5), Y(floor(i / W) + 0.5), 4, 0.6)); beams.push(...[...new Set(q.gone.map((i) => floor(i / W) * W))].map((i) => ({ i, k: r.ROW, t: 0 })));
    api.sound("surge", 0.7); api.buzz(16); save(); bar();
    if (r.won(s)) { finale = 0; api.say("All clear", X(W / 2), Y(H * 0.4), 4); }
    wake();
  }
  function settled() {
    if (r.won(s)) { if (finale < 0 && !over) finale = 0; }
    else if (r.lost(s)) {
      if (api.chances) api.sound("hint", 0.6);
      else if (!over) { over = true; sfx.lose(); timers.push(window.setTimeout(() => api.end({ won: false, title: endless ? `Row ${s.row}` : "The bricks got through", text: endless ? `You had ${s.balls} balls in play.` : `${r.count(s)} ${r.count(s) === 1 ? "brick was" : "bricks were"} left. Have another go.`, more: { label: "Clear two rows", act: clear } }), 600)); }
    }
    bar(); wake();
  }

  // ---- play -----------------------------------------------------------------------------------

  function bar() {
    const left = r.count(v ? { ...v.s, g: v.g } : s); api.status(endless ? `Row ${s.row}` : `${left} left`);
    const now = v ? max(fast, hurry) : fast;
    api.tools([
      { icon: "next", label: `Speed ×${SPEEDS[now]}`, act: () => { if (over) return; fast = (now + 1) % 3; hurry = 0; api.sound("select"); save(v ? v.shot : null); bar(); } },
      v ? { icon: "swap", label: "Call back", act: () => { if (!v || finale >= 0 || v.shot.stop !== undefined) return; v.shot.stop = v.tick; api.sound("undo"); save(v.shot); } }
        : { icon: "hint", label: "Hint", act: () => { if (busy() || over || stuck()) return; hint = line(r.best(s, 26), false); api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  function power() { api.power({ icon: "bolt", label: "Fireball", need: 12, armed: !!fuse, act: (spend) => { if (busy() || over || stuck()) return; fuse = fuse ? null : spend; api.sound("select"); power(); } }); api.notice(fuse ? "Aim: fireballs go through bricks." : ""); wake(); }
  /** Up to the second bounce, so the last bit is always a small surprise. */
  function line(angle: number, fire: boolean) { const p = r.path(s, angle, 60, fire); if (p.length < 4) return p.slice(0, 3); const [a, b] = p[2], [e, f] = p[1], l = hypot(a - e, b - f), k = min(1, 3.2 / l); return [p[0], p[1], [e + (a - e) * k, f + (b - f) * k]] as [number, number][]; }
  function fire(angle: number) {
    const shot: r.Shot = { angle, fire: !!fuse }; fuse?.(); const was = fuse; fuse = null; hint = null; aim = null; acc = clock = hurry = notes = blasts = 0; shown = -1;
    save(shot); v = new r.Volley(s, shot, tell); if (was) power(); api.sound("select", 0.9); api.buzz(8); bar(); wake();
  }
  const spot = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  function point(x: number, y: number) {
    if (y > Y(H) - u * 0.1) { aim = null; return; }
    const angle = min(PI - r.LOW, max(r.LOW, atan2(Y(H - r.R) - y, x - X(s.x)))); aim = { angle, path: line(angle, !!fuse) };
  }
  function down(e: PointerEvent) {
    if (over || pointer >= 0 || finale >= 0) return;
    const [x, y] = spot(e);
    if (out()) { const b = button(); if (x >= b.x && x <= b.x + b.w && y >= b.y - 6 && y <= b.y + b.h + 6 && api.chance()) clear(); return; }
    if (stuck()) return;
    if (v) { if (max(fast, hurry) < 2) { hurry = max(fast, hurry) + 1; api.sound("select", 0.6); bar(); } return; }
    pointer = e.pointerId; canvas.setPointerCapture(pointer); if (!busy()) { point(x, y); api.sound("select", 0.4); } wake();
  }
  function move(e: PointerEvent) { if (e.pointerId !== pointer || busy() || over) return; const [x, y] = spot(e); point(x, y); wake(); }
  function up(e: PointerEvent) {
    if (e.pointerId !== pointer) return; pointer = -1;
    if (e.type === "pointerup" && !busy() && !over && !stuck()) { const [x, y] = spot(e); if (aim) point(x, y); if (aim) { fire(aim.angle); return; } }
    aim = null; wake();
  }
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

  layout(); if (endless) api.score(s.hits); power(); if (!slide) settled(); else bar();

  let thought: { s: r.State; angle: number } | null = null;
  return {
    destroy() { dead = true; cancelAnimationFrame(frame); clearTimeout(timer); timers.forEach(clearTimeout); jc.destroy(); canvas.remove(); },
    resize: layout, relook: () => { tiles.clear(); wake(); },
    demo(): Gesture | null {
      if (over || pointer >= 0 || finale >= 0) return null;
      // A long volley can be hurried along with a tap.
      if (v) return clock > 2.5 && max(fast, hurry) < 2 ? [[X(W / 2), Y(H / 2)]] : null;
      if (busy() || launch !== s.x) return null;
      if (out()) { const b = button(); return [[b.x + b.w / 2, b.y + b.h / 2]]; }
      if (stuck()) return null;
      if (thought?.s !== s) thought = { s, angle: r.best(s, 18) };
      const a = thought.angle, dx = cos(a), dy = sin(a), far = min((dx > 0 ? W - 0.1 - s.x : s.x - 0.1) / max(0.01, abs(dx)), (H - 0.5) / dy, 8), on = (k: number, t = 0): [number, number] => [X(s.x + dx * far * k + t), Y(H - r.R - dy * far * k)];
      return [on(0.7, a > PI / 2 ? 0.4 : -0.4), on(1)];
    },
  };
}

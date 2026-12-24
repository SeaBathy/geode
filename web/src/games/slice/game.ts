// Slice: drawing and touch. Physics and shapes are in sim.ts, the levels in data.ts.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";
import { levelOf } from "./levels";
import { area, carve, centre, type Cut, even, H, outline, type P, type Part, type Rope, round, Scene, shares, size, STEP, type Thing, touches, W, whole } from "./sim";

const { abs, hypot, max, min, PI, sin } = Math;
const GEMS = [4, 2, 6, 5, 0, 1];
interface Saved { cuts: Cut[]; extra: number; tries: number }
const fine = (s: any): s is Saved => !!s && Array.isArray(s.cuts) && s.cuts.length < 40 && s.cuts.every((c: any) => Array.isArray(c) && c.length === 4 && c.every((v: unknown) => typeof v === "number" && abs(v) < 40) && hypot(c[2] - c[0], c[3] - c[1]) > 0.01) && Number.isInteger(s.extra) && s.extra >= 0 && s.extra < 99 && Number.isInteger(s.tries);

export function start(api: Api): Handle {
  const L = levelOf(api.level, api.daily, api.random), share = L.goal === "share", first = whole(L.slabs[0].parts), mid = centre(L.slabs[0].parts);
  const s: Saved = fine(api.saved) ? api.saved : { cuts: [], extra: 0, tries: 0 };
  let scene = new Scene(share ? { ...L, slabs: [] } : L), pieces: Part[][] = [first];
  let over = false, won = false, failed = false, frame = 0, left = 0, bye = false, hitch = 0, shake = 0, spread = 0, panel = 0, quiet = 0, hint = -1, count = 1;
  let swipe: { x: number; y: number; u: number; v: number } | null = null, queued: Cut | null = null;
  let flash: { c: Cut; t: number }[] = [], later: { t: number; f: () => void }[] = [], homes = new Set<Thing>();
  const allowed = () => L.cuts + s.extra, cutsLeft = () => max(0, allowed() - s.cuts.length);

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; canvas.setAttribute("aria-label", "Scene to cut"); api.host.append(canvas);
  let u = 30, ox = 0, oy = 0, dpr = 1, gems = new Map<string, HTMLCanvasElement>();
  /** The part of the scene worth showing: everything in it and the cuts of the answer, with some air. */
  const frameOf = (() => {
    if (share) return [0, mid[1] - 5, W, mid[1] + 5];
    const p: P[] = [...L.slabs.flatMap((z) => z.parts.flat()), ...(L.ropes ?? []).map((z): P => [z[0], z[1]]), ...(L.solution.flatMap((k): P[] => [[k[0], k[1]], [k[2], k[3]]]))];
    for (const [x, y, w] of L.basket ? [L.basket] : []) p.push([x - w / 2 - 0.2, y + 0.1], [x + w / 2 + 0.2, y + 0.1]);
    for (const [, x, y, w, h, a] of L.walls ?? []) { const i = abs(Math.cos(a)) * w / 2 + abs(sin(a)) * h / 2, j = abs(sin(a)) * w / 2 + abs(Math.cos(a)) * h / 2; p.push([x - i, y - j], [x + i, y + j]); }
    for (const [x, y, n] of L.saws ?? []) p.push([x - n / 2, y - 1], [x + n / 2, y + 1]);
    for (const z of L.stones ?? []) p.push([z[0], z[1] - 0.5]);
    const xs = p.map((z) => min(W, max(0, z[0]))), ys = p.map((z) => min(H, max(0, z[1])));
    return [min(...xs) - 0.3, min(...ys) - 0.5, max(...xs) + 0.3, max(...ys) + 0.5];
  })();
  function layout() {
    const w = api.width, h = api.height, head = h > 420 ? 54 : 0;
    dpr = min(devicePixelRatio || 1, 3); canvas.width = w * dpr; canvas.height = h * dpr; gems = new Map();
    const [x0, y0, x1, y1] = frameOf; u = min(w / (x1 - x0), (h - head) / (y1 - y0), min(w / W, (h - head) / H) * 1.4); ox = w / 2 - ((x0 + x1) / 2) * u; oy = head + (h - head) / 2 - ((y0 + y1) / 2) * u; swipe = null; wake();
  }
  const X = (x: number) => ox + x * u, Y = (y: number) => oy + y * u;

  // ---- play -----------------------------------------------------------------------------------

  /** Goes back to the start and repeats the cuts unseen. */
  function replay() {
    homes = new Set(); won = failed = false; spread = panel = shake = 0; flash = []; later = []; queued = null; left = 0; count = 1;
    if (share) { pieces = [first]; for (const k of s.cuts) pieces = carve(pieces, k); }
    else { scene = new Scene(L); for (const k of s.cuts) { scene.cut(k); scene.run(); } scene.things.forEach((t) => { if (t.home) homes.add(t); }); scene.knocks = []; }
  }
  const resting = () => share || scene.resting || scene.done;
  const save = () => api.save(s);
  function bar() {
    const n = cutsLeft(); api.status(`${n} ${n === 1 ? "cut" : "cuts"} left`);
    api.tools([
      { icon: "undo", label: "Start again", off: !s.cuts.length || over, strong: failed, act: retry },
      { icon: "hint", label: "Hint", off: over || failed, act: () => { if (over || failed || !resting()) return; const k = onPath(); if (k < 0) { api.notice("Start again first, then I can show the cuts."); return; } hint = k; api.sound("hint"); api.hinted(); wake(); } },
    ]);
  }
  function retry() { if (over) return; s.cuts = []; s.extra = 0; s.tries++; hint = -1; api.notice(""); replay(); api.sound("undo"); save(); bar(); wake(); }
  /** How many cuts of the known answer have been made so far, or -1 if the player went another way. */
  function onPath() { const n = s.cuts.length; return n < L.solution.length && s.cuts.every((k, i) => near(k, L.solution[i])) ? n : -1; }
  const near = (a: Cut, b: Cut) => { const d = (p: Cut, q: Cut) => max(...p.map((v, i) => abs(v - q[i]))); return min(d(a, b), d(a, [b[2], b[3], b[0], b[1]])) < 0.16; };

  function cut(k: Cut) {
    if (over || won || failed) return;
    k = round(k);
    if (hypot(k[2] - k[0], k[3] - k[1]) < 0.35) return;
    if (!resting()) { queued = k; wake(); return; }
    if (!cutsLeft()) return;
    const hue = L.slabs[0].hue;
    if (share) {
      const was = pieces.length; pieces = carve(pieces, k);
      if (pieces.length === was) { api.sound("blocked", 0.6); return; }
      api.burst(X((k[0] + k[2]) / 2), Y((k[1] + k[3]) / 2), hue, 0.9);
    } else {
      const hits = scene.cut(k);
      if (!hits.length) { api.sound("blocked", 0.6); return; }
      for (const h of hits) { const a = scene.level.slabs[0] ? h.hue : 4; api.burst(X(h.x), Y(h.y), a, h.rope ? 0.5 : 0.9); }
      scene.knocks = [];
    }
    s.cuts.push(k); hint = -1; flash.push({ c: k, t: 0 }); hitch = api.look.calm ? 0 : 0.07; quiet = 0; left = 0;
    api.notice(""); api.sound("deselect"); api.chime(min(5, s.cuts.length)); api.buzz(14); save(); bar();
    if (share && !cutsLeft()) judge();
    wake();
  }

  function finish(perfect: boolean, text: string, figures: [string, string][]) {
    won = true; over = true; bar();
    later.push({ t: share ? 1.5 : 0.75, f: () => api.end({ won: true, perfect, text, figures }) });
  }
  /** Equal parts: the pieces drift apart, the figures count up, then the verdict. */
  function judge() {
    const n = L.share!, part = shares(pieces), worst = max(...part.map((p) => abs(p - 100 / n))), ok = even(pieces, n, L.tol!); count = 0; api.sound("surge", 0.4);
    later.push({ t: 0.75, f: () => {
      if (!ok) { failed = true; lose(pieces.length !== n ? `${pieces.length} pieces, not ${n}` : `${worst.toFixed(1)}% out`); return; }
      const top = worst < 0.35 ? 3 : worst < 1 ? 2 : worst < 2 ? 1 : 0, at = pieces.map((q) => { const [x, y] = centre(q.map((z) => z.p)); return [X(x), Y(y)]; });
      at.forEach(([x, y], i) => later.push({ t: i * 0.09, f: () => { api.burst(x, y, (L.slabs[0].hue + i) % 7, 0.8 + top * 0.45); api.chime(3 + i + top * 2); api.reward(L.slabs[0].hue, i < 4 ? 1 : 0, x, y); } }));
      api.say(["Fair shares!", "Very close!", "Near perfect!", "Perfect!"][top], X(5), Y(max(1.2, mid[1] - 3.4)), 4); api.buzz(20);
      if (top > 1) { later.push({ t: 0.35, f: () => { api.burst(X(5), Y(mid[1]), 4, 2.4); api.sound("diamond"); api.reward(7, top, X(5), Y(mid[1])); if (!api.look.calm) shake = 0.5; } }); }
      finish(worst < 1, top > 1 ? `Within ${max(0.1, worst).toFixed(1)}%. What an eye.` : worst < 1 ? "" : "Get within 1% for the third star.", [["Furthest out", `${worst.toFixed(1)}%`], ["Pieces", `${n}`]]);
    } });
  }
  function win() {
    const all = scene.things.filter((t) => t.kind === (L.goal === "stones" ? "stone" : "gem")), used = s.cuts.length, par = L.solution.length;
    all.forEach((t, i) => later.push({ t: i * 0.1, f: () => { const p = t.body.getPosition(), x = X(min(9, max(1, p.x))), y = Y(min(11, p.y)); api.burst(x, y, GEMS[i % 6], 1.3); api.reward(GEMS[i % 6], 2, x, y); api.chime(5 + i * 2); } }));
    api.say(used === 1 ? "One clean cut!" : used <= par ? "Cleanly done!" : "Done!", X(5), Y(4), 4); api.buzz(20); if (!api.look.calm) shake = 0.35;
    if (used <= par) later.push({ t: all.length * 0.1, f: () => { api.sound("diamond"); api.burst(X(5), Y(5), 4, 2); } });
    finish(used <= par && !s.extra, used > par ? `It can be done in ${par}.` : "", [["Cuts", `${used}`]]);
  }
  const why = () => (share ? "" : scene.spilt ? "A crystal got away" : L.goal === "stones" ? "Not every stone is off" : "Not every crystal is in");
  let reason = "";
  /** One more cut would be no use: a crystal is lost, or there is nothing left to cut. */
  const hopeless = () => scene.spilt || !scene.things.some((t) => t.kind === "slab" && !t.gone);
  const rescueName = () => (share ? "Take back last cut" : hopeless() ? "Back one, and one more cut" : "One more cut");
  function lose(text: string) {
    failed = true; reason = text; api.sound("blocked"); bar();
    if (!api.chances) { over = true; later.push({ t: 0.7, f: () => api.end({ won: false, title: text, text: "Every scene can be done. Try another cut.", more: { label: rescueName(), act: () => { over = false; rescue(); } } }) }); }
    wake();
  }
  /** Carries on from here with another cut. If that could not help, the last cut is taken back as well. */
  function rescue() {
    const undo = share || hopeless();
    if (undo) s.cuts = s.cuts.slice(0, -1);
    if (!share) s.extra++;
    if (undo) replay(); else { failed = false; panel = 0; }
    api.sound("hint"); save(); bar(); wake();
  }

  function physics(dt: number) {
    if (share) return;
    if (scene.resting || scene.done) { left = 0; return; }
    // Long settling is hurried along; the steps are the same, only shown faster.
    left = min(0.2, left + dt * (scene.age > 170 ? 2.2 : 1));
    while (left >= STEP && !scene.resting && !scene.done) { left -= STEP; scene.step(); }
    quiet -= dt;
    const k = scene.knocks.sort((a, b) => b.v - a.v)[0]; scene.knocks = [];
    if (k && quiet <= 0 && k.v > 1.2) { quiet = 0.09; api.sound("select", min(0.8, k.v * 0.1)); if (k.v > 7) { api.buzz(8); if (!api.look.calm) shake = max(shake, 0.15); } }
    for (const t of scene.things) {
      if (t.kind === "gem" && t.home && !homes.has(t) && t.body.getLinearVelocity().length() < 4) { homes.add(t); t.hit = 1; const p = t.body.getPosition(); api.burst(X(p.x), Y(p.y), gemOf(t), 0.7); api.chime(2 + homes.size * 2); api.buzz(10); }
      if (t.kind === "stone" && t.gone && !homes.has(t)) { homes.add(t); const p = t.body.getPosition(); api.burst(X(min(9.4, max(0.6, p.x))), Y(H - 0.3), 7, 0.8); api.chime(2 + homes.size * 2); api.buzz(12); }
    }
  }
  const gemOf = (t: Thing) => GEMS[scene.things.filter((x) => x.kind === "gem").indexOf(t) % 6];
  function settled() {
    if (share || over || won || failed || !s.cuts.length) return;
    if (scene.done) { win(); return; }
    if (scene.spilt) { lose(why()); return; }
    if (!scene.resting) return;
    if (queued) { const q = queued; queued = null; if (cutsLeft()) { cut(q); return; } }
    if (!cutsLeft()) lose(why());
  }

  // ---- drawing --------------------------------------------------------------------------------

  const poly = (p: P[]) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  /** A slice of geode in its own frame: bands of crystal inside, rind where the stone was never cut, a bright edge where it was. */
  function slab(parts: Part[], hue: number, root: Part[], hot: boolean) {
    const S = api.look.scheme, r = ramps[hue], [mx, my] = centre(root.map((q) => q.p)), wide = Math.sqrt(size(root));
    c.lineJoin = "round"; c.lineCap = "round";
    c.save(); c.beginPath(); for (const q of parts) { q.p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
    c.fillStyle = r[0]; c.fill(); c.strokeStyle = r[0]; c.lineWidth = 0.02; c.stroke(); c.clip();
    [[0.9, mix(r[0], r[1], 0.55)], [0.76, r[1]], [0.58, mix(r[1], r[2], 0.55)], [0.42, r[2]], [0.26, mix(r[2], r[3], 0.6)], [0.12, r[3]]].forEach(([k, col]) => {
      c.fillStyle = c.strokeStyle = col as string; c.lineWidth = 0.03; c.save(); c.translate(mx, my); c.scale(k as number, k as number); c.translate(-mx, -my); for (const q of root) { poly(q.p); c.fill(); c.stroke(); } c.restore();
    });
    // A few facets that catch the light.
    c.globalAlpha = 0.16; c.fillStyle = "#FFF"; for (let i = 0; i < 5; i++) { const a = i * 1.9 + hue, d = wide * 0.34; poly([[mx + Math.cos(a) * d * 0.3, my + sin(a) * d * 0.3], [mx + Math.cos(a + 0.25) * d * 2, my + sin(a + 0.25) * d * 2], [mx + Math.cos(a + 0.6) * d * 2, my + sin(a + 0.6) * d * 2]]); c.fill(); } c.globalAlpha = 1;
    c.restore();
    const edges = outline(parts);
    for (const [w, col, raw] of [[0.2, S.light ? "#4D4A50" : "#2B2A30", false], [0.11, "#A8A29E", false], [0.07, r[3], true]] as [number, string, boolean][]) { c.beginPath(); for (const e of edges) if (e.raw === raw) { c.moveTo(...e.a); c.lineTo(...e.b); } c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
    if (hot) { c.beginPath(); for (const e of edges) { c.moveTo(...e.a); c.lineTo(...e.b); } c.strokeStyle = S.light ? "#1D7A5F" : "#FFE9A8"; c.lineWidth = 0.1; c.stroke(); }
  }
  function wall([kind, x, y, w, h, turn]: [number, number, number, number, number, number]) {
    const S = api.look.scheme, r = min(0.12, h / 2);
    c.save(); c.translate(x, y); c.rotate(turn);
    const box = (dx: number, dy: number, bw: number, bh: number, rr: number, col: string) => { c.beginPath(); c.roundRect(dx, dy, bw, bh, rr); c.fillStyle = col; c.fill(); };
    if (kind === 1) { box(-w / 2, -h / 2, w, h, r, "#7CC7E8"); box(-w / 2, -h / 2, w, h * 0.42, r, "#DDF6FF"); c.strokeStyle = "#FFF"; c.lineWidth = 0.05; c.lineCap = "round"; c.beginPath(); for (let i = -w / 2 + 0.3; i < w / 2 - 0.2; i += 0.55) { c.moveTo(i, h * 0.32); c.lineTo(i + 0.16, 0); } c.stroke(); for (let i = -w / 2 + 0.25, n = 0; i < w / 2 - 0.1 && abs(turn) < 0.9; i += 0.62, n++) { poly([[i - 0.08, h / 2 - 0.02], [i + 0.08, h / 2 - 0.02], [i, h / 2 + 0.16 + (n % 2) * 0.12]]); c.fillStyle = "#A9E1F5"; c.fill(); } }
    else if (kind === 2) { c.strokeStyle = S.light ? "#5E6670" : "#A9B3BF"; c.lineWidth = 0.07; c.beginPath(); for (let i = -w / 2 + 0.3; i < w / 2 - 0.1; i += 0.5) { c.moveTo(i - 0.12, 0); c.lineTo(i + 0.12, h * 0.25); c.lineTo(i - 0.12, h * 0.5); c.lineTo(i + 0.12, h * 0.75); } c.stroke(); box(-w / 2, -h / 2, w, h * 0.55, 0.1, ramps[5][0]); box(-w / 2, -h / 2, w, h * 0.36, 0.1, ramps[5][2]); box(-w / 2, h / 2 - 0.02, w, 0.1, 0.05, S.light ? "#5E6670" : "#8793A0"); c.fillStyle = "#FFF"; for (const k of w > 1.6 ? [-0.4, 0, 0.4] : [0]) { poly([[k - 0.1, -h / 2 + 0.1], [k, -h / 2 + 0.02], [k + 0.1, -h / 2 + 0.1]]); c.fill(); } }
    else { box(-w / 2, -h / 2, w, h, r, S.light ? "#6E6A66" : "#5C5A63"); box(-w / 2, -h / 2, w, min(0.13, h * 0.45), r, S.light ? "#A39E97" : "#9B98A4"); }
    c.restore();
  }
  function basket(front: boolean) {
    const b = L.basket; if (!b) return; const [x, y, w] = b, t = y - 1.12, a = w / 2 + 0.2, o = w / 2 + 0.36, lean = 0.02;
    const body = () => { c.beginPath(); c.moveTo(x - o, t + 0.1); c.lineTo(x - a + lean, y + 0.12); c.quadraticCurveTo(x, y + 0.26, x + a - lean, y + 0.12); c.lineTo(x + o, t + 0.1); c.closePath(); };
    if (!front) { body(); c.fillStyle = "#6A4526"; c.fill(); return; }
    // Low in front, so what is inside can be seen.
    c.save(); body(); c.clip(); c.beginPath(); c.moveTo(x - o, t + 0.1); c.quadraticCurveTo(x, t + 1.15, x + o, t + 0.1); c.lineTo(x + o, y + 0.4); c.lineTo(x - o, y + 0.4); c.closePath(); c.fillStyle = "#C98B4B"; c.fill(); c.clip();
    c.strokeStyle = "#8F5A2B"; c.lineWidth = 0.05; c.beginPath(); for (let i = -6; i <= 6; i++) { c.moveTo(x + (i * o) / 6, t); c.lineTo(x + (i * a) / 6.6, y + 0.3); } for (const k of [0.45, 0.7, 0.95]) { c.moveTo(x - o, t + k); c.quadraticCurveTo(x, t + k + 0.2, x + o, t + k); } c.stroke(); c.restore();
    body(); c.strokeStyle = "#3B2A35"; c.lineWidth = 0.08; c.stroke(); c.lineCap = "round"; c.beginPath(); c.moveTo(x - o, t + 0.1); c.quadraticCurveTo(x, t + 1.15, x + o, t + 0.1); c.strokeStyle = "#3B2A35"; c.lineWidth = 0.22; c.stroke(); c.strokeStyle = "#E9B878"; c.lineWidth = 0.13; c.stroke();
  }
  function rope(r: Rope) {
    const [ex, ey] = scene.end(r), [hx, hy] = r.hook, k = min(1, scene.age / 25);
    const line = (f: () => void) => { c.lineCap = "round"; for (const [w, col] of [[0.15, "#4A3524"], [0.08, "#E3C08A"]] as [number, string][]) { c.beginPath(); f(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); } };
    if (r.joint) { const slack = max(0, r.length - hypot(ex - hx, ey - hy)); line(() => { c.moveTo(hx, hy); c.quadraticCurveTo((hx + ex) / 2, (hy + ey) / 2 + slack * 0.9, ex, ey); }); }
    else if (r.cut) { const [x, y] = r.cut, l = hypot(x - hx, y - hy), a = Math.atan2(x - hx, y - hy) * (1 - k) * Math.cos(k * 5); line(() => { c.moveTo(hx, hy); c.lineTo(hx + sin(a) * l, hy + Math.cos(a) * l); }); if (!r.thing.gone) { const d = min(0.5, hypot(x - ex, y - ey)); line(() => { c.moveTo(ex, ey); c.quadraticCurveTo(ex + 0.1, ey - d * (1 - k), ex + 0.16 * k, ey + d * k - 0.02); }); } }
    c.beginPath(); c.arc(hx, hy, 0.17, 0, 7); c.fillStyle = "#4C4A55"; c.fill(); c.beginPath(); c.arc(hx, hy, 0.08, 0, 7); c.fillStyle = "#E3C27A"; c.fill();
  }
  function stone(t: Thing) {
    const w = t.w, h = t.h, v = t.body.getLinearVelocity().length(), scared = v > 1.2;
    c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 0.13); c.fillStyle = "#8C8994"; c.fill(); c.save(); c.clip(); c.fillStyle = "#B2AFBA"; c.fillRect(-w / 2, -h / 2, w, h * 0.3); c.fillStyle = "#6F6C78"; c.fillRect(-w / 2, h * 0.3, w, h * 0.2); c.restore(); c.strokeStyle = "#35323C"; c.lineWidth = 0.07; c.stroke();
    c.fillStyle = "#FFF"; for (const q of [-1, 1]) { c.beginPath(); c.arc(q * w * 0.2, -h * 0.06, scared ? 0.12 : 0.095, 0, 7); c.fill(); } c.fillStyle = "#23202A"; for (const q of [-1, 1]) { c.beginPath(); c.arc(q * w * 0.2, -h * 0.05, 0.05, 0, 7); c.fill(); }
    c.strokeStyle = "#23202A"; c.lineWidth = 0.05; c.lineCap = "round"; c.beginPath(); if (scared) c.ellipse(0, h * 0.22, 0.07, 0.09, 0, 0, 7); else { c.moveTo(-w * 0.12, h * 0.22); c.lineTo(w * 0.12, h * 0.22); c.moveTo(-w * 0.32, -h * 0.26); c.lineTo(-w * 0.1, -h * 0.2); c.moveTo(w * 0.32, -h * 0.26); c.lineTo(w * 0.1, -h * 0.2); } c.stroke();
  }
  function gem(g: number, r: number) { const px = Math.ceil(r * u * dpr * 1.1), id = `${g} ${px}`; let e = gems.get(id); if (!e) { e = document.createElement("canvas"); e.width = e.height = px * 2; drawGem(e.getContext("2d")!, g, px, px, px / 1.02); gems.set(id, e); } c.drawImage(e, -r * 1.1, -r * 1.1, r * 2.2, r * 2.2); }
  const world = (k: Cut): Cut => [k[0], k[1], k[2], k[3]];

  function draw(dt: number) {
    const S = api.look.scheme, ink = S.light ? "0,0,0" : "255,255,255", f = scene.resting || scene.done ? 1 : left / STEP;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, api.width, api.height);
    if (shake > 0) { shake = max(0, shake - dt * 1.6); c.translate(sin(shake * 70) * shake * 8, Math.cos(shake * 53) * shake * 6); }
    // Goal and cuts.
    if (api.height > 420) {
      const y = 25; c.textBaseline = "middle"; c.textAlign = "left"; c.font = "700 18px Figtree"; c.fillStyle = S.text;
      const left = cutsLeft(), n = allowed(), gap = min(26, 150 / n), done = L.goal === "basket" ? scene.things.filter((t) => t.kind === "gem" && t.home && !t.gone).length : scene.things.filter((t) => t.kind === "stone" && t.gone).length, all = (L.gems ?? L.stones ?? []).length;
      c.fillText(share ? `${L.share} equal pieces` : L.goal === "basket" ? `In the basket ${done} of ${all}` : `Stones off ${done} of ${all}`, 10, y);
      for (let i = 0; i < n; i++) { const x = api.width - 18 - (n - 1 - i) * gap, on = i < left; c.save(); c.translate(x, y); c.rotate(0.6); c.globalAlpha = on ? 1 : 0.25; c.fillStyle = on ? "#EAF2F8" : S.soft; c.strokeStyle = S.light ? "#4A555E" : "#1C2730"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -16); c.quadraticCurveTo(7, -4, 4, 5); c.lineTo(-4, 5); c.closePath(); c.fill(); c.stroke(); c.fillStyle = S.accent; c.beginPath(); c.roundRect(-3, 5, 6, 10, 2); c.fill(); c.stroke(); c.restore(); }
    }
    c.save(); c.translate(ox, oy); c.scale(u, u);
    const line = swipe ? ([(swipe.x - ox) / u, (swipe.y - oy) / u, (swipe.u - ox) / u, (swipe.v - oy) / u] as Cut) : null, aimed = line && hypot(line[2] - line[0], line[3] - line[1]) > 0.3 && cutsLeft() && resting() ? line : null;
    if (share) {
      // A board to cut on.
      c.beginPath(); c.arc(5, mid[1], 4.85, 0, 7); c.fillStyle = S.light ? "#D7B88E" : "#5A4334"; c.fill(); c.lineWidth = 0.14; c.strokeStyle = S.light ? "#B48F60" : "#75594A"; c.stroke(); c.lineWidth = 0.05; for (const k of [4.3, 3.2, 2]) { c.beginPath(); c.arc(5, mid[1], k, 0.3 * k, 0.3 * k + 5); c.globalAlpha = 0.4; c.stroke(); c.globalAlpha = 1; }
      spread += ((count > 0.02 && (!cutsLeft() || won) ? 1 : 0) - spread) * min(1, dt * 7); if (count < 1 && !cutsLeft()) count = min(1, count + dt * 1.6);
      const part = shares(pieces), n = L.share!, e = 1 - (1 - count) ** 3;
      pieces.forEach((q) => { const [x, y] = centre(q.map((z) => z.p)), k = spread * 0.16; c.save(); c.translate((x - mid[0]) * k, (y - mid[1]) * k); slab(q, L.slabs[0].hue, first, !!aimed && touches(q, aimed)); c.restore(); });
      if (s.cuts.length) pieces.forEach((q, i) => {
        const [x, y] = label(q), [gx, gy] = centre(q.map((z) => z.p)), k = spread * 0.16, off = abs(part[i] - 100 / n), good = off <= L.tol!, last = !cutsLeft();
        c.save(); c.translate(x + (gx - mid[0]) * k, y + (gy - mid[1]) * k); c.scale(1 / u, 1 / u); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.font = `700 ${n > 6 ? 18 : 22}px Figtree`; const t = `${(part[i] * (last ? e : 1)).toFixed(n > 6 ? 0 : 1)}${n > 6 ? "" : "%"}`; c.lineWidth = 6; c.strokeStyle = "#1E1A24"; c.strokeText(t, 0, 0); c.fillStyle = !last || count < 1 ? "#FFF" : good ? "#9BF0C0" : "#FF9DAC"; c.fillText(t, 0, 0);
        if (last && count >= 1 && api.look.colourblind) { c.font = "700 18px Figtree"; c.strokeText(good ? "ok" : "off", 0, 22); c.fillText(good ? "ok" : "off", 0, 22); } c.restore();
      });
    } else {
      basket(false);
      for (const w of L.walls ?? []) wall(w);
      const hot = new Set(aimed ? scene.reach(aimed).slabs : []);
      for (const t of scene.things) {
        if (t.gone) continue;
        const p = t.body.getPosition(), x = t.px + (p.x - t.px) * f, y = t.py + (p.y - t.py) * f, a = t.pa + (t.body.getAngle() - t.pa) * f;
        if (t.kind === "saw") { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 0.42, y + 0.85); c.lineTo(x + 0.42, y + 0.85); c.closePath(); c.fillStyle = S.light ? "#6E6A66" : "#77747F"; c.fill(); }
        c.save(); c.translate(x, y); c.rotate(a);
        if (t.kind === "slab") slab(t.parts, L.slabs[t.slab].hue, roots[t.slab], hot.has(t));
        else if (t.kind === "stone") stone(t);
        else if (t.kind === "gem") { t.hit = max(0, t.hit - dt * 3); const k = api.look.calm ? 1 : 1 + sin(t.hit * PI) * 0.25; c.scale(k, k); gem(gemOf(t), t.r * 1.06); }
        else { c.beginPath(); c.roundRect(-t.w / 2, -0.11, t.w, 0.22, 0.08); c.fillStyle = "#C98B4B"; c.fill(); for (const q of [-1, 1]) { c.beginPath(); c.roundRect(q * (t.w / 2 - 0.09) - 0.09, -0.34, 0.18, 0.4, 0.06); c.fill(); } c.beginPath(); c.roundRect(-t.w / 2, -0.11, t.w, 0.08, 0.04); c.fillStyle = "#F0C48A"; c.fill(); c.beginPath(); c.arc(0, 0, 0.12, 0, 7); c.fillStyle = "#4C4A55"; c.fill(); }
        c.restore();
      }
      for (const r of scene.ropes) rope(r);
      for (const q of scene.pins) if (!q.thing.gone) { c.beginPath(); c.arc(...q.at, 0.22, 0, 7); c.fillStyle = "#3B3842"; c.fill(); c.beginPath(); c.arc(...q.at, 0.13, 0, 7); c.fillStyle = "#E3C27A"; c.fill(); }
      basket(true);
    }

    // The blade.
    const blade = (k: Cut, w: number, col: string) => { const [x1, y1, x2, y2] = k, l = hypot(x2 - x1, y2 - y1) || 1, nx = (-(y2 - y1) / l) * w, ny = ((x2 - x1) / l) * w; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) / 2 + nx, (y1 + y2) / 2 + ny, x2, y2); c.quadraticCurveTo((x1 + x2) / 2 - nx, (y1 + y2) / 2 - ny, x1, y1); c.fillStyle = col; c.fill(); };
    const dashes = (k: Cut, col: string, w = 0.08) => { c.save(); c.setLineDash([0.22, 0.2]); c.lineCap = "round"; c.beginPath(); c.moveTo(k[0], k[1]); c.lineTo(k[2], k[3]); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.restore(); };
    flash = flash.filter((z) => { z.t += dt * 3; if (z.t >= 1) return false; c.globalAlpha = 1 - z.t; blade(world(z.c), 0.2 * (1 - z.t), "#FFF"); c.globalAlpha = 1; return true; });
    const shown = hint >= 0 ? L.solution[hint] : null;
    if (shown) { dashes(shown, S.light ? "#12231E" : "#1A1510", 0.2); dashes(shown, "#FFE08A", 0.11); for (const q of [0, 2]) { c.beginPath(); c.arc(shown[q], shown[q + 1], 0.16, 0, 7); c.fillStyle = "#FFE08A"; c.fill(); } }
    // The first level shows how.
    if (api.level === 1 && !api.daily && !s.cuts.length && !swipe && !shown) { const k = L.solution[0]; c.globalAlpha = 0.85; dashes(k, `rgba(${ink},.9)`); const a = Math.atan2(k[3] - k[1], k[2] - k[0]); c.save(); c.translate(k[2], k[3]); c.rotate(a); poly([[0.3, 0], [-0.1, -0.22], [-0.1, 0.22]]); c.fillStyle = `rgba(${ink},.9)`; c.fill(); c.restore(); c.globalAlpha = 1; }
    if (queued) dashes(queued, `rgba(${ink},.6)`);
    if (line) { blade(line, 0.14, S.light ? "rgba(20,40,36,.35)" : "rgba(255,255,255,.35)"); blade(line, 0.07, S.light ? "#12231E" : "#FFF"); }
    c.restore();

    if (failed && !over) {
      panel = min(1, panel + dt * (api.look.calm ? 20 : 5)); const b = boxes(), e = 1 - (1 - panel) ** 3; c.globalAlpha = e; c.save(); c.translate(0, (1 - e) * 24);
      c.beginPath(); c.roundRect(b.x - 14, b.y - 52, b.w + 28, 188, 16); c.fillStyle = S.panel; c.fill(); c.strokeStyle = S.line; c.lineWidth = 2; c.stroke();
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "700 20px Figtree"; c.fillText(reason, b.x + b.w / 2, b.y - 25, b.w);
      c.beginPath(); c.roundRect(b.x, b.y, b.w, 56, 12); c.fillStyle = S.accent; c.fill(); c.fillStyle = S.onAccent; c.fillText("Start again", b.x + b.w / 2, b.y + 29);
      c.beginPath(); c.roundRect(b.x, b.y + 66, b.w, 56, 12); c.strokeStyle = S.line; c.lineWidth = 2; c.stroke(); c.fillStyle = S.text; c.font = "600 17px Figtree"; c.fillText(`${rescueName()} (${api.chances} left)`, b.x + b.w / 2, b.y + 95, b.w - 12); c.restore(); c.globalAlpha = 1;
    }
  }
  const roots = L.slabs.map((x) => whole(x.parts));
  /** A spot for the figures that lies on the piece, even if it is bent. */
  function label(q: Part[]): P { const m = centre(q.map((z) => z.p)), inside = q.some((z) => z.p.every((a, i) => { const b = z.p[(i + 1) % z.p.length]; return ((b[0] - a[0]) * (m[1] - a[1]) - (b[1] - a[1]) * (m[0] - a[0])) * Math.sign(area(z.p)) >= 0; })); return inside ? m : centre([[...q].sort((a, b) => abs(area(b.p)) - abs(area(a.p)))[0].p]); }
  const boxes = () => { const w = min(300, api.width - 48); return { x: (api.width - w) / 2, y: max(54, api.height - 140), w }; };

  let last = 0;
  function wake() { if (!frame && !bye) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = min(0.05, max(0, now - last) / 1000); last = now; frame = 0;
    if (hitch > 0) hitch -= dt; else physics(dt);
    const due = later.filter((l) => (l.t -= dt) <= 0); later = later.filter((l) => l.t > 0); due.forEach((l) => l.f());
    settled(); draw(dt);
    if (busy() || flash.length || shake > 0 || swipe || (failed && !over && panel < 1) || (share && (abs(spread - (cutsLeft() ? 0 : 1)) > 0.004)) || scene.things.some((t) => t.hit > 0)) frame ||= requestAnimationFrame(step);
  }
  const busy = () => !resting() || later.length > 0 || hitch > 0 || count < 1;

  // ---- touch ----------------------------------------------------------------------------------

  const spot = (e: PointerEvent): P => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  const down = (e: PointerEvent) => {
    if (over || swipe || (e.pointerType === "mouse" && e.button)) return;
    const [x, y] = spot(e);
    if (failed) { const b = boxes(); if (panel < 0.5 || x < b.x || x > b.x + b.w) return; if (y >= b.y && y <= b.y + 56) retry(); else if (y >= b.y + 66 && y <= b.y + 122 && api.chance()) rescue(); return; }
    canvas.setPointerCapture(e.pointerId); swipe = { x, y, u: x, v: y }; wake();
  };
  const move = (e: PointerEvent) => { if (swipe) { [swipe.u, swipe.v] = spot(e); wake(); } };
  const up = (e: PointerEvent) => { if (!swipe) return; [swipe.u, swipe.v] = spot(e); const k = swipe; swipe = null; cut([(k.x - ox) / u, (k.y - oy) / u, (k.u - ox) / u, (k.v - oy) / u]); wake(); };
  const cancel = () => { swipe = null; wake(); };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", cancel);

  if (s.cuts.length) replay();
  layout(); bar(); if (share && s.cuts.length && !cutsLeft()) judge();

  return {
    destroy() { bye = true; cancelAnimationFrame(frame); canvas.remove(); },
    resize: layout, relook() { gems = new Map(); wake(); },
    demo(): Gesture | null {
      if (over || won || busy() || swipe || queued) return null;
      if (failed) { if (panel < 1) return null; const b = boxes(); return [[b.x + b.w / 2, b.y + 28]]; }
      // Off the known path the cuts just run out, and the card offers a fresh start.
      const q = L.solution[min(s.cuts.length, L.solution.length - 1)]; return [[X(q[0]), Y(q[1])], [X(q[2]), Y(q[3])]];
    },
  };
}

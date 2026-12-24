// Gem Mine: drawing and touch. What lies in the rock and what it is worth is in rules.ts, the pictures in art.ts.
import { frameNow } from "../../arcade/clock";
import { Juice } from "../../arcade/juice";
import { sfx } from "../../arcade/sfx";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { drawBlock, drawCart, drawCracks, drawFind, drawMole, drawPal, drawTool, TONES } from "./art";
import * as r from "./rules";

const { abs, ceil, floor, hypot, max, min, PI, sin } = Math;
const GEMS = [1, 4, 6, 5, 2, 0, 3, 7], NAP = 40;
interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number; a: number; spin: number; col: string }
/** A find on its way to the cart: it tumbles out first, then flies. */
interface Find { kind: number; pal: number; x: number; y: number; vx: number; vy: number; t: number; a: number; size: number; hx: number; hy: number }

const num = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi, int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && num(v, lo, hi);
const fine = (s: any): s is r.State => !!s && Number.isInteger(s.seed) && int(s.base, 0, 1e5) && int(s.from, 0, 1e5) && num(s.ore, 0, 1e300) && num(s.dug, 0, 1e300) && Array.isArray(s.lv) && s.lv.length === 5 && s.lv.every((v: unknown, i: number) => int(v, 0, r.MOST[i])) && int(s.deep, s.from, 1e5)
  && !!s.cells && typeof s.cells === "object" && Object.entries(s.cells).every(([k, v]) => int(+k, 0, 1e6) && num(v, 0, 1)) && int(s.bombs, 0, 9) && int(s.spark, 0, r.EVERY) && Array.isArray(s.fossils) && s.fossils.length === 4 && s.fossils.every((v: unknown) => int(v, 0, 1e6)) && int(s.pals, 0, 1e6) && int(s.broken, 0, 1e9);

export function start(api: Api): Handle {
  const s: r.State = fine(api.saved) ? api.saved : r.begin(floor(api.random() * 2 ** 31), api.best);
  let over = false, frame = 0, bye = false, aim: "bomb" | "shaft" | null = null, spend: (() => void) | null = null, sealing = false, panel = 0;
  let cam = r.top(s), shown = s.ore, cartPop = 0, shake = 0, banner = 0, bannerText = "", toolPop = [0, 0, 0, 0, 0], combo = 0, calmFor = 9, idle = NAP, flash = 0;
  let press: { x: number; y: number; wait: number; tool: boolean } | null = null;
  let bits: Bit[] = [], finds: Find[] = [], fuses: { i: number; kind: number; t: number; n: number }[] = [], later: { t: number; f: () => void }[] = [], chain = 0, chainAt = 0;
  const jolt = new Map<number, number>(), rings: { x: number; y: number; t: number; size: number }[] = [];
  const buddy = { x: 3, y: r.top(s) - 0.4, at: -1, wait: 1, swing: 0 };

  const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
  canvas.style.cssText = "width:100%;height:100%;display:block"; canvas.setAttribute("aria-label", "Mine shaft and tools"); api.host.append(canvas);
  const jc = new Juice(api.host, () => api.look.calm, canvas);

  // ---- where things are -----------------------------------------------------------------------

  let u = 50, gx = 0, gy = 46, gw = 350, gh = 400, dpr = 1, wide = false, tools: { x: number; y: number; w: number; h: number }[] = [], sprites = new Map<string, HTMLCanvasElement>();
  function layout() {
    const W = api.width, H = api.height; dpr = min(devicePixelRatio || 1, 2); canvas.width = W * dpr; canvas.height = H * dpr; sprites = new Map(); press = null; dirty = true;
    wide = W > H * 1.1;
    if (wide) {
      const side = min(260, W * 0.32), top = 44; gh = H - top; u = min((W - side - 24) / r.COLS, max(gh / 7, 34)); gw = u * r.COLS; gy = top; const x = (W - gw - side - 12) / 2; gx = x;
      const h = min(86, (H - 8) / 5 - 6); tools = r.TOOLS.map((_, i) => ({ x: x + gw + 12, y: max(0, (H - 5 * (h + 6)) / 2) + i * (h + 6), w: side, h }));
    } else {
      const bar = H < 460 ? 72 : 92; gy = 46; gh = H - gy - bar - 8; u = min(W / r.COLS, 74); gw = u * r.COLS; gx = (W - gw) / 2;
      const all = min(W, 560), w = all / 5; tools = r.TOOLS.map((_, i) => ({ x: (W - all) / 2 + i * w + 2, y: H - bar, w: w - 4, h: bar }));
    }
    wake();
  }
  const X = (col: number) => gx + (col + 0.5) * u, Y = (row: number) => gy + (row - cam + 1.15) * u;
  const spot = (i: number): [number, number] => [X(i % r.COLS), Y(r.rowOf(i))];
  const cart = (): [number, number] => [gx + 26, 24];
  const rows = () => min(13, ceil(gh / u));
  const cell = (x: number, y: number) => { const col = floor((x - gx) / u), row = floor((y - gy) / u + cam - 0.65); return col >= 0 && col < r.COLS && y > gy && y < gy + gh && row >= r.top(s) ? r.at(row, col) : -1; };
  const card = () => { const w = min(320, api.width - 32), h = 232; return { x: gx + gw / 2 - w / 2, y: max(4, (api.height - h) / 2 - 20), w, h }; };

  // ---- digging --------------------------------------------------------------------------------

  const layer = (row: number) => floor(max(0, row) / r.LAYER) % 8;
  const save = () => { r.tidy(s); api.save(s); };
  const canSeal = () => s.deep - s.from >= r.LAYER;
  function bar() {
    api.score(s.deep); api.status(`${r.LAYERS[layer(s.deep)]}${s.base >= 10 ? `  ·  ore ×${r.bonus(s).toFixed(1)}` : ""}`);
    api.notice(aim === "bomb" ? "Tap where the bomb should go." : aim === "shaft" ? "Tap where the shaft should go down." : "");
    api.tools([
      { icon: "bolt", label: aim === "bomb" ? "Cancel" : `Bomb ${s.bombs}`, off: over || (!s.bombs && aim !== "bomb"), strong: aim === "bomb", act: () => { if (over || sealing) return; aim = aim === "bomb" ? null : "bomb"; unspend(); api.sound("select"); bar(); wake(); } },
      { icon: "flag", label: "Seal", off: over || !canSeal(), act: () => { if (over) return; sealing = !sealing; panel = 0; aim = null; unspend(); press = null; api.sound("select"); bar(); wake(); } },
    ]);
  }
  const unspend = () => { if (spend) { spend = null; power(); } };
  function power() { api.power({ icon: "hammer", label: "Shaft", need: 12, armed: aim === "shaft", act: (f) => { if (over || sealing) return; if (aim === "shaft") { aim = null; spend = null; } else { aim = "shaft"; spend = f; } power(); bar(); wake(); } }); }

  const rubble = (x: number, y: number, col: number, n: number, force = 1) => { if (api.look.calm) return; for (let i = 0; i < n && bits.length < 220; i++) { const a = Math.random() * 2 * PI, v = (60 + Math.random() * 170) * force; bits.push({ x: x + Math.cos(a) * u * 0.25, y: y + sin(a) * u * 0.25, vx: Math.cos(a) * v, vy: sin(a) * v - 90 * force, t: 0, life: 0.4 + Math.random() * 0.35, size: u * (0.06 + Math.random() * 0.12), a: Math.random() * 6, spin: Math.random() * 16 - 8, col: TONES[col][i % 3] }); } };
  function struck(i: number, force: number, n = 0) {
    const was = s.deep, bombs = s.bombs, out = r.hit(s, i, force);
    if (!out.length) { if (i >= 0 && !r.empty(s, i)) { jolt.set(i, 1); if (!dirty) block(ground.e.getContext("2d")!, i, ((i % r.COLS) + 0.5) * u, (r.rowOf(i) - ground.from + 0.5) * u); } return out; }
    dirty = true;
    for (const b of out) {
      const [x, y] = spot(b.i), lay = layer(r.rowOf(b.i)); jolt.delete(b.i);
      if (b.kind === r.CAVE) continue;
      if (b.kind === r.SPARK || b.kind === r.KEG) { fuses.push({ i: b.i, kind: b.kind, t: n ? 0.07 + Math.random() * 0.03 : 0.1, n: n + 1 }); continue; }
      rubble(x, y, lay, b.kind === r.ROCK ? 7 : 11);
      if (b.kind === r.ROCK || b.kind === r.BOULDER) { if (b.kind === r.BOULDER) api.buzz(10); continue; }
      const g = r.isGem(b.kind) ? GEMS[b.kind - r.GEM] : b.kind === r.CHEST ? 4 : b.kind === r.PAL ? 5 : 7, k = r.isGem(b.kind) ? 1 + (b.kind > r.GEM + 4 ? 1 : 0) : b.kind === r.CHEST ? 5 : 1;
      for (let q = 0; q < k && finds.length < 46; q++) finds.push({ kind: b.kind === r.CHEST ? r.GEM + (q * 3) % 8 : b.kind, pal: b.kind === r.PAL ? lay : -1, x, y, vx: (Math.random() - 0.5) * u * 5, vy: -u * (2.5 + Math.random() * 3), t: 0, a: 0, size: r.isGem(b.kind) ? 0.62 : 0.8, hx: 0, hy: 0 });
      combo = calmFor < 1.6 ? combo + 1 : 1; calmFor = 0; api.chime(min(12, (r.isGem(b.kind) ? 1 + floor((b.kind - r.GEM) / 2) : 5) + min(7, combo - 1))); api.burst(x, y, g, b.kind === r.CHEST ? 2 : r.isGem(b.kind) ? 0.4 + (b.kind - r.GEM) * 0.07 : 1.2); api.buzz(8);
      if (r.isFossil(b.kind)) { api.say(`${r.FOSSILS[b.kind - r.FOSSIL]}! Ore +2%`, x, y, 4); api.reward(7, 1, x, y); api.sound("surge", 0.5); }
      else if (b.kind === r.CHEST) { api.say(`+${r.short(b.ore)} ore`, x, y, 4); api.reward(4, 3, x, y); api.sound("diamond"); sfx.magic(4); jc.stars(x, y, u, 10); if (!api.look.calm) shake = max(shake, 0.4); }
      else if (b.kind === r.PAL) { api.say(`A friend! +${r.short(b.ore)}`, x, y, 5); api.reward(5, 1, x, y); }
      else if (combo > 0 && combo % 8 === 0) { api.say(`×${combo}`, x, y, g); api.reward(g, 1, x, y); }
    }
    if (out.length > 3 && out.filter((b) => b.kind === r.CAVE).length > 2) { const [x, y] = spot(out[0].i); api.say("A cave!", x, y - u * 0.6, 6); api.sound("deal", 0.8); }
    if (s.bombs > bombs) { const [x, y] = spot(i); api.say("Bomb ready", x, y - u * 0.4, 2); api.sound("hint", 0.7); bar(); }
    if (s.deep > was) {
      api.score(s.deep);
      if (floor(s.deep / r.LAYER) > floor(was / r.LAYER)) { bannerText = r.LAYERS[layer(s.deep)]; banner = 2; const x = gx + gw / 2, y = gy + gh * 0.35; later.push({ t: 0.15, f: () => { api.burst(x, y, 4, 2.2); api.sound("surge"); api.reward(floor(s.deep / r.LAYER) % 8, 3, x, y); api.buzz(20); } }); if (!api.look.calm) shake = max(shake, 0.5); bar(); }
    }
    return out;
  }
  /** One stroke of the pick. */
  function strike(i: number) {
    if (!r.bare(s, i)) return false;
    const [x, y] = spot(i), f = r.power(s), out = struck(i, f), lay = layer(r.rowOf(i));
    if (r.below(s) > 0) struck(i + r.COLS, f * r.below(s));
    if (!out.length) { rubble(x, y - u * 0.2, lay, 2, 0.7); sfx.tick(); } else { sfx.hammer(); api.buzz(6); }
    save(); return true;
  }
  function boom(i: number, kind: number, n: number) {
    const [x, y] = spot(i), far = kind === r.KEG ? r.reach(s) + 0.6 : kind === -1 ? r.reach(s) + 0.5 : 1, f = r.blast(s) * (kind === -1 ? 2 : 1);
    if (n) { chain = max(chain + 1, 1); chainAt = 0.35; }
    rings.push({ x, y, t: 0, size: far * u * 1.15 }); rubble(x, y, layer(r.rowOf(i)), kind === r.SPARK ? 8 : 18, 1.4); if (kind === r.SPARK) sfx.rocket(); else { sfx.bomb(); jc.smoke(x, y, u, 8); jc.flash(x, y, far * u * 2, "#FFD27A"); jc.shake(6); } api.burst(x, y, kind === r.SPARK ? 4 : 2, kind === r.SPARK ? 0.6 : 1.5); api.chime(min(12, max(1, chain))); api.buzz(kind === r.SPARK ? 8 : 18);
    if (!api.look.calm) { shake = min(0.9, shake + (kind === r.SPARK ? 0.1 : 0.4)); if (kind !== r.SPARK) flash = 0.5; }
    if (kind === -1) struck(i, f * 1.5);
    // Sparkstone sets its own kind off whatever the rock says.
    for (const j of r.around(s, i, far)) { const k = r.what(s, j); struck(j, k === r.SPARK || (k === r.KEG && kind !== r.SPARK) ? 1e300 : f, n); }
    save();
  }
  function shaft(i: number) {
    const col = i % r.COLS, row = r.rowOf(i), f = spend; spend = null; aim = null; f?.(); power(); bar();
    for (let d = 0; d < 8; d++) later.push({ t: d * 0.07, f: () => { for (const q of [col - 1, col, col + 1]) if (q >= 0 && q < r.COLS) { const j = r.at(row + d, q), [x, y] = spot(j); rubble(x, y, layer(row + d), 5, 1.3); struck(j, 1e300, 1); } api.chime(d + 2); if (!api.look.calm) shake = max(shake, 0.35); save(); } });
  }
  function buy(t: number) {
    const b = tools[t], x = b.x + b.w / 2, y = b.y + b.h / 2;
    if (!r.buy(s, t)) { sfx.nope(); toolPop[t] = -0.6; wake(); return; }
    toolPop[t] = 1; api.burst(x, y, [6, 0, 2, 4, 5][t], 0.8); sfx.build(); api.chime(4 + (s.lv[t] % 5)); api.buzz(12);
    const first = s.lv[t] === 1 && t === r.MOLE; if (first) { api.say("Hello!", ...molePos(), 4); buddy.wait = 0.4; } else if (t === r.BLAST && (s.lv[t] === 4 || s.lv[t] === 12)) api.say("Wider blasts", x, y - 30, 2); else if (s.lv[t] % 10 === 0) { api.say(`${r.TOOLS[t]} ${s.lv[t]}`, x, y - 30, 4); api.reward(4, 1, x, y); }
    dirty = true; save(); bar(); wake();
  }

  // The mole works only while someone is playing. It naps when left alone, and nothing happens while the game is closed.
  const molePos = (): [number, number] => [X(buddy.x), Y(buddy.y)];
  const awake = () => idle < NAP && !!s.lv[r.MOLE] && !sealing && !over;
  function work(dt: number) {
    buddy.swing = max(0, buddy.swing - dt * 3.2);
    const t = r.top(s); if (buddy.y < t - 1) buddy.y = t - 1;
    if (!awake() || api.host.closest("[inert]")) return;
    if (buddy.at < 0 || !r.bare(s, buddy.at)) {
      let best = -1, v = 1e9; for (let i = r.at(t, 0); i < r.at(t + rows() - 2, 0); i++) if (r.bare(s, i)) { const k = r.what(s, i), d = hypot((i % r.COLS) - buddy.x, r.rowOf(i) - buddy.y) + (k === r.BOULDER ? 6 : r.isGem(k) || r.isFossil(k) || k === r.CHEST ? -1.6 : 0); if (d < v) { v = d; best = i; } }
      buddy.at = best; if (best < 0) return;
    }
    // Stands in the open cell beside its block.
    const i = buddy.at, side = r.sides(i).filter((j) => r.empty(s, j) && r.rowOf(j) >= t - 1).sort((a, b) => hypot((a % r.COLS) - buddy.x, r.rowOf(a) - buddy.y) - hypot((b % r.COLS) - buddy.x, r.rowOf(b) - buddy.y))[0] ?? i - r.COLS, tx = side % r.COLS, ty = r.rowOf(side), d = hypot(tx - buddy.x, ty - buddy.y), go = min(d, dt * 6);
    if (d > 0.02) { buddy.x += ((tx - buddy.x) / d) * go; buddy.y += ((ty - buddy.y) / d) * go; return; }
    if ((buddy.wait -= dt) <= 0) { buddy.wait = 0.95; buddy.swing = 1; const [x, y] = spot(i); rubble(x, y, layer(r.rowOf(i)), 2, 0.6); struck(i, r.mole(s)); save(); }
  }

  // ---- drawing --------------------------------------------------------------------------------

  function sprite(id: string, size: number, pad: number, draw: (k: CanvasRenderingContext2D) => void) { let e = sprites.get(id); if (!e) { if (sprites.size > 500) sprites.clear(); e = document.createElement("canvas"); const z = ceil(size * dpr * pad); e.width = e.height = z; const k = e.getContext("2d")!; k.translate(z / 2, z / 2); k.scale((size * dpr) / 100, (size * dpr) / 100); k.translate(-50, -50); k.lineCap = k.lineJoin = "round"; draw(k); sprites.set(id, e); } return e; }
  const stampOn = (c: CanvasRenderingContext2D, id: string, x: number, y: number, size: number, draw: (k: CanvasRenderingContext2D) => void, scale = 1, pad = 1.2, turn = 0) => { const e = sprite(`${id}@${Math.round(size * dpr)}`, size, pad, draw), z = size * pad * scale; if (turn) { c.save(); c.translate(x, y); c.rotate(turn); c.drawImage(e, -z / 2, -z / 2, z, z); c.restore(); } else c.drawImage(e, x - z / 2, y - z / 2, z, z); };
  const stamp = (id: string, x: number, y: number, size: number, draw: (k: CanvasRenderingContext2D) => void, scale = 1, pad = 1.2, turn = 0) => stampOn(c, id, x, y, size, draw, scale, pad, turn);

  // The rock is painted once and kept; only what changes is painted again.
  const ground = { e: document.createElement("canvas"), from: -99 }; let dirty = true;
  function lay(first: number, last: number) {
    const e = ground.e, w = Math.round(gw * dpr), h = Math.round((last - first + 1) * u * dpr); if (e.width !== w || e.height !== h) { e.width = w; e.height = h; }
    const k = e.getContext("2d")!; k.setTransform(dpr, 0, 0, dpr, 0, 0); k.clearRect(0, 0, gw, h); ground.from = first; dirty = false;
    for (let row = max(0, first); row <= last; row++) for (let col = 0; col < r.COLS; col++) block(k, r.at(row, col), (col + 0.5) * u, (row - first + 0.5) * u);
  }
  function block(c: CanvasRenderingContext2D, i: number, x: number, y: number) {
      const row = r.rowOf(i), left = r.whole(s, i); if (left <= 0 || row < s.from) return;
      const kind = r.what(s, i), past = row < r.top(s), lit = past || r.seen(s, i), lay = layer(row), cave = r.hollow(kind), v = (i * 7) % 4, turf = row === 0;
      // A cave the lamp can see is only an outline in the dark.
      stampOn(c, `b${lay}:${v}:${lit && !cave ? kind : 0}:${turf}`, x, y, u, (k) => drawBlock(k, lay, v, cave ? 0 : kind, lit, turf));
      if (lit && cave) { c.fillStyle = TONES[lay][3]; c.globalAlpha = 0.6; c.beginPath(); c.arc(x, y, u * 0.3, 0, 7); c.fill(); c.globalAlpha = 1; if (kind === r.PAL) { c.fillStyle = "#FFF"; for (const q of [-1, 1]) { c.beginPath(); c.arc(x + q * u * 0.09, y, u * 0.05, 0, 7); c.fill(); } } }
      if (left < 1) { const hurt = 1 - left, step = hurt > 0.6 ? 3 : hurt > 0.3 ? 2 : 1; stampOn(c, `c${step}:${v}`, x, y, u, (k) => drawCracks(k, step * 0.3, v)); }
      if (!lit) { const far = r.seen(s, i, r.sight(s) + 1); c.fillStyle = TONES[lay][3]; c.globalAlpha = far ? 0.36 : 0.56; c.beginPath(); c.roundRect(x - u / 2, y - u / 2, u, u, u * 0.14); c.fill(); c.globalAlpha = 1;
        // A glimmer in the dark says that there is something, not what.
        if (kind > r.BOULDER && kind !== r.PAL) { const gl = u * 0.15; c.globalAlpha = far ? 0.9 : 0.55; c.fillStyle = "#FFF6D8"; c.beginPath(); for (let q = 0; q < 8; q++) { const a = (q * PI) / 4, z = q % 2 ? gl * 0.26 : gl; c.lineTo(x + ((i * 5) % 7 - 3) * u * 0.06 + sin(a) * z, y + ((i * 3) % 5 - 2) * u * 0.07 - Math.cos(a) * z); } c.fill(); c.globalAlpha = 1; } }
  }

  function draw(dt: number) {
    const S = api.look.scheme, W = api.width, ink = S.light ? "0,0,0" : "255,255,255";
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, api.height);
    // The shaft.
    c.save(); c.beginPath(); c.roundRect(gx, gy, gw, gh, 10); c.clip();
    const first = floor(cam) - 2, last = first + ceil(gh / u) + 3;
    for (let row = first; row <= last; row++) { const y = Y(row) - u / 2; c.fillStyle = row < 0 ? (S.light ? "#BFE3F2" : "#27485E") : TONES[layer(row)][3]; c.fillRect(gx, y - 1, gw, u + 2); }
    if (shake > 0) { shake = max(0, shake - dt * 1.9); c.translate(sin(shake * 90) * shake * 9, Math.cos(shake * 71) * shake * 7); }
    const top = r.top(s);
    if (dirty || ground.from !== first) lay(first, last);
    c.drawImage(ground.e, gx, Y(first) - u / 2, gw, (ground.e.height / dpr));
    for (const [i, v] of jolt) if (r.whole(s, i) > 0 && v > 0 && !api.look.calm) block(c, i, X(i % r.COLS) + sin(v * 22) * v * u * 0.05, Y(r.rowOf(i)));
    if (aim) for (let i = r.at(top, 0); i < r.at(last, 0); i++) if (r.bare(s, i)) { const [x, y] = spot(i); c.strokeStyle = "#FFE08A"; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x - u / 2 + 2, y - u / 2 + 2, u - 4, u - 4, u * 0.13); c.stroke(); }
    // Depth marks down the wall.
    c.font = "700 14px Figtree"; c.textAlign = "left"; c.textBaseline = "middle"; for (let row = max(10, ceil((first + 1) / 10) * 10); row <= last; row += 10) { const y = Y(row) - u / 2; c.fillStyle = "rgba(0,0,0,.6)"; c.beginPath(); c.roundRect(gx, y - 10, 50, 20, [0, 8, 8, 0]); c.fill(); c.fillStyle = row === api.best && row > 0 ? "#FFD779" : "#FFF"; c.fillText(`${row} m`, gx + 6, y + 1); }
    for (const f of fuses) { const [x, y] = spot(f.i); c.globalAlpha = 0.9; c.fillStyle = "#FFF3C4"; c.beginPath(); c.arc(x, y, u * 0.42, 0, 7); c.fill(); c.globalAlpha = 1; if (f.kind === -1) stamp("t2", x, y, u * 0.9, (k) => drawTool(k, 2, 50, 50, 100), 1 + sin(f.t * 30) * 0.08); }
    if (s.lv[r.MOLE]) { const [x, y] = molePos(), nap = !awake(); if (y > gy - u) { drawMole(c, x, y + u * 0.05, u * 0.86, buddy.swing, nap); if (nap && !over) { c.fillStyle = "#FFF"; c.font = `700 ${max(16, u * 0.3)}px Figtree`; c.textAlign = "center"; c.fillText("z", x + u * 0.36, y - u * 0.36); } } }
    for (let q = rings.length - 1; q >= 0; q--) { const g = rings[q]; g.t += dt * 3.4; if (g.t >= 1) { rings.splice(q, 1); continue; } c.globalAlpha = 1 - g.t; c.strokeStyle = "#FFE08A"; c.lineWidth = u * 0.22 * (1 - g.t) + 1; c.beginPath(); c.arc(g.x, g.y, g.size * (1 - (1 - g.t) ** 3), 0, 7); c.stroke(); c.globalAlpha = 1; }
    bits = bits.filter((b) => { b.t += dt; if (b.t >= b.life) return false; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; const z = b.size * (1 - (b.t / b.life) ** 3); c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = b.col; c.fillRect(-z / 2, -z / 2, z, z); c.restore(); return true; });
    if (flash > 0) { flash = max(0, flash - dt * 4); c.globalAlpha = flash * 0.5; c.fillStyle = "#FFF3C4"; c.fillRect(gx, gy, gw, gh); c.globalAlpha = 1; }
    c.restore();

    // The cart, the ore, and how far to the next layer.
    const [cx, cy] = cart(); cartPop = max(0, cartPop - dt * 5); drawCart(c, cx, cy - 1, 44 * (1 + (api.look.calm ? 0 : sin(cartPop * PI) * 0.16)), min(5, s.broken ? 1 + floor(Math.log10(s.ore + 1) * 1.3) : 0));
    if (shown !== s.ore) { const d = s.ore - shown; shown = abs(d) < max(1, s.ore * 0.002) ? s.ore : shown + d * min(1, dt * 12); }
    c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "700 24px Figtree"; const label = r.short(shown); c.fillText(label, cx + 30, cy + 1); const lw = c.measureText(label).width; c.fillStyle = S.soft; c.font = "600 16px Figtree"; c.fillText("ore", cx + 36 + lw, cy + 3);
    const next = (floor(s.deep / r.LAYER) + 1) * r.LAYER, bw = min(150, gw * 0.36), px = gx + gw - bw - 2; c.textAlign = "right"; c.fillStyle = S.soft; c.font = "600 16px Figtree"; c.fillText(`${next - s.deep} m to go`, gx + gw - 2, cy - 7); c.fillStyle = `rgba(${ink},.15)`; c.beginPath(); c.roundRect(px, cy + 7, bw, 8, 4); c.fill(); c.fillStyle = TONES[layer(next)][0]; c.beginPath(); c.roundRect(px, cy + 7, max(8, bw * (1 - (next - s.deep) / r.LAYER)), 8, 4); c.fill();

    // Tools to better. The fill shows how near the next one is.
    r.TOOLS.forEach((name, t) => {
      const b = tools[t], price = r.cost(s, t), full = price === Infinity, can = s.ore >= price, p = toolPop[t], k = api.look.calm ? 1 : 1 + sin(abs(p) * PI) * (p > 0 ? 0.08 : 0); toolPop[t] = p > 0 ? max(0, p - dt * 4) : min(0, p + dt * 4);
      c.save(); c.translate(b.x + b.w / 2 + (p < 0 && !api.look.calm ? sin(p * 30) * 4 : 0), b.y + b.h / 2); c.scale(k, k); c.translate(-b.w / 2, -b.h / 2);
      c.beginPath(); c.roundRect(0, 0, b.w, b.h, 10); c.fillStyle = S.panel; c.fill(); c.save(); c.clip(); c.fillStyle = S.accent; c.globalAlpha = can ? 0.3 : 0.16; const part = full ? 0 : min(1, shown / price); if (wide) c.fillRect(0, 0, b.w * part, b.h); else c.fillRect(0, b.h * (1 - part), b.w, b.h * part); c.restore(); c.beginPath(); c.roundRect(1, 1, b.w - 2, b.h - 2, 10); c.strokeStyle = can ? S.accent : S.line; c.lineWidth = can ? 3 : 1.5; c.stroke();
      const z = wide ? min(50, b.h * 0.8) : min(40, b.h - 46); stamp(`t${t}`, wide ? 10 + z / 2 : b.w / 2, wide ? b.h / 2 : z / 2 + 5, z, (q) => drawTool(q, t, 50, 50, 100));
      c.textBaseline = "middle"; c.textAlign = wide ? "left" : "center"; c.fillStyle = S.soft; c.font = `600 ${wide ? 17 : 14}px Figtree`; c.fillText(`${name} ${s.lv[t] || ""}`, wide ? z + 22 : b.w / 2, wide ? b.h / 2 + 1 : b.h - 33, b.w - 4);
      c.textAlign = wide ? "right" : "center"; c.fillStyle = can ? S.text : S.soft; c.font = "700 18px Figtree"; c.fillText(full ? "Full" : r.short(ceil(price)), wide ? b.w - 14 : b.w / 2, wide ? b.h / 2 + 1 : b.h - 14, b.w - 6); c.restore();
    });

    for (const f of finds) { const t = max(0, (f.t - 0.34) / 0.36), e = t * t, [hx, hy] = cart(), x = t ? f.hx + (hx - f.hx) * e : f.x, y = t ? f.hy + (hy - f.hy) * e : f.y, z = u * f.size * (1 - e * 0.5); if (f.pal >= 0) drawPal(c, f.pal, x, y, z * 1.2); else stamp(`f${f.kind}`, x, y, u * 0.7, (k) => drawFind(k, f.kind, 50, 50, 100), z / (u * 0.7), 1.1, f.a); }

    if (banner > 0) { banner = max(0, banner - dt); const a = min(1, banner / 0.4, (2 - banner) / 0.2), y = gy + gh * 0.3, h = 74; c.globalAlpha = a; c.fillStyle = TONES[layer(s.deep)][2]; c.fillRect(gx, y - h / 2, gw, h); c.fillStyle = TONES[layer(s.deep)][0]; c.fillRect(gx, y - h / 2, gw, 4); c.fillRect(gx, y + h / 2 - 4, gw, 4); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.font = "700 30px Figtree"; c.lineWidth = 6; c.strokeStyle = "rgba(20,12,24,.7)"; c.strokeText(bannerText, gx + gw / 2, y - 8); c.fillStyle = "#FFF"; c.fillText(bannerText, gx + gw / 2, y - 8); c.font = "600 16px Figtree"; c.lineWidth = 4; c.strokeText(`${floor(s.deep / r.LAYER) * r.LAYER} metres down`, gx + gw / 2, y + 20); c.fillText(`${floor(s.deep / r.LAYER) * r.LAYER} metres down`, gx + gw / 2, y + 20); c.globalAlpha = 1; }

    if (sealing) {
      panel = min(1, panel + dt * (api.look.calm ? 20 : 6)); const b = card(), far = max(s.base, s.deep); c.globalAlpha = panel * 0.6; c.fillStyle = S.bottom; c.fillRect(0, 0, W, api.height); c.globalAlpha = panel;
      c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 16); c.fillStyle = S.panel; c.fill(); c.strokeStyle = S.line; c.lineWidth = 2; c.stroke(); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "700 22px Figtree"; const m = b.x + b.w / 2; c.fillText(`Seal this mine at ${s.deep} m?`, m, b.y + 30, b.w - 24);
      c.font = "500 16px Figtree"; c.fillStyle = S.soft; c.fillText(`The next one starts at ${r.startAt(far)} m, with`, m, b.y + 60, b.w - 20); c.fillText(`tools to match, and all ore counts ×${r.bonus({ base: far }).toFixed(1)}.`, m, b.y + 82, b.w - 20);
      for (const [q, text] of ["Keep digging", "Seal it"].entries()) { c.beginPath(); c.roundRect(b.x + 16, b.y + 108 + q * 58, b.w - 32, 50, 12); if (q) { c.strokeStyle = S.line; c.lineWidth = 2; c.stroke(); } else { c.fillStyle = S.accent; c.fill(); } c.fillStyle = q ? S.text : S.onAccent; c.font = "700 19px Figtree"; c.fillText(text, m, b.y + 134 + q * 58); } c.globalAlpha = 1;
    }
  }

  let last = 0;
  function wake() { if (!frame && !bye) { last = frameNow(); frame = requestAnimationFrame(step); } }
  function step(now: number) {
    const dt = min(0.05, max(0, now - last) / 1000); last = now; frame = 0; calmFor += dt; idle = press ? 0 : idle + dt;
    const t = r.top(s); cam = abs(t - cam) < 0.004 ? t : cam + (t - cam) * min(1, dt * (api.look.calm ? 30 : 9));
    if (press && !press.tool && !sealing && (press.wait -= dt) <= 0) { const i = cell(press.x, press.y); press.wait = 1 / r.rate(s); if (i >= 0) strike(i); }
    const due = fuses.filter((f) => (f.t -= dt) <= 0); fuses = fuses.filter((f) => f.t > 0); due.forEach((f) => boom(f.i, f.kind, f.kind === -1 ? 0 : f.n));
    if (chain && !fuses.length && (chainAt -= dt) <= 0) { if (chain > 2) { const x = gx + gw / 2, y = gy + gh * 0.4; api.say(`Chain ×${chain}${chain > 11 ? "!" : ""}`, x, y, 4); api.reward(4, chain > 11 ? 3 : chain > 5 ? 2 : 1, x, y); if (chain > 7) api.sound("diamond"); } chain = 0; }
    const ready = later.filter((l) => (l.t -= dt) <= 0); later = later.filter((l) => l.t > 0); ready.forEach((l) => l.f());
    for (const [i, v] of jolt) { const n = v - dt * 6; if (n <= 0) jolt.delete(i); else jolt.set(i, n); }
    finds = finds.filter((f) => { f.t += dt; if (f.t < 0.34) { f.vy += u * 22 * dt; f.x = min(gx + gw, max(gx, f.x + f.vx * dt)); f.y += f.vy * dt; f.a += f.vx * 0.0016; f.hx = f.x; f.hy = f.y; } if (f.t < 0.7) return true; cartPop = 1; api.sound("gem", 0.35); return false; });
    work(dt); draw(dt);
    if (press || awake() || cam !== t || fuses.length || chain || later.length || jolt.size || finds.length || bits.length || rings.length || shown !== s.ore || shake > 0 || flash > 0 || banner > 0 || cartPop > 0 || buddy.swing > 0 || toolPop.some((p) => p) || (sealing && panel < 1)) frame ||= requestAnimationFrame(step);
  }

  // ---- touch ----------------------------------------------------------------------------------

  const point = (e: PointerEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.x, e.clientY - b.y]; };
  const down = (e: PointerEvent) => {
    if (over || press || (e.pointerType === "mouse" && e.button)) return;
    const [x, y] = point(e); idle = 0;
    if (sealing) {
      const b = card(); if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) sealing = false;
      else if (y >= b.y + 108 && y < b.y + 158) sealing = false; else if (y >= b.y + 166 && y < b.y + 216) { seal(); return; } else return;
      api.sound("deselect"); bar(); wake(); return;
    }
    const t = tools.findIndex((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    canvas.setPointerCapture(e.pointerId);
    if (t >= 0) { press = { x, y, wait: 9, tool: true }; buy(t); return; }
    const i = cell(x, y);
    if (aim) {
      if (i < 0) { aim = null; unspend(); bar(); wake(); return; }
      if (aim === "shaft") { shaft(i); wake(); return; }
      aim = null; s.bombs--; fuses.push({ i, kind: -1, t: 0.4, n: 0 }); api.sound("select"); save(); bar(); wake(); return;
    }
    press = { x, y, wait: 0.3, tool: false };
    if (i >= 0 && !strike(i) && !r.empty(s, i)) { jolt.set(i, 1); api.sound("blocked", 0.35); }
    wake();
  };
  const move = (e: PointerEvent) => { if (!press || press.tool) return; const was = cell(press.x, press.y); [press.x, press.y] = point(e); const i = cell(press.x, press.y); if (i !== was && i >= 0 && r.bare(s, i) && press.wait > 0.06) press.wait = 0.06; wake(); };
  const up = () => { press = null; wake(); };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

  function seal() {
    sealing = false; over = true; fuses = []; bar(); const n = 7, found = s.fossils.reduce((a, b) => a + b, 0);
    for (let q = 0; q < n; q++) later.push({ t: q * 0.09, f: () => { const x = X(q), y = gy + gh * 0.5; rubble(x, y, layer(s.deep), 10, 1.3); api.burst(x, y, q, 1); api.chime(3 + q); } });
    later.push({ t: n * 0.09 + 0.5, f: () => api.end({ won: true, title: "Mine sealed", text: `The next mine starts at ${r.startAt(max(s.base, s.deep))} m, and its ore counts ×${r.bonus({ base: max(s.base, s.deep) }).toFixed(1)}.`, figures: [["Ore dug", r.short(s.dug)], ["Fossils", `${found}`]] }) });
    api.sound("surge"); api.buzz(20); wake();
  }

  layout(); bar(); power();

  return {
    destroy() { bye = true; cancelAnimationFrame(frame); jc.destroy(); canvas.remove(); },
    resize: layout, relook() { sprites = new Map(); dirty = true; wake(); },
    demo(): Gesture | null {
      if (over || press || fuses.length || later.length || abs(cam - r.top(s)) > 0.1) return null;
      if (sealing) { const b = card(); return [[b.x + b.w / 2, b.y + 132]]; }
      const t = aim ? -1 : r.wish(s); if (t >= 0) { const b = tools[t]; return [[b.x + b.w / 2, b.y + b.h / 2]]; }
      const i = r.pickCell(s, max(2, floor(gh / u - 1.2))); return i >= 0 ? [spot(i)] : null;
    },
  };
}

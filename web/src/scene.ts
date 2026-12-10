// Everything that moves on the board, drawn by PixiJS. It knows nothing about rules: the game changes
// first, then the scene is told what happened and plays it out.
import { Application, CanvasSource, Container, Rectangle, Sprite, Text, Texture, TextureSource } from "pixi.js";
import { canvas, chipRamp, DEPTH_X, DEPTH_Y, DIAMOND, gemCanvas, glowCanvas, type Look, MARGIN, ramps, RATIO, ringCanvas, shardCanvas, starCanvas, TileArt } from "./art";
import { Core, type WebGame } from "./core";

const LIFT = 0.05, POP = 0.2, HOLD = 0.17, FLY = 0.46, DIM = 0.42, HINT = 6, PAD = 0.3;
const { abs, cos, exp, hypot, max, min, PI, sin } = Math;
const clamp = (v: number, lo: number, hi: number) => min(max(v, lo), max(lo, hi));
const f = (lo: number, hi: number) => lo + (hi - lo) * Math.random();
const outBack = (t: number) => { const k = t - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };
const ease = (t: number) => t * t * (3 - 2 * t);
const approach = (v: number, to: number, rate: number, dt: number) => { const n = to + (v - to) * exp(-rate * dt); return abs(n - to) < 0.004 ? to : n; };

class Tile {
  present = true; dim = 0; dimTo = 0; lift = 0; liftTo = 0; partner = 0; partnerTo = 0; shake = 0; delay = 0; deal = 1; appear = 1; dragX = 0; dragY = 0;
  readonly shadow = new Sprite(); readonly body = new Container(); readonly face = new Sprite(); readonly dark = new Sprite(); readonly light = new Sprite(); readonly rim = new Sprite();
  constructor() { this.light.blendMode = "add"; this.body.addChild(this.face, this.dark, this.light, this.rim); }
}
interface Mover { body: Container; face: Sprite; shadow: Sprite; key: number; x: number; y: number; toX: number; toY: number; tilt: number }
interface Match { a: Mover; b: Mover; cx: number; cy: number; travel: number; gem: number; gems: number; diamonds: number; combo: number; t: number }
interface Bit { s: Sprite; flare?: Sprite; vx: number; vy: number; size: number; spin: number; flip: number; flipSpeed: number; life: number; gravity: number; drag: number; star: boolean; delay: number; t: number }
interface Fly { gem: number; x: number; y: number; size: number; delay: number; bend: number; t: number; body: Container; stone: Sprite; halo: Sprite; glint: Sprite }
interface Wave { x: number; y: number; colour: string; strength: number; push: number; reach: number; t: number }
interface Flash { glow: Sprite; ring: Sprite; size: number; t: number }
interface Words { text: Text; y: number; size: number; t: number }

export interface Listener { contact(combo: number, diamonds: number): void; landed(): void }

export class Scene {
  listener: Listener = { contact() {}, landed() {} };
  effects = "FULL"; speed = 1; dimLocked = true; accent = "#ffffff"; shade = "#0A1B18"; light = false;
  gemX = 0; gemY = 0;
  private app = new Application();
  private board = new Container(); private fx = new Container();
  private tiles: Tile[] = [];
  private game: WebGame | null = null;
  private matches: Match[] = []; private bits: Bit[] = []; private flying: Fly[] = []; private waves: Wave[] = []; private flashes: Flash[] = []; private words: Words[] = [];
  private selected = -1; private hintA = -1; private hintB = -1; private hintT = 0; private hintStays = false;
  private shuffleT = -1; private after: (() => void) | null = null;
  private area = { l: 0, t: 0, r: 0, b: 0 };
  private base = 60; private ox = 0; private oy = 0; private panX = 0; private panY = 0;
  zoom = 1;
  private look: Look | null = null; private artW = 0; private sheet: TextureSource | null = null; private frames = new Map<number, Texture>();
  private maskT = Texture.EMPTY; private rimT = Texture.EMPTY; private shadowT = Texture.EMPTY;
  private gemT: Texture[] = []; private shardT: Texture[][] = []; private chipT: Texture[] = [];
  private glow = Texture.EMPTY; private star = Texture.EMPTY; private ring = Texture.EMPTY;
  private stale: (() => void)[] = [];
  private last = 0; private looping = false; private ready = false;
  /** Called after every drawn frame that moved something, so page elements can follow. */
  onSettled = () => {};

  async start(host: HTMLElement) {
    await this.app.init({ backgroundAlpha: 0, antialias: true, autoDensity: true, resolution: min(window.devicePixelRatio || 1, 3), resizeTo: host, autoStart: false, sharedTicker: false, preference: "webgl" });
    this.app.ticker.stop();
    host.appendChild(this.app.canvas);
    this.app.canvas.setAttribute("aria-hidden", "true");
    this.app.stage.addChild(this.board, this.fx);
    this.app.stage.eventMode = "none";
    const tex = (c: HTMLCanvasElement) => Texture.from(c);
    this.glow = tex(glowCanvas(256)); this.star = tex(starCanvas(96)); this.ring = tex(ringCanvas(512));
    this.gemT = ramps.map((_, i) => tex(gemCanvas(i, 220)));
    this.shardT = ramps.map((r) => Array.from({ length: 7 }, () => tex(shardCanvas(r, 110, Math.random))));
    this.ready = true;
    this.wake();
  }

  get tileW() { return this.base * this.zoom; }
  get busy() {
    return !!(this.matches.length || this.bits.length || this.flying.length || this.waves.length || this.flashes.length || this.words.length) || this.shuffleT >= 0 || (this.hintA >= 0 && this.hintT < HINT) ||
      this.tiles.some((t) => t.present && (t.deal < 1 || t.appear < 1 || t.shake > 0 || abs(t.dim - t.dimTo) > 0.004 || abs(t.lift - t.liftTo) > 0.004 || abs(t.partner - t.partnerTo) > 0.004));
  }
  /** Tiles the scene is showing. */
  get showing() { return this.tiles.flatMap((t, i) => (t.present ? [i] : [])); }

  /** Draws until nothing moves, then stops, so an idle board costs no power. */
  wake() {
    if (this.looping || !this.ready) return;
    this.looping = true; this.last = 0;
    const step = (now: number) => {
      const dt = this.last ? (now - this.last) / 1000 : 1 / 60;
      this.last = now;
      this.looping = false; // if a frame fails, the next touch starts drawing again
      this.update(min(dt, 0.05));
      this.draw();
      this.app.render();
      this.looping = true;
      this.stale.splice(0).forEach((f) => f());
      if (this.busy) requestAnimationFrame(step); else { this.looping = false; this.onSettled(); }
    };
    requestAnimationFrame(step);
  }

  // ---- being told things ----------------------------------------------------------------------

  setLook(l: Look) {
    if (JSON.stringify(l) === JSON.stringify(this.look)) return;
    this.look = l; this.artW = 0;
    // Chips of the old material still in the air go with it.
    const gone = this.chipT;
    this.bits = this.bits.filter((b) => { if (!gone.includes(b.s.texture)) return true; b.s.destroy({ children: true }); return false; });
    this.stale.push(() => gone.forEach((t) => t.destroy(true)));
    this.chipT = Array.from({ length: 4 }, () => Texture.from(shardCanvas(chipRamp(l.material), 70, Math.random)));
    this.wake();
  }

  resize(l: number, t: number, r: number, b: number) { this.area = { l, t, r, b }; if (this.ready) this.app.resize(); this.fit(); this.wake(); }

  private fit() {
    const g = this.game, a = this.area, w = a.r - a.l, h = a.b - a.t;
    if (!g || w <= 0 || h <= 0) return;
    const cols = (max(...g.xs) + 2) / 2, rows = (max(...g.ys) + 2) / 2, top = max(...g.zs);
    this.base = min(w / (cols + DEPTH_X * (top + 1) + 0.1), h / (rows * RATIO + DEPTH_Y * (top + 1) + 0.1), 96);
    this.ox = (a.l + a.r) / 2 - (cols * this.base) / 2 + (DEPTH_X * this.base * (top - 1)) / 2;
    this.oy = (a.t + a.b) / 2 - (rows * this.base * RATIO) / 2 + (DEPTH_Y * this.base * (top - 1)) / 2;
    this.clampPan();
  }

  /** All tile pictures on one sheet, so the GPU draws the whole board in a few calls. */
  private prepare() {
    const want = min(this.tileW * this.app.renderer.resolution, 300);
    if (!this.look || (this.artW && abs(this.artW - want) < 1)) return;
    this.artW = want;
    const art = new TileArt(this.look, want), pad = Math.ceil(want * PAD), cw = art.bw + 2, ch = art.bh + 2, cols = 12;
    const faces = [...new Set(this.game!.faces)], kinds = faces.flatMap((k) => [k * 2, k * 2 + 1]);
    const rows = Math.ceil((kinds.length + 2) / cols);
    const [e, c] = canvas(max(cols * cw, art.bw + 2 * pad), rows * ch + art.bh + 2 * pad);
    const old = this.sheet, source = new CanvasSource({ resource: e });
    const at = (i: number, draw: () => void) => { const x = (i % cols) * cw, y = Math.floor(i / cols) * ch; c.save(); c.translate(x, y); draw(); c.restore(); return new Texture({ source, frame: new Rectangle(x, y, art.bw, art.bh) }); };
    // The last frame still refers to the old sheet, so it goes only after the next one is drawn.
    if (old) { const gone = [...this.frames.values(), this.maskT, this.rimT, this.shadowT]; this.stale.push(() => { gone.forEach((t) => t.destroy()); old.destroy(); }); }
    this.frames.clear();
    kinds.forEach((k, i) => this.frames.set(k, at(i, () => art.tile(c, k >> 1, k % 2 === 1))));
    this.maskT = at(kinds.length, () => art.mask(c)); this.rimT = at(kinds.length + 1, () => art.rim(c));
    c.save(); c.translate(0, rows * ch); art.shadow(c); c.restore();
    this.shadowT = new Texture({ source, frame: new Rectangle(0, rows * ch, art.bw + 2 * pad, art.bh + 2 * pad) });
    this.sheet = source;
    for (const m of this.matches) for (const v of [m.a, m.b]) { v.face.texture = this.frames.get(v.key)!; v.shadow.texture = this.shadowT; v.face.scale.set(this.tileW / want); v.shadow.scale.set(this.tileW / want); }
    this.dress();
  }

  private key(i: number) { const g = this.game!; return g.faces[i] * 2 + (g.crystal[i] ? 1 : 0); }
  private picture(i: number) { return this.frames.get(this.key(i))!; }
  private dress() { if (!this.frames.size) return; this.tiles.forEach((t, i) => { t.face.texture = this.picture(i); t.dark.texture = t.light.texture = this.maskT; t.rim.texture = this.rimT; t.shadow.texture = this.shadowT; }); }

  /** Shadows of a whole layer lie under all its tiles, so they never fall on neighbours at the same height. */
  private stack() { const g = this.game!; this.tiles.forEach((t, i) => { const z = g.zs[i] * 100000 + g.ys[i] * 100 + g.xs[i]; t.shadow.zIndex = g.zs[i] * 100000; t.body.zIndex = z + 50000; }); this.board.sortableChildren = true; }

  show(g: WebGame, deal: boolean) {
    this.game = g;
    this.board.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.fx.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.matches = []; this.bits = []; this.flying = []; this.waves = []; this.flashes = []; this.words = [];
    this.selected = this.hintA = this.hintB = -1; this.shuffleT = -1; this.after = null; this.zoom = 1; this.panX = this.panY = 0; this.artW = 0;
    this.tiles = g.faces.map(() => new Tile());
    this.tiles.forEach((t) => this.board.addChild(t.shadow, t.body));
    this.fit(); this.stack();
    const cx = max(...g.xs) / 2, cy = max(...g.ys) / 2;
    this.tiles.forEach((t, i) => {
      t.present = g.present[i]; t.dimTo = t.present && !g.free[i] ? 1 : 0;
      if (deal && this.effects !== "OFF") { t.deal = 0; t.delay = g.zs[i] * 0.12 + hypot(g.xs[i] - cx, g.ys[i] - cy) * 0.022; } else t.dim = t.dimTo;
    });
    this.wake();
  }

  private sync(g: WebGame) { this.game = g; this.tiles.forEach((t, i) => { t.present = g.present[i]; t.dimTo = t.present && !g.free[i] ? 1 : 0; }); }

  select(i: number, partners: number[] = []) {
    if (this.tiles[this.selected]) this.tiles[this.selected].liftTo = 0;
    this.tiles.forEach((t, k) => (t.partnerTo = partners.includes(k) ? 1 : 0));
    this.selected = i;
    if (this.tiles[i]) { this.tiles[i].liftTo = 1; if (this.effects !== "OFF") this.tiles[i].lift = max(this.tiles[i].lift, 0.35); }
    this.wake();
  }
  /** Makes a pair pulse for a few seconds; with stay it then holds a steady glow, which costs no frames. */
  hint(a: number, b: number, stay = false) { this.hintA = a; this.hintB = b; this.hintT = 0; this.hintStays = stay; this.wake(); }
  clearHint() { this.hintA = this.hintB = -1; }
  blocked(i: number, by: number[]) { this.tiles[i].shake = 1; by.forEach((k) => (this.tiles[k].shake = max(this.tiles[k].shake, 0.55))); this.wake(); }
  drag(i: number, dx: number, dy: number) { const t = this.tiles[i]; if (t) { t.dragX = dx; t.dragY = dy; this.wake(); } }
  /** A shuffle still gathering tiles counts as done from now on; only the movement plays out. */
  private settleShuffle() { this.after?.(); this.after = null; }

  match(before: WebGame, after: WebGame, a: number, b: number) {
    this.settleShuffle(); this.prepare();
    const w = this.tileW, [ax, ay] = this.centre(a), [bx, by] = this.centre(b), left = ax <= bx;
    const cx = clamp((ax + bx) / 2, this.area.l + w * 1.1, this.area.r - w * 1.1), cy = (ay + by) / 2, gem = Core.faceGem(before.faces[a]), gained = after.lastGems;
    const mover = (i: number, x: number, y: number, side: number): Mover => {
      const body = new Container(), sh = new Sprite(this.shadowT), s = new Sprite(this.picture(i)), k = w / this.artW;
      s.anchor.set(0.5); sh.anchor.set(0.5); s.scale.set(k); sh.scale.set(k); sh.position.set(w * 0.06, w * 0.14);
      body.addChild(sh, s); this.fx.addChild(body); body.visible = this.effects !== "OFF";
      return { body, face: s, shadow: sh, key: this.key(i), x, y, toX: cx + side * w * 0.5, toY: cy, tilt: side };
    };
    const ma = mover(a, ax, ay, left ? -1 : 1), mb = mover(b, bx, by, left ? 1 : -1);
    for (const i of [a, b]) Object.assign(this.tiles[i], { dragX: 0, dragY: 0, lift: 0 });
    this.select(-1); this.clearHint(); this.sync(after);
    this.matches.push({ a: ma, b: mb, cx, cy, travel: 0.17 + min(hypot(ax - bx, ay - by) / w, 8) * 0.014, gem, gems: gained[gem] || 1, diamonds: gained[DIAMOND], combo: after.combo, t: 0 });
    this.wake();
  }

  undoMatch(g: WebGame, a: number, b: number) {
    this.settleShuffle(); this.select(-1); this.clearHint(); this.sync(g);
    for (const i of [a, b]) { this.tiles[i].appear = this.effects === "OFF" ? 1 : 0; this.tiles[i].dim = 0; }
    this.wake();
  }

  shuffle(g: WebGame) {
    this.settleShuffle(); this.select(-1); this.clearHint();
    const swap = () => { this.sync(g); this.stack(); this.dress(); this.tiles.forEach((t) => (t.dim = t.dimTo)); };
    if (this.effects === "OFF") swap(); else { this.after = swap; if (this.shuffleT < 0 || this.shuffleT >= 0.5) this.shuffleT = 0; }
    this.wake();
  }

  // ---- where things are -----------------------------------------------------------------------

  /** Middle of a tile's face, in page pixels. */
  centre(i: number): [number, number] {
    const g = this.game!, b = this.base, mx = (this.area.l + this.area.r) / 2, my = (this.area.t + this.area.b) / 2;
    const x = this.ox + (g.xs[i] / 2 + 0.5) * b - g.zs[i] * DEPTH_X * b, y = this.oy + (g.ys[i] / 2 + 0.5) * b * RATIO - g.zs[i] * DEPTH_Y * b;
    return [(x - mx) * this.zoom + mx + this.panX, (y - my) * this.zoom + my + this.panY];
  }

  /** The topmost tile under a finger, with a little forgiveness around the edges. */
  hit(x: number, y: number, ignore = -1) {
    const g = this.game, w = this.tileW, h = w * RATIO;
    if (!g) return -1;
    let best = -1, near = w * 0.4, close = -1;
    this.tiles.forEach((t, i) => {
      if (!t.present || i === ignore) return;
      const [cx, cy] = this.centre(i), dx = abs(x - cx) - w / 2;
      if (dx <= 0 && y >= cy - h / 2 && y <= cy + h / 2 + DEPTH_Y * w && (best < 0 || g.zs[i] >= g.zs[best])) best = i;
      const d = hypot(max(0, dx), max(0, abs(y - cy) - h / 2));
      if (d < near) { near = d; close = i; }
    });
    return best >= 0 ? best : close;
  }

  transform(fx: number, fy: number, dx: number, dy: number, scale: number) {
    const z = clamp(this.zoom * scale, 1, 3.2), k = z / this.zoom, mx = (this.area.l + this.area.r) / 2, my = (this.area.t + this.area.b) / 2;
    this.panX = (this.panX - (fx - mx)) * k + (fx - mx) + dx; this.panY = (this.panY - (fy - my)) * k + (fy - my) + dy; this.zoom = z;
    this.clampPan(); this.zooming = true; this.wake();
  }
  private zooming = false;
  /** Redraws tile pictures at the new size once zooming stops, so they stay sharp. */
  settleZoom() { this.zooming = false; this.wake(); }
  private clampPan() { const a = this.area, mx = ((a.r - a.l) * (this.zoom - 1)) / 2, my = ((a.b - a.t) * (this.zoom - 1)) / 2; this.panX = clamp(this.panX, -mx, mx); this.panY = clamp(this.panY, -my, my); }

  // ---- time -----------------------------------------------------------------------------------

  private update(dt: number) {
    const m = dt * this.speed, off = this.effects === "OFF";
    for (const t of this.tiles) {
      if (t.deal < 1) { if (t.delay > 0) t.delay -= m; else t.deal = min(1, t.deal + m / 0.3); }
      if (t.appear < 1) t.appear = min(1, t.appear + m / 0.24);
      if (off) { t.dim = t.dimTo; t.lift = t.liftTo; t.partner = t.partnerTo; }
      else { if (t.deal >= 0.9) t.dim = approach(t.dim, t.dimTo, 9, m); t.lift = approach(t.lift, t.liftTo, 26, dt); t.partner = approach(t.partner, t.partnerTo, 14, dt); }
      if (t.shake > 0) t.shake = max(0, t.shake - dt / 0.34);
    }
    if (this.hintA >= 0) { this.hintT = min(HINT, this.hintT + dt); if (this.hintT >= HINT && !this.hintStays) this.clearHint(); }
    if (this.shuffleT >= 0) { this.shuffleT += m / 0.85; if (this.shuffleT >= 0.5) this.settleShuffle(); if (this.shuffleT >= 1) this.shuffleT = -1; }
    this.matches = this.matches.filter((x) => { x.t += m; if (x.t < (off ? 0 : LIFT + x.travel)) return true; x.a.body.destroy({ children: true }); x.b.body.destroy({ children: true }); this.burst(x); return false; });
    this.bits = this.bits.filter((b) => {
      b.t += dt;
      if (b.t > b.delay) { const k = exp(-b.drag * dt); b.vx *= k; b.vy = b.vy * k + b.gravity * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.angle += b.spin * dt; b.flip += b.flipSpeed * dt; }
      if (b.t <= b.life + b.delay) return true;
      b.s.destroy({ children: true }); return false;
    });
    this.flying = this.flying.filter((x) => { x.t += m; if (x.t - x.delay < POP + HOLD + FLY) return true; x.body.destroy({ children: true }); this.listener.landed(); return false; });
    this.waves = this.waves.filter((w) => (w.t += m) <= 1.1);
    this.flashes = this.flashes.filter((x) => { x.t += dt; if (x.t <= 0.55) return true; x.glow.destroy(); x.ring.destroy(); return false; });
    this.words = this.words.filter((x) => { x.t += dt; if (x.t <= 0.95) return true; x.text.destroy(true); return false; });
  }

  private bit(tex: Texture, x: number, y: number, o: Partial<Bit> & { size: number; life: number }, colour?: string, angle = 0) {
    const s = new Sprite(tex), star = tex === this.star;
    s.anchor.set(0.5); s.position.set(x, y); s.angle = angle; s.visible = false;
    if (colour) s.tint = colour;
    if (star && !this.light) s.blendMode = "add";
    const b: Bit = { s, vx: 0, vy: 0, spin: 0, flip: 0, flipSpeed: 0, gravity: 0, drag: 0, star, delay: 0, t: 0, ...o };
    if (b.flipSpeed) { b.flare = new Sprite(tex); b.flare.anchor.set(0.5); b.flare.blendMode = "add"; b.flare.alpha = 0; s.addChild(b.flare); }
    this.fx.addChild(s); this.bits.push(b);
  }

  private scatter(gem: number, x: number, y: number, w: number, n: number, power: number) {
    for (let i = 0; i < n; i++) {
      const a = f(0, 2 * PI), v = w * f(3, 11) * power, s = this.shardT[gem];
      this.bit(s[i % s.length], x + cos(a) * w * 0.25, y + sin(a) * w * 0.3, { vx: cos(a) * v, vy: sin(a) * v - w * 3.2, size: w * f(0.2, 0.52), spin: f(-320, 320), flip: f(0, 6.28), flipSpeed: f(5, 13), life: f(0.55, 1.05), gravity: w * 20, drag: 1.5 }, undefined, (a * 180) / PI + 90 + f(-25, 25));
    }
  }

  /** The two tiles have met: crack them open. */
  private burst(m: Match) {
    this.listener.contact(m.combo, m.diamonds);
    const r = ramps[m.gem], w = min(this.tileW, 120), heat = min(m.combo, 14) / 14, full = this.effects === "FULL";
    if (this.effects !== "OFF") {
      const glow = new Sprite(this.glow), ring = new Sprite(this.ring);
      for (const s of [glow, ring]) { s.anchor.set(0.5); s.position.set(m.cx, m.cy); s.tint = r[2]; if (!this.light) s.blendMode = "add"; this.fx.addChild(s); }
      ring.visible = full;
      this.flashes.push({ glow, ring, size: w * (2.1 + heat * 0.7), t: 0 });
      this.waves.push({ x: m.cx, y: m.cy, colour: r[2], strength: full ? 0.16 + heat * 0.3 : 0.12, push: full ? 0.045 + heat * 0.03 : 0, reach: full ? 4.5 + heat * 9 : 4, t: 0 });
    }
    if (full) {
      this.scatter(m.gem, m.cx, m.cy, w, 15 + Math.floor(heat * 16), 1 + heat * 0.35);
      if (m.diamonds) this.scatter(DIAMOND, m.cx, m.cy, w, 16 * m.diamonds, 1.3);
      for (let i = 0; i < 8; i++) { const a = f(0, 2 * PI), v = w * f(2.5, 7); this.bit(this.chipT[i % 4], m.cx + f(-0.5, 0.5) * w, m.cy + f(-0.6, 0.6) * w, { vx: cos(a) * v, vy: sin(a) * v - w * 2, size: w * f(0.1, 0.2), spin: f(-500, 500), flip: f(0, 6), flipSpeed: f(4, 12), life: f(0.4, 0.65), gravity: w * 22, drag: 1.6 }, undefined, f(0, 360)); }
      for (let i = 0; i < 9 + heat * 8; i++) { const a = f(0, 2 * PI), q = w * f(0.3, 1.7 + heat * 0.6); this.bit(this.star, m.cx + cos(a) * q * 0.5, m.cy + sin(a) * q * 0.5, { vx: cos(a) * q * 1.6, vy: sin(a) * q * 1.6, size: w * f(0.16, 0.42), spin: f(-40, 40), life: f(0.35, 0.7), drag: 3, delay: f(0, 0.22) }, r[i % 2 ? 2 : 3], f(-15, 15)); }
    }
    const n = min(m.gems, 4), all = n + m.diamonds, half = ((all - 1) / 2) * w * 0.62 + w * 0.5, gx = clamp(m.cx, this.area.l + half, this.area.r - half);
    for (let k = 0; k < all; k++) {
      const gem = k >= n ? DIAMOND : m.gem, off = (k - (all - 1) / 2) * w * 0.62;
      const body = new Container(), stone = new Sprite(this.gemT[gem]), halo = new Sprite(this.glow), glint = new Sprite(this.star);
      for (const s of [halo, stone, glint]) { s.anchor.set(0.5); body.addChild(s); }
      halo.tint = ramps[gem][1]; halo.alpha = 0.47; glint.blendMode = "add"; if (!this.light) halo.blendMode = "add"; halo.visible = this.effects !== "OFF"; body.visible = false;
      this.fx.addChild(body);
      this.flying.push({ gem, x: gx + off, y: m.cy - abs(off) * 0.12, size: w * (k >= n ? 1 : k ? 0.7 : 0.92), delay: k * 0.06, bend: f(-1, 1), t: 0, body, stone, halo, glint });
    }
    if (m.combo >= 2 && this.effects !== "OFF") {
      const size = w * (0.5 + heat * 0.25), text = new Text({ text: `×${m.combo}`, style: { fontFamily: "Figtree", fontWeight: "700", fontSize: size, fill: r[3], stroke: { color: r[0], width: size * 0.24, join: "round" } } });
      text.anchor.set(0.5, 0.8); text.position.set(m.cx, m.cy - w * 0.95); this.fx.addChild(text); this.words.push({ text, y: text.y, size, t: 0 });
    }
  }

  /** Gems pour across the screen when a board is cleared. */
  celebrate(gems: number[]) {
    if (this.effects !== "FULL") return;
    const W = this.app.screen.width, H = this.app.screen.height, w = 46, across = min(W, H * 1.2), pool = gems.flatMap((n, g) => Array<number>(min(n, 10)).fill(g));
    const pick = () => pool[Math.floor(Math.random() * pool.length)] ?? DIAMOND;
    for (let i = 0; i < 46; i++) { const l = i % 2 === 0; this.bit(this.gemT[pick()], l ? -w / 2 : W + w / 2, H * f(0.55, 0.8), { vx: (l ? 1 : -1) * across * f(0.5, 1.5), vy: -H * f(0.55, 1.15), size: w * f(0.45, 0.95), spin: f(-260, 260), flip: f(0, 6), flipSpeed: f(2, 6), life: 2.6, gravity: H * 1.25, drag: 0.5, delay: i * 0.018 }, undefined, f(0, 360)); }
    for (let i = 0; i < 30; i++) this.bit(this.star, W * f(0.05, 0.95), H * f(0.08, 0.6), { size: w * f(0.3, 0.8), spin: 20, life: f(0.5, 0.9), delay: f(0.1, 1.7) }, ramps[pick()][2], f(-10, 10));
    this.wake();
  }

  // ---- drawing --------------------------------------------------------------------------------

  private draw() {
    const g = this.game;
    if (!g || !this.look) return;
    if (!this.zooming || !this.artW) this.prepare();
    const w = this.tileW, k = w / this.artW, mx = (this.area.l + this.area.r) / 2, my = (this.area.t + this.area.b) / 2;
    this.tiles.forEach((t, i) => {
      t.body.visible = t.shadow.visible = t.present;
      if (!t.present) return;
      let [x, y] = this.centre(i), s = 1;
      if (t.deal < 1) { const e = 1 - (1 - t.deal) ** 3; y -= (1 - e) * w * 1.5; s += (1 - e) * 0.14; }
      if (t.appear < 1) s *= 0.6 + 0.4 * outBack(t.appear);
      if (t.lift > 0) { y -= t.lift * w * 0.09; x -= t.lift * w * 0.02; s += t.lift * 0.05; }
      if (t.shake > 0) x += sin(t.shake * 17) * t.shake * w * 0.06;
      x += t.dragX; y += t.dragY;
      if (this.shuffleT >= 0) {
        const first = this.shuffleT < 0.5, q = first ? ease(this.shuffleT * 2) : 1 - ease((this.shuffleT - 0.5) * 2), a = q * 2.4 * (first ? 1 : -1), rx = (x - mx) * (1 - q * 0.78), ry = (y - my) * (1 - q * 0.78);
        x = mx + rx * cos(a) - ry * sin(a); y = my + rx * sin(a) + ry * cos(a); s *= 1 - q * 0.18;
      }
      let glow = 0, colour = "#ffffff";
      for (const v of this.waves) {
        const dx = x - v.x, dy = y - v.y, d = hypot(dx, dy) / w;
        if (d >= v.reach) continue;
        const fall = 1 - d / v.reach, push = 1 - abs(d - v.t * 15) / 1.8, near = 1 - abs(d - v.t * 15) / 2;
        if (near > 0 && near * v.strength * fall > glow) { glow = near * v.strength * fall; colour = v.colour; }
        if (push > 0 && d > 0.01) { const a = (push * push * v.push * fall) / d; x += dx * a; y += dy * a; }
      }
      const a = min(1, t.deal * 2.2) * min(1, t.appear * 2.5), q = s * k, l = x - (w / 2) * s - MARGIN * this.artW * q, tp = y - (w * RATIO * s) / 2 - MARGIN * this.artW * q;
      const top = i === this.selected, held = t.dragX || t.dragY, up = t.lift * w * 0.06 + (held ? w * 0.06 : 0), base = g.zs[i] * 100000;
      t.body.position.set(l, tp); t.body.scale.set(q); t.body.alpha = a; t.body.zIndex = top ? 9e8 + 1 : base + 50000 + g.ys[i] * 100 + g.xs[i];
      const pad = Math.ceil(this.artW * PAD) * q;
      t.shadow.position.set(l - pad + up * 0.6, tp - pad + up * 1.6); t.shadow.scale.set(q); t.shadow.alpha = a * (this.light ? 0.67 : 1); t.shadow.zIndex = top ? 9e8 : base;
      t.dark.tint = this.shade; t.dark.alpha = this.dimLocked ? DIM * t.dim : 0; t.dark.visible = t.dark.alpha > 0.004;
      t.light.tint = colour; t.light.alpha = glow; t.light.visible = glow > 0.004;
      const hinted = i === this.hintA || i === this.hintB, rim = max(t.lift, t.partner * 0.75, !hinted ? 0 : this.hintT >= HINT ? 1 : 0.65 + 0.35 * sin(this.hintT * 5));
      t.rim.tint = this.accent; t.rim.alpha = min(1, rim); t.rim.visible = rim > 0.02;
    });
    for (const m of this.matches) {
      const up = min(1, m.t / LIFT), q = clamp((m.t - LIFT) / m.travel, 0, 1), e = q * q * (1.6 * q - 0.6); // a small pull back, then a snap together
      for (const v of [m.a, m.b]) { v.body.position.set(v.x + (v.toX - v.x) * e, v.y + (v.toY - v.y) * e - up * w * 0.1 * (1 - q)); v.body.angle = v.tilt * sin(q * PI) * 7; v.body.scale.set(1 + 0.08 * up); }
    }
    for (const b of this.bits) {
      const t = b.t - b.delay, q = t / b.life;
      b.s.visible = t >= 0;
      if (t < 0) continue;
      // Stars swell and fade; shards keep their size and fade late.
      const size = (b.size * 2 * (b.star ? sin(min(1, q) * PI) : 1)) / b.s.texture.width, turn = cos(b.flip);
      b.s.scale.set(size * (b.flipSpeed ? max(0.12, abs(turn)) : 1), size);
      b.s.alpha = b.star ? 1 : min(1, (1 - q) * 3);
      if (b.flare) { b.flare.alpha = turn > 0.93 ? ((turn - 0.93) / 0.07) * 0.75 : 0; b.flare.visible = b.flare.alpha > 0; } // a face turned at the light flares
    }
    for (const x of this.flying) {
      const t = x.t - x.delay;
      x.body.visible = t >= 0;
      if (t < 0) continue;
      let s = x.size * 0.62, px = x.x, py = x.y;
      if (t < POP) s *= this.effects === "OFF" ? 1 : max(0, outBack(t / POP));
      else if (t > POP + HOLD) {
        const q = clamp((t - POP - HOLD) / FLY, 0, 1), e = ease(q) * 0.6 + q * q * 0.4, n = 1 - e, bx = (x.x + this.gemX) / 2 + x.bend * w * 1.6, by = min(x.y, this.gemY) + abs(x.y - this.gemY) * 0.42;
        px = n * n * x.x + 2 * n * e * bx + e * e * this.gemX; py = n * n * x.y + 2 * n * e * by + e * e * this.gemY; s += (12 - s) * e;
        if (this.effects === "FULL" && q < 0.9 && Math.random() < 0.5) this.bit(this.star, px + f(-0.2, 0.2) * s, py + f(-0.2, 0.2) * s, { vy: w * 0.3, size: s * f(0.25, 0.5), life: f(0.2, 0.4) }, ramps[x.gem][2], f(-20, 20));
      }
      x.body.position.set(px, py); x.stone.scale.set((2 * s) / x.stone.texture.width); x.halo.scale.set((3.4 * s) / 256);
      const z = (t - POP * 0.7) / (HOLD + 0.12); // a glint crosses the stone while it hangs in the air
      x.glint.visible = this.effects !== "OFF" && z > 0 && z < 1;
      if (x.glint.visible) { x.glint.position.set(-s * 0.32, -s * 0.36); x.glint.scale.set((2 * s * 0.95 * sin(z * PI)) / 96); }
    }
    for (const x of this.flashes) {
      const q = x.t / 0.55, o = 1 - (1 - q) ** 3;
      x.glow.alpha = 0.9 * (1 - q) ** 2; x.glow.scale.set((2 * x.size * (0.55 + 0.6 * (1 - (1 - q) ** 2))) / 256);
      x.ring.alpha = 0.75 * (1 - q); x.ring.scale.set((2 * x.size * (0.15 + 0.8 * o)) / 492);
    }
    for (const x of this.words) { const q = x.t / 0.95; x.text.scale.set(max(0.01, outBack(min(1, q * 5)))); x.text.alpha = min(1, (1 - q) * 2.6); x.text.y = x.y - q * x.size * 0.7; }
  }
}

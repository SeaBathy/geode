// The table for every card game: gliding, flipping, dragging, tapping, hints. A game says where each card belongs and
// what a touch means; the table does the rest. Rules never wait for pictures, so the next touch always counts.
import { frameNow } from "../../arcade/clock";
import type { Api, Gesture } from "../../arcade/types";
import { BACK, Deck, inkOf, radius, suitPath } from "./cards";

export interface Spot { x: number; y: number; up: boolean; z: number; /** Covered, so not drawn while at rest. */ hide?: boolean; /** Shown, but shaded as out of reach. */ dim?: boolean }
/** An outline where a pile lives. mark: a suit 0-3, "again" for a stock that can be turned over, "king" or nothing. */
export interface Slot { x: number; y: number; mark?: number | "again" | "king" }
export interface Drop { x: number; y: number; h?: number; go(): void }
export interface Play {
  /** The cards that come along when this one is taken, lowest first. Empty if it cannot be moved. */
  lift(id: number): number[];
  /** id is -1 for the bare table. */
  tap(id: number, x: number, y: number): void;
  /** Every legal place for these cards. */
  drops(ids: number[]): Drop[];
}
export interface Show { delay?(id: number): number; time?: number; land?(id: number): void; now?: boolean; quiet?: boolean }

interface Body extends Spot { tx: number; ty: number; sx: number; sy: number; turn: number; st: number; tz: number; wait: number; t: number; time: number; on: boolean; lift: number; shake: number; shade: number; land?: (id: number) => void; quiet: boolean }
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Table {
  readonly canvas = document.createElement("canvas");
  deck = new Deck(50, 72, 1, false);
  slots: Slot[] = [];
  /** Leave the cloth out, for a table drawn underneath in 3D. */
  bare = false;
  /** Draws on top of the cards, or underneath them. */
  over?: (c: CanvasRenderingContext2D) => void; under?: (c: CanvasRenderingContext2D) => void;
  private c = this.canvas.getContext("2d")!;
  private bodies: Body[] = [];
  private frame = 0; private last = 0;
  private held: { id: number; ids: number[]; pointer: number; x: number; y: number; dx: number; dy: number; moved: boolean; drops: Drop[]; aim: Drop | null } | null = null;
  private ghost: { ids: number[]; from: [number, number]; to: [number, number] | null; t: number } | null = null;

  constructor(private api: Api, private faces: number[], private game: Play) {
    this.canvas.style.cssText = "width:100%;height:100%;display:block;touch-action:none"; api.host.append(this.canvas);
    this.canvas.addEventListener("pointerdown", this.down); this.canvas.addEventListener("pointermove", this.move);
    this.canvas.addEventListener("pointerup", this.up); this.canvas.addEventListener("pointercancel", this.cancel);
  }
  destroy() { cancelAnimationFrame(this.frame); this.frame = -1; this.canvas.remove(); }

  get w() { return this.deck.w; } get h() { return this.deck.h; }
  get busy() { return this.bodies.some((b) => b.on); }
  get holding() { return !!this.held; }
  spot(id: number) { return this.bodies[id] as Spot; }

  /** Sets the card size and matches the canvas to the host. Follow with show(..., { now: true }). */
  size(w: number, h: number) {
    const d = Math.min(devicePixelRatio || 1, 3), { api, canvas: k } = this;
    k.width = api.width * d; k.height = api.height * d; this.c.setTransform(d, 0, 0, d, 0, 0);
    const four = api.look.colourblind;
    if (w !== this.deck.w || h !== this.deck.h || d !== this.deck.scale || four !== this.deck.four) this.deck = new Deck(w, h, d, four);
    this.held = null; this.ghost = null; this.wake();
  }

  /** Sends every card to its place. Cards already there stay still. */
  show(spots: Spot[], o: Show = {}) {
    const calm = this.api.look.calm;
    this.ghost = null;
    if (this.held) { this.letGo(this.held); this.held = null; }
    spots.forEach((s, id) => {
      let b = this.bodies[id];
      if (!b) b = this.bodies[id] = { ...s, tx: s.x, ty: s.y, sx: s.x, sy: s.y, turn: +s.up, st: +s.up, tz: s.z, wait: 0, t: 0, time: 0, on: false, lift: 0, shake: 0, shade: s.dim ? 1 : 0, quiet: true };
      const same = b.tx === s.x && b.ty === s.y && b.up === s.up;
      b.hide = s.hide; b.dim = s.dim; b.tz = s.z;
      if (o.now) { Object.assign(b, { x: s.x, y: s.y, tx: s.x, ty: s.y, turn: +s.up, up: s.up, z: s.z, on: false, lift: 0, land: undefined, shade: s.dim ? 1 : 0 }); return; }
      if (same && (b.on || (Math.abs(b.x - s.x) < 0.5 && Math.abs(b.y - s.y) < 0.5))) { if (!b.on) b.z = s.z; return; }
      const far = Math.hypot(b.x - s.x, b.y - s.y);
      Object.assign(b, { tx: s.x, ty: s.y, sx: b.x, sy: b.y, st: b.turn, up: s.up, t: 0, on: true, land: o.land, quiet: !!o.quiet, wait: calm ? 0 : (o.delay?.(id) ?? 0) / 1000, time: calm ? 0.05 : (o.time ?? clamp(130 + far * 0.25, 150, 250)) / 1000 });
    });
    this.wake();
  }
  /** Puts cards somewhere without showing the way, for example before a deal. */
  place(x: number, y: number) { for (const b of this.bodies) Object.assign(b, { x, y, tx: x, ty: y, turn: 0, up: false, on: false }); }
  shake(id: number) { if (!this.api.look.calm) { this.bodies[id].shake = 1; this.wake(); } }
  /** Shows a copy of the cards sliding to a place, or rings them if there is no place. */
  hint(ids: number[], to: [number, number] | null, from?: [number, number]) { this.ghost = { ids, to, from: from ?? [this.bodies[ids[0]].tx, this.bodies[ids[0]].ty], t: 0 }; this.wake(); }
  unhint() { if (this.ghost) { this.ghost = null; this.wake(); } }

  hit(x: number, y: number) {
    for (const slop of [0, 4]) {
      let found = -1, z = -1;
      this.bodies.forEach((b, id) => { if (!b.hide && b.tz > z && x >= b.tx - slop && x <= b.tx + this.w + slop && y >= b.ty - slop && y <= b.ty + this.h + slop) { found = id; z = b.tz; } });
      if (found >= 0) return found;
    }
    return -1;
  }
  /** A point on a card that a finger could use, given what covers it. */
  grip(id: number): [number, number] {
    const b = this.bodies[id];
    for (const [u, v] of [[0.5, 0.5], [0.5, 0.3], [0.5, 0.15], [0.5, 0.08], [0.2, 0.5], [0.8, 0.5], [0.5, 0.85], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9], [0.5, 0.03]]) { const x = b.tx + this.w * u, y = b.ty + this.h * v; if (this.hit(x, y) === id) return [x, y]; }
    return [b.tx + this.w / 2, b.ty + 3];
  }
  /** The drag that carries a card onto a place. */
  drag(id: number, to: [number, number]): Gesture { const [x, y] = this.grip(id), b = this.bodies[id]; return [[x, y], [to[0] + x - b.tx, to[1] + y - b.ty]]; }

  // ---- touch --------------------------------------------------------------------------------

  private point(e: PointerEvent): [number, number] { const r = this.canvas.getBoundingClientRect(); return [e.clientX - r.x, e.clientY - r.y]; }
  private down = (e: PointerEvent) => {
    if (this.held || (e.pointerType === "mouse" && e.button)) return;
    const [x, y] = this.point(e), id = this.hit(x, y), ids = id < 0 ? [] : this.game.lift(id);
    this.ghost = null;
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ }
    this.held = { id, ids, pointer: e.pointerId, x, y, dx: 0, dy: 0, moved: false, drops: [], aim: null };
    for (const i of ids) { const b = this.bodies[i]; if (b.on) { b.on = false; b.x = b.tx; b.y = b.ty; b.turn = +b.up; b.z = b.tz; b.land?.(i); b.land = undefined; } }
    this.wake();
  };
  private move = (e: PointerEvent) => {
    const q = this.held;
    if (!q || q.pointer !== e.pointerId || !q.ids.length) return;
    const [x, y] = this.point(e); q.dx = x - q.x; q.dy = y - q.y;
    if (!q.moved && Math.hypot(q.dx, q.dy) > 7) { q.moved = true; q.drops = this.game.drops(q.ids); this.api.sound("select", 0.6); this.api.buzz(5); }
    if (q.moved) { q.aim = this.aim(q); this.wake(); }
  };
  private aim(q: NonNullable<typeof this.held>) {
    const b = this.bodies[q.ids[0]], x = b.tx + q.dx, y = b.ty + q.dy;
    let best: Drop | null = null, most = 0;
    for (const d of q.drops) { const s = Math.min(x + this.w, d.x + this.w) - Math.max(x, d.x), t = Math.min(y + this.h, d.y + (d.h ?? this.h)) - Math.max(y, d.y); if (s > 0 && t > 0 && s * t > most) { most = s * t; best = d; } }
    return best;
  }
  private up = (e: PointerEvent) => {
    const q = this.held;
    if (!q || q.pointer !== e.pointerId) return;
    this.held = null;
    if (!q.moved) { const [x, y] = this.point(e); if (q.id >= 0 || Math.hypot(x - q.x, y - q.y) < 12) this.game.tap(q.id, q.x, q.y); this.wake(); return; }
    this.letGo(q);
    if (q.aim) q.aim.go(); else { this.home(q.ids); if (Math.hypot(q.dx, q.dy) > this.w * 0.6) this.api.sound("blocked", 0.6); }
  };
  private cancel = (e: PointerEvent) => { const q = this.held; if (q?.pointer === e.pointerId) { this.held = null; this.letGo(q); this.home(q.ids); } };
  private letGo(q: NonNullable<typeof this.held>) { for (const i of q.ids) { const b = this.bodies[i]; b.x = b.tx + q.dx; b.y = b.ty + q.dy; } }
  private home(ids: number[]) { for (const i of ids) { const b = this.bodies[i]; Object.assign(b, { sx: b.x, sy: b.y, st: b.turn, t: 0, wait: 0, on: true, quiet: true, time: this.api.look.calm ? 0.05 : 0.2 }); } this.wake(); }

  // ---- drawing ------------------------------------------------------------------------------

  wake = () => { if (!this.frame) { this.last = frameNow(); this.frame = requestAnimationFrame(this.step); } };
  private step = (now: number) => {
    const dt = clamp((now - this.last) / 1000, 0, 0.05), landed: [Body, number][] = []; this.last = now; this.frame = 0;
    let more = false;
    const held = new Set(this.held?.ids);
    this.bodies.forEach((b, id) => {
      const goal = held.has(id) ? 1 : 0;
      if (b.on) {
        more = true;
        if (b.wait > 0) { b.wait -= dt; return; }
        b.t = Math.min(1, b.t + dt / b.time);
        const k = 1 - (1 - b.t) ** 3;
        b.z = 1000 + b.tz; b.x = b.sx + (b.tx - b.sx) * k; b.y = b.sy + (b.ty - b.sy) * k; b.turn = b.st + (+b.up - b.st) * Math.min(1, b.t * 1.15);
        b.lift = this.api.look.calm ? 0 : Math.max(Math.sin(Math.PI * Math.min(1, b.t * 1.05)), 0) * 0.9;
        if (b.t >= 1) { b.on = false; b.x = b.tx; b.y = b.ty; b.turn = +b.up; b.z = b.tz; landed.push([b, id]); }
      } else if (Math.abs(b.lift - goal) > 0.01) { b.lift += (goal - b.lift) * Math.min(1, dt * 30); more = true; } else b.lift = goal;
      const shade = b.dim ? 1 : 0;
      if (Math.abs(b.shade - shade) > 0.02) { b.shade += (shade - b.shade) * Math.min(1, dt * 14); more = true; } else b.shade = shade;
      if (b.shake) { b.shake = Math.max(0, b.shake - dt * 4); more = true; }
    });
    if (this.ghost) { this.ghost.t += dt; if (this.ghost.t > 2.4) this.ghost = null; more = true; }
    this.draw(held);
    if (landed.some(([b]) => !b.quiet)) this.api.sound("deselect", 0.4);
    for (const [b, id] of landed) { const f = b.land; b.land = undefined; f?.(id); }
    if (more && !this.frame) this.frame = requestAnimationFrame(this.step);
  };

  private draw(held: Set<number>) {
    const { c, api, w, h, bodies } = this, S = api.look.scheme, r = radius(w);
    c.clearRect(0, 0, api.width, api.height);
    if (!this.bare) c.drawImage(this.felt(), 0, 0, api.width, api.height);
    for (const s of this.slots) {
      c.beginPath(); c.roundRect(s.x + 0.75, s.y + 0.75, w - 1.5, h - 1.5, r); c.fillStyle = S.light ? "rgba(0,0,0,.06)" : "rgba(255,255,255,.055)"; c.fill();
      c.strokeStyle = S.light ? "rgba(0,0,0,.26)" : "rgba(255,255,255,.24)"; c.lineWidth = 1.5; c.stroke();
      const x = s.x + w / 2, y = s.y + h / 2, q = w * 0.24;
      if (typeof s.mark === "number") { suitPath(c, s.mark, x, y, w * 0.3); c.fillStyle = api.look.colourblind ? `${inkOf(s.mark, true)}88` : S.light ? "rgba(0,0,0,.2)" : "rgba(255,255,255,.22)"; c.fill(); }
      else if (s.mark === "again") { c.strokeStyle = S.accent; c.lineWidth = Math.max(2.5, w * 0.06); c.lineCap = "round"; c.beginPath(); c.arc(x, y, q, -0.9, 4.4); c.stroke(); const a = -0.9, ax = x + Math.cos(a) * q, ay = y + Math.sin(a) * q, k = w * 0.13; c.fillStyle = S.accent; c.beginPath(); c.moveTo(ax + k * 0.9, ay + k * 0.4); c.lineTo(ax - k, ay + k * 0.5); c.lineTo(ax + k * 0.5, ay - k * 1.1); c.fill(); }
      else if (s.mark === "king") { c.font = `700 ${w * 0.5}px Figtree, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.light ? "rgba(0,0,0,.2)" : "rgba(255,255,255,.2)"; c.fillText("K", x, y + w * 0.03); }
    }
    this.under?.(c);
    const order = bodies.map((_, i) => i).filter((i) => !bodies[i].hide || bodies[i].on || held.has(i)).sort((i, j) => (held.has(i) ? 2000 + bodies[i].tz : bodies[i].z) - (held.has(j) ? 2000 + bodies[j].tz : bodies[j].z));
    const q = this.held;
    for (const i of order) {
      const b = bodies[i], mine = q && held.has(i), x = mine ? b.tx + q.dx : b.x, y = mine ? b.ty + q.dy : b.y;
      this.card(x + (b.shake ? Math.sin(b.shake * 18) * b.shake * w * 0.07 : 0), y, b.lift, b.turn, this.faces[i], b.shade);
    }
    if (q?.moved && q.aim) this.ring(q.aim.x, q.aim.y, q.aim.h ?? h);
    const g = this.ghost;
    if (g) {
      const k = (g.t % 1.2) / 1.2, e = clamp((k - 0.15) / 0.55, 0, 1), s = e * e * (3 - 2 * e), [fx, fy] = g.from, b0 = bodies[g.ids[0]], tall = bodies[g.ids.at(-1)!].ty - b0.ty + h;
      if (g.to) {
        this.ring(...g.to, h);
        c.globalAlpha = 0.9 * clamp((1 - k) * 5, 0, 1);
        for (const i of g.ids) { const b = bodies[i], ox = b.tx - b0.tx, oy = b.ty - b0.ty; this.card(fx + ox + (g.to[0] - fx) * s, fy + oy + (g.to[1] - fy) * s, api.look.calm ? 0 : 0.7, 1, this.faces[i], 0); }
        c.globalAlpha = 1;
      }
      this.ring(fx, fy, tall);
    }
    this.over?.(c);
  }
  /** The cloth under the cards: felt with fine fibres, a soft pool of light and darker edges. Painted once per size. */
  private feltArt: HTMLCanvasElement | null = null; private feltKey = "";
  private felt() {
    const { api } = this, S = api.look.scheme, d = Math.min(devicePixelRatio || 1, 2), W = api.width, H = api.height, key = `${W} ${H} ${d} ${S.light}`;
    if (this.feltArt && key === this.feltKey) return this.feltArt; this.feltKey = key;
    const e = (this.feltArt ??= document.createElement("canvas")); e.width = Math.ceil(W * d); e.height = Math.ceil(H * d); const g = e.getContext("2d")!; g.setTransform(d, 0, 0, d, 0, 0);
    const base = S.light ? ["#3E8E6A", "#2B6B4E"] : ["#1F5A45", "#0E2F24"], pool = g.createRadialGradient(W / 2, H * 0.42, Math.min(W, H) * 0.1, W / 2, H / 2, Math.max(W, H) * 0.75);
    pool.addColorStop(0, base[0]); pool.addColorStop(1, base[1]); g.fillStyle = pool; g.fillRect(0, 0, W, H);
    // Fibres: a fine speckle that reads as cloth.
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.createPattern(grain(), "repeat")!; g.fillRect(0, 0, e.width, e.height); g.restore();
    return e;
  }
  private ring(x: number, y: number, h: number) { const { c, w } = this; c.strokeStyle = this.api.look.scheme.light ? "#17695A" : "#FFD779"; c.lineWidth = 3.5; c.beginPath(); c.roundRect(x - 1, y - 1, w + 2, h + 2, radius(w) + 1); c.stroke(); }
  private card(x: number, y: number, lift: number, turn: number, face: number, shade: number) {
    const { c, w, h, deck } = this, k = 1 + lift * 0.07, flat = Math.abs(1 - 2 * turn);
    if (flat < 0.02) return;
    const cx = x + w / 2, cy = y + h / 2 - lift * h * 0.035, W = w * k * flat, H = h * k;
    { const a = c.globalAlpha, up = Math.max(0.12, lift); c.globalAlpha = a * Math.min(1, up) * 0.8; c.drawImage(deck.shadow(), cx - W, cy - H / 2 - (w / 2) * k + up * h * 0.08, W * 2, H + w * k); c.globalAlpha = a; }
    c.drawImage(deck.card(turn > 0.5 ? face : BACK), cx - W / 2, cy - H / 2, W, H);
    if (shade > 0.02) { c.fillStyle = `rgba(20,22,40,${0.42 * shade})`; c.beginPath(); c.roundRect(cx - W / 2, cy - H / 2, W, H, radius(w)); c.fill(); }
  }
}

/** Offsets down a pile of cards: roomy if there is space, squeezed if not. least is the strip that keeps a card readable. */
export function column(down: number, up: number, h: number, room: number, least: number, roomy = 0.4): number[] {
  let d = clamp(room * 0.028, h * 0.15, h * 0.23), u = Math.max(least, h * roomy);
  const gaps = () => down * d + Math.max(0, up - 1) * u, space = room - h;
  if (gaps() > space && up > 1) u = clamp((space - down * d) / (up - 1), least, u);
  if (gaps() > space && down) d = clamp((space - Math.max(0, up - 1) * u) / down, h * 0.055, d);
  const k = gaps() > space ? Math.max(0.1, space / gaps()) : 1, out: number[] = [];
  for (let i = 0, y = 0; i < down + up; i++) { out.push(y); y += (i < down ? d : u) * k; }
  return out;
}

/** Asks a worker questions; a newer question replaces one that is still waiting. */
export class Thinker<Q, A> {
  private busy: ((a: A) => void) | null = null; private next: [Q, (a: A) => void] | null = null;
  constructor(private worker: Worker) { worker.onmessage = (e: MessageEvent<A>) => { const f = this.busy; this.busy = null; this.send(); f?.(e.data); }; }
  private send() { if (!this.busy && this.next) { const [q, f] = this.next; this.next = null; this.busy = f; this.worker.postMessage(q); } }
  ask(q: Q, then: (a: A) => void) { this.next = [q, then]; this.send(); }
  destroy() { this.worker.terminate(); }
}

/** Fine light and dark specks to lay over cloth. Made from scratch: reading a painted picture back to speckle it froze the
 *  game for a moment, and left the picture in slow memory. */
let specks: HTMLCanvasElement | null = null;
export function grain() {
  if (specks) return specks; const n = 256; specks = document.createElement("canvas"); specks.width = specks.height = n; const g = specks.getContext("2d")!, img = g.createImageData(n, n), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const v = (Math.random() - 0.5) * 14; d[i] = d[i + 1] = d[i + 2] = v > 0 ? 255 : 0; d[i + 3] = Math.abs(v) * 1.7; }
  g.putImageData(img, 0, 0); return specks;
}

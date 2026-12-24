// The Sunwater Palace: five rooms by the sea, each put right in eight parts with the stars that levels earn. A part is
// uncovered from the restored picture by its own outline, with light running over it, while the view leans in to look.
import { frameNow } from "../../arcade/clock";
import type { Api } from "../../arcade/types";
import { big, button, copy, dress, el, face, undress } from "./cards";
import { drop, load, type Mask, onPicture, pic, type Picture, roomMasks, roomOf } from "./pictures";
import { snd } from "./sounds";
import { Sparkle } from "./sparkle";
import { PARTS, palaceNow, ROOMS, stars, type Store } from "./store";
import { star } from "./view";

export const ROOM = ["The palace gate", "The fountain court", "The tea room", "The ballroom", "The lighthouse terrace"];
/** What Marigold says when a part is done, by room and part. */
const LINES: string[][] = [
  ["There is the bay again. I had missed it.", "The west tower stands straight. More than I did, at the end.", "Two towers. Now it looks like a palace.", "That arch has seen off a hundred storms.", "New doors! The old ones let in a goat.", "Dry feet all the way across. Luxury.", "Marigolds. I planted the first ones myself.", "The boat is back. Welcome to Sunwater."],
  ["Blue sky and a roof. A fine start.", "I raced my cousins along there. I won.", "Shade in the afternoon. Bliss.", "Hear that? Water where water should be.", "The frogs may stay. I have asked them.", "Look, the tiles were blue all along.", "It smells of oranges again.", "My favourite place to read. And to nap. Thank you."],
  ["Fresh walls. The damp has moved out.", "That window always gets the best of the morning.", "Now I can peek at the boats and not be seen.", "Those cups survived three storms and my cousin.", "First things first: somewhere to put the pot.", "Sit, sit. Mind the one with the wobble.", "Take your shoes off. It is that kind of rug.", "The palm is new. The kettle is on. You have earned a cake."],
  ["Even the echo sounds happier.", "It paints the whole room at sunset.", "I once came down those on a tea tray.", "It only needed light. A great deal of it.", "A little grand, perhaps. I like it.", "A floor to slide on. I mean, to dance on.", "Now all we need is somebody who can play.", "Then let us have a ball. You are on the list."],
  ["Up here you can see tomorrow's weather.", "Ships will find us now. And post!", "Shade and flowers. I may move up here.", "Now you can lean on it and look clever.", "North is that way. I had been guessing.", "I have waited years to sit down here.", "I can see the baker from here. He has buns.", "The lamps are lit. We are home."],
];
const AGAIN = ["Looks different in this light, doesn't it?", "A little change does a palace good.", "I would never have thought of that. Perfect.", "The gulls have noticed.", "That is just how I pictured it.", "Look how it glows."];
/** Later rounds dress the same rooms for another time of day: a colour laid over, and how strongly the lamps shine. */
const LIGHTS: { name: string; wash: string; lamps: number }[] = [{ name: "", wash: "", lamps: 0 }, { name: "Evening lanterns", wash: "#ffb98c", lamps: 0.75 }, { name: "Moonlit night", wash: "#8ea6e8", lamps: 1 }, { name: "First light", wash: "#ffd0dc", lamps: 0.35 }];
const lightOf = (round: number) => LIGHTS[round <= 0 ? 0 : 1 + ((round - 1) % 3)];
const { min, max, PI, sin, cos, hypot } = Math, ease = (t: number) => t * t * (3 - 2 * t);
type C = CanvasRenderingContext2D;

const CSS = `
.qp { position: absolute; inset: 0; z-index: 5; overflow: hidden; background: #0c2f40; color: #fff6e0; font-family: w-lilita, Figtree, sans-serif; container-type: size; } .qp > canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.qp .qm { position: absolute; inset: auto 0 0 0; display: block; container-type: normal; background: linear-gradient(transparent, rgba(4, 18, 32, .72) 34%); padding: 40px 10px 12px; box-sizing: border-box; color: #fff6e0; }
.qp .top { position: absolute; left: 50%; top: 8px; translate: -50% 0; z-index: 5; text-align: center; white-space: nowrap; padding: 6px 20px 8px; color: #fff8e6; background: linear-gradient(#1b8f98, #0c5b6a); border-radius: 9px; box-shadow: 0 0 0 2px #f4cb6a, 0 0 0 4px #6a3e08, 0 6px 12px rgba(0, 0, 0, .4); } .qp .top b { display: block; font-weight: 400; font-size: 21px; line-height: 1.15; text-shadow: 0 2px 0 #06414b; } .qp .pips { display: flex; justify-content: center; gap: 4px; margin-top: 4px; } .qp .pips i { width: 13px; height: 8px; border-radius: 2px; background: rgba(0, 24, 34, .55); box-shadow: inset 0 0 0 1px rgba(255, 230, 170, .4); } .qp .pips i.on { background: linear-gradient(#ffe27a, #e9981b); }
.qp .duo { display: grid; grid-template-columns: auto 1fr; gap: 10px; align-items: end; max-width: 460px; margin: 0 auto; } .qp .duo .face { width: 104px; height: 116px; margin-bottom: -12px; } .qp .duo img { width: 100%; height: 100%; object-fit: contain; object-position: 50% 100%; } .qp .duo > div:last-child { display: grid; gap: 10px; justify-items: center; min-width: 0; padding-bottom: 6px; } .qp .line { justify-self: stretch; }
.qp .task { display: inline-flex; align-items: center; justify-content: center; gap: 7px; } .qp .big { min-width: 0; width: 100%; max-width: 270px; padding-left: 12px !important; padding-right: 12px !important; font-size: 20px !important; line-height: 1.1; } .qp .big canvas { display: inline-block; width: 26px; height: 26px; vertical-align: -5px; margin-left: 6px; } .qp .have { position: absolute; right: 8px; top: 10px; z-index: 5; display: flex; align-items: center; gap: 4px; font-size: 20px; text-shadow: 0 2px 3px #000, 0 0 3px #000; } .qp .have canvas { width: 28px; height: 28px; }
@container (min-width: 520px) and (max-height: 520px) { .qp .qm { inset: auto 0 0 auto; width: calc(100cqw - 75cqh); min-width: 270px; padding: 10px 12px; background: none; } .qp .top { left: auto; right: 12px; translate: none; } .qp .have { right: auto; left: 10px; } }
@container (max-width: 350px) { .qp .duo .face { width: 80px; height: 90px; } .qp .top b { font-size: 18px; } .qp .have { top: 62px; } }
.qp .quiet { visibility: hidden; }
`;
let sheet: HTMLStyleElement | null = null;

interface Hooks { spent(): void; /** Gems for a finished room. */ gift(n: number): void; close(): void }
export class Palace {
  open = false;
  private root: HTMLElement | null = null; private cv = document.createElement("canvas"); private c = this.cv.getContext("2d")!; private main: HTMLElement | null = null; private born = 0;
  private room = 0; private round = 0; private part = 0; private masks: Mask[] | null = null; private stop: (() => void) | null = null; private fx: Sparkle; private frame = 0; private last = 0;
  /** The room before and after, at screen size, and what is done so far. */
  private old: HTMLCanvasElement | null = null; private neu: HTMLCanvasElement | null = null; private done: HTMLCanvasElement | null = null; private piece: HTMLCanvasElement | null = null; private rect = { x: 0, y: 0, w: 1, h: 1 }; private d = 1;
  private act: { t: number; k: number; x: number; y: number; r: number; full: boolean; last: number } | null = null; private line = ""; private finished = false;
  constructor(private api: Api, private home: () => Store, private on: Hooks) { this.fx = new Sparkle(() => api.look.calm, 260); dress(); if (!sheet) { sheet = document.createElement("style"); sheet.textContent = CSS; document.head.append(sheet); } }
  destroy() { cancelAnimationFrame(this.frame); this.stop?.(); this.root?.remove(); this.open = false; undress(); sheet?.remove(); sheet = null; this.old = this.neu = this.done = this.piece = null; }

  show() {
    this.open = true; const p = palaceNow(this.home()); this.enter(p.room, p.part, p.round); if (!this.root) { this.root = el("div", "qp"); this.api.host.append(this.root); } this.line = this.greet(); this.fill();
    this.stop ??= onPicture((n) => { if (this.open && (n.startsWith(`room${this.room}`) || n === `backdrop${this.room}`)) this.build(); if (this.open && n.startsWith("mari") && !this.act) this.fill(); }); this.build();
  }
  private greet() { const n = stars(this.home()), s = this.home(); if (this.round && !this.part) return `${lightOf(this.round).name}! Shall we dress the rooms for it?`; if (!s.done && n) return "You brought a star! That is one job done. Where do we start?"; if (n) return n > 1 ? `${n} stars! Let's get to work.` : "A star! I know just the place for it."; return s.done ? "Coming along nicely. One star does one job." : "It needs some love, doesn't it? Each new level brings a star."; }
  private enter(room: number, part: number, round: number) { if (room !== this.room) drop([roomOf(this.room, false), roomOf(this.room, true)]); this.room = room; this.part = part; this.round = round; this.finished = false; this.masks = null; void roomMasks(room).then((m) => { if (this.room !== room) return; this.masks = m; if (this.open) { this.build(); if (!this.act) this.fill(); } }); void load([roomOf(room, false), roomOf(room, true)]); }
  private hide() { this.open = false; cancelAnimationFrame(this.frame); this.frame = 0; this.stop?.(); this.stop = null; this.root?.remove(); this.root = null; this.act = null; this.fx.clear(); this.old = this.neu = this.done = this.piece = null; drop([roomOf(this.room, false), roomOf(this.room, true)]); this.on.close(); }
  target(): [number, number] | null { const m = this.main; if (!m || this.act || performance.now() - this.born < 300) return null; const a = m.getBoundingClientRect(), b = this.api.host.getBoundingClientRect(); return a.width ? [a.x - b.x + a.width / 2, a.y - b.y + a.height / 2] : null; }
  resize() { if (this.open) this.build(); }

  private star() { const e = document.createElement("canvas"); e.width = e.height = 56; const c = e.getContext("2d")!, im = pic("star"); if (im) c.drawImage(im, 0, 0, 56, 56); else star(c, 28, 29, 24); return e; }
  private job(k = this.part) { const n = this.masks?.[k]?.name; return n && !n.startsWith("part ") ? n : `Part ${k + 1}`; }
  private fill() {
    const r = this.root; if (!r) return; const n = stars(this.home()), busy = !!this.act, buttons = el("div", "row"), next = this.api.level; let main: HTMLElement;
    if (this.finished) { main = big(palaceNow(this.home()).room ? "Next room" : "What next?", () => { const p = palaceNow(this.home()); this.enter(p.room, p.part, p.round); this.line = p.room || !p.round ? "Oh dear. The tide has been in here too." : this.greet(); this.build(); this.fill(); snd.wave(false); }); }
    else if (n > 0) { main = big(this.job(), () => this.restore()); main.append(copy(this.star())); main.setAttribute("aria-label", `${this.job()}, one star`); buttons.append(main, button("lesser", () => this.hide(), `Level ${next}`)); }
    else main = big(`Play level ${next}`, () => this.hide());
    if (!buttons.childNodes.length) buttons.append(main); if (busy) buttons.classList.add("quiet");
    const f = face(this.finished || busy ? "cheer" : n ? "talk" : "happy"), who = el("div", "duo", el("div", "face", f), el("div", "", el("div", "line", this.line), buttons)); if (!f) { who.firstElementChild!.remove(); who.style.gridTemplateColumns = "1fr"; }
    const shown = this.finished ? PARTS : this.part, light = lightOf(this.round).name;
    r.replaceChildren(this.cv, el("div", "top", el("b", "", ROOM[this.room]), light && el("small", "", light), el("div", "pips", ...Array.from({ length: PARTS }, (_, k) => el("i", k < shown ? "on" : "")))), el("div", "have", copy(this.star()), `${n}`), el("div", "qm", who)); this.main = main; this.born = performance.now();
  }

  // ---- pictures -------------------------------------------------------------------------------

  private canvas(w: number, h: number): [HTMLCanvasElement, C] { const e = document.createElement("canvas"); e.width = max(1, Math.round(w)); e.height = max(1, Math.round(h)); return [e, e.getContext("2d")!]; }
  /** The room at screen size, in the light of a round. */
  private scene(restored: boolean, round: number, w: number, h: number) {
    const [e, c] = this.canvas(w, h), im = pic(roomOf(this.room, restored)), L = lightOf(round); c.imageSmoothingQuality = "high";
    if (im) c.drawImage(im, 0, 0, w, h);
    else {
      // Until the room's own picture is there: the palace as seen behind the board, grey and dim while it waits for repair.
      const far = pic(`backdrop${this.room}` as Picture); c.fillStyle = restored ? "#BFE3E4" : "#6C7578"; c.fillRect(0, 0, w, h); if (far) { const q = max(w / far.naturalWidth, h / far.naturalHeight), fw = far.naturalWidth * q, fh = far.naturalHeight * q; c.drawImage(far, (w - fw) / 2, (h - fh) * 0.4, fw, fh); }
      if (!restored) { c.globalCompositeOperation = "saturation"; c.fillStyle = "#808080"; c.globalAlpha = 0.85; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "multiply"; c.globalAlpha = 1; c.fillStyle = "#8A8C94"; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "source-over"; }
    }
    if (L.wash) { c.globalCompositeOperation = "multiply"; c.fillStyle = L.wash; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "lighter"; for (let k = 0; k < PARTS; k++) { const [x, y] = this.middle(k), R = w * 0.2, g = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, R); g.addColorStop(0, `rgba(255,190,90,${0.5 * L.lamps})`); g.addColorStop(1, "rgba(255,150,60,0)"); c.fillStyle = g; c.fillRect(x * w - R, y * h - R, R * 2, R * 2); } c.globalCompositeOperation = "source-over"; }
    return e;
  }
  private polys(k: number): [number, number][][] { const m = this.masks?.[k]?.polys; if (m?.length) return m; const x = (k % 2) * 0.5, y = Math.floor(k / 2) * 0.25; return [[[x, y], [x + 0.5, y], [x + 0.5, y + 0.25], [x, y + 0.25]]]; }
  private middle(k: number): [number, number, number] { let x0 = 1, y0 = 1, x1 = 0, y1 = 0; for (const p of this.polys(k)) for (const [x, y] of p) { x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x); y1 = max(y1, y); } return [(x0 + x1) / 2, (y0 + y1) / 2, hypot((x1 - x0) * 0.75, y1 - y0) / 2]; }
  /** The restored picture cut to some parts, with soft edges so no seam shows. */
  private cut(parts: number[]) {
    const w = this.neu!.width, h = this.neu!.height, [m, a] = this.canvas(w / 5, h / 5), [e, c] = this.canvas(w, h); a.fillStyle = "#fff"; for (const k of parts) for (const p of this.polys(k)) { a.beginPath(); for (const [x, y] of p) a.lineTo(x * m.width, y * m.height); a.closePath(); a.fill(); }
    c.imageSmoothingQuality = "high"; c.drawImage(m, 0, 0, w, h); c.globalCompositeOperation = "source-in"; c.drawImage(this.neu!, 0, 0); return e;
  }
  private build() {
    const W = max(1, this.api.width), H = max(1, this.api.height); this.d = min(devicePixelRatio || 1, 2); this.cv.width = W * this.d; this.cv.height = H * this.d; const wide = W > H * 1.08; let w: number, h: number;
    if (wide) { h = H; w = H * 0.75; this.rect = { x: 0, y: 0, w, h }; } else { const s = max(W / 900, H / 1200); w = 900 * s; h = 1200 * s; this.rect = { x: (W - w) / 2, y: min(0, (H - h) * 0.3), w, h }; }
    const pw = Math.round(w * this.d), ph = Math.round(h * this.d); this.old = this.round ? this.scene(true, this.round - 1, pw, ph) : this.scene(false, 0, pw, ph); this.neu = this.scene(true, this.round, pw, ph);
    this.done = this.finished ? this.neu : this.cut(Array.from({ length: this.part }, (_, k) => k)); if (this.act) this.piece = this.cut([this.act.k]); this.draw();
  }

  // ---- making a part new ----------------------------------------------------------------------

  private restore() {
    const s = this.home(); if (this.act || stars(s) < 1 || this.finished) return; const k = this.part, [x, y, r] = this.middle(k); s.done++; this.on.spent(); snd.restore(); this.api.buzz(20);
    this.piece = this.cut([k]); this.act = { t: 0, k, x, y, r: max(0.12, r), full: false, last: 0 }; this.line = this.round ? AGAIN[(k + this.room) % AGAIN.length] : LINES[this.room][k]; this.fill(); this.wake();
  }
  private wake() { if (!this.frame && this.open) { this.last = frameNow(); this.frame = requestAnimationFrame((t) => this.step(t)); } }
  private step(now: number) {
    this.frame = 0; const dt = min(0.034, max(0, now - this.last) / 1000); this.last = now; if (!this.open) return; if (this.api.paused) { window.setTimeout(() => this.wake(), 250); return; } this.fx.step(dt); const a = this.act;
    if (a) {
      const was = a.t; a.t += dt; const { rect: R } = this, cx = R.x + a.x * R.w, cy = R.y + a.y * R.h, size = R.w * 0.06;
      if (!a.full) {
        // Dust and chips while the work goes on, then light along the edge of what is uncovered.
        if (a.t < 0.62 && a.t - a.last > 0.11) { a.last = a.t; const q = Math.random() * PI * 2, v = Math.random() * a.r * 0.6; this.fx.smoke(cx + cos(q) * v * R.w, cy + sin(q) * v * R.w, size, 4, "#F3E3C4"); this.fx.bits("chip", ["#E9D6B0", "#C9A46A", "#FFFFFF"], cx + cos(q) * v * R.w, cy + sin(q) * v * R.w, size, 4, 1, 16); }
        else if (a.t >= 0.62 && a.t < 1.7 && a.t - a.last > 0.05) { a.last = a.t; const u = ease((a.t - 0.62) / 1.08), q = Math.random() * PI * 2, v = u * a.r * 0.9; this.fx.stars(cx + cos(q) * v * R.w, cy + sin(q) * v * R.w, size, 2); }
        if (was < 1.7 && a.t >= 1.7) { this.fx.ring(cx, cy, a.r * R.w * 0.9, "#FFF1B8", 0.6); this.fx.stars(cx, cy, size * 1.4, 16); this.api.buzz(12); }
        if (a.t > 2.35) { this.part++; this.done = this.part >= PARTS ? this.neu : this.cut(Array.from({ length: this.part }, (_, k) => k)); if (this.part >= PARTS) { this.act = { ...a, t: 0, full: true }; snd.room(); this.fx.confetti(this.api.width, this.api.height, 90); this.on.gift(15); } else { this.act = null; this.fill(); } }
      } else { if (Math.floor(a.t / 0.35) !== Math.floor(was / 0.35) && a.t < 1.8) this.fx.firework(this.api.width * (0.2 + Math.random() * 0.6), this.api.height * (0.12 + Math.random() * 0.3), this.api.width * 0.16, Math.floor(a.t / 0.35)); if (a.t > 2.2) { this.act = null; this.finished = true; this.fill(); } }
    }
    this.draw(); if (this.act || this.fx.busy) this.wake();
  }
  private draw() {
    const { c, d, rect: R, cv } = this, a = this.act, W = cv.width, H = cv.height; if (!this.old || !this.neu) return; c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingQuality = "high";
    if (R.w < this.api.width - 1) { c.filter = "none"; c.drawImage(this.finished ? this.neu : this.old, 0, this.old.height * 0.3, this.old.width, this.old.height * 0.4, 0, 0, W, H); c.fillStyle = "rgba(6,34,50,.78)"; c.fillRect(0, 0, W, H); }
    // Lean in to the part being done, then out again.
    let z = 1; if (a && !a.full && !this.api.look.calm) z = 1 + 0.42 * (a.t < 0.6 ? ease(a.t / 0.6) : a.t > 1.85 ? 1 - ease(min(1, (a.t - 1.85) / 0.5)) : 1);
    const px = (R.x + (a?.x ?? 0.5) * R.w) * d, py = (R.y + (a?.y ?? 0.5) * R.h) * d, wide = R.w < this.api.width - 1; c.save(); if (wide) { c.beginPath(); c.rect(0, 0, R.w * d, H); c.clip(); }
    // Keep the picture's edges off the screen while leaning in.
    const keep = (v: number, lo: number, size: number, room: number) => min(lo * d, max(room - size * z * d - 0, v)), tx = keep(px - (px - R.x * d) * z, 0, R.w, wide ? R.w * d : W), ty = keep(py - (py - R.y * d) * z, 0, R.h, H); if (z === 1) c.setTransform(1, 0, 0, 1, R.x * d, R.y * d); else c.setTransform(z, 0, 0, z, tx, ty);
    c.drawImage(this.old, 0, 0); if (this.done) c.drawImage(this.done, 0, 0);
    if (a && !a.full && this.piece && a.t > 0.5) {
      const w = this.piece.width, h = this.piece.height, u = this.api.look.calm ? 1 : ease(min(1, max(0, (a.t - 0.62) / 1.08))), x = a.x * w, y = a.y * h; c.save(); c.beginPath(); c.arc(x, y, max(1, u * a.r * w * 1.5), 0, 7); c.clip(); if (this.api.look.calm) c.globalAlpha = min(1, (a.t - 0.5) / 0.8); c.drawImage(this.piece, 0, 0); const g = max(0, 1 - (a.t - 0.62) / 1.5); if (g > 0) { c.globalCompositeOperation = "lighter"; c.globalAlpha = g * 0.75; c.drawImage(this.piece, 0, 0); } c.restore();
    }
    if (a?.full) { const g = max(0, 1 - a.t / 0.9); if (g > 0) { c.globalCompositeOperation = "lighter"; c.globalAlpha = g * 0.7; c.drawImage(this.neu, 0, 0); } }
    c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; this.fx.draw(c, d);
  }
}
void ROOMS;

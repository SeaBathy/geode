// What stands over the board: the card before a level, buying a booster with gems, the chest, and Queen Marigold's
// speech. Ordinary page elements with painted frames, so lettering stays sharp and a keyboard or a reader can use them.
import { type Mood, pic, type Picture, queenOf } from "./pictures";
import type { Before, Kit } from "./store";

export interface Tile { k: Before; name: string; art: HTMLCanvasElement; n: number; on: boolean; free: boolean }
interface LevelInfo { level: number; hard: boolean; tide: boolean; moves: number; line: string; goals: { art: HTMLCanvasElement; n: number; name: string }[]; tiles: Tile[]; streak: number; stars: number; toChest: number; pick(k: Before): void; palace(): void; play(): void }

const CSS = `
.qm { position: absolute; inset: 0; z-index: 4; display: grid; place-items: center; container-type: size; font-family: w-lilita, Figtree, sans-serif; font-weight: 400; color: #43240c; user-select: none; -webkit-user-select: none; }
.qm.shade { background: linear-gradient(transparent, rgba(4, 16, 30, .56) 9% 91%, transparent); } .qm.fresh.shade { animation: qmfade .2s; }
.qm canvas, .qm img { display: block; } .qm button { font: inherit; color: inherit; border: 0; background: none; padding: 0; margin: 0; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.qm button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.qm .card { position: relative; box-sizing: border-box; width: min(calc(100cqw - 34px), 372px); max-height: 98cqh; padding: 42px 20px 16px; display: grid; gap: 9px; justify-items: center; text-align: center; background: radial-gradient(120% 90% at 30% 10%, #fffaf0, #fbe8c6 60%, #f0d09c); border-radius: 12px; box-shadow: 0 0 0 2px #6a3e08, 0 0 0 7px #eab64a, 0 0 0 9px #8c520c, 0 0 0 13px #127782, 0 0 0 15px #6a3e08, inset 0 0 26px rgba(150, 90, 20, .28), 0 18px 34px rgba(0, 8, 20, .55); }
.qm .card.pic { box-shadow: inset 0 0 26px rgba(150, 90, 20, .3), 0 14px 34px rgba(0, 8, 20, .55); border-radius: 5px; } .qm .card.pic::after { content: ""; position: absolute; inset: -17px; border: 44px solid transparent; border-image: url(./queen/frame.webp) 96 / 44px stretch; pointer-events: none; }
.qm .head { z-index: 1; } .qm .head.pic { clip-path: none !important; background: url(./queen/ribbon_win.webp) 50% 50% / 100% auto no-repeat !important; box-shadow: none; width: 312px; box-sizing: border-box; height: 104px; top: -62px; padding: 38px 0 0; font-size: 28px; }
.qm.fresh .card { animation: qmin .34s cubic-bezier(.2, 1.5, .4, 1); }
.qm .head { position: absolute; top: -21px; left: 50%; translate: -50% 0; min-width: 190px; padding: 5px 26px 8px; white-space: nowrap; font-size: 27px; line-height: 1.1; color: #fffaea; text-shadow: 0 2px 0 #6e1026, 0 0 4px #6e1026, 0 0 2px #6e1026; background: linear-gradient(#ef5b71, #c92c49 55%, #a31a36); box-shadow: 0 0 0 2px #f4cb6a, 0 0 0 4px #7a1530, 0 5px 8px rgba(0, 0, 0, .35); clip-path: polygon(-8% -30%, 108% -30%, 108% 0, 100% 0, 96% 50%, 100% 100%, 108% 100%, 108% 140%, -8% 140%, -8% 100%, 0 100%, 4% 50%, 0 0, -8% 0); }
.qm .hard .head { background: linear-gradient(#8a5bd0, #5b2e9e 55%, #3e1b78); text-shadow: 0 2px 0 #2a0f58, 0 0 4px #2a0f58; } .qm .tide .head { background: linear-gradient(#2bb9c4, #12808f 55%, #0b5f70); text-shadow: 0 2px 0 #063d49, 0 0 4px #063d49; }
.qm .sub { font-size: 14px; margin-top: -2px; opacity: .86; }
.qm .who { display: grid; grid-template-columns: 92px 1fr; gap: 8px; align-items: end; width: 100%; } .qm .who .face { width: 92px; height: 98px; overflow: hidden; } .qm .who img { width: 100%; height: 118%; object-fit: contain; object-position: 50% 0; }
.qm .line { position: relative; align-self: center; padding: 9px 11px; text-align: left; font: 700 14.5px/1.3 Figtree, sans-serif; color: #43240c; background: #fffdf5; border-radius: 10px; box-shadow: 0 0 0 2px #c98f2e, 0 3px 6px rgba(70, 30, 0, .25); }
.qm .line::before { content: ""; position: absolute; left: -9px; bottom: 14px; border: 6px solid transparent; border-right: 9px solid #c98f2e; border-left: 0; } .qm .line::after { content: ""; position: absolute; left: -6px; bottom: 15.5px; border: 4.5px solid transparent; border-right: 7px solid #fffdf5; border-left: 0; }
.qm .goals { display: flex; justify-content: center; gap: 14px; } .qm .goal { display: grid; justify-items: center; gap: 1px; font-size: 21px; line-height: 1; } .qm .goal canvas { width: 50px; height: 50px; } .qm .moves { font-size: 15px; opacity: .9; }
.qm h3 { margin: 2px 0 -3px; font: 700 13px/1.2 Figtree, sans-serif; opacity: .85; }
.qm .tiles { display: flex; justify-content: center; gap: 12px; } .qm .tile { position: relative; width: 70px; display: grid; justify-items: center; font: 700 11.5px/1.15 Figtree, sans-serif; gap: 3px; }
.qm .tile i { display: grid; place-items: center; width: 62px; height: 62px; border-radius: 9px; background: linear-gradient(#a65c2c, #7a3c18); box-shadow: inset 0 0 0 2px #e6b04a, inset 0 4px 10px rgba(0, 0, 0, .45), 0 2px 0 #4a2208; } .qm .tile canvas { width: 50px; height: 50px; } .qm .tile.on i { background: radial-gradient(#fff3c0, #f2b433); box-shadow: inset 0 0 0 3px #fff, 0 0 0 2px #b36c08, 0 3px 8px rgba(120, 60, 0, .5); }
.qm .tile b { position: absolute; right: 1px; top: 44px; min-width: 21px; box-sizing: border-box; padding: 1px 5px; font: 800 13px/18px Figtree, sans-serif; color: #43240c; background: #fff6dc; border-radius: 4px; box-shadow: 0 0 0 1.5px #8c520c; } .qm .tile.on b, .qm .tile.free b { background: #59b83c; color: #fff; box-shadow: 0 0 0 1.5px #245f12; }
.qm .big { position: relative; min-width: 208px; min-height: 55px; padding: 4px 34px 9px !important; font-size: 26px !important; color: #fffbe8 !important; text-shadow: 0 2px 0 #7b4703, 0 0 3px #7b4703, 0 0 3px #7b4703; border-radius: 15px; background: linear-gradient(#ffe27a, #f7b52c 48%, #dd8a10 52%, #f0a627) !important; box-shadow: inset 0 0 0 2.5px #fff0b0, 0 0 0 2.5px #8c520c, 0 6px 0 #8c520c, 0 10px 14px rgba(0, 0, 0, .35); }
.qm .big.pic { background: none !important; box-shadow: none; border-style: solid; border-width: 15px 26px; padding: 2px 0 5px !important; min-height: 60px; } .qm .big:active { transform: translateY(4px); }
.qm .lesser { min-height: 40px; padding: 4px 16px !important; font-size: 17px !important; display: inline-flex; align-items: center; gap: 6px; border-radius: 10px; color: #fff6e0 !important; text-shadow: 0 1.5px 0 #06414b; background: linear-gradient(#2ba7ae, #117783) !important; box-shadow: inset 0 0 0 2px #7fdcd8, 0 0 0 2px #06414b, 0 4px 0 #06414b; } .qm .lesser:active { transform: translateY(3px); } .qm .lesser canvas { width: 24px; height: 24px; }
.qm .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px; }
.qm .streak { display: flex; gap: 5px; align-items: center; font: 700 12.5px/1.2 Figtree, sans-serif; } .qm .streak s { width: 15px; height: 19px; background: rgba(110, 70, 20, .28); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%); } .qm .streak s.on { background: linear-gradient(#ff7f8d, #c92c49); }
.qm .note { font: 700 13.5px/1.35 Figtree, sans-serif; } .qm .art canvas { width: 92px; height: 92px; }
@container (max-height: 470px) { .qm .card { gap: 5px; padding: 28px 16px 12px; } .qm .who { grid-template-columns: 62px 1fr; } .qm .who .face { width: 62px; height: 64px; } .qm .line { font-size: 13px; padding: 6px 9px; } .qm .goal canvas { width: 38px; height: 38px; } .qm .goal { font-size: 18px; } .qm .tile i { width: 50px; height: 50px; } .qm .tile canvas { width: 40px; height: 40px; } .qm .tile b { top: 33px; } .qm .big { min-height: 46px; font-size: 22px !important; } .qm .big.pic { border-width: 11px 20px; min-height: 46px; } .qm .head { font-size: 22px; top: -17px; } .qm .head.pic { width: 240px; height: 80px; top: -46px; padding-top: 28px; font-size: 22px; } .qm .streak, .qm h3 { font-size: 11.5px; } }
@container (max-width: 519px) and (max-height: 470px) { .qm .card { margin-top: 26px; gap: 4px; padding-top: 32px; } .qm .foot { flex-wrap: nowrap; gap: 10px; } .qm .foot .big { min-width: 118px; } .qm .foot .big.pic { border-width: 11px 18px; } .qm .foot .lesser { padding: 4px 10px !important; white-space: nowrap; } }
@container (min-width: 520px) and (max-height: 470px) { .qm .card.level { margin-top: 20px; padding-top: 30px; width: min(94cqw, 640px); grid-template-columns: 1fr 1fr; column-gap: 20px; align-items: center; } .qm .card.level .sub { grid-column: 1 / 3; } .qm .card.level .who { grid-column: 1; } .qm .card.level .goals { grid-column: 1; } .qm .card.level .pack { grid-column: 2; grid-row: 2 / 4; } .qm .card.level .foot { grid-column: 1 / 3; } }
.qm .pack { display: grid; justify-items: center; gap: 7px; }
.qmsay { position: absolute; z-index: 3; pointer-events: none; padding: 8px 11px; font: 700 14px/1.28 Figtree, sans-serif; color: #43240c; background: #fffdf5; border-radius: 10px; box-shadow: 0 0 0 2px #c98f2e, 0 5px 12px rgba(0, 10, 20, .4); box-sizing: border-box; width: max-content; animation: qmsay .22s cubic-bezier(.2, 1.4, .4, 1); transform-origin: 0 40%; } .qmsay.off { opacity: 0; transition: opacity .25s; }
.qmsay::before { content: ""; position: absolute; left: -9px; top: 13px; border: 6px solid transparent; border-right: 9px solid #fffdf5; border-left: 0; }
.qm .chest { position: relative; width: 190px; height: 170px; } .qm .chest .c { position: absolute; left: 20px; bottom: 0; width: 150px; height: 150px; } .qm .chest .c canvas { width: 150px; height: 150px; } .qm .chest .c.shut { animation: qmshake .8s; } .qm .chest .c.open { opacity: 0; } .qm.opened .c.open { opacity: 1; } .qm.opened .c.shut { opacity: 0; animation: none; }
.qm .chest .gift { position: absolute; left: 59px; top: 40px; opacity: 0; } .qm .chest .gift canvas { width: 72px; height: 72px; } .qm.opened .gift { animation: qmgift .7s .05s cubic-bezier(.2, 1.3, .4, 1) forwards; --dx: -48px; } .qm.opened .gift + .gift { --dx: 48px; animation-delay: .18s; }
@keyframes qmfade { from { background: transparent; } } @keyframes qmin { from { transform: translateY(30px) scale(.86); opacity: 0; } } @keyframes qmsay { from { transform: scale(.7); opacity: 0; } } @keyframes qmshake { 0%, 100% { transform: none; } 20%, 60% { transform: rotate(-5deg) translateY(-5px); } 40%, 80% { transform: rotate(5deg); } } @keyframes qmgift { from { opacity: 0; transform: translateY(40px) scale(.3); } to { opacity: 1; transform: translate(var(--dx), -34px); } }
@media (prefers-reduced-motion: reduce) { .qm *, .qm, .qmsay { animation-duration: .01s !important; animation-delay: 0s !important; } }
`;
let sheet: HTMLStyleElement | null = null, users = 0;
export function dress() { users++; if (!sheet) { sheet = document.createElement("style"); sheet.textContent = CSS; document.head.append(sheet); } }
export function undress() { if (--users <= 0) { sheet?.remove(); sheet = null; users = 0; } }

/** Makes an element: el("div", "class", children...). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; }
/** A copy, since one canvas can only stand in one place. */
export function copy(a: HTMLCanvasElement) { const e = document.createElement("canvas"); e.width = a.width; e.height = a.height; e.getContext("2d")!.drawImage(a, 0, 0); return e; }
export function button(cls: string, act: () => void, ...kids: (Node | string | null | false)[]) { const b = el("button", cls, ...kids); b.type = "button"; b.addEventListener("click", act); return b; }
/** The main button, on its rendered plate when there is one. */
export function big(text: string, act: () => void, plate: Picture = "btn_gold") { const b = button("big", act, text); if (pic(plate)) { b.classList.add("pic"); b.style.borderImage = `url(./queen/${plate}.webp) 58 88 fill / 1 stretch`; } return b; }
export function face(m: Mood) { const im = pic(queenOf(m)) ?? pic("mari_happy"); if (!im) return null; const e = el("img"); e.src = im.src; e.alt = "Queen Marigold"; e.draggable = false; return e; }

export class Cards {
  /** Which card covers the board, or "". */
  covers: "" | "level" | "buy" | "chest" = "";
  private box: HTMLElement | null = null; private main: HTMLElement | null = null; private speech: HTMLElement | null = null; private timer = 0; private born = 0;
  constructor(private host: HTMLElement) { dress(); }
  private put(kind: Cards["covers"], main: HTMLElement, ...kids: HTMLElement[]) {
    // Dress it in the rendered frame and ribbon once they are there.
    for (const k of kids) { if (pic("frame")) k.classList.add("pic"); if (pic("ribbon_win")) k.querySelector(".head")?.classList.add("pic"); }
    const same = this.covers === kind && this.box; this.box?.remove(); this.hush(); this.box = el("div", `qm shade${same ? "" : " fresh"}`, ...kids); this.covers = kind; this.main = main; if (!same) this.born = performance.now(); this.host.append(this.box);
  }
  close() { this.box?.remove(); this.box = this.main = null; this.covers = ""; clearTimeout(this.timer); }
  destroy() { this.close(); this.hush(); undress(); }
  /** Where a finger would press the main button, or null while the card is still arriving. */
  target(): [number, number] | null { const m = this.main; if (!m || performance.now() - this.born < 380 || (m as HTMLButtonElement).disabled) return null; const a = m.getBoundingClientRect(), b = this.host.getBoundingClientRect(); return a.width ? [a.x - b.x + a.width / 2, a.y - b.y + a.height / 2] : null; }
  press() { if (this.covers !== "level" || !this.main) return false; this.main.click(); return true; }

  level(o: LevelInfo) {
    const play = big("Play", o.play), kind = `card level${o.hard ? " hard" : ""}${o.tide ? " tide" : ""}`;
    const tiles = o.tiles.map((t) => { const b = button(`tile${t.on ? " on" : ""}${t.free ? " free" : ""}`, () => o.pick(t.k), el("i", "", copy(t.art)), t.name, el("b", "", t.free && !t.on ? "free" : t.on ? "✓" : t.n ? `${t.n}` : "+")); b.setAttribute("aria-pressed", `${t.on}`); return b; });
    const wins = min3(o.streak), streak = el("div", "streak", ...[0, 1, 2].map((k) => el("s", k < wins ? "on" : "")), wins ? `${o.streak} won in a row: free gifts below` : "Win in a row for free gifts");
    const star = pic("star"), st = star ? el("img") : null; if (st && star) { st.src = star.src; st.alt = ""; st.width = st.height = 24; }
    const who = el("div", "who", el("div", "face", face(o.hard ? "worried" : "talk")), el("div", "line", o.line)); if (!who.querySelector("img")) who.style.gridTemplateColumns = "1fr";
    if (!who.querySelector("img")) who.firstElementChild!.remove();
    this.put("level", play, el("div", kind,
      el("div", "head", `Level ${o.level}`), el("div", "sub", o.tide ? "Hold back the tide" : `${o.hard ? "Hard level, " : ""}${o.moves} moves`), who,
      el("div", "goals", ...o.goals.map((g) => { const e = el("div", "goal", copy(g.art), `${g.n}`); e.title = g.name; e.setAttribute("aria-label", `${g.n} ${g.name}`); return e; })),
      el("div", "pack", streak, el("div", "tiles", ...tiles)), el("div", "row foot", play, button("lesser", o.palace, st, o.stars ? `Palace ${o.stars}` : "Palace"))));
  }
  buy(o: { name: string; art: HTMLCanvasElement; price: number; have: number; yes(): void; no(): void }) {
    const can = o.have >= o.price, yes = big(`${o.price} gems`, o.yes), no = button("lesser", o.no, can ? "Not now" : "Back"); if (!can) yes.style.display = "none";
    this.put("buy", no, el("div", "card", el("div", "head", o.name), el("div", "art", copy(o.art)), el("div", "note", can ? `One more for ${o.price} gems. You have ${o.have}.` : `This costs ${o.price} gems and you have ${o.have}. Playing any game brings more, and so does the next chest.`), el("div", "row", can ? yes : null, no)));
  }
  chest(gifts: { k: Kit; name: string; art: HTMLCanvasElement }[], done: () => void) {
    const shut = art("chest_shut", 150, chestShape), open = art("chest_open", 150, (c, w) => chestShape(c, w, true)), take = big("Take them", () => { this.close(); done(); }); take.disabled = true; take.style.visibility = "hidden";
    const words = el("div", "note", "A chest from the harbour. What is in it?");
    this.put("chest", take, el("div", "card", el("div", "head", "Your chest"), el("div", "chest", el("div", "c shut", shut), el("div", "c open", open), ...gifts.map((g) => el("div", "gift", copy(g.art)))), words, take));
    const box = this.box; this.timer = window.setTimeout(() => { box?.classList.add("opened"); words.textContent = gifts[0].k === gifts[1]?.k ? `Two of one kind: ${gifts[0].name}` : gifts.map((g) => g.name).join(" and "); take.disabled = false; take.style.visibility = ""; this.born = performance.now(); this.opened?.(); }, 850);
  }
  /** Called when the chest springs open. */
  opened: (() => void) | null = null;

  /** Marigold says something, in a bubble with its tail to the left. */
  say(text: string, at: { x: number; y: number; w: number }) { this.hush(); const e = el("div", "qmsay", text); e.setAttribute("role", "status"); e.style.left = `${at.x}px`; e.style.top = `${at.y}px`; e.style.maxWidth = `${Math.max(120, at.w)}px`; this.host.append(e); this.speech = e; const life = 1700 + text.length * 42; window.setTimeout(() => { e.classList.add("off"); window.setTimeout(() => e.remove(), 260); }, life); }
  hush() { this.speech?.remove(); this.speech = null; }
}
const min3 = (n: number) => Math.max(0, Math.min(3, n));
function art(name: Picture, w: number, plain: (c: CanvasRenderingContext2D, w: number) => void) { const e = document.createElement("canvas"); e.width = e.height = w * 2; const c = e.getContext("2d")!, im = pic(name), draw = (i: HTMLImageElement) => { const s = Math.min(e.width / i.naturalWidth, e.height / i.naturalHeight); c.clearRect(0, 0, e.width, e.height); c.drawImage(i, (e.width - i.naturalWidth * s) / 2, e.height - i.naturalHeight * s, i.naturalWidth * s, i.naturalHeight * s); }; if (im) draw(im); else plain(c, e.width); return e; }
function chestShape(c: CanvasRenderingContext2D, w: number, open = false) { c.lineWidth = w * 0.03; c.strokeStyle = "#5a3006"; c.fillStyle = "#a65c2c"; c.beginPath(); c.roundRect(w * 0.12, w * 0.5, w * 0.76, w * 0.42, w * 0.05); c.fill(); c.stroke(); c.fillStyle = "#bd7038"; c.beginPath(); if (open) c.roundRect(w * 0.12, w * 0.2, w * 0.76, w * 0.24, w * 0.1); else { c.moveTo(w * 0.1, w * 0.5); c.bezierCurveTo(w * 0.1, w * 0.18, w * 0.9, w * 0.18, w * 0.9, w * 0.5); c.closePath(); } c.fill(); c.stroke(); c.fillStyle = "#f2bc45"; for (const x of [0.2, 0.7]) c.fillRect(w * x, w * 0.5, w * 0.1, w * 0.42); c.fillRect(w * 0.43, w * 0.46, w * 0.14, w * 0.16); }

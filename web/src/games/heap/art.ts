// The trinkets of Trinket Heap, drawn with light from the upper left so they look round and solid. Each fits a
// circle of radius 1 and has a shape and colour of its own, so it can be told apart small, turned and half hidden.
import { mix } from "../../art";

type C = CanvasRenderingContext2D;
const { PI } = Math;

/** Fills the current path as a lit solid: bright towards the light, deep at the far edge. */
function solid(c: C, base: string, x = 0, y = 0, r = 1) {
  const g = c.createRadialGradient(x - r * 0.38, y - r * 0.45, r * 0.05, x + r * 0.1, y + r * 0.1, r * 1.15);
  g.addColorStop(0, mix(base, "#ffffff", 0.55)); g.addColorStop(0.38, base); g.addColorStop(1, mix(base, "#000000", 0.42));
  c.fillStyle = g; c.fill();
  c.strokeStyle = "rgba(0,0,0,.28)"; c.lineWidth = 0.035; c.stroke();
}
function gloss(c: C, x: number, y: number, rx: number, ry: number, turn = -0.6, a = 0.55) { c.fillStyle = `rgba(255,255,255,${a})`; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, PI * 2); c.fill(); }
const circle = (c: C, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, PI * 2); };
const ellipse = (c: C, x: number, y: number, rx: number, ry: number, t = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, t, 0, PI * 2); };
function path(c: C, d: string) { c.beginPath(); const p = new Path2D(d); return p; }
function fillPath(c: C, d: string, base: string, x = 0, y = 0, r = 1) { const p = path(c, d); const g = c.createRadialGradient(x - r * 0.38, y - r * 0.45, r * 0.05, x + r * 0.1, y + r * 0.1, r * 1.15); g.addColorStop(0, mix(base, "#ffffff", 0.55)); g.addColorStop(0.38, base); g.addColorStop(1, mix(base, "#000000", 0.42)); c.fillStyle = g; c.fill(p); c.strokeStyle = "rgba(0,0,0,.28)"; c.lineWidth = 0.035; c.stroke(p); }
function leaf(c: C, x: number, y: number, s: number, t: number, col = "#3FA66B") { c.save(); c.translate(x, y); c.rotate(t); c.scale(s, s); fillPath(c, "M0 0C.3-.35.8-.4 1.1-.1C.8.25.3.3 0 0Z", col, 0.5, 0, 0.6); c.restore(); }
function stem(c: C, d: string, col = "#7A4E2A", w = 0.09) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.stroke(new Path2D(d)); }

/** Name, gem colour for bursts, and the drawing. The first ones are what early levels are made of. */
export const things: [name: string, gem: number, draw: (c: C) => void][] = [
  ["Apple", 2, (c) => { fillPath(c, "M0-.55C.5-.95 1-.6.95 0C.9.6.45 1 0 .85C-.45 1-.9.6-.95 0C-1-.6-.5-.95 0-.55Z", "#E0384E"); stem(c, "M0-.55C0-.75.05-.9.15-1"); leaf(c, 0.12, -0.78, 0.45, -0.5); gloss(c, -0.45, -0.25, 0.16, 0.28, 0.3); }],
  ["Lemon", 4, (c) => { fillPath(c, "M-1 0C-.8-.6-.3-.75 0-.75C.3-.75.8-.6 1 0C.8.6.3.75 0 .75C-.3.75-.8.6-1 0Z", "#F6CE2E"); gloss(c, -0.35, -0.35, 0.3, 0.12, -0.25); }],
  ["Cherries", 2, (c) => { stem(c, "M-.4.2C-.3-.4 0-.8.3-.95M.4.3C.4-.3.35-.7.3-.95", "#3E7B3A", 0.08); leaf(c, 0.3, -0.95, 0.45, 0.2); circle(c, -0.42, 0.45, 0.45); solid(c, "#C81F3D", -0.42, 0.45, 0.45); circle(c, 0.42, 0.5, 0.42); solid(c, "#D42A45", 0.42, 0.5, 0.42); gloss(c, -0.58, 0.3, 0.09, 0.14); gloss(c, 0.27, 0.35, 0.08, 0.13); }],
  ["Doughnut", 5, (c) => {
    circle(c, 0, 0, 0.95); solid(c, "#D79A55"); c.beginPath(); c.arc(0, 0, 0.82, 0, PI * 2);
    const p = new Path2D(); for (let k = 0; k <= 24; k++) { const a = (k / 24) * PI * 2, r = 0.8 + (k % 2 ? 0.07 : -0.03); k ? p.lineTo(Math.cos(a) * r, Math.sin(a) * r) : p.moveTo(Math.cos(a) * r, Math.sin(a) * r); } p.closePath();
    const g = c.createRadialGradient(-0.3, -0.4, 0.05, 0, 0, 0.95); g.addColorStop(0, "#FFD6E6"); g.addColorStop(0.5, "#F284B0"); g.addColorStop(1, "#C24F82"); c.fillStyle = g; c.fill(p);
    circle(c, 0, 0, 0.3); c.fillStyle = "#5A3418"; c.fill(); circle(c, 0, 0, 0.24); c.fillStyle = "rgba(0,0,0,.35)"; c.fill();
    const cols = ["#FFF", "#3F7FDB", "#F8C63C", "#3FA66B"]; for (let k = 0; k < 14; k++) { const a = k * 2.4, r = 0.45 + (k % 3) * 0.1; c.save(); c.translate(Math.cos(a) * r, Math.sin(a) * r); c.rotate(a * 3); c.fillStyle = cols[k % 4]; c.fillRect(-0.07, -0.025, 0.14, 0.05); c.restore(); }
    gloss(c, -0.45, -0.45, 0.18, 0.08, -0.8, 0.5);
  }],
  ["Cupcake", 5, (c) => { fillPath(c, "M-.65.05H.65L.48.95H-.48Z", "#45BFCB"); c.strokeStyle = "rgba(0,0,0,.18)"; c.lineWidth = 0.05; for (const x of [-0.3, 0, 0.3]) { c.beginPath(); c.moveTo(x, 0.1); c.lineTo(x * 0.75, 0.9); c.stroke(); } fillPath(c, "M-.8.15C-1-.15-.7-.4-.6-.4C-.65-.75-.25-.85-.1-.7C0-.95.5-.85.5-.55C.75-.55 1-.2.8.15C.4.3-.4.3-.8.15Z", "#FBC6DA"); circle(c, 0.05, -0.82, 0.17); solid(c, "#D42A45", 0.05, -0.82, 0.17); gloss(c, -0.4, -0.2, 0.15, 0.08); }],
  ["Teacup", 0, (c) => { c.strokeStyle = "#2E6FC0"; c.lineWidth = 0.16; c.beginPath(); c.arc(0.72, 0.05, 0.26, -1.4, 1.4); c.stroke(); ellipse(c, 0, 0.8, 0.85, 0.15); solid(c, "#E9EEF3", 0, 0.8, 0.85); fillPath(c, "M-.85-.45H.75C.75.25.45.7-.05.7S-.85.25-.85-.45Z", "#F7F7F2"); c.fillStyle = "#2E6FC0"; c.fillRect(-0.83, -0.2, 1.56, 0.14); ellipse(c, -0.05, -0.45, 0.8, 0.13); c.fillStyle = "#8A5A30"; c.fill(); gloss(c, -0.55, 0.05, 0.08, 0.22, 0); }],
  ["Beach ball", 0, (c) => { const seg = ["#E0384E", "#FFFFFF", "#3F7FDB", "#FFFFFF", "#F6CE2E", "#FFFFFF"]; seg.forEach((k, i) => { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 0.95, (i / 6) * PI * 2 - 0.3, ((i + 1) / 6) * PI * 2 - 0.3); c.closePath(); c.fillStyle = k; c.fill(); }); const g = c.createRadialGradient(-0.35, -0.4, 0.05, 0.1, 0.1, 1.1); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(0.45, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.42)"); circle(c, 0, 0, 0.95); c.fillStyle = g; c.fill(); c.strokeStyle = "rgba(0,0,0,.28)"; c.lineWidth = 0.035; c.stroke(); circle(c, 0, 0, 0.13); c.fillStyle = "#F6CE2E"; c.fill(); }],
  ["Star biscuit", 4, (c) => { const p: string[] = []; for (let i = 0; i < 10; i++) { const a = (i * PI) / 5 - PI / 2, r = i % 2 ? 0.48 : 1; p.push(`${i ? "L" : "M"}${(Math.cos(a) * r).toFixed(3)} ${(Math.sin(a) * r).toFixed(3)}`); } fillPath(c, p.join("") + "Z", "#E0A35A"); for (const [x, y] of [[0, -0.45], [-0.4, -0.1], [0.4, -0.1], [-0.25, 0.4], [0.25, 0.4], [0, 0.05]]) { circle(c, x, y, 0.08); c.fillStyle = "#FFF6E0"; c.fill(); } }],
  ["Present", 3, (c) => { fillPath(c, "M-.8-.5H.8V.9H-.8Z", "#8B5CD6"); fillPath(c, "M-.9-.7H.9V-.35H-.9Z", "#A27BE6"); c.fillStyle = "#F6CE2E"; c.fillRect(-0.12, -0.7, 0.24, 1.6); c.fillRect(-0.8, 0.12, 1.6, 0.2); fillPath(c, "M0-.7C-.3-1.05-.75-1-.55-.72C-.45-.6-.2-.65 0-.7C.2-.65.45-.6.55-.72C.75-1 .3-1.05 0-.7Z", "#F6CE2E"); gloss(c, -0.55, -0.15, 0.08, 0.25, 0); }],
  ["Toadstool", 2, (c) => { fillPath(c, "M-.3 0H.3C.27.4.35.65.42.9C.2 1-.2 1-.42.9C-.35.65-.27.4-.3 0Z", "#F6E7C8"); fillPath(c, "M-.98.1C-.98-.55-.5-.95 0-.95S.98-.55.98.1C.6.25-.6.25-.98.1Z", "#E0384E"); for (const [x, y, r] of [[-0.48, -0.25, 0.16], [0.1, -0.6, 0.18], [0.55, -0.15, 0.13], [-0.1, -0.12, 0.1]]) { ellipse(c, x, y, r, r * 0.8); c.fillStyle = "#FFF"; c.fill(); } }],
  ["Carrot", 4, (c) => { c.save(); c.rotate(0.6); fillPath(c, "M-.32-.55C-.3-.7.3-.7.32-.55L.04 1H-.04Z", "#F07A2A", 0, 0, 0.8); c.strokeStyle = "rgba(120,50,10,.45)"; c.lineWidth = 0.04; for (const y of [-0.2, 0.15, 0.45]) { c.beginPath(); c.moveTo(-0.2, y); c.lineTo(0.05, y + 0.04); c.stroke(); } leaf(c, 0, -0.62, 0.5, -1.9); leaf(c, 0, -0.62, 0.5, -1.2); leaf(c, 0, -0.62, 0.45, -2.6); c.restore(); }],
  ["Melon slice", 1, (c) => { fillPath(c, "M-1-.25H1C1 .45.5.95 0 .95S-1 .45-1-.25Z", "#2F8F4E"); c.fillStyle = "#E6F3C4"; c.beginPath(); c.moveTo(-0.88, -0.25); c.lineTo(0.88, -0.25); c.arc(0, -0.25, 0.88, 0, PI); c.fill(); fillPath(c, "M-.78-.25H.78C.78.3.4.62 0 .62S-.78.3-.78-.25Z", "#EE4B5D"); for (const [x, y] of [[-0.4, 0], [0, 0.25], [0.4, 0], [-0.15, -0.05], [0.2, 0.05]]) { ellipse(c, x, y, 0.05, 0.08); c.fillStyle = "#2A1A14"; c.fill(); } }],
  ["Pear", 1, (c) => { fillPath(c, "M0-.75C.3-.75.35-.35.4-.15C.75.05.8.45.65.7C.45.98-.45.98-.65.7C-.8.45-.75.05-.4-.15C-.35-.35-.3-.75 0-.75Z", "#9CCB4A"); stem(c, "M0-.75C0-.9.05-.98.12-1.02"); leaf(c, 0.08, -0.9, 0.38, -0.3); gloss(c, -0.38, 0.2, 0.1, 0.22, 0.2); }],
  ["Strawberry", 2, (c) => { fillPath(c, "M0 .95C-.55.7-.95.1-.85-.3C-.75-.6-.35-.6 0-.5C.35-.6.75-.6.85-.3C.95.1.55.7 0 .95Z", "#E23C50"); for (const [x, y] of [[-0.45, -0.15], [0, -0.05], [0.45, -0.15], [-0.25, 0.3], [0.25, 0.3], [0, 0.62], [-0.55, 0.2], [0.55, 0.2]]) { ellipse(c, x, y, 0.04, 0.07); c.fillStyle = "#FFE27A"; c.fill(); } fillPath(c, "M0-.5L-.55-.62L-.3-.8L-.45-.98L-.1-.85L0-1L.1-.85L.45-.98L.3-.8L.55-.62Z", "#3FA66B"); }],
  ["Duck", 4, (c) => { fillPath(c, "M-.9.2C-.9-.05-.6-.1-.3 0C-.2-.3-.1-.85.3-.85C.65-.85.8-.55.7-.3C.95-.2.95.1.85.4C.7.85.3.95-.1.95C-.6.95-.95.6-.9.2Z", "#F8CF33"); fillPath(c, "M.62-.5C.85-.55 1-.48 1-.4C.95-.3.8-.3.62-.32Z", "#F07A2A", 0.8, -0.4, 0.3); circle(c, 0.4, -0.55, 0.07); c.fillStyle = "#1E2430"; c.fill(); stem(c, "M-.35.25C-.15.45.15.45.35.2", "rgba(160,110,0,.6)", 0.06); }],
  ["Shell", 5, (c) => { fillPath(c, "M-.25.85L-.15.55C-.7.35-1-.05-.9-.4C-.8-.6-.6-.62-.58-.6C-.52-.85-.3-.88-.25-.78C-.15-1 .15-1 .25-.78C.3-.88.52-.85.58-.6C.6-.62.8-.6.9-.4C1-.05.7.35.15.55L.25.85Z", "#F5A3BF"); c.strokeStyle = "rgba(150,50,90,.5)"; c.lineWidth = 0.05; for (const x of [-0.55, -0.28, 0, 0.28, 0.55]) { c.beginPath(); c.moveTo(0, 0.6); c.lineTo(x, -0.62 - (x === 0 ? 0.25 : 0)); c.stroke(); } }],
  ["Bell", 4, (c) => { stem(c, "M-.15-.8C-.15-1 .15-1 .15-.8", "#B07B14", 0.1); circle(c, 0, 0.78, 0.17); solid(c, "#C98F1D", 0, 0.78, 0.17); fillPath(c, "M-.9.62C-.6.35-.7-.75 0-.8C.7-.75.6.35.9.62Z", "#F2C230"); gloss(c, -0.3, -0.15, 0.08, 0.35, 0.2); }],
  ["Dice", 7, (c) => { fillPath(c, "M-.75-.75H.75V.75H-.75Z", "#F4F1EA"); c.beginPath(); c.roundRect(-0.78, -0.78, 1.56, 1.56, 0.28); c.fillStyle = "rgba(255,255,255,.25)"; c.fill(); for (const [x, y] of [[-0.4, -0.4], [0.4, -0.4], [0, 0], [-0.4, 0.4], [0.4, 0.4]]) { circle(c, x, y, 0.13); c.fillStyle = "#1E2430"; c.fill(); } }],
  ["Button", 6, (c) => { circle(c, 0, 0, 0.92); solid(c, "#2BB3C0"); circle(c, 0, 0, 0.66); c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 0.06; c.stroke(); for (const [x, y] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) { circle(c, x, y, 0.11); c.fillStyle = "#0E4F56"; c.fill(); } gloss(c, -0.45, -0.45, 0.2, 0.08, -0.8); }],
  ["Acorn", 4, (c) => { fillPath(c, "M-.6-.15H.6C.62.4.2.75 0 .98C-.2.75-.62.4-.6-.15Z", "#D79A55"); fillPath(c, "M-.78-.1C-.8-.55-.4-.78 0-.78S.8-.55.78-.1C.45.05-.45.05-.78-.1Z", "#7A4E2A"); stem(c, "M0-.78V-.98", "#5A3418", 0.12); gloss(c, -0.25, 0.25, 0.07, 0.2, 0.2); }],
  ["Pumpkin", 4, (c) => { for (const [x, w] of [[-0.45, 0.5], [0.45, 0.5], [0, 0.55]] as [number, number][]) { ellipse(c, x, 0.1, w, 0.78); solid(c, "#EC8A2B", x, 0.1, 0.8); } stem(c, "M0-.6C0-.8.1-.9.25-.95", "#4F7A2E", 0.16); }],
  ["Ice cream", 5, (c) => { fillPath(c, "M-.5-.05H.5L0 1Z", "#E0A35A"); c.strokeStyle = "rgba(120,70,20,.4)"; c.lineWidth = 0.04; for (const k of [-0.25, 0.05, 0.35]) { c.beginPath(); c.moveTo(-0.45 + 0.1, k); c.lineTo(0.3, k + 0.35); c.stroke(); } circle(c, 0, -0.4, 0.52); solid(c, "#F7A8C6", 0, -0.4, 0.52); circle(c, 0.05, -0.85, 0.13); solid(c, "#D42A45", 0.05, -0.85, 0.13); }],
  ["Grapes", 3, (c) => { for (const [x, y] of [[-0.45, -0.35], [0, -0.4], [0.45, -0.35], [-0.25, 0.05], [0.25, 0.05], [0, 0.45], [-0.5, 0.15], [0.5, 0.15], [-0.2, 0.75], [0.2, 0.75]]) { circle(c, x, y, 0.28); solid(c, "#7B4BC8", x, y, 0.28); } leaf(c, 0, -0.62, 0.55, -0.4, "#4F9A3E"); }],
  ["Alarm clock", 6, (c) => { for (const x of [-0.5, 0.5]) { circle(c, x, -0.72, 0.22); solid(c, "#F6CE2E", x, -0.72, 0.22); } circle(c, 0, 0.05, 0.85); solid(c, "#E0384E", 0, 0.05, 0.85); circle(c, 0, 0.05, 0.66); c.fillStyle = "#FFFBF0"; c.fill(); stem(c, "M0 .05V-.4M0 .05L.3.2", "#1E2430", 0.08); }],
];

/** Pictures of each thing at one size, drawn once. */
export class Sprites {
  private cache = new Map<number, HTMLCanvasElement>(); private shadowArt: HTMLCanvasElement | null = null;
  constructor(readonly px: number) {}
  get(k: number) {
    let e = this.cache.get(k); if (e) return e;
    e = document.createElement("canvas"); e.width = e.height = this.px; const c = e.getContext("2d")!;
    c.translate(this.px / 2, this.px / 2); c.scale(this.px * 0.47, this.px * 0.47); c.lineJoin = "round"; things[k][2](c);
    this.cache.set(k, e); return e;
  }
  private darkCache = new Map<number, HTMLCanvasElement>();
  /** The same picture in shadow, laid over things deep in the heap. */
  dark(k: number) {
    let e = this.darkCache.get(k); if (e) return e;
    e = document.createElement("canvas"); e.width = e.height = this.px; const c = e.getContext("2d")!; c.drawImage(this.get(k), 0, 0); c.globalCompositeOperation = "source-atop"; c.fillStyle = "#10141E"; c.fillRect(0, 0, this.px, this.px);
    this.darkCache.set(k, e); return e;
  }
  /** A soft dark spot that lies under each thing. */
  shadow() {
    if (this.shadowArt) return this.shadowArt;
    const e = document.createElement("canvas"); e.width = e.height = this.px; const c = e.getContext("2d")!, r = this.px / 2;
    const g = c.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, "rgba(0,0,0,.5)"); g.addColorStop(0.6, "rgba(0,0,0,.28)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, this.px, this.px);
    return (this.shadowArt = e);
  }
}

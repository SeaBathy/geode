// Boards, trays, sockets and keys with thickness and light, in the material of the world a game is set in.
// Each size is drawn once to a small canvas and then copied, so a full board costs no more than flat squares did.
import { mix } from "../art";
import { material } from "./worlds";

type C = CanvasRenderingContext2D;
const kept = new Map<string, HTMLCanvasElement>();
const light = (h: string) => { const n = parseInt(h.slice(1, 7), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
/** Any fill the art file can mix; others (rgba) are drawn over a plain socket. */
const hex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);
function grain(c: C, w: number, h: number, kind: string, dark: boolean) {
  let seed = Math.round(w * 13 + h * 7); const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), ink = dark ? "255,255,255" : "0,0,0";
  if (kind === "wood" || kind === "brass") for (let i = 0; i < h / 5; i++) { const y = rnd() * h; c.strokeStyle = `rgba(${rnd() < 0.6 ? "0,0,0" : "255,220,170"},${0.04 + rnd() * 0.08})`; c.lineWidth = 0.6 + rnd() * 1.6; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + (rnd() - 0.5) * 7, w * 0.7, y + (rnd() - 0.5) * 7, w, y + (rnd() - 0.5) * 4); c.stroke(); }
  else if (kind === "metal") { const g = c.createLinearGradient(0, 0, w, h * 0.4); [0, 0.3, 0.45, 0.7, 1].forEach((p, i) => g.addColorStop(p, `rgba(255,255,255,${i % 2 ? 0.13 : 0})`)); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  else if (kind === "stone") for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},.07)`; c.beginPath(); c.moveTo(rnd() * w, rnd() * h); c.lineTo(rnd() * w, rnd() * h); c.lineTo(rnd() * w, rnd() * h); c.fill(); }
  else if (kind === "paper") for (let i = 0; i < (w * h) / 160; i++) { c.fillStyle = `rgba(${ink},.05)`; c.fillRect(rnd() * w, rnd() * h, 1.2, 1.2); }
}
function make(w: number, h: number, r: number, col: string, up: number, kind: string, d: number) {
  const pad = 14, e = document.createElement("canvas"); e.width = Math.ceil((w + pad * 2) * d); e.height = Math.ceil((h + pad * 2) * d); const c = e.getContext("2d")!; c.scale(d, d); c.translate(pad, pad);
  const shape = (x = 0, y = 0, i = 0) => { c.beginPath(); c.roundRect(x + i, y + i, Math.max(1, w - i * 2), Math.max(1, h - i * 2), Math.max(0, r - i)); };
  if (kind === "neon") { shape(); c.fillStyle = "rgba(10,3,34,.66)"; c.fill(); c.shadowColor = up ? "#ff4fd0" : "#7a3fd6"; c.shadowBlur = up ? 12 * d : 5 * d; c.strokeStyle = up ? "#ff4fd0" : mix("#7a3fd6", "#3df0e0", 0.35); c.lineWidth = up ? 2.5 : 1.4; shape(0, 0, 1); c.stroke(); return e; }
  const edge = Math.min(6, Math.max(2, h * 0.07)), dark = light(col) < 0.5;
  if (up > 0) { // stands on the page: side, face, lit rim
    c.shadowColor = "rgba(0,0,0,.42)"; c.shadowBlur = 8 * d; c.shadowOffsetY = 4 * d; shape(0, edge); c.fillStyle = mix(col, "#000000", 0.5); c.fill(); c.shadowColor = "transparent";
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, mix(col, "#ffffff", 0.24)); g.addColorStop(0.5, col); g.addColorStop(1, mix(col, "#000000", 0.12)); shape(); c.fillStyle = g; c.fill();
    c.save(); shape(); c.clip(); grain(c, w, h, kind, dark);
    if (kind === "glass" || kind === "candy" || kind === "gloss") { const q = c.createLinearGradient(0, 0, 0, h * 0.5); q.addColorStop(0, "rgba(255,255,255,.42)"); q.addColorStop(1, "rgba(255,255,255,.04)"); c.fillStyle = q; c.beginPath(); c.roundRect(w * 0.05, h * 0.04, w * 0.9, h * 0.42, r); c.fill(); } c.restore();
    c.strokeStyle = "rgba(255,255,255,.42)"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(r, 0.8); c.lineTo(w - r, 0.8); c.stroke();
    if (kind === "brass" || kind === "casino") { shape(0, 0, 2.5); c.strokeStyle = "#D9A441"; c.lineWidth = 1.5; c.stroke(); }
    if (kind === "paper") { shape(0, 0, 1); c.strokeStyle = "rgba(51,38,26,.75)"; c.lineWidth = 1.8; c.stroke(); }
  } else { // cut into the page: dark at the top, light caught at the bottom
    const low = kind === "paper" ? mix(col, "#C9B48A", 0.25) : mix(col, "#000000", dark ? 0.36 : 0.16); shape(0, 1.6); c.fillStyle = "rgba(255,255,255,.24)"; c.fill(); shape(); c.fillStyle = low; c.fill(); c.save(); shape(); c.clip(); grain(c, w, h, kind, dark);
    c.shadowColor = "rgba(0,0,0,.6)"; c.shadowBlur = Math.min(10, h * 0.22) * d; c.shadowOffsetY = Math.min(4, h * 0.08) * d; c.strokeStyle = "rgba(0,0,0,.5)"; c.lineWidth = 2; c.beginPath(); c.roundRect(-1, -1, w + 2, h + 2, r); c.stroke(); c.restore();
  }
  return e;
}
/** A solid piece: up 1 stands out like a key, 0 is a socket cut into the board. Leaves its outline as the path, ready for stroke(). */
export function slab(c: C, x: number, y: number, w: number, h: number, r: number | number[], col: string, up = 0) {
  const R = typeof r === "number" ? r : r[0] ?? 0, kind = material(), d = Math.min(3, devicePixelRatio || 1);
  if (w > 2 && h > 2) {
    if (hex(col)) {
      const k = `${kind}|${Math.round(w * 2)}|${Math.round(h * 2)}|${Math.round(R)}|${col}|${up}`; let e = kept.get(k);
      if (!e) { if (kept.size > 260) kept.clear(); kept.set(k, (e = make(w, h, R, col, up, kind, d))); }
      c.drawImage(e, x - 14, y - 14, w + 28, h + 28);
    } else { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = col; c.fill(); }
  }
  c.beginPath(); c.roundRect(x, y, w, h, r);
}
/** The board a grid lies on: a raised frame a little bigger than the grid. */
export function tray(c: C, x: number, y: number, w: number, h: number, col: string, pad = 9) { slab(c, x - pad, y - pad, w + pad * 2, h + pad * 2, 14, col, 1); }

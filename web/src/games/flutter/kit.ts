// Small drawing helpers: shapes, cached pictures, outlined words, and a rounded picture with a sky behind it.
import type { Stage } from "../../arcade/stage";
import type { Api } from "../../arcade/types";
import { canvas } from "../../art";

export type C = CanvasRenderingContext2D;
/** The same for the same number, 0 to 1. */
export const hash = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export const shape = (c: C, colour: string, ...p: number[]) => { c.fillStyle = colour; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
export const disc = (c: C, colour: string, x: number, y: number, r: number, ry = r, turn = 0) => { c.fillStyle = colour; c.beginPath(); c.ellipse(x, y, r, ry, turn, 0, 7); c.fill(); };
export const tinted = (img: HTMLCanvasElement, colour: string) => { const [e, c] = canvas(img.width, img.height); c.drawImage(img, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = colour; c.fillRect(0, 0, e.width, e.height); return e; };

/** Things drawn once and copied: curves, outlined words and gradients are slow on weak phones. Sizes are in world units. */
export class Album {
  private pics = new Map<string, HTMLCanvasElement>(); /** Canvas pixels for one world unit. */ sharp = 0;
  fit(st: Stage) { const n = Math.round(st.scale * Math.min(2.5, devicePixelRatio || 1)); if (n !== this.sharp) { this.sharp = n; this.pics.clear(); } }
  clear() { this.pics.clear(); }
  get(key: string, w: number, h: number, paint: (c: C) => void) {
    let e = this.pics.get(key); if (e) return e; if (this.pics.size > 300) this.pics.clear();
    let c: C; [e, c] = canvas(w * this.sharp, h * this.sharp); c.scale(this.sharp, this.sharp); paint(c); this.pics.set(key, e); return e;
  }
  /** A splinter, turned. Copied, not filled, for the same reason. */
  chip(c: C, colour: string, x: number, y: number, size: number, turn: number) { const e = this.get(`chip ${colour}`, 0.4, 0.4, (g) => shape(g, colour, 0.2, 0, 0.31, 0.2, 0.2, 0.4, 0.09, 0.2)), a = c.getTransform(); c.translate(x, y); c.rotate(turn); c.drawImage(e, -size, -size, size * 2, size * 2); c.setTransform(a); }
  /** White words with a dark edge, readable on anything. Numbers are put together from single digits. */
  words(c: C, text: string, x: number, y: number, size: number, colour = "#FFFFFF") {
    if (/^\d{2,}$/.test(text)) { for (let i = 0; i < text.length; i++) this.words(c, text[i], x + (i - (text.length - 1) / 2) * size * 0.62, y, size, colour); return; }
    const w = (text.length * 0.64 + 0.7) * size, h = size * 1.5;
    c.drawImage(this.get(`${text} ${size} ${colour}`, w, h, (g) => { g.font = `700 ${size}px Figtree`; g.textAlign = "center"; g.lineJoin = "round"; g.strokeStyle = "rgba(8,10,24,.6)"; g.lineWidth = size * 0.2; g.strokeText(text, w / 2, size * 1.1); g.fillStyle = colour; g.fillText(text, w / 2, size * 1.1); }), x - w / 2, y - size * 1.1, w, h);
  }
}

/** The sky is a plain element behind the canvas: a screen-wide gradient in every frame, or rounding the canvas by style, costs a weak phone more than all the rest. */
export function frame(api: Api, st: Stage) {
  const back = document.createElement("div"); let now = "", cut = canvas(1, 1)[0]; back.style.cssText = "position:absolute;inset:0;border-radius:18px"; st.canvas.style.position = "relative"; api.host.prepend(back);
  return {
    sky(css: string) { if (css !== now) back.style.background = now = css; },
    /** Call last: cuts the corners round, with a picture, since one filled curve makes a frame of plain copies twice as slow. */
    corners(c: C) {
      const e = st.canvas, u = Math.round((18 * e.width) / Math.max(1, api.width)); if (cut.width !== u) { let g: C; [cut, g] = canvas(u, u); g.fillRect(0, 0, u, u); g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(u, u, u, 0, 7); g.fill(); }
      c.globalAlpha = 1; c.globalCompositeOperation = "destination-out"; for (const [x, y, a, b] of [[0, 0, 1, 1], [e.width, 0, -1, 1], [e.width, e.height, -1, -1], [0, e.height, 1, -1]]) { c.setTransform(a, 0, 0, b, x, y); c.drawImage(cut, 0, 0); } c.globalCompositeOperation = "source-over";
    },
    remove() { back.remove(); },
  };
}

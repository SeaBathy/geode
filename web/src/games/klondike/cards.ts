// The deck for every card game, drawn in code. Made for small screens: the top strip of a card carries a large rank
// and suit, so a covered card still reads, and the rest holds one big crystal pip or a court figure.
import { cardBacks, worn } from "../../arcade/goods";
import { canvas, drawGem, mix, ramps } from "../../art";

type C = CanvasRenderingContext2D;
type P = [number, number];
export const SPADES = 0, HEARTS = 1, DIAMONDS = 2, CLUBS = 3;
/** The gem that goes with each suit. */
export const gemOf = [3, 2, 4, 1];
const names = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const INK = "#23304F", RED = "#C0283A", GOLD = "#DDA63A", PALE = "#F6D98C", DARK = "#8A5A12", FACE = "#FBF8F0";
/** Four colours that stay apart for every common kind of colour blindness (Okabe-Ito), or the usual two. */
export const inkOf = (suit: number, four: boolean) => (four ? ["#1B1B1B", "#C85200", "#0072B2", "#00735A"] : [INK, RED, RED, INK])[suit];

/** Size of the rank on a card w pixels wide: never under 20 unless the card is tiny. */
const letter = (w: number) => Math.max(w * 0.5, Math.min(20.5, w * 0.76));
const margin = (w: number) => Math.max(1.6, w * 0.075);
/** Height that must stay in view for a covered card to be read. */
export const strip = (w: number) => letter(w) * 0.72 + margin(w) * 2;

/** Traces a suit that fits a circle of about radius r. */
export function suitPath(c: C, suit: number, x: number, y: number, r: number) {
  const M = (a: number, b: number) => c.moveTo(x + a * r, y + b * r), L = (a: number, b: number) => c.lineTo(x + a * r, y + b * r);
  const B = (a: number, b: number, d: number, e: number, f: number, g: number) => c.bezierCurveTo(x + a * r, y + b * r, x + d * r, y + e * r, x + f * r, y + g * r);
  const stem = () => { M(0.1, 0.2); B(0.08, 0.62, 0.18, 0.84, 0.4, 0.96); L(-0.4, 0.96); B(-0.18, 0.84, -0.08, 0.62, -0.1, 0.2); c.closePath(); };
  c.beginPath();
  if (suit === HEARTS) { M(0, 0.95); B(-0.35, 0.55, -0.98, 0.2, -0.98, -0.34); B(-0.98, -0.72, -0.72, -0.9, -0.48, -0.9); B(-0.22, -0.9, -0.06, -0.74, 0, -0.52); B(0.06, -0.74, 0.22, -0.9, 0.48, -0.9); B(0.72, -0.9, 0.98, -0.72, 0.98, -0.34); B(0.98, 0.2, 0.35, 0.55, 0, 0.95); c.closePath(); }
  else if (suit === DIAMONDS) { M(0, -1); B(0.2, -0.64, 0.5, -0.26, 0.78, 0); B(0.5, 0.26, 0.2, 0.64, 0, 1); B(-0.2, 0.64, -0.5, 0.26, -0.78, 0); B(-0.5, -0.26, -0.2, -0.64, 0, -1); c.closePath(); }
  else if (suit === SPADES) { M(0, -0.98); B(0.3, -0.56, 0.94, -0.22, 0.94, 0.26); B(0.94, 0.6, 0.7, 0.74, 0.48, 0.74); B(0.26, 0.74, 0.1, 0.62, 0, 0.44); B(-0.1, 0.62, -0.26, 0.74, -0.48, 0.74); B(-0.7, 0.74, -0.94, 0.6, -0.94, 0.26); B(-0.94, -0.22, -0.3, -0.56, 0, -0.98); c.closePath(); stem(); }
  else { for (const [a, b] of [[0, -0.5], [-0.5, 0.2], [0.5, 0.2]]) { M(a + 0.44, b); c.arc(x + a * r, y + b * r, 0.44 * r, 0, 7); } M(0.18, -0.2); L(0.3, 0.3); L(-0.3, 0.3); L(-0.18, -0.2); c.closePath(); stem(); }
}

/** A large pip cut like a stone. */
function crystal(c: C, suit: number, ink: string, x: number, y: number, r: number) {
  c.save(); suitPath(c, suit, x, y, r); c.fillStyle = ink; c.fill(); c.clip();
  const n = 8, at = (i: number, k: number): P => { const a = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2; return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]; };
  for (let i = 0; i < n; i++) {
    const p = at(i, 1.5), q = at(i + 1, 1.5), u = at(i, 0.42), v = at(i + 1, 0.42), side = Math.cos(((i + 1) / n) * Math.PI * 2 + 0.6);
    c.fillStyle = side > 0 ? `rgba(255,255,255,${0.05 + side * 0.24})` : `rgba(0,0,0,${-side * 0.2})`;
    c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.lineTo(...v); c.lineTo(...u); c.fill();
  }
  c.fillStyle = "rgba(255,255,255,.16)"; c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(...at(i, 0.42)); c.fill();
  c.restore();
}

/** Jack, queen or king in a box 100 wide and 100 high whose lower edge is the foot of the card. */
function court(c: C, rank: number, suit: number, ink: string) {
  const f = (colour: string, ...p: P[]) => { c.fillStyle = colour; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); };
  /** The same shape on both sides, darker on the right, as if lit from the left. */
  const pair = (colour: string, ...p: P[]) => { f(colour, ...p); f(mix(colour, "#000000", 0.16), ...p.map(([x, y]): P => [100 - x, y])); };
  const skin = "#F2CFAE", hair = [["#5B3A29", "#B5652B", "#D9A441", "#3A2A28"], ["#3A2A28", "#8C3B1E", "#D9A441", "#5B3A29"], ["#6B6F7C", "#8C5A34", "#B98A4A", "#4A4038"]][rank - 10][suit];
  const robe = ink, light = mix(ink, "#FFFFFF", 0.3), deep = mix(ink, "#000000", 0.3);
  // Shoulders, with a cut-crystal front.
  if (rank === 11) pair(hair, [50, 14], [30, 24], [25, 52], [22, 74], [50, 74]);
  pair(robe, [50, 60], [34, 63], [13, 74], [4, 101], [50, 101]);
  pair(light, [34, 63], [13, 74], [26, 84]); pair(deep, [34, 63], [26, 84], [34, 101], [50, 101], [50, 78]);
  if (rank === 12) { pair("#F7F2E6", [36, 60], [50, 66], [50, 80], [24, 70]); for (const [x, y] of [[33, 68], [43, 73], [57, 73], [67, 68]]) { c.fillStyle = INK; c.beginPath(); c.ellipse(x, y, 1.6, 2.6, 0, 0, 7); c.fill(); } }
  if (rank === 11) { pair(PALE, [37, 62], [50, 73], [50, 78], [31, 66]); }
  if (rank === 10) { pair(GOLD, [38, 59], [50, 69], [50, 78], [32, 66]); f(PALE, [50, 78], [54, 84], [50, 90], [46, 84]); }
  // Neck and head.
  f(mix(skin, "#8A4A2A", 0.28), [42, 48], [58, 48], [58, 62], [50, 69], [42, 62]);
  if (rank === 10) pair(hair, [50, 20], [31, 26], [28, 50], [33, 57], [40, 54], [50, 50]);
  if (rank === 12) pair(hair, [50, 20], [31, 26], [30, 46], [50, 46]);
  f(skin, [36, 28], [64, 28], [65, 44], [59, 55], [50, 60], [41, 55], [35, 44]);
  f(mix(skin, "#8A4A2A", 0.14), [52, 28], [64, 28], [65, 44], [59, 55], [50, 60], [54, 48]);
  if (rank === 12) { pair(hair, [50, 47], [40, 45], [35, 40], [35, 54], [42, 66], [50, 72]); f(mix(skin, "#A0403A", 0.5), [45, 51], [55, 51], [50, 54]); }
  else f(rank === 11 ? "#B93A48" : mix(skin, "#8A3A2A", 0.55), [45.5, 51.5], [50, 50.5], [54.5, 51.5], [50, 54]);
  if (rank === 11) pair(hair, [50, 24], [36, 25], [34, 42], [39, 33], [50, 29]);
  c.fillStyle = "#2A2226"; for (const x of [43, 57]) { c.beginPath(); c.ellipse(x, 40.5, 2.1, 2.5, 0, 0, 7); c.fill(); }
  // Hats.
  if (rank === 12) { pair(GOLD, [50, 29], [31, 29], [25, 5], [38, 16], [50, 0]); pair(PALE, [31, 29], [25, 5], [38, 16]); pair(DARK, [31, 29], [50, 29], [50, 25], [30, 25]); f(light, [50, 12], [54, 18], [50, 24], [46, 18]); }
  if (rank === 11) { pair(GOLD, [50, 27], [33, 27], [30, 14], [41, 19], [50, 6]); pair(PALE, [33, 27], [30, 14], [41, 19]); f(light, [50, 13], [54, 19], [50, 25], [46, 19]); for (const [x, y] of [[30, 13], [70, 13], [50, 5]]) { c.fillStyle = "#FFFDF4"; c.beginPath(); c.arc(x, y, 2.8, 0, 7); c.fill(); } }
  if (rank === 10) { pair(robe, [50, 31], [29, 31], [26, 20], [36, 12], [50, 10]); f(light, [26, 20], [36, 12], [50, 10], [44, 22]); pair(GOLD, [50, 32], [29, 32], [28, 27], [50, 27]); f(PALE, [66, 27], [70, 10], [84, 0], [83, 13], [75, 24]); f(GOLD, [66, 27], [84, 0], [83, 13], [75, 24]); }
}

function blank(c: C, w: number, h: number, fill: string, line: string) {
  const r = radius(w);
  c.beginPath(); c.roundRect(0, 0, w, h, r); c.fillStyle = line; c.fill();
  const e = Math.max(0.6, w * 0.014); c.beginPath(); c.roundRect(e, e, w - 2 * e, h - 2 * e, r - e); c.fillStyle = fill; c.fill();
}
export const radius = (w: number) => Math.max(3, w * 0.1);

function face(c: C, card: number, w: number, h: number, four: boolean) {
  const suit = (card / 13) | 0, rank = card % 13, ink = inkOf(suit, four), f = letter(w), m = margin(w), top = strip(w);
  blank(c, w, h, FACE, "#8F8B80");
  c.save(); c.beginPath(); c.roundRect(0.8, 0.8, w - 1.6, h - 1.6, radius(w) - 0.8); c.clip();
  if (rank >= 10) { const k = Math.min(w / 100, (h - top) / 93); c.save(); c.translate(w / 2 - 50 * k, h - 100 * k); c.scale(k, k); court(c, rank, suit, ink); c.restore(); }
  else { const space = h - top, r = Math.min(w * (rank ? 0.34 : 0.4), space * 0.42); crystal(c, suit, ink, w / 2, top + space * 0.47, r); }
  c.restore();
  // The corner: rank on the left, suit on the right, both as large as the strip allows.
  c.fillStyle = ink; c.font = `700 ${f}px Figtree, sans-serif`; c.textBaseline = "alphabetic"; c.textAlign = "left";
  const t = names[rank], full = c.measureText(t).width, room = w * 0.47, sx = Math.min(1, room / full);
  c.save(); c.translate(m * 0.9, m + f * 0.72); c.scale(sx, 1); c.fillText(t, 0, 0); c.restore();
  const left = m * 0.9 + full * sx + w * 0.03, r = Math.min(f * 0.37, (w - left - m * 0.9) / 2);
  suitPath(c, suit, w - m - r, m + f * 0.36, r); c.fill();
}

function wild(c: C, w: number, h: number) {
  blank(c, w, h, FACE, "#8F8B80");
  const n = 7; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 - Math.PI / 2; drawGem(c, i, w / 2 + Math.cos(a) * w * 0.29, h / 2 + Math.sin(a) * w * 0.4, w * 0.12); }
  drawGem(c, 7, w / 2, h / 2, w * 0.2);
}

/** A mesh of facets with a diamond set in the middle. */
export function drawBack(c: C, w: number, h: number, [deep, base, bright] = cardBacks[worn("cards")] ?? cardBacks[""]) {
  blank(c, w, h, FACE, "#7C7A86");
  const e = w * 0.065, r = radius(w) * 0.7, W = w - 2 * e, H = h - 2 * e;
  c.save(); c.translate(e, e); c.beginPath(); c.roundRect(0, 0, W, H, r); c.clip();
  c.fillStyle = base; c.fillRect(0, 0, W, H);
  const nx = 4, ny = 6, u = W / nx, v = H / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = i * u, y = j * v, mx = x + u / 2, my = y + v / 2;
    const tri = (t: number, a: P, b: P) => { c.fillStyle = c.strokeStyle = t < 0.5 ? mix(deep, base, t * 2) : mix(base, bright, t * 2 - 1); c.lineWidth = 0.4; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(mx, my); c.closePath(); c.fill(); c.stroke(); };
    tri(0.78, [x, y], [x + u, y]); tri(0.55, [x, y + v], [x, y]); tri(0.3, [x + u, y], [x + u, y + v]); tri(0.12, [x + u, y + v], [x, y + v]);
  }
  c.restore();
  const R = w * 0.25; c.fillStyle = deep; c.beginPath(); c.moveTo(w / 2, h / 2 - R * 1.25); c.lineTo(w / 2 + R, h / 2); c.lineTo(w / 2, h / 2 + R * 1.25); c.lineTo(w / 2 - R, h / 2); c.closePath(); c.fill();
  c.strokeStyle = ramps[7][1]; c.lineWidth = Math.max(0.7, w * 0.014); c.stroke();
  drawGem(c, 7, w / 2, h / 2 + R * 0.06, R * 0.5);
}

/** Special faces besides 0-51. */
export const WILD = 52, BACK = 53;

/** Pictures of cards at one size, made the first time each is needed. */
export class Deck {
  private made = new Map<number, HTMLCanvasElement>();
  private dark: HTMLCanvasElement | null = null;
  constructor(readonly w: number, readonly h: number, readonly scale: number, readonly four: boolean) {}
  card(n: number) {
    let e = this.made.get(n);
    if (!e) {
      const [k, c] = canvas(this.w * this.scale, this.h * this.scale); c.scale(this.scale, this.scale);
      if (n === BACK) drawBack(c, this.w, this.h); else if (n === WILD) wild(c, this.w, this.h); else face(c, n, this.w, this.h, this.four);
      // A gentle sheen across the top and a fine light edge, as on a new laminated card.
      const { w, h } = this, rr = radius(w); c.save(); c.beginPath(); c.roundRect(0, 0, w, h, rr); c.clip();
      const sheen = c.createLinearGradient(0, 0, w * 0.4, h * 0.55); sheen.addColorStop(0, "rgba(255,255,255,.22)"); sheen.addColorStop(0.45, "rgba(255,255,255,.04)"); sheen.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = sheen; c.fillRect(0, 0, w, h);
      const foot = c.createLinearGradient(0, h * 0.7, 0, h); foot.addColorStop(0, "rgba(0,0,0,0)"); foot.addColorStop(1, "rgba(0,0,0,.07)"); c.fillStyle = foot; c.fillRect(0, 0, w, h);
      c.restore(); c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = Math.max(0.6, w * 0.012); c.beginPath(); c.roundRect(0.6, 0.6, w - 1.2, h - 1.2, rr); c.stroke();
      this.made.set(n, (e = k));
    }
    return e;
  }
  /** A soft shadow with a border of half a card width on each side. */
  shadow() {
    if (!this.dark) {
      const { w, h } = this, b = w / 2, [e, c] = canvas(w + 2 * b, h + 2 * b);
      c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = w * 0.28; c.shadowOffsetX = 4000; c.fillStyle = "#000"; c.beginPath(); c.roundRect(b - 4000, b, w, h, radius(w)); c.fill();
      this.dark = e;
    }
    return this.dark;
  }
}

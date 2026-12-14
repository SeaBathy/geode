// Shared pieces for the casino tables: play chips (never money, never gems: a free bank that refills when it runs
// dry), chip stacks, buttons drawn on the felt, and the felt itself.
import { mix } from "../art";
import { chipPicture } from "./casino3d";
import { pay, wallet } from "./lives";
import { CHIP_COL, chipFace } from "./chip2d";

type C = CanvasRenderingContext2D;
export const START = 1000;
/** Chips past the first free 1,000 are bought with gems earned by playing (never money). */
export const BUY = { chips: 1000, gems: 50 };
export const canBuy = () => wallet() >= BUY.gems;
export const buyLabel = () => (canBuy() ? `Buy ${money(BUY.chips)} chips · ${BUY.gems} gems` : `Need ${BUY.gems} gems (you have ${money(wallet())})`);
/** Spends the gems. False if there weren't enough. */
export const buyChips = () => canBuy() && pay(BUY.gems);
export const CHIPS = [5, 25, 100, 500, 1000] as const;
export const money = (n: number) => Math.round(n).toLocaleString("en");

/** One casino chip: a real 3D model where the phone can draw one, otherwise painted flat. */
export function drawChip(c: C, x: number, y: number, r: number, value: number, shade = 0) {
  if (!(r > 0)) return;
  const key = [...CHIPS].reverse().find((v) => value >= v) ?? 1, [base0, spot] = CHIP_COL[key] ?? CHIP_COL[1], base = shade ? mix(base0, "#000", shade) : base0;
  c.save(); c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(x + r * 0.08, y + r * 0.2, r, r * 0.82, 0, 0, 7); c.fill();
  const pic = chipPicture(value, base, spot, (g, R) => chipFace(g, R, value, base, spot), r * 2 * (devicePixelRatio || 1));
  if (pic) c.drawImage(pic, x - r * 1.25, y - r * 1.25, r * 2.5, r * 2.5);
  else { c.translate(x, y); chipFace(c, r, value, base, spot); }
  c.restore();
}
/** A pile of chips making up an amount, biggest at the bottom. */
export function drawStack(c: C, x: number, y: number, r: number, amount: number) {
  if (amount <= 0) return; let left = Math.round(amount); const out: number[] = [];
  for (const v of [...CHIPS].reverse()) while (left >= v && out.length < 12) { out.push(v); left -= v; }
  if (left > 0 && out.length < 12) out.push(left);
  out.forEach((v, i) => drawChip(c, x, y - i * r * 0.26, r, v, 0));
  c.fillStyle = "#fff"; c.font = `700 ${Math.max(11, r * 0.62)}px Figtree`; c.textAlign = "center"; c.textBaseline = "top"; c.fillText(money(amount), x, y + r * 1.15);
}

export interface Button { x: number; y: number; w: number; h: number; label: string; act(): void; off?: boolean; strong?: boolean; chip?: number }
export function drawButtons(c: C, list: Button[]) {
  for (const b of list) {
    if (b.chip) { drawChip(c, b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) / 2 - 1, b.chip, b.off ? 0.55 : 0); continue; }
    c.globalAlpha = b.off ? 0.4 : 1;
    const g = c.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, b.strong ? "#F6D46B" : "#2C3A4C"); g.addColorStop(1, b.strong ? "#D9A93A" : "#1B2533"); c.fillStyle = g;
    c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 8); c.fill(); c.strokeStyle = b.strong ? "#FFF0B8" : "rgba(255,255,255,.22)"; c.lineWidth = 1; c.stroke();
    c.fillStyle = b.strong ? "#2A1A00" : "#F4F1E8"; c.font = `700 ${Math.min(15, b.h * 0.42)}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 6);
    c.globalAlpha = 1;
  }
}
export const hitButton = (list: Button[], x: number, y: number) => list.find((b) => !b.off && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;
/** A row of buttons across width w, centred, at y. */
export function row(labels: Omit<Button, "x" | "y" | "w" | "h">[], W: number, y: number, h = 40, gap = 6, most = 120): Button[] {
  const n = labels.length, w = Math.min(most, (W - 16 - gap * (n - 1)) / n), x0 = (W - (n * w + (n - 1) * gap)) / 2;
  return labels.map((b, i) => ({ ...b, x: x0 + i * (w + gap), y, w, h }));
}
/** The middle of a button, for demo() gestures. */
export const mid = (b: Button): [number, number] => [b.x + b.w / 2, b.y + b.h / 2];

/** Casino felt with a printed arc of table rules. */
export function felt(c: C, W: number, H: number, colour = "#0E5A3C", text = "", arcY = 0) {
  const g = c.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.42, Math.max(W, H) * 0.75); g.addColorStop(0, mix(colour, "#fff", 0.1)); g.addColorStop(1, mix(colour, "#000", 0.45)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (text) { c.save(); c.fillStyle = "rgba(255,235,170,.35)"; c.font = "700 11px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; const R = W * 0.9; for (let i = 0; i < text.length; i++) { const a = -Math.PI / 2 + (i - text.length / 2) * (7.2 / R); c.save(); c.translate(W / 2 + Math.cos(a) * R, arcY + R + Math.sin(a) * R); c.rotate(a + Math.PI / 2); c.fillText(text[i], 0, 0); c.restore(); } c.restore(); }
}

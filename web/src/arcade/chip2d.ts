// Flat chip art, light enough for the game list's icons (no 3D here).
import { mix } from "../art";

type C = CanvasRenderingContext2D;
export const CHIP_COL: Record<number, [string, string]> = { 1: ["#E8E4DA", "#8A8476"], 5: ["#C8343F", "#FFFFFF"], 25: ["#2E8B57", "#FFFFFF"], 100: ["#1F2430", "#E8C35A"], 500: ["#6B3FA0", "#F2D16B"], 1000: ["#E0A92E", "#5A3A0A"] };

/** The printed top of a chip, centred on 0, 0, radius r. */
export function chipFace(c: C, r: number, value: number, base: string, spot: string) {
  c.fillStyle = base; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.fillStyle = spot; for (let i = 0; i < 6; i++) { c.save(); c.rotate((i / 6) * Math.PI * 2); c.fillRect(-r * 0.14, -r, r * 0.28, r * 0.24); c.restore(); }
  c.strokeStyle = spot; c.globalAlpha = 0.7; c.lineWidth = Math.max(1, r * 0.06); c.setLineDash([r * 0.16, r * 0.12]); c.beginPath(); c.arc(0, 0, r * 0.68, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 0.62); g.addColorStop(0, mix(base, "#fff", 0.35)); g.addColorStop(1, base); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 0.6, 0, 7); c.fill();
  c.fillStyle = spot; c.font = `800 ${Math.max(8, r * (value >= 1000 ? 0.48 : 0.6))}px Figtree, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(value >= 1000 ? `${value / 1000}K` : `${value}`, 0, r * 0.04);
}

/** A flat chip with a shadow, for icons. */
export function drawChipFlat(c: C, x: number, y: number, r: number, value: number) {
  const key = [1000, 500, 100, 25, 5].find((v) => value >= v) ?? 1, [base, spot] = CHIP_COL[key] ?? CHIP_COL[1];
  c.save(); c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.arc(x + r * 0.06, y + r * 0.12, r, 0, 7); c.fill(); c.translate(x, y); chipFace(c, r, value, base, spot); c.restore();
}

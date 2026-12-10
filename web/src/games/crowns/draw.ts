// The crown and the ten region colours. Small, because the hub picture uses the crown too.
import { ramps } from "../../art";

/** Soft enough to look at for long, far enough apart to tell neighbours. Dark ink reads on all of them. */
export const colours = ["#8FB8F2", "#98D6A4", "#F29C90", "#C4A8F0", "#F4DB7E", "#F2AFD0", "#86D6D8", "#D2B48C", "#C6CCD2", "#C6E07C"];
export const INK = "#252A3A";

/** A crown centred on x, y, fitting a circle of radius r. */
export function crown(c: CanvasRenderingContext2D, x: number, y: number, r: number, wrong = false) {
  const [deep, base, bright, glint] = ramps[wrong ? 2 : 4], tips: [number, number][] = [[-0.86, -0.34], [0, -0.74], [0.86, -0.34]];
  c.save(); c.translate(x, y + r * 0.06); c.scale(r, r); c.lineJoin = "round";
  c.beginPath(); c.moveTo(-0.62, 0.66); c.lineTo(-0.84, -0.26); c.lineTo(-0.4, 0.1); c.lineTo(0, -0.64); c.lineTo(0.4, 0.1); c.lineTo(0.84, -0.26); c.lineTo(0.62, 0.66); c.closePath();
  c.strokeStyle = deep; c.lineWidth = 0.2; c.stroke(); c.fillStyle = base; c.fill();
  c.fillStyle = bright; c.beginPath(); c.moveTo(0, -0.64); c.lineTo(0, 0.4); c.lineTo(-0.66, 0.4); c.lineTo(-0.84, -0.26); c.lineTo(-0.4, 0.1); c.closePath(); c.fill();
  c.fillStyle = deep; c.fillRect(-0.68, 0.34, 1.36, 0.08);
  for (const [a, b] of tips) { c.beginPath(); c.arc(a, b, 0.15, 0, 7); c.lineWidth = 0.16; c.stroke(); c.fillStyle = glint; c.fill(); }
  c.restore();
}

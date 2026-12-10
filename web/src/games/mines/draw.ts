import { ramps } from "../../art";

/** A pennant on a pole. rise goes from 0 to 1 as it is planted. */
export function flag(c: CanvasRenderingContext2D, x: number, y: number, r: number, rise: number) {
  c.save(); c.translate(x, y + r * (1 - rise) * 0.6); c.scale(r, r * Math.max(0.05, rise)); c.lineCap = c.lineJoin = "round";
  c.strokeStyle = "#20262B"; c.lineWidth = 0.2; c.beginPath(); c.moveTo(-0.42, -0.85); c.lineTo(-0.42, 0.85); c.moveTo(-0.75, 0.87); c.lineTo(0.05, 0.87); c.stroke();
  c.fillStyle = ramps[2][1]; c.strokeStyle = ramps[2][0]; c.lineWidth = 0.1; c.beginPath(); c.moveTo(-0.34, -0.9); c.lineTo(0.8, -0.42); c.lineTo(-0.34, 0.08); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = ramps[2][2]; c.beginPath(); c.moveTo(-0.34, -0.9); c.lineTo(0.8, -0.42); c.lineTo(-0.34, -0.42); c.closePath(); c.fill();
  c.restore();
}

export function mineArt(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.save(); c.translate(x, y); c.scale(r, r); c.lineCap = "round"; c.strokeStyle = "#0E1216"; c.lineWidth = 0.22;
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4; c.beginPath(); c.moveTo(Math.cos(a) * 0.95, Math.sin(a) * 0.95); c.lineTo(-Math.cos(a) * 0.95, -Math.sin(a) * 0.95); c.stroke(); }
  c.beginPath(); c.arc(0, 0, 0.66, 0, 7); c.fillStyle = "#2B333B"; c.fill(); c.lineWidth = 0.12; c.stroke();
  c.beginPath(); c.arc(-0.22, -0.24, 0.17, 0, 7); c.fillStyle = "#C9D4DC"; c.fill(); c.restore();
}

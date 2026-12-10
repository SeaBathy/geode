// Blocks and crystal blasters, each drawn once and kept as a bitmap.
import { mix } from "../../art";
import type { Ink } from "./pictures";

type C = CanvasRenderingContext2D;
/** A white shape for each colour in a level, for players who can't rely on colour. */
function mark(c: C, g: number, r: number) {
  c.save(); c.scale(r, r); c.lineJoin = "round"; c.beginPath();
  const poly = (...p: number[]) => { for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }, star = (n: number, a: number, b: number) => poly(...Array.from({ length: n * 2 }, (_, i) => { const t = (i * Math.PI) / n, k = i % 2 ? b : a; return [Math.sin(t) * k, -Math.cos(t) * k]; }).flat());
  if (g === 0) c.arc(0, 0, 0.75, 0, 7);
  else if (g === 1) c.rect(-0.75, -0.75, 1.5, 1.5);
  else if (g === 2) poly(-0.3, -1, 0.3, -1, 0.3, -0.3, 1, -0.3, 1, 0.3, 0.3, 0.3, 0.3, 1, -0.3, 1, -0.3, 0.3, -1, 0.3, -1, -0.3, -0.3, -0.3);
  else if (g === 3) poly(0, -1, 1, 0.8, -1, 0.8);
  else if (g === 4) star(5, 1.1, 0.46);
  else if (g === 5) poly(-1, -0.36, 1, -0.36, 1, 0.36, -1, 0.36);
  else if (g === 6) poly(0, -1.1, 0.75, 0, 0, 1.1, -0.75, 0);
  else if (g === 7) poly(-0.36, -1, 0.36, -1, 0.36, 1, -0.36, 1);
  else if (g === 8) poly(0, 1, 1, -0.8, -1, -0.8);
  else star(4, 1.2, 0.36);
  c.strokeStyle = "#101418"; c.lineWidth = 0.55; c.stroke(); c.fillStyle = "#fff"; c.fill(); c.restore();
}

export function block(ink: Ink, g: number, size: number, marks: boolean) {
  const e = document.createElement("canvas"), c = e.getContext("2d")!, t = ink.tone, s = size, gap = Math.max(1, Math.round(s * 0.05)), q = s - gap, b = Math.max(1, Math.round(s * 0.13));
  e.width = e.height = s;
  c.beginPath(); c.roundRect(0, 0, q, q, s * 0.16); c.clip();
  c.fillStyle = mix(t[0], t[1], 0.45); c.fillRect(0, 0, q, q); c.fillStyle = t[2]; c.fillRect(0, 0, q, q - b); c.fillStyle = t[1]; c.fillRect(0, b, q, q - 2 * b);
  c.fillStyle = mix(t[1], t[2], 0.35); c.fillRect(b, b, b, q - 2 * b - b);
  if (marks) { c.translate(q / 2, q / 2); mark(c, g, s * 0.27); }
  return e;
}

/** A round cut crystal with a muzzle at the top. Radius 1 is the edge of the stone; the picture is 2.6 across. */
export function ball(ink: Ink, size: number) {
  const e = document.createElement("canvas"), c = e.getContext("2d")!, t = ink.tone, n = 10; e.width = e.height = Math.ceil(size * 1.3);
  c.translate(e.width / 2, e.width / 2); c.scale(size / 2, size / 2);
  const at = (i: number, r: number): [number, number] => [Math.sin(((i + 0.5) * 2 * Math.PI) / n) * r, -Math.cos(((i + 0.5) * 2 * Math.PI) / n) * r];
  c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fillStyle = t[0]; c.fill();
  for (let i = 0; i < n; i++) {
    const [x, y] = at(i + 0.5, 1), lit = Math.max(0, Math.min(1, 0.5 - x * 0.3 - y * 0.5)) + (i % 2 ? 0.08 : -0.08);
    c.beginPath(); for (const [k, r] of [[i, 0.93], [i + 1, 0.93], [i + 1, 0.68], [i, 0.68]]) c.lineTo(...at(k, r)); c.closePath();
    c.fillStyle = c.strokeStyle = lit < 0.5 ? mix(t[0], t[1], 0.35 + lit) : mix(t[1], t[2], (lit - 0.5) * 1.7); c.lineWidth = 0.02; c.fill(); c.stroke();
  }
  c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(...at(i, 0.69)); c.closePath(); c.fillStyle = t[1]; c.fill();
  c.fillStyle = t[3]; c.globalAlpha = 0.55; c.beginPath(); c.ellipse(-0.3, -0.46, 0.26, 0.1, -0.5, 0, 7); c.fill();
  return e;
}
export function tag(g: number, size: number) { const e = document.createElement("canvas"); e.width = e.height = size; const c = e.getContext("2d")!; c.translate(size / 2, size / 2); mark(c, g, size * 0.36); return e; }

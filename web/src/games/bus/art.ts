// Buses and passengers, each drawn once and kept as a bitmap. Buses are seen from above, open topped, pointing up.
import { mix, ramps } from "../../art";

type C = CanvasRenderingContext2D;
const GREY = ["#3E464E", "#78828C", "#A7B0B9", "#DDE3E8"];
const box = (c: C, x: number, y: number, w: number, h: number, r: number | number[], f: string) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

/** A white shape for each colour, for players who can't rely on colour. Radius 1. */
export function mark(c: C, g: number, x: number, y: number, r: number) {
  c.save(); c.translate(x, y); c.scale(r, r); c.lineJoin = "round"; c.beginPath();
  const poly = (...p: number[]) => { for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
  if (g === 0) c.arc(0, 0, 0.8, 0, 7);
  else if (g === 1) c.rect(-0.75, -0.75, 1.5, 1.5);
  else if (g === 2) poly(-0.32, -1, 0.32, -1, 0.32, -0.32, 1, -0.32, 1, 0.32, 0.32, 0.32, 0.32, 1, -0.32, 1, -0.32, 0.32, -1, 0.32, -1, -0.32, -0.32, -0.32);
  else if (g === 3) poly(0, -1, 1, 0.8, -1, 0.8);
  else if (g === 4) poly(...Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, k = i % 2 ? 0.46 : 1.1; return [Math.sin(a) * k, -Math.cos(a) * k]; }).flat());
  else if (g === 5) { c.moveTo(0, 0.95); c.bezierCurveTo(-1.6, -0.2, -0.75, -1.25, 0, -0.45); c.bezierCurveTo(0.75, -1.25, 1.6, -0.2, 0, 0.95); c.closePath(); }
  else poly(-1.05, -0.36, 1.05, -0.36, 1.05, 0.36, -1.05, 0.36);
  c.strokeStyle = "#101418"; c.lineWidth = 0.5; c.stroke(); c.fillStyle = "#fff"; c.fill(); c.restore();
}

/** Where a passenger sits, in cells from the middle of a bus pointing up. Back seats fill last. */
export function seatAt(len: number, n: number): [number, number] { return [n % 2 ? 0.17 : -0.17, -len / 2 + 0.72 + Math.floor(n / 2) * ((len - 1.02) / Math.max(1, len - 1))]; }

function drawBus(c: C, g: number, len: number, marks: boolean) {
  const r = g < 0 ? GREY : ramps[g], w = 0.82, h = len - 0.14, x = -w / 2, y = -h / 2;
  for (const [a, b] of [[x - 0.025, y + 0.42], [-x - 0.055, y + 0.42], [x - 0.025, -y - 0.5], [-x - 0.055, -y - 0.5]]) box(c, a, b, 0.08, 0.24, 0.03, "#15191D");
  box(c, x, y, w, h, [0.2, 0.2, 0.13, 0.13], r[0]);
  box(c, x + 0.025, y + 0.025, w - 0.05, h - 0.06, [0.18, 0.18, 0.11, 0.11], r[1]);
  box(c, x + 0.06, y + 0.2, 0.045, h - 0.42, 0.02, r[2]);
  // Bonnet, lamps and windscreen.
  c.fillStyle = "#FFF3C4"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.25, y + 0.065, 0.075, 0.04, 0, 0, 7); c.fill(); }
  c.fillStyle = "#1B2733"; c.beginPath(); c.moveTo(-0.31, y + 0.33); c.quadraticCurveTo(0, y + 0.02, 0.31, y + 0.33); c.lineTo(0.27, y + 0.41); c.lineTo(-0.27, y + 0.41); c.closePath(); c.fill();
  c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 0.035; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.2, y + 0.3); c.lineTo(-0.1, y + 0.23); c.stroke();
  // The open deck.
  box(c, x + 0.1, y + 0.46, w - 0.2, h - 0.56, 0.09, mix(r[0], "#0A0E12", 0.25));
  for (let n = 0; n < len * 2; n++) { const [u, v] = seatAt(len, n); c.fillStyle = mix(r[0], r[1], 0.25); c.beginPath(); c.arc(u, v, 0.135, 0, 7); c.fill(); c.strokeStyle = r[2]; c.lineWidth = 0.025; c.globalAlpha = 0.4; c.stroke(); c.globalAlpha = 1; }
  if (marks) mark(c, g, 0, y + 0.27, 0.19);
}
/** Closed while parked and again when full. The arrow shows which way the bus will go. */
function drawRoof(c: C, g: number, len: number, marks: boolean) {
  const r = g < 0 ? GREY : ramps[g], h = len - 0.14, y = -h / 2 + 0.44, tall = h - 0.52;
  box(c, -0.33, y, 0.66, tall, 0.1, r[0]); box(c, -0.315, y, 0.63, tall - 0.035, 0.09, mix(r[1], r[2], 0.38)); box(c, -0.27, y + 0.05, 0.54, 0.05, 0.025, mix(r[2], r[3], 0.3));
  if (g < 0) { c.strokeStyle = "#fff"; c.lineWidth = 0.1; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(-0.15, y + 0.33); c.lineTo(0, y + 0.19); c.lineTo(0.15, y + 0.33); c.stroke(); return; }
  const top = y + 0.2, end = y + Math.min(tall - 0.16, 1.05);
  c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(0, end); c.lineTo(0, top); c.moveTo(-0.17, top + 0.18); c.lineTo(0, top); c.lineTo(0.17, top + 0.18);
  c.strokeStyle = r[0]; c.lineWidth = 0.2; c.stroke(); c.strokeStyle = "#fff"; c.lineWidth = 0.115; c.stroke();
  if (marks) mark(c, g, 0, len > 2 ? h / 2 - 0.42 : h / 2 - 0.27, len > 2 ? 0.2 : 0.16);
}

/** A round little traveller, standing on y = 0, one unit tall. */
function drawFolk(c: C, g: number, marks: boolean) {
  const r = ramps[g];
  c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.ellipse(0, 0, 0.3, 0.07, 0, 0, 7); c.fill();
  c.fillStyle = r[1]; c.strokeStyle = r[0]; c.lineWidth = 0.05; c.lineJoin = "round";
  c.beginPath(); c.moveTo(-0.27, -0.03); c.bezierCurveTo(-0.3, -0.42, -0.2, -0.58, 0, -0.58); c.bezierCurveTo(0.2, -0.58, 0.3, -0.42, 0.27, -0.03); c.quadraticCurveTo(0, 0.05, -0.27, -0.03); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.arc(0, -0.69, 0.25, 0, 7); c.fillStyle = mix(r[1], r[2], 0.55); c.fill(); c.stroke();
  c.fillStyle = r[3]; c.globalAlpha = 0.75; c.beginPath(); c.ellipse(-0.09, -0.81, 0.075, 0.045, -0.5, 0, 7); c.fill(); c.globalAlpha = 1;
  c.fillStyle = "#1A1F26"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.085, -0.67, 0.032, 0.048, 0, 0, 7); c.fill(); }
  if (marks) mark(c, g, 0, -0.27, 0.16);
}
function drawHead(c: C, g: number) {
  const r = ramps[g];
  c.beginPath(); c.arc(0, 0, 0.42, 0, 7); c.fillStyle = mix(r[1], r[2], 0.75); c.fill(); c.strokeStyle = r[0]; c.lineWidth = 0.09; c.stroke();
  c.fillStyle = r[3]; c.beginPath(); c.arc(-0.12, -0.14, 0.12, 0, 7); c.fill();
}

export class Sprites {
  private kept = new Map<string, HTMLCanvasElement>();
  constructor(private cell: number, private marks: boolean) {}
  private get(k: string, w: number, h: number, cy: number, unit: number, f: (c: C) => void) {
    let e = this.kept.get(k);
    if (!e) { e = document.createElement("canvas"); e.width = Math.ceil(w * unit); e.height = Math.ceil(h * unit); const c = e.getContext("2d")!; c.translate(e.width / 2, e.height * cy); c.scale(unit, unit); f(c); this.kept.set(k, e); }
    return e;
  }
  /** 1 by len cells. Colour -1 is a bus that has not shown its colour yet. */
  bus(g: number, len: number) { return this.get(`b${g},${len}`, 1, len, 0.5, this.cell, (c) => drawBus(c, g, len, this.marks)); }
  roof(g: number, len: number) { return this.get(`r${g},${len}`, 1, len, 0.5, this.cell, (c) => drawRoof(c, g, len, this.marks)); }
  shadow(len: number) { return this.get(`s${len}`, 1.1, len + 0.1, 0.5, this.cell, (c) => box(c, -0.43, -len / 2 + 0.05, 0.86, len - 0.1, 0.18, "rgba(0,0,0,.3)")); }
  /** 0.8 wide, 1.2 tall, feet at 1.1. */
  folk(g: number) { return this.get(`f${g}`, 0.8, 1.2, 1.1 / 1.2, this.cell, (c) => drawFolk(c, g, this.marks)); }
  head(g: number) { return this.get(`h${g}`, 1, 1, 0.5, this.cell * 0.5, (c) => drawHead(c, g)); }
}

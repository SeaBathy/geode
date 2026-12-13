// Gem Manor pictures: gems, the special pieces, crates, lawn, and the manor that is rebuilt piece by piece.
import { drawGem, mix, ramps } from "../../art";
import { BOMB, COL, colour, DART, kind, PRISM, ROW } from "./rules";

type C = CanvasRenderingContext2D;
const { PI, cos, sin } = Math;

/** One piece drawn into a box of size px, centred. */
export function drawPiece(c: C, p: number, px: number, turn = 0) {
  const k = kind(p), g = colour(p), r = px / 2, ramp = ramps[Math.max(0, g)];
  c.save(); c.translate(r, r);
  // Every special piece sits in a soft glow of its colour.
  if (k > 0) { const halo = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r); halo.addColorStop(0, k === PRISM ? "rgba(255,255,255,.55)" : `${ramp[2]}88`); halo.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = halo; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
  if (k === 0) drawGem(c, g, 0, 0, r * 0.84);
  else if (k === ROW || k === COL) {
    // A twin rocket in the gem's colour, pointing both ways along its line.
    if (k === COL) c.rotate(PI / 2);
    c.scale(r, r); c.lineJoin = "round";
    const metal = c.createLinearGradient(0, -0.3, 0, 0.3); metal.addColorStop(0, "#FFFFFF"); metal.addColorStop(0.35, "#E4E9F0"); metal.addColorStop(1, "#8D98AA");
    const paint = c.createLinearGradient(0, -0.32, 0, 0.32); paint.addColorStop(0, ramp[3]); paint.addColorStop(0.4, ramp[2]); paint.addColorStop(0.75, ramp[1]); paint.addColorStop(1, ramp[0]);
    for (const dir of [-1, 1]) { c.fillStyle = paint; c.beginPath(); c.moveTo(dir * 0.3, -0.18); c.lineTo(dir * 0.52, -0.52); c.lineTo(dir * 0.62, -0.5); c.lineTo(dir * 0.55, -0.16); c.closePath(); c.fill(); c.beginPath(); c.moveTo(dir * 0.3, 0.18); c.lineTo(dir * 0.52, 0.52); c.lineTo(dir * 0.62, 0.5); c.lineTo(dir * 0.55, 0.16); c.closePath(); c.fill(); }
    c.fillStyle = metal; c.beginPath(); c.moveTo(-0.95, 0); c.quadraticCurveTo(-0.82, -0.3, -0.55, -0.3); c.lineTo(0.55, -0.3); c.quadraticCurveTo(0.82, -0.3, 0.95, 0); c.quadraticCurveTo(0.82, 0.3, 0.55, 0.3); c.lineTo(-0.55, 0.3); c.quadraticCurveTo(-0.82, 0.3, -0.95, 0); c.fill();
    c.strokeStyle = "rgba(30,40,60,.45)"; c.lineWidth = 0.04; c.stroke();
    c.fillStyle = paint; c.beginPath(); c.roundRect(-0.34, -0.3, 0.68, 0.6, 0.06); c.fill();
    c.fillStyle = paint; for (const dir of [-1, 1]) { c.beginPath(); c.moveTo(dir * 0.95, 0); c.quadraticCurveTo(dir * 0.86, -0.2, dir * 0.74, -0.24); c.lineTo(dir * 0.74, 0.24); c.quadraticCurveTo(dir * 0.86, 0.2, dir * 0.95, 0); c.fill(); }
    const win = c.createRadialGradient(-0.03, -0.05, 0.01, 0, 0, 0.17); win.addColorStop(0, "#FFFFFF"); win.addColorStop(0.5, "#BFE6FF"); win.addColorStop(1, "#2E5A8C"); c.fillStyle = win; c.beginPath(); c.arc(0, 0, 0.15, 0, 7); c.fill(); c.strokeStyle = "#E8C46A"; c.lineWidth = 0.05; c.stroke();
    c.fillStyle = "rgba(255,255,255,.75)"; c.beginPath(); c.roundRect(-0.6, -0.22, 1.2, 0.07, 0.035); c.fill();
  } else if (k === BOMB) {
    c.scale(r, r);
    c.strokeStyle = "#8A6A3A"; c.lineWidth = 0.09; c.lineCap = "round"; c.beginPath(); c.moveTo(0.28, -0.5); c.quadraticCurveTo(0.5, -0.95, 0.74, -0.8); c.stroke();
    const sp = c.createRadialGradient(0.74, -0.8, 0, 0.74, -0.8, 0.3); sp.addColorStop(0, "rgba(255,255,220,1)"); sp.addColorStop(0.3, "rgba(255,200,80,.9)"); sp.addColorStop(1, "rgba(255,120,40,0)"); c.fillStyle = sp; c.beginPath(); c.arc(0.74, -0.8, 0.28 + sin(turn * 30) * 0.04, 0, 7); c.fill();
    c.fillStyle = "#FFF6C8"; for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + turn * 8; c.beginPath(); c.arc(0.74 + cos(a) * 0.2, -0.8 + sin(a) * 0.2, 0.035, 0, 7); c.fill(); }
    const ball = c.createRadialGradient(-0.25, -0.2, 0.04, 0, 0.1, 0.78); ball.addColorStop(0, "#7D879C"); ball.addColorStop(0.45, "#2A3142"); ball.addColorStop(1, "#0B0E16"); c.fillStyle = ball; c.beginPath(); c.arc(0, 0.1, 0.68, 0, 7); c.fill();
    const band = c.createLinearGradient(0, 0, 0, 0.26); band.addColorStop(0, ramp[3]); band.addColorStop(0.5, ramp[1]); band.addColorStop(1, ramp[0]);
    c.save(); c.beginPath(); c.arc(0, 0.1, 0.68, 0, 7); c.clip(); c.fillStyle = band; c.fillRect(-0.7, 0.0, 1.4, 0.24); c.restore();
    c.fillStyle = "#C9CED6"; c.beginPath(); c.roundRect(0.1, -0.58, 0.32, 0.2, 0.05); c.fill(); c.fillStyle = "#8D96A6"; c.fillRect(0.1, -0.46, 0.32, 0.06);
    c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.ellipse(-0.28, -0.2, 0.2, 0.1, -0.7, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.9)"; c.beginPath(); c.arc(-0.36, -0.26, 0.04, 0, 7); c.fill();
  } else if (k === DART) {
    // A pinwheel that flies off to wherever it is needed.
    c.scale(r, r); c.rotate(turn * 4);
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2);
      const f = c.createLinearGradient(0.1, -0.5, 0.8, 0); f.addColorStop(0, ramp[3]); f.addColorStop(0.5, i % 2 ? ramp[2] : ramp[1]); f.addColorStop(1, i % 2 ? ramp[1] : ramp[0]);
      c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.lineTo(0.9, -0.06); c.bezierCurveTo(0.85, -0.45, 0.45, -0.62, 0.06, -0.5); c.closePath(); c.fill(); c.strokeStyle = "rgba(0,0,0,.28)"; c.lineWidth = 0.035; c.stroke();
      c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.moveTo(0.08, -0.08); c.lineTo(0.6, -0.12); c.bezierCurveTo(0.55, -0.3, 0.3, -0.38, 0.08, -0.33); c.fill();
    }
    const pin = c.createRadialGradient(-0.04, -0.04, 0.01, 0, 0, 0.16); pin.addColorStop(0, "#FFFBE6"); pin.addColorStop(1, "#D9A62E"); c.fillStyle = pin; c.beginPath(); c.arc(0, 0, 0.15, 0, 7); c.fill();
  } else if (k === PRISM) {
    // A rainbow orb: swirling colour under glass, with a spark in the heart.
    c.scale(r, r);
    c.save(); c.beginPath(); c.arc(0, 0, 0.8, 0, 7); c.clip();
    const cols = [2, 4, 1, 6, 0, 3];
    for (let i = 0; i < 12; i++) { const a0 = (i / 12) * PI * 2 + turn * 1.5, a1 = a0 + PI / 6; c.fillStyle = ramps[cols[i % 6]][i % 2 ? 2 : 1]; c.beginPath(); c.moveTo(0, 0); for (let t = 0; t <= 1.001; t += 0.25) { const a = a0 + (a1 - a0) * t, rr = 0.85; c.lineTo(cos(a + 0.6) * rr, sin(a + 0.6) * rr); } c.closePath(); c.fill(); }
    const core = c.createRadialGradient(0, 0, 0, 0, 0, 0.55); core.addColorStop(0, "rgba(255,255,255,1)"); core.addColorStop(0.35, "rgba(255,255,255,.55)"); core.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = core; c.fillRect(-1, -1, 2, 2);
    c.restore();
    const glass = c.createRadialGradient(-0.25, -0.3, 0.02, 0, 0, 0.82); glass.addColorStop(0, "rgba(255,255,255,.9)"); glass.addColorStop(0.3, "rgba(255,255,255,.15)"); glass.addColorStop(0.85, "rgba(0,0,0,0)"); glass.addColorStop(1, "rgba(0,0,0,.3)"); c.fillStyle = glass; c.beginPath(); c.arc(0, 0, 0.8, 0, 7); c.fill();
    c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 0.05; c.stroke();
    c.fillStyle = "#fff"; c.save(); c.rotate(turn * 2); c.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? 0.06 : 0.22, a = (i / 8) * PI * 2; c.lineTo(cos(a) * rr, sin(a) * rr); } c.fill(); c.restore();
  }
  c.restore();
}
/** A wooden crate with 1 to 3 layers: planks, then iron bands, then bolts. Cracks show as it weakens. */
export function drawBox(c: C, layers: number, px: number) {
  const m = px * 0.05, w = px - 2 * m, wood = ["#D9A35E", "#B9824A", "#8C5E35"][Math.min(2, layers - 1)];
  c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.roundRect(m + px * 0.03, m + px * 0.05, w, w, px * 0.1); c.fill();
  const g = c.createLinearGradient(0, m, 0, m + w); g.addColorStop(0, mix(wood, "#ffffff", 0.3)); g.addColorStop(0.5, wood); g.addColorStop(1, mix(wood, "#000000", 0.3));
  c.fillStyle = g; c.beginPath(); c.roundRect(m, m, w, w, px * 0.1); c.fill();
  // Planks with grain.
  c.save(); c.beginPath(); c.roundRect(m, m, w, w, px * 0.1); c.clip();
  for (let k = 0; k < 3; k++) { const y = m + (k * w) / 3; c.fillStyle = k % 2 ? "rgba(0,0,0,.06)" : "rgba(255,255,255,.05)"; c.fillRect(m, y, w, w / 3); c.strokeStyle = mix(wood, "#000000", 0.45); c.lineWidth = px * 0.025; c.beginPath(); c.moveTo(m, y); c.lineTo(m + w, y); c.stroke(); c.strokeStyle = "rgba(60,30,10,.18)"; c.lineWidth = px * 0.012; for (let j = 0; j < 3; j++) { c.beginPath(); const yy = y + w / 3 * (0.3 + j * 0.2); c.moveTo(m + w * 0.05, yy); c.bezierCurveTo(m + w * 0.4, yy - px * 0.02, m + w * 0.6, yy + px * 0.02, m + w * 0.95, yy); c.stroke(); } }
  c.restore();
  c.strokeStyle = mix(wood, "#000000", 0.5); c.lineWidth = px * 0.045; c.beginPath(); c.roundRect(m, m, w, w, px * 0.1); c.stroke();
  c.strokeStyle = mix(wood, "#000000", 0.35); c.lineWidth = px * 0.08; c.beginPath(); c.moveTo(m + w * 0.14, m + w * 0.14); c.lineTo(m + w * 0.86, m + w * 0.86); c.stroke();
  c.strokeStyle = "rgba(255,255,255,.18)"; c.lineWidth = px * 0.02; c.beginPath(); c.moveTo(m + w * 0.12, m + w * 0.1); c.lineTo(m + w * 0.84, m + w * 0.82); c.stroke();
  if (layers >= 2) { const iron = c.createLinearGradient(0, 0, 0, px); iron.addColorStop(0, "#AEB6C4"); iron.addColorStop(1, "#5B6474"); c.fillStyle = iron; c.fillRect(m, m + w * 0.12, w, w * 0.1); c.fillRect(m, m + w * 0.78, w, w * 0.1); }
  if (layers >= 3) for (const [x, y] of [[0.14, 0.17], [0.86, 0.17], [0.14, 0.83], [0.86, 0.83]]) { const b = c.createRadialGradient(m + w * x - 1, m + w * y - 1, 0, m + w * x, m + w * y, px * 0.05); b.addColorStop(0, "#FFFFFF"); b.addColorStop(1, "#7A8494"); c.fillStyle = b; c.beginPath(); c.arc(m + w * x, m + w * y, px * 0.05, 0, 7); c.fill(); }
  c.fillStyle = "#4A3220"; for (const [x, y] of [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]]) { c.beginPath(); c.arc(m + w * x, m + w * y, px * 0.025, 0, 7); c.fill(); }
}
/** A rug under a gem: clearing the gem on top lifts it. */
export function drawRug(c: C, x: number, y: number, s: number) {
  const m = s * 0.04, g = c.createLinearGradient(x, y, x + s, y + s); g.addColorStop(0, "#C85A8E"); g.addColorStop(1, "#8E2F62");
  c.fillStyle = g; c.beginPath(); c.roundRect(x + m, y + m, s - 2 * m, s - 2 * m, s * 0.12); c.fill();
  c.strokeStyle = "#F2C14E"; c.lineWidth = Math.max(1, s * 0.045); c.beginPath(); c.roundRect(x + s * 0.13, y + s * 0.13, s * 0.74, s * 0.74, s * 0.08); c.stroke();
  c.strokeStyle = "rgba(242,193,78,.5)"; c.lineWidth = Math.max(1, s * 0.02); c.setLineDash([s * 0.04, s * 0.04]); c.beginPath(); c.roundRect(x + s * 0.2, y + s * 0.2, s * 0.6, s * 0.6, s * 0.05); c.stroke(); c.setLineDash([]);
  c.fillStyle = "#F2C14E"; c.beginPath(); c.moveTo(x + s / 2, y + s * 0.3); c.lineTo(x + s * 0.7, y + s / 2); c.lineTo(x + s / 2, y + s * 0.7); c.lineTo(x + s * 0.3, y + s / 2); c.fill();
  c.fillStyle = "#8E2F62"; c.beginPath(); c.arc(x + s / 2, y + s / 2, s * 0.06, 0, 7); c.fill();
}
/** A chain wrapped round a gem: it holds the gem still until a match or a blast breaks it. */
export function drawChain(c: C, x: number, y: number, s: number) {
  c.save(); c.translate(x, y);
  for (const turn of [0.75, -0.75]) {
    c.save(); c.rotate(turn);
    for (let k = -3; k <= 3; k++) {
      const flat = k % 2 !== 0, lx = k * s * 0.15, rx = flat ? s * 0.1 : s * 0.105, ry = flat ? s * 0.035 : s * 0.065;
      c.lineWidth = Math.max(2, s * 0.055); c.strokeStyle = "#3A404C"; c.beginPath(); c.ellipse(lx, 0, rx, ry, 0, 0, 7); c.stroke();
      c.lineWidth = Math.max(1.2, s * 0.035); const g = c.createLinearGradient(lx, -ry, lx, ry); g.addColorStop(0, "#F4F7FB"); g.addColorStop(0.5, "#AEB6C4"); g.addColorStop(1, "#6E7787"); c.strokeStyle = g; c.beginPath(); c.ellipse(lx, 0, rx, ry, 0, 0, 7); c.stroke();
    }
    c.restore();
  }
  const lock = c.createLinearGradient(0, -s * 0.12, 0, s * 0.14); lock.addColorStop(0, "#FFE7A0"); lock.addColorStop(1, "#B8862A"); c.fillStyle = lock; c.beginPath(); c.roundRect(-s * 0.1, -s * 0.06, s * 0.2, s * 0.16, s * 0.03); c.fill();
  c.strokeStyle = "#B8862A"; c.lineWidth = Math.max(1.5, s * 0.035); c.beginPath(); c.arc(0, -s * 0.06, s * 0.065, PI, 0); c.stroke(); c.fillStyle = "#5A3E10"; c.beginPath(); c.arc(0, s * 0.02, s * 0.022, 0, 7); c.fill();
  c.restore();
}
/** Grass that matches spread from cell to cell. `grow` (0-1) brings new grass in. */
export function drawLawn(c: C, x: number, y: number, s: number, seed: number, grow = 1) {
  c.save(); if (grow < 1) { c.translate(x + s / 2, y + s / 2); c.scale(grow, grow); c.translate(-x - s / 2, -y - s / 2); }
  const g = c.createLinearGradient(x, y, x, y + s); g.addColorStop(0, "#7CCB64"); g.addColorStop(1, "#3F9A45");
  c.fillStyle = g; c.beginPath(); c.roundRect(x + 1, y + 1, s - 2, s - 2, s * 0.16); c.fill();
  c.lineCap = "round";
  for (let k = 0; k < 9; k++) {
    const u = x + s * (0.1 + (((seed * 7 + k * 13) % 17) / 17) * 0.8), v = y + s * (0.35 + (((seed * 5 + k * 11) % 13) / 13) * 0.55), hgt = s * (0.12 + ((k * 3 + seed) % 4) * 0.03);
    c.strokeStyle = k % 3 ? "#2F7F38" : "#A6E08A"; c.lineWidth = Math.max(1, s * 0.035); c.beginPath(); c.moveTo(u, v); c.quadraticCurveTo(u - s * 0.02, v - hgt * 0.6, u - s * 0.05, v - hgt); c.moveTo(u, v); c.quadraticCurveTo(u + s * 0.02, v - hgt * 0.6, u + s * 0.05, v - hgt * 0.9); c.stroke();
  }
  if (seed % 5 === 0) { c.fillStyle = "#FFF6C8"; c.beginPath(); c.arc(x + s * 0.72, y + s * 0.3, s * 0.05, 0, 7); c.fill(); c.fillStyle = "#F2B33A"; c.beginPath(); c.arc(x + s * 0.72, y + s * 0.3, s * 0.022, 0, 7); c.fill(); }
  c.restore();
}

// ---- the manor ------------------------------------------------------------------------------

/** What each cleared level brings back, in order. A finished manor starts a new one in other colours. */
export const PIECES = ["Garden path", "Front steps", "Front door", "Lanterns", "Left wing", "Right wing", "Windows", "Roof", "Chimneys", "Clock", "Left tower", "Right tower", "Flags", "Hedges", "Rose beds", "Fountain", "Oak trees", "Gates", "Balcony", "Pond", "Weather vane", "Statues", "Fireworks", "Moonlight"];
const STONES = [["#E8DCC4", "#B23A48", "#6B8F5E"], ["#DCE3EA", "#3F5E8C", "#7A5C8F"], ["#F1D9C7", "#2F7F6A", "#B8743A"], ["#E9E1F2", "#6A4C93", "#C2483C"]];

/** Draws manor number `which` with the pieces in `built` done, in a strip w by h. `fresh` (0-1) brings in piece `newest`. */
export function drawManor(c: C, which: number, built: Set<number>, w: number, h: number, newest = -1, fresh = 1, light = true) {
  const B = built;
  const [wall, roof, trim] = STONES[which % STONES.length], a = (k: number) => (k === newest ? fresh : 1);
  const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, light ? "#BCD9EE" : "#1E3550"); sky.addColorStop(1, light ? "#EAF3F0" : "#35506A"); c.fillStyle = sky; c.fillRect(0, 0, w, h);
  // Sun or moon, a few soft clouds, and distant hills.
  if (light) { const sun = c.createRadialGradient(w * 0.86, h * 0.3, 0, w * 0.86, h * 0.3, h * 0.45); sun.addColorStop(0, "rgba(255,246,200,1)"); sun.addColorStop(0.25, "rgba(255,230,150,.8)"); sun.addColorStop(1, "rgba(255,230,150,0)"); c.fillStyle = sun; c.fillRect(0, 0, w, h); }
  else { c.fillStyle = "#F4F1E0"; c.beginPath(); c.arc(w * 0.86, h * 0.3, h * 0.11, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.8)"; for (let k = 0; k < 14; k++) { c.beginPath(); c.arc((k * 97 + 13) % w, ((k * 53) % (h * 0.6)) + 3, (k % 3) * 0.4 + 0.6, 0, 7); c.fill(); } }
  c.fillStyle = light ? "rgba(255,255,255,.8)" : "rgba(160,180,210,.18)";
  for (const [cx0, cy0, k] of [[0.18, 0.3, 1], [0.55, 0.18, 0.8], [0.72, 0.42, 0.6]] as [number, number, number][]) { const x = w * cx0, y = h * cy0, r = h * 0.12 * k; c.beginPath(); c.arc(x, y, r, 0, 7); c.arc(x + r * 1.1, y - r * 0.4, r * 1.2, 0, 7); c.arc(x + r * 2.3, y, r * 0.95, 0, 7); c.rect(x, y - r * 0.2, r * 2.3, r * 1.1); c.fill(); }
  c.fillStyle = light ? "rgba(120,170,130,.55)" : "rgba(40,70,60,.7)"; c.beginPath(); c.moveTo(0, h); c.quadraticCurveTo(w * 0.2, h * 0.55, w * 0.45, h * 0.82); c.quadraticCurveTo(w * 0.7, h * 0.5, w, h * 0.75); c.lineTo(w, h); c.fill();
  if (B.has(23)) { c.fillStyle = "#FFF6D0"; c.beginPath(); c.arc(w * 0.12, h * 0.28, h * 0.12, 0, 7); c.fill(); }
  const g = h - 6, cx = w / 2, u = Math.min(h * 0.92, w * 0.32);
  c.fillStyle = light ? "#8CC084" : "#3E6B4A"; c.fillRect(0, g, w, 6);
  const ghost = (k: number, f: () => void) => { if (B.has(k)) { c.globalAlpha = a(k); f(); c.globalAlpha = 1; } else { c.save(); c.globalAlpha = 0.16; c.fillStyle = c.strokeStyle = light ? "#5A6B7D" : "#C9D6E2"; f(); c.restore(); } };
  // Wings and body.
  ghost(4, () => { if (B.has(4)) c.fillStyle = wall; c.fillRect(cx - u * 0.95, g - u * 0.42, u * 0.5, u * 0.42); });
  ghost(5, () => { if (B.has(5)) c.fillStyle = wall; c.fillRect(cx + u * 0.45, g - u * 0.42, u * 0.5, u * 0.42); });
  ghost(0, () => { if (B.has(0)) c.fillStyle = "#D8C7A4"; c.beginPath(); c.moveTo(cx - u * 0.08, g); c.lineTo(cx + u * 0.08, g); c.lineTo(cx + u * 0.22, h); c.lineTo(cx - u * 0.22, h); c.fill(); });
  c.save(); c.fillStyle = B.size > 0 ? wall : light ? "rgba(90,107,125,.16)" : "rgba(201,214,226,.16)"; c.fillRect(cx - u * 0.45, g - u * 0.6, u * 0.9, u * 0.6); c.restore();
  ghost(7, () => { if (B.has(7)) c.fillStyle = roof; c.beginPath(); c.moveTo(cx - u * 0.52, g - u * 0.6); c.lineTo(cx, g - u * 0.86); c.lineTo(cx + u * 0.52, g - u * 0.6); c.fill(); });
  ghost(8, () => { if (B.has(8)) c.fillStyle = mix(wall, "#000000", 0.2); c.fillRect(cx - u * 0.32, g - u * 0.86, u * 0.08, u * 0.16); c.fillRect(cx + u * 0.24, g - u * 0.86, u * 0.08, u * 0.16); });
  ghost(10, () => { if (B.has(10)) c.fillStyle = wall; c.fillRect(cx - u * 1.1, g - u * 0.7, u * 0.18, u * 0.7); if (B.has(10)) c.fillStyle = roof; c.beginPath(); c.moveTo(cx - u * 1.13, g - u * 0.7); c.lineTo(cx - u * 1.01, g - u * 0.92); c.lineTo(cx - u * 0.89, g - u * 0.7); c.fill(); });
  ghost(11, () => { if (B.has(11)) c.fillStyle = wall; c.fillRect(cx + u * 0.92, g - u * 0.7, u * 0.18, u * 0.7); if (B.has(11)) c.fillStyle = roof; c.beginPath(); c.moveTo(cx + u * 0.89, g - u * 0.7); c.lineTo(cx + u * 1.01, g - u * 0.92); c.lineTo(cx + u * 1.13, g - u * 0.7); c.fill(); });
  ghost(12, () => { if (B.has(12)) c.fillStyle = trim; for (const x of [-1.01, 1.01]) { c.fillRect(cx + u * x - 1, g - u * 1.06, 2, u * 0.15); c.beginPath(); c.moveTo(cx + u * x + 1, g - u * 1.06); c.lineTo(cx + u * x + u * 0.12, g - u * 1.02); c.lineTo(cx + u * x + 1, g - u * 0.98); c.fill(); } });
  ghost(6, () => { if (B.has(6)) c.fillStyle = "#FFE9A8"; for (const x of [-0.85, -0.62, -0.32, 0.2, 0.55, 0.78]) for (const y of [0.32, 0.18]) { if (Math.abs(x) < 0.45 && y === 0.18) continue; c.fillRect(cx + u * x, g - u * (y + 0.12), u * 0.08, u * 0.1); } });
  ghost(2, () => { if (B.has(2)) c.fillStyle = trim; c.beginPath(); c.roundRect(cx - u * 0.08, g - u * 0.24, u * 0.16, u * 0.24, [u * 0.08, u * 0.08, 0, 0]); c.fill(); });
  ghost(1, () => { if (B.has(1)) c.fillStyle = "#CFC3AA"; c.fillRect(cx - u * 0.16, g - u * 0.04, u * 0.32, u * 0.04); });
  ghost(3, () => { if (B.has(3)) c.fillStyle = "#FFD45A"; for (const x of [-0.14, 0.14]) { c.beginPath(); c.arc(cx + u * x, g - u * 0.2, u * 0.025, 0, 7); c.fill(); } });
  ghost(9, () => { if (B.has(9)) c.fillStyle = "#FFFBF0"; c.beginPath(); c.arc(cx, g - u * 0.7, u * 0.06, 0, 7); c.fill(); });
  ghost(18, () => { if (B.has(18)) c.fillStyle = trim; c.fillRect(cx - u * 0.14, g - u * 0.42, u * 0.28, u * 0.03); });
  ghost(20, () => { if (B.has(20)) c.strokeStyle = "#5A6B7D"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx, g - u * 0.86); c.lineTo(cx, g - u * 0.98); c.moveTo(cx - u * 0.05, g - u * 0.95); c.lineTo(cx + u * 0.05, g - u * 0.95); c.stroke(); });
  const side = (k: number, x0: number, draw: (x: number) => void) => ghost(k, () => { draw(cx - u * x0); draw(cx + u * x0); });
  side(13, 1.35, (x) => { if (B.has(13)) c.fillStyle = "#3E8A46"; c.beginPath(); c.roundRect(x - u * 0.15, g - u * 0.1, u * 0.3, u * 0.1, u * 0.04); c.fill(); });
  side(14, 0.3, (x) => { if (B.has(14)) c.fillStyle = "#E0566A"; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x - u * 0.06 + k * u * 0.06, g - u * 0.03, u * 0.025, 0, 7); c.fill(); } });
  ghost(15, () => { const x = cx - u * 1.6; if (B.has(15)) c.fillStyle = "#B9D3E8"; c.beginPath(); c.ellipse(x, g - 2, u * 0.16, u * 0.04, 0, 0, 7); c.fill(); if (B.has(15)) c.fillStyle = "#DCE3EA"; c.fillRect(x - 1.5, g - u * 0.18, 3, u * 0.16); });
  side(16, 1.72, (x) => { if (B.has(16)) c.fillStyle = "#4F8A4A"; c.beginPath(); c.arc(x, g - u * 0.32, u * 0.16, 0, 7); c.fill(); if (B.has(16)) c.fillStyle = "#7A4E2A"; c.fillRect(x - 2, g - u * 0.18, 4, u * 0.18); });
  ghost(17, () => { if (B.has(17)) c.strokeStyle = "#2E3440"; c.lineWidth = 1.4; c.beginPath(); for (let k = -3; k <= 3; k++) { if (Math.abs(k) < 1) continue; c.moveTo(cx + k * u * 0.08, g + 4); c.lineTo(cx + k * u * 0.08, g - u * 0.08); } c.stroke(); });
  ghost(19, () => { const x = cx + u * 1.6; if (B.has(19)) c.fillStyle = "#6FB4D8"; c.beginPath(); c.ellipse(x, g - 1, u * 0.2, u * 0.035, 0, 0, 7); c.fill(); });
  side(21, 0.56, (x) => { if (B.has(21)) c.fillStyle = "#DCD6CA"; c.fillRect(x - 1.5, g - u * 0.12, 3, u * 0.12); c.beginPath(); c.arc(x, g - u * 0.14, u * 0.03, 0, 7); c.fill(); });
  if (B.has(22)) { for (let k = 0; k < 3; k++) { const x = w * (0.2 + k * 0.3), y = h * 0.22; c.strokeStyle = ["#FFD45A", "#F284B0", "#6FB4D8"][k]; c.lineWidth = 1.2; c.beginPath(); for (let j = 0; j < 8; j++) { const t = (j / 8) * PI * 2; c.moveTo(x + cos(t) * 3, y + sin(t) * 3); c.lineTo(x + cos(t) * 8, y + sin(t) * 8); } c.stroke(); } }
}

/** Booster buttons: a hammer, a row arrow, a column arrow and a shuffle. */
export function drawBooster(c: C, k: string, x: number, y: number, s: number) {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = c.lineJoin = "round";
  if (k === "hammer") { c.rotate(-0.6); c.fillStyle = "#8C5E35"; c.fillRect(-0.07, -0.2, 0.14, 0.75); c.fillStyle = "#9AA3B2"; c.beginPath(); c.roundRect(-0.4, -0.45, 0.8, 0.3, 0.06); c.fill(); c.fillStyle = "#C9D0DA"; c.fillRect(-0.36, -0.42, 0.72, 0.08); }
  else if (k === "arrow" || k === "cannon") { if (k === "cannon") c.rotate(Math.PI / 2); c.strokeStyle = "#FFD45A"; c.lineWidth = 0.14; c.beginPath(); c.moveTo(-0.45, 0); c.lineTo(0.45, 0); c.moveTo(-0.45, 0); c.lineTo(-0.25, -0.2); c.moveTo(-0.45, 0); c.lineTo(-0.25, 0.2); c.moveTo(0.45, 0); c.lineTo(0.25, -0.2); c.moveTo(0.45, 0); c.lineTo(0.25, 0.2); c.stroke(); }
  else { c.strokeStyle = "#7FD1FF"; c.lineWidth = 0.12; c.beginPath(); c.arc(0, 0, 0.35, 0.3, 2.8); c.stroke(); c.beginPath(); c.arc(0, 0, 0.35, 3.4, 5.9); c.stroke(); c.fillStyle = "#7FD1FF"; for (const a of [2.8, 5.9]) { c.beginPath(); c.arc(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.1, 0, 7); c.fill(); } }
  c.restore();
}

// ---- Queen Marigold -------------------------------------------------------------------------

export type Mood = "happy" | "talk" | "cheer" | "sad";
/** The queen from the waist up, standing on (x, y), `size` tall. `t` in seconds makes her blink and talk. */
export function drawQueen(c: C, x: number, y: number, size: number, mood: Mood = "happy", t = 0) {
  const u = size / 2; c.save(); c.translate(x, y); c.scale(u, u); c.lineJoin = c.lineCap = "round";
  const skin = "#EDB98F", skinDeep = "#D9966B", hair = "#7A3420", hairHi = "#A9553A", gown = "#169AA8", gownDeep = "#0B5F6E", gold = "#E8B94A";
  const grad = (y0: number, y1: number, a: string, b: string) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  // Arms raised in a cheer, otherwise folded in front.
  const cheer = mood === "cheer";
  if (cheer) for (const s of [-1, 1]) { c.fillStyle = gown; c.beginPath(); c.moveTo(s * 0.5, -0.85); c.quadraticCurveTo(s * 0.95, -1.2, s * 0.85, -1.62); c.lineTo(s * 0.68, -1.58); c.quadraticCurveTo(s * 0.72, -1.15, s * 0.38, -0.95); c.fill(); c.fillStyle = skin; c.beginPath(); c.arc(s * 0.78, -1.66, 0.11, 0, 7); c.fill(); }
  // Gown: puffed shoulders, a gold collar and a gem brooch.
  c.fillStyle = grad(-1, 0, gown, gownDeep); c.beginPath(); c.moveTo(-0.95, 0); c.quadraticCurveTo(-0.95, -0.7, -0.55, -0.9); c.quadraticCurveTo(0, -1.02, 0.55, -0.9); c.quadraticCurveTo(0.95, -0.7, 0.95, 0); c.fill();
  for (const s of [-1, 1]) { c.fillStyle = grad(-1, -0.6, "#3FC3CF", gown); c.beginPath(); c.ellipse(s * 0.62, -0.8, 0.26, 0.2, s * 0.3, 0, 7); c.fill(); }
  c.fillStyle = skin; c.beginPath(); c.moveTo(-0.3, -0.95); c.quadraticCurveTo(0, -0.62, 0.3, -0.95); c.fill();
  c.strokeStyle = gold; c.lineWidth = 0.07; c.beginPath(); c.moveTo(-0.34, -0.96); c.quadraticCurveTo(0, -0.58, 0.34, -0.96); c.stroke();
  c.fillStyle = "#E0384E"; c.beginPath(); c.moveTo(0, -0.66); c.lineTo(0.07, -0.58); c.lineTo(0, -0.48); c.lineTo(-0.07, -0.58); c.fill(); c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.arc(-0.02, -0.6, 0.02, 0, 7); c.fill();
  if (!cheer) { c.fillStyle = gownDeep; c.beginPath(); c.ellipse(0, -0.3, 0.55, 0.14, 0, 0, 7); c.fill(); for (const s of [-1, 1]) { c.fillStyle = skin; c.beginPath(); c.arc(s * 0.16, -0.32, 0.1, 0, 7); c.fill(); } }
  // Neck, hair behind, face.
  c.fillStyle = skinDeep; c.fillRect(-0.1, -1.1, 0.2, 0.2);
  c.fillStyle = hair; c.beginPath(); c.ellipse(0, -1.5, 0.52, 0.5, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(-0.36, -1.16, 0.2, 0.3, 0.3, 0, 7); c.fill(); c.beginPath(); c.ellipse(0.36, -1.16, 0.2, 0.3, -0.3, 0, 7); c.fill();
  c.beginPath(); c.arc(0.4, -1.88, 0.17, 0, 7); c.fill(); c.fillStyle = hairHi; c.beginPath(); c.arc(0.36, -1.93, 0.06, 0, 7); c.fill();
  c.fillStyle = grad(-1.85, -1.1, skin, skinDeep); c.beginPath(); c.ellipse(0, -1.45, 0.36, 0.42, 0, 0, 7); c.fill();
  // Fringe swept to one side.
  c.fillStyle = hair; c.beginPath(); c.moveTo(-0.38, -1.5); c.quadraticCurveTo(-0.34, -1.9, 0.05, -1.9); c.quadraticCurveTo(0.42, -1.88, 0.38, -1.45); c.quadraticCurveTo(0.18, -1.7, -0.12, -1.66); c.quadraticCurveTo(-0.3, -1.62, -0.38, -1.5); c.fill();
  c.strokeStyle = hairHi; c.lineWidth = 0.03; c.beginPath(); c.moveTo(-0.2, -1.8); c.quadraticCurveTo(0.05, -1.86, 0.25, -1.76); c.stroke();
  // Tiara with an emerald.
  c.fillStyle = gold; c.beginPath(); c.moveTo(-0.26, -1.86); c.lineTo(-0.18, -2.02); c.lineTo(-0.09, -1.92); c.lineTo(0, -2.1); c.lineTo(0.09, -1.92); c.lineTo(0.18, -2.02); c.lineTo(0.26, -1.86); c.quadraticCurveTo(0, -1.82, -0.26, -1.86); c.fill();
  c.fillStyle = "#1FA36A"; c.beginPath(); c.moveTo(0, -2.02); c.lineTo(0.045, -1.95); c.lineTo(0, -1.88); c.lineTo(-0.045, -1.95); c.fill();
  // Earrings.
  for (const s of [-1, 1]) { c.fillStyle = "#1FA36A"; c.beginPath(); c.arc(s * 0.35, -1.28, 0.035, 0, 7); c.fill(); }
  // Face: brows, eyes that blink, cheeks, mouth by mood.
  const sad = mood === "sad", blink = (t % 4.2) > 4.05;
  c.strokeStyle = "#5A2414"; c.lineWidth = 0.035;
  for (const s of [-1, 1]) { c.beginPath(); if (sad) { c.moveTo(s * 0.24, -1.6); c.lineTo(s * 0.08, -1.66); } else { c.moveTo(s * 0.24, -1.62); c.quadraticCurveTo(s * 0.16, -1.68, s * 0.07, -1.64); } c.stroke(); }
  for (const s of [-1, 1]) {
    if (blink) { c.strokeStyle = "#3A1A10"; c.lineWidth = 0.03; c.beginPath(); c.moveTo(s * 0.21, -1.5); c.quadraticCurveTo(s * 0.15, -1.47, s * 0.09, -1.5); c.stroke(); continue; }
    c.fillStyle = "#FFFFFF"; c.beginPath(); c.ellipse(s * 0.15, -1.52, 0.075, 0.085, 0, 0, 7); c.fill();
    c.fillStyle = "#3B6E3A"; c.beginPath(); c.arc(s * 0.15, -1.51, 0.055, 0, 7); c.fill(); c.fillStyle = "#1A1410"; c.beginPath(); c.arc(s * 0.15, -1.51, 0.03, 0, 7); c.fill();
    c.fillStyle = "#FFFFFF"; c.beginPath(); c.arc(s * 0.13, -1.535, 0.015, 0, 7); c.fill();
    c.strokeStyle = "#3A1A10"; c.lineWidth = 0.02; c.beginPath(); c.arc(s * 0.15, -1.52, 0.085, -2.6, -0.5); c.stroke();
  }
  c.fillStyle = "rgba(230,110,110,.35)"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 0.22, -1.38, 0.07, 0.04, 0, 0, 7); c.fill(); }
  c.fillStyle = "#B86A4A"; c.beginPath(); c.moveTo(0, -1.46); c.quadraticCurveTo(0.035, -1.4, 0, -1.38); c.fill();
  const talk = mood === "talk" && sin(t * 16) > 0;
  c.fillStyle = "#8E2A35"; c.strokeStyle = "#8E2A35"; c.lineWidth = 0.03;
  if (sad) { c.beginPath(); c.moveTo(-0.09, -1.24); c.quadraticCurveTo(0, -1.3, 0.09, -1.24); c.stroke(); }
  else if (cheer || talk) { c.beginPath(); c.moveTo(-0.1, -1.31); c.quadraticCurveTo(0, -1.3, 0.1, -1.31); c.quadraticCurveTo(0, -1.18, -0.1, -1.31); c.fill(); c.fillStyle = "#FFFFFF"; c.fillRect(-0.06, -1.31, 0.12, 0.025); }
  else { c.beginPath(); c.moveTo(-0.1, -1.31); c.quadraticCurveTo(0, -1.23, 0.1, -1.31); c.stroke(); }
  c.restore();
}

/** What the queen says before levels, a few levels apart, then now and then. */
export const STORY: [level: number, line: string][] = [
  [1, "Welcome home! This was my grandmother's manor. Will you help me bring it back to life?"],
  [2, "Every level you clear earns a star. Spend them up top, and the manor comes back piece by piece."],
  [3, "Four gems in a line make a rocket. Tap it, or swap it, and watch it fly!"],
  [5, "A square of four makes a pinwheel. It flies straight to whatever we need most."],
  [7, "Crates! Match gems right beside them to break them open."],
  [10, "This one is a hard level. Take a bomb or a rocket in with you if you have one."],
  [12, "Grandmother kept a rose garden here. I can almost smell it again."],
  [14, "Chains hold gems still. Match them, or blast them, and they snap."],
  [16, "Grass grows wherever a match touches it. Let's turn this courtyard green!"],
  [20, "Another hard level. I believe in you!"],
  [24, "The village children came to watch us work today. They brought cakes!"],
  [28, "I found grandmother's old diary in the library. She'd be so happy."],
  [32, "Rainbow orbs clear a whole colour. Swap one with a rocket for something wonderful."],
  [36, "The fountain works again! The pigeons are delighted."],
  [40, "A hard one again. Deep breath, then go."],
  [45, "When the first manor is done, there's another one over the hill that needs us."],
  [50, "Fifty levels! You're the best friend this old place ever had."],
];
const CHEER = ["Let's do this!", "You've got this.", "I'll put the kettle on.", "Ready when you are!", "One more piece of the manor awaits.", "Show those gems who's boss!"];
export const sayBefore = (level: number) => STORY.find(([n]) => n === level)?.[1] ?? CHEER[level % CHEER.length];
/** What she says when a piece is restored. */
export const SAY_PIECE = ["The garden path! Grandmother walked it every morning.", "New steps. No more climbing over rubble!", "A proper front door at last.", "Lanterns! Now guests can find us at night.", "The left wing has walls again.", "And the right wing too!", "Light through the windows, at last.", "A roof! No more rain in the ballroom.", "The chimneys are smoking. Cosy!", "The old clock ticks again.", "The left tower stands tall.", "The right tower too!", "Flags! It looks like a royal home again.", "Neat hedges. Very proper.", "Roses, just like grandmother's.", "The fountain sings!", "Oak trees for shade on sunny days.", "The gates are open to everyone.", "A balcony for waving at the village.", "A pond for the ducks.", "The weather vane says: fine weather ahead.", "Statues of the old gardeners. They earned it.", "Fireworks! What a night!", "Moonlight on the manor. It's finished!"];

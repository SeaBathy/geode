// Gem Manor pictures: gems, the special pieces, crates, lawn, and the manor that is rebuilt piece by piece.
import { drawGem, mix, ramps } from "../../art";
import { BOMB, COL, colour, DART, kind, PRISM, ROW } from "./rules";

type C = CanvasRenderingContext2D;
const { PI, cos, sin } = Math;

/** One piece drawn into a box of size px, centred. */
export function drawPiece(c: C, p: number, px: number, turn = 0) {
  const k = kind(p), g = colour(p), r = px / 2, ramp = ramps[Math.max(0, g)];
  c.save(); c.translate(r, r);
  if (k === 0) drawGem(c, g, 0, 0, r * 0.84);
  else if (k === ROW || k === COL) {
    // A rocket in the gem's colour, pointing along its line.
    if (k === COL) c.rotate(PI / 2);
    c.scale(r, r); c.lineJoin = "round";
    c.fillStyle = "#FFB43A"; c.beginPath(); c.moveTo(-0.95, 0); c.lineTo(-0.62, -0.2); c.lineTo(-0.62, 0.2); c.fill();
    c.fillStyle = "#FFF1B8"; c.beginPath(); c.moveTo(0.95, 0); c.lineTo(0.62, -0.2); c.lineTo(0.62, 0.2); c.fill();
    const body = c.createLinearGradient(0, -0.4, 0, 0.4); body.addColorStop(0, ramp[3]); body.addColorStop(0.45, ramp[1]); body.addColorStop(1, ramp[0]);
    c.fillStyle = body; c.beginPath(); c.roundRect(-0.62, -0.34, 1.24, 0.68, 0.34); c.fill(); c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = 0.05; c.stroke();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(0.05, 0, 0.15, 0, 7); c.fill(); c.fillStyle = ramp[0]; c.beginPath(); c.arc(0.05, 0, 0.09, 0, 7); c.fill();
    c.fillStyle = "rgba(255,255,255,.5)"; c.fillRect(-0.45, -0.24, 0.8, 0.08);
  } else if (k === BOMB) {
    c.scale(r, r);
    c.strokeStyle = "#7A4E2A"; c.lineWidth = 0.1; c.beginPath(); c.moveTo(0.25, -0.55); c.quadraticCurveTo(0.45, -0.9, 0.7, -0.78); c.stroke();
    c.fillStyle = "#FFD45A"; for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + turn * 6; c.beginPath(); c.arc(0.72 + cos(a) * 0.14, -0.8 + sin(a) * 0.14, 0.06, 0, 7); c.fill(); }
    const ball = c.createRadialGradient(-0.25, -0.25, 0.05, 0, 0.05, 0.75); ball.addColorStop(0, "#6B7488"); ball.addColorStop(1, "#141A26"); c.fillStyle = ball; c.beginPath(); c.arc(0, 0.08, 0.66, 0, 7); c.fill();
    c.fillStyle = ramp[1]; c.fillRect(-0.66, -0.02, 1.32, 0.2); c.fillStyle = ramp[3]; c.fillRect(-0.62, -0.02, 1.24, 0.06);
    c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.ellipse(-0.25, -0.25, 0.16, 0.09, -0.7, 0, 7); c.fill();
  } else if (k === DART) {
    // A pinwheel that flies off to wherever it is needed.
    c.scale(r, r); c.rotate(turn * 4);
    for (let i = 0; i < 4; i++) { c.rotate(PI / 2); const f = c.createLinearGradient(0, 0, 0.8, -0.4); f.addColorStop(0, ramp[3]); f.addColorStop(1, i % 2 ? ramp[1] : ramp[0]); c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.lineTo(0.86, -0.08); c.quadraticCurveTo(0.7, -0.55, 0.1, -0.5); c.closePath(); c.fill(); c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 0.04; c.stroke(); }
    c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, 0.13, 0, 7); c.fill();
  } else if (k === PRISM) {
    c.scale(r, r);
    for (let i = 0; i < 6; i++) { c.fillStyle = ramps[[2, 4, 1, 6, 0, 3][i]][1]; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 0.82, (i / 6) * PI * 2 + turn * 2, ((i + 1) / 6) * PI * 2 + turn * 2); c.fill(); }
    const g2 = c.createRadialGradient(-0.2, -0.25, 0.05, 0, 0, 0.82); g2.addColorStop(0, "rgba(255,255,255,.95)"); g2.addColorStop(0.45, "rgba(255,255,255,.25)"); g2.addColorStop(1, "rgba(0,0,0,.25)"); c.fillStyle = g2; c.beginPath(); c.arc(0, 0, 0.82, 0, 7); c.fill();
    c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 0.06; c.stroke();
  }
  c.restore();
}
/** A wooden crate with 1 to 3 layers: more bands and bolts the thicker it is. */
export function drawBox(c: C, layers: number, px: number) {
  const m = px * 0.06, w = px - 2 * m, wood = ["#D9A35E", "#B9824A", "#8C5E35"][Math.min(2, layers - 1)];
  const g = c.createLinearGradient(0, m, 0, m + w); g.addColorStop(0, mix(wood, "#ffffff", 0.25)); g.addColorStop(1, mix(wood, "#000000", 0.25));
  c.fillStyle = g; c.beginPath(); c.roundRect(m, m, w, w, px * 0.1); c.fill(); c.strokeStyle = mix(wood, "#000000", 0.45); c.lineWidth = px * 0.05; c.stroke();
  c.strokeStyle = mix(wood, "#000000", 0.3); c.lineWidth = px * 0.035; c.beginPath(); for (const f of [0.36, 0.64]) { c.moveTo(m + w * 0.08, m + w * f); c.lineTo(m + w * 0.92, m + w * f); } c.stroke();
  c.lineWidth = px * 0.07; c.beginPath(); c.moveTo(m + w * 0.12, m + w * 0.12); c.lineTo(m + w * 0.88, m + w * 0.88); c.stroke();
  if (layers >= 2) { c.fillStyle = "#6E7684"; c.fillRect(m, m + w * 0.12, w, w * 0.1); c.fillRect(m, m + w * 0.78, w, w * 0.1); }
  if (layers >= 3) { c.fillStyle = "#C9CED6"; for (const [x, y] of [[0.14, 0.17], [0.86, 0.17], [0.14, 0.83], [0.86, 0.83]]) { c.beginPath(); c.arc(m + w * x, m + w * y, px * 0.045, 0, 7); c.fill(); } }
}
/** A rug under a gem: clearing the gem on top lifts it. */
export function drawRug(c: C, x: number, y: number, s: number) {
  const m = s * 0.04; c.fillStyle = "#B4487A"; c.beginPath(); c.roundRect(x + m, y + m, s - 2 * m, s - 2 * m, s * 0.12); c.fill();
  c.strokeStyle = "#F2C14E"; c.lineWidth = Math.max(1, s * 0.05); c.beginPath(); c.roundRect(x + s * 0.14, y + s * 0.14, s * 0.72, s * 0.72, s * 0.08); c.stroke();
  c.fillStyle = "#F2C14E"; c.beginPath(); c.moveTo(x + s / 2, y + s * 0.3); c.lineTo(x + s * 0.7, y + s / 2); c.lineTo(x + s / 2, y + s * 0.7); c.lineTo(x + s * 0.3, y + s / 2); c.fill();
}
/** A chain wrapped round a gem: it holds the gem still until a match or a blast breaks it. */
export function drawChain(c: C, x: number, y: number, s: number) {
  c.save(); c.translate(x, y); c.lineWidth = Math.max(1.5, s * 0.07);
  for (const turn of [0.7, -0.7]) { c.save(); c.rotate(turn); for (let k = -2; k <= 2; k++) { c.strokeStyle = k % 2 ? "#8D96A6" : "#C9D0DA"; c.beginPath(); c.ellipse(k * s * 0.17, 0, s * 0.11, s * 0.07, 0, 0, 7); c.stroke(); } c.restore(); }
  c.restore();
}
/** Grass that matches spread from cell to cell. */
export function drawLawn(c: C, x: number, y: number, s: number, seed: number) {
  c.fillStyle = "#5DB75A"; c.beginPath(); c.roundRect(x + 1, y + 1, s - 2, s - 2, s * 0.14); c.fill();
  c.strokeStyle = "#3E9443"; c.lineWidth = Math.max(1, s * 0.04); c.lineCap = "round"; c.beginPath();
  for (let k = 0; k < 5; k++) { const u = x + s * (0.15 + (((seed * 7 + k * 13) % 17) / 17) * 0.7), v = y + s * (0.3 + (((seed * 5 + k * 11) % 13) / 13) * 0.55); c.moveTo(u, v); c.lineTo(u - s * 0.04, v - s * 0.12); c.moveTo(u, v); c.lineTo(u + s * 0.05, v - s * 0.1); }
  c.stroke();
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

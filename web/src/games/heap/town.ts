// The little town that grows along the top of Trinket Heap: every level cleared builds one more place.
import { mix } from "../../art";

type C = CanvasRenderingContext2D;
/** Name and kind of drawing, in the order they are built. */
export const places: [name: string, kind: number][] = [
  ["Cottage", 0], ["Bakery", 1], ["Clock tower", 2], ["Windmill", 3], ["Lighthouse", 4], ["Townhouse", 5], ["Greenhouse", 6], ["Library", 7], ["Water tower", 8], ["Theatre", 9],
  ["Flower shop", 1], ["Farmhouse", 0], ["Bell tower", 2], ["Corner house", 5], ["Old mill", 3], ["Museum", 7], ["Tea room", 1], ["Harbour light", 4], ["Glass house", 6], ["Music hall", 9],
  ["Bookshop", 1], ["Lodge", 0], ["Town hall", 7], ["Tall house", 5], ["Signal tower", 4], ["Sawmill", 3], ["Orangery", 6], ["Watch tower", 2], ["Cinema", 9], ["Reservoir", 8],
];
const WALLS = ["#F2D6A2", "#E7A88E", "#B9D3E8", "#CFE3B4", "#E9C7DE", "#F6E7C8", "#C9C4E8", "#F0C37A"], ROOFS = ["#C2483C", "#3F6E9E", "#4F8A4A", "#7A4E8A", "#B8743A", "#5A6B7D"];
const pick = <T>(a: T[], i: number, k: number) => a[(i * k + 3) % a.length];

/** Width of place i compared with its height. */
export const wide = (i: number) => [0.9, 0.85, 0.5, 0.7, 0.45, 0.55, 0.95, 1.1, 0.6, 1.05][places[i % places.length][1]];

/** Draws place i standing on (x, y) with height h, lit a little by `light` (0 night to 1 day). */
export function drawPlace(c: C, i: number, x: number, y: number, h: number) {
  const kind = places[i % places.length][1], wall = pick(WALLS, i, 3), roof = pick(ROOFS, i, 5), w = h * wide(i), dark = mix(wall, "#000000", 0.25), win = "#FFE9A8";
  c.save(); c.translate(x, y); c.lineJoin = "round";
  const box = (bx: number, by: number, bw: number, bh: number, col: string) => { c.fillStyle = col; c.fillRect(bx, by, bw, bh); c.fillStyle = "rgba(0,0,0,.12)"; c.fillRect(bx + bw * 0.82, by, bw * 0.18, bh); };
  const tri = (bx: number, by: number, bw: number, bh: number, col: string) => { c.fillStyle = col; c.beginPath(); c.moveTo(bx - bw * 0.06, by); c.lineTo(bx + bw / 2, by - bh); c.lineTo(bx + bw * 1.06, by); c.closePath(); c.fill(); };
  const windows = (bx: number, by: number, bw: number, rows: number, cols: number, size: number) => { c.fillStyle = win; for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) c.fillRect(bx + ((k + 0.5) / cols) * bw - size / 2, by + r * size * 2.1, size, size * 1.2); };
  const door = (bx: number, dw: number, dh: number) => { c.fillStyle = dark; c.beginPath(); c.roundRect(bx - dw / 2, -dh, dw, dh, [dw / 2, dw / 2, 0, 0]); c.fill(); };
  switch (kind) {
    case 0: box(-w / 2, -h * 0.55, w, h * 0.55, wall); tri(-w / 2, -h * 0.55, w, h * 0.42, roof); windows(-w / 2, -h * 0.42, w * 0.6, 1, 1, h * 0.12); door(w * 0.18, h * 0.14, h * 0.26); c.fillStyle = dark; c.fillRect(w * 0.18, -h * 0.98, h * 0.08, h * 0.22); break;
    case 1: box(-w / 2, -h * 0.75, w, h * 0.75, wall); c.fillStyle = roof; c.fillRect(-w / 2 - 2, -h * 0.8, w + 4, h * 0.08); for (let k = 0; k < 5; k++) { c.fillStyle = k % 2 ? "#fff" : roof; c.beginPath(); c.moveTo(-w / 2 + (k / 5) * w, -h * 0.42); c.lineTo(-w / 2 + ((k + 1) / 5) * w, -h * 0.42); c.lineTo(-w / 2 + ((k + 0.5) / 5) * w, -h * 0.32); c.fill(); } c.fillStyle = win; c.fillRect(-w * 0.4, -h * 0.28, w * 0.45, h * 0.2); door(w * 0.25, h * 0.14, h * 0.28); windows(-w / 2, -h * 0.68, w, 1, 2, h * 0.1); break;
    case 2: box(-w / 2, -h * 0.82, w, h * 0.82, wall); tri(-w / 2, -h * 0.82, w, h * 0.18, roof); c.fillStyle = "#FFFBF0"; c.beginPath(); c.arc(0, -h * 0.62, w * 0.3, 0, 7); c.fill(); c.strokeStyle = "#1E2430"; c.lineWidth = Math.max(1, h * 0.02); c.beginPath(); c.moveTo(0, -h * 0.62); c.lineTo(0, -h * 0.7); c.moveTo(0, -h * 0.62); c.lineTo(w * 0.12, -h * 0.6); c.stroke(); door(0, w * 0.35, h * 0.2); windows(-w / 2, -h * 0.42, w, 1, 1, h * 0.08); break;
    case 3: c.fillStyle = wall; c.beginPath(); c.moveTo(-w * 0.4, 0); c.lineTo(-w * 0.25, -h * 0.62); c.lineTo(w * 0.25, -h * 0.62); c.lineTo(w * 0.4, 0); c.fill(); tri(-w * 0.3, -h * 0.62, w * 0.6, h * 0.14, roof); door(0, w * 0.22, h * 0.2); c.save(); c.translate(0, -h * 0.66); c.rotate(i * 0.7); c.fillStyle = "#F4F1EA"; for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.fillRect(-h * 0.03, 0, h * 0.06, h * 0.4); c.fillRect(h * 0.03, h * 0.1, h * 0.08, h * 0.28); } c.restore(); break;
    case 4: c.fillStyle = "#F4F1EA"; c.beginPath(); c.moveTo(-w * 0.45, 0); c.lineTo(-w * 0.3, -h * 0.75); c.lineTo(w * 0.3, -h * 0.75); c.lineTo(w * 0.45, 0); c.fill(); c.fillStyle = roof; for (const k of [0.15, 0.45]) { const a = -h * (k + 0.15), b = -h * k; c.beginPath(); c.moveTo(-w * (0.45 - k * 0.2), b); c.lineTo(-w * (0.45 - (k + 0.15) * 0.2), a); c.lineTo(w * (0.45 - (k + 0.15) * 0.2), a); c.lineTo(w * (0.45 - k * 0.2), b); c.fill(); } c.fillStyle = win; c.fillRect(-w * 0.25, -h * 0.88, w * 0.5, h * 0.13); tri(-w * 0.32, -h * 0.88, w * 0.64, h * 0.12, roof); break;
    case 5: box(-w / 2, -h * 0.85, w, h * 0.85, wall); c.fillStyle = roof; c.fillRect(-w / 2 - 2, -h * 0.9, w + 4, h * 0.07); windows(-w / 2, -h * 0.78, w, 3, 2, h * 0.09); door(0, w * 0.3, h * 0.18); break;
    case 6: c.fillStyle = "rgba(190,230,230,.85)"; c.fillRect(-w / 2, -h * 0.45, w, h * 0.45); c.beginPath(); c.moveTo(-w / 2, -h * 0.45); c.lineTo(0, -h * 0.72); c.lineTo(w / 2, -h * 0.45); c.fill(); c.strokeStyle = "#4F7A5A"; c.lineWidth = Math.max(1, h * 0.025); c.strokeRect(-w / 2, -h * 0.45, w, h * 0.45); for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(-w / 2 + (k / 4) * w, 0); c.lineTo(-w / 2 + (k / 4) * w, -h * 0.45); c.stroke(); } c.fillStyle = "#4FA66B"; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(-w / 2 + ((k + 0.5) / 4) * w, -h * 0.08, h * 0.07, 0, 7); c.fill(); } break;
    case 7: box(-w / 2, -h * 0.55, w, h * 0.55, wall); tri(-w / 2, -h * 0.55, w, h * 0.2, roof); c.fillStyle = "#FFFBF0"; for (let k = 0; k < 4; k++) c.fillRect(-w * 0.4 + k * w * 0.25, -h * 0.5, w * 0.07, h * 0.42); c.fillStyle = "#E9E4D8"; c.fillRect(-w / 2 - 2, -h * 0.08, w + 4, h * 0.08); door(0, w * 0.14, h * 0.28); break;
    case 8: c.strokeStyle = dark; c.lineWidth = Math.max(1, h * 0.03); c.beginPath(); c.moveTo(-w * 0.35, 0); c.lineTo(-w * 0.25, -h * 0.5); c.moveTo(w * 0.35, 0); c.lineTo(w * 0.25, -h * 0.5); c.moveTo(-w * 0.3, -h * 0.2); c.lineTo(w * 0.3, -h * 0.35); c.moveTo(w * 0.3, -h * 0.2); c.lineTo(-w * 0.3, -h * 0.35); c.stroke(); c.fillStyle = wall; c.beginPath(); c.roundRect(-w * 0.45, -h * 0.85, w * 0.9, h * 0.38, h * 0.06); c.fill(); tri(-w * 0.45, -h * 0.85, w * 0.9, h * 0.12, roof); break;
    default: box(-w / 2, -h * 0.6, w, h * 0.6, wall); c.fillStyle = roof; c.beginPath(); c.arc(0, -h * 0.6, w * 0.5, Math.PI, 0); c.fill(); c.fillStyle = "#C2483C"; c.fillRect(-w * 0.3, -h * 0.4, w * 0.6, h * 0.12); c.fillStyle = win; c.font = `700 ${Math.max(6, h * 0.08)}px Figtree`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("★ ★ ★", 0, -h * 0.34); door(0, w * 0.3, h * 0.22);
  }
  c.restore();
}

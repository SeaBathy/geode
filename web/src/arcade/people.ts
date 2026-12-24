// A small cast of painted people for the games with players to look at: eight faces, each with its own hair, clothes and
// something to know it by. Drawn into a circle of radius 1 around 0,0; paint once and keep the picture.
import { mix } from "../art";
import { type C, linear, radial } from "./paint";

interface Who { skin: string; hair: string; coat: string; trim: string; back: string; cut: "bob" | "short" | "bun" | "curls" | "long" | "bald" | "quiff" | "tail"; extra?: "glasses" | "beard" | "hat" | "beret" | "scarf" | "earrings" | "moustache" | "band" }
const cast: Who[] = [
  { skin: "#F2C7A0", hair: "#4A2A18", coat: "#2C6BD6", trim: "#F5E9D0", back: "#7FB4E8", cut: "quiff", extra: "glasses" },
  { skin: "#8A5534", hair: "#1E1412", coat: "#C22B45", trim: "#FFD779", back: "#F0A0A8", cut: "curls", extra: "earrings" },
  { skin: "#E8B48A", hair: "#C65A22", coat: "#178A5E", trim: "#F5E9D0", back: "#93D8B2", cut: "bun", extra: "scarf" },
  { skin: "#C98A5C", hair: "#2A1B18", coat: "#D98A16", trim: "#5A2E08", back: "#F8D98A", cut: "short", extra: "beard" },
  { skin: "#F6D5B8", hair: "#E4C064", coat: "#D4608F", trim: "#FFF3F7", back: "#F8C0D4", cut: "bob", extra: "beret" },
  { skin: "#6E4128", hair: "#17110F", coat: "#7B46C8", trim: "#F1DDA0", back: "#C7A8F0", cut: "bald", extra: "moustache" },
  { skin: "#E3AE86", hair: "#7C8896", coat: "#1F7F93", trim: "#E9F6F8", back: "#9BDCE4", cut: "long", extra: "band" },
  { skin: "#D9A070", hair: "#3A2430", coat: "#4B566B", trim: "#C8402F", back: "#C3CCDA", cut: "tail", extra: "hat" },
];
/** Person k. mask puts a black party mask on, and shut keeps the eyes closed. */
export function person(g: C, k: number, mask = false, plain = false) {
  const w = cast[((k % cast.length) + cast.length) % cast.length], skin = (v: number) => (v > 0 ? mix(w.skin, "#ffffff", v) : mix(w.skin, "#5A1E10", -v)), hair = linear(g, -0.4, -0.8, 0.4, 0.3, [0, mix(w.hair, "#ffffff", 0.28)], [0.5, w.hair], [1, mix(w.hair, "#000000", 0.35)]);
  const oval = (x: number, y: number, a: number, b: number, col: string | CanvasGradient, t = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); };
  g.save(); g.lineCap = g.lineJoin = "round";
  if (!plain) { g.beginPath(); g.arc(0, 0, 1, 0, 7); g.clip(); g.fillStyle = radial(g, -0.2, -0.4, 0.1, 1.5, [0, mix(w.back, "#ffffff", 0.45)], [0.6, w.back], [1, mix(w.back, "#000000", 0.35)]); g.fillRect(-1, -1, 2, 2); }
  // Hair that falls behind the shoulders.
  if (w.cut === "bob") oval(0, -0.1, 0.52, 0.56, hair); if (w.cut === "long") { g.fillStyle = hair; g.beginPath(); g.roundRect(-0.5, -0.5, 1, 1.25, 0.45); g.fill(); } if (w.cut === "curls") for (let i = 0; i < 9; i++) { const a = Math.PI * (0.95 + (i / 8) * 1.1); oval(Math.cos(a) * 0.4, -0.2 + Math.sin(a) * 0.42, 0.2, 0.2, hair); } if (w.cut === "bun") oval(0, -0.76, 0.2, 0.18, hair); if (w.cut === "tail") oval(0.46, 0, 0.14, 0.38, hair, -0.25);
  // Coat, neck, head.
  g.fillStyle = linear(g, -0.6, 0.4, 0.5, 1.1, [0, mix(w.coat, "#ffffff", 0.25)], [0.5, w.coat], [1, mix(w.coat, "#000000", 0.35)]); g.beginPath(); g.moveTo(-0.86, 1.1); g.bezierCurveTo(-0.84, 0.62, -0.5, 0.52, -0.2, 0.46); g.lineTo(0.2, 0.46); g.bezierCurveTo(0.5, 0.52, 0.84, 0.62, 0.86, 1.1); g.fill();
  g.fillStyle = skin(-0.3); g.beginPath(); g.roundRect(-0.15, 0.2, 0.3, 0.36, 0.1); g.fill(); g.fillStyle = w.trim; g.beginPath(); g.moveTo(-0.24, 0.44); g.lineTo(0, 0.72); g.lineTo(0.24, 0.44); g.lineTo(0.32, 0.54); g.lineTo(0, 0.94); g.lineTo(-0.32, 0.54); g.fill();
  if (w.extra === "scarf") { oval(0, 0.52, 0.34, 0.13, "#F2B632"); g.fillStyle = "#DB9A1C"; g.beginPath(); g.roundRect(0.08, 0.54, 0.16, 0.4, 0.05); g.fill(); }
  oval(-0.37, -0.02, 0.07, 0.1, skin(-0.15)); oval(0.37, -0.02, 0.07, 0.1, skin(-0.25)); g.fillStyle = radial(g, -0.12, -0.2, 0.05, 0.62, [0, skin(0.25)], [0.6, w.skin], [1, skin(-0.32)]); g.beginPath(); g.moveTo(-0.37, -0.12); g.bezierCurveTo(-0.38, -0.55, 0.38, -0.55, 0.37, -0.12); g.bezierCurveTo(0.38, 0.2, 0.2, 0.39, 0, 0.4); g.bezierCurveTo(-0.2, 0.39, -0.38, 0.2, -0.37, -0.12); g.fill();
  oval(-0.22, 0.11, 0.08, 0.05, "rgba(230,80,80,.3)"); oval(0.22, 0.11, 0.08, 0.05, "rgba(230,80,80,.3)");
  if (w.extra === "beard") { g.fillStyle = hair; g.beginPath(); g.moveTo(-0.37, -0.02); g.bezierCurveTo(-0.38, 0.35, -0.18, 0.5, 0, 0.5); g.bezierCurveTo(0.18, 0.5, 0.38, 0.35, 0.37, -0.02); g.bezierCurveTo(0.28, 0.16, 0.14, 0.12, 0, 0.12); g.bezierCurveTo(-0.14, 0.12, -0.28, 0.16, -0.37, -0.02); g.fill(); }
  // Eyes, brows, nose, mouth.
  for (const q of [-1, 1]) { oval(q * 0.15, -0.05, 0.068, 0.078, "#ffffff"); oval(q * 0.15 + 0.012, -0.04, 0.045, 0.055, "#2A1C18"); oval(q * 0.15 - 0.005, -0.062, 0.015, 0.017, "#ffffff"); g.strokeStyle = mix(w.hair, "#000000", 0.2); g.lineWidth = 0.04; g.beginPath(); g.moveTo(q * 0.08, -0.17); g.quadraticCurveTo(q * 0.16, -0.21, q * 0.24, -0.16); g.stroke(); }
  g.strokeStyle = skin(-0.45); g.lineWidth = 0.03; g.beginPath(); g.moveTo(0.01, 0); g.quadraticCurveTo(0.055, 0.08, -0.01, 0.09); g.stroke(); g.fillStyle = "#8E2230"; g.beginPath(); g.moveTo(-0.12, 0.19); g.quadraticCurveTo(0, 0.33, 0.12, 0.19); g.quadraticCurveTo(0, 0.225, -0.12, 0.19); g.fill();
  if (w.extra === "moustache") { g.fillStyle = w.hair; g.beginPath(); g.moveTo(0, 0.12); g.bezierCurveTo(0.1, 0.08, 0.2, 0.16, 0.25, 0.1); g.bezierCurveTo(0.2, 0.24, 0.06, 0.2, 0, 0.17); g.bezierCurveTo(-0.06, 0.2, -0.2, 0.24, -0.25, 0.1); g.bezierCurveTo(-0.2, 0.16, -0.1, 0.08, 0, 0.12); g.fill(); }
  // Hair on top.
  g.fillStyle = hair; g.beginPath();
  if (w.cut === "quiff") { g.moveTo(-0.41, -0.08); g.bezierCurveTo(-0.5, -0.5, -0.3, -0.72, 0.1, -0.72); g.bezierCurveTo(0.42, -0.74, 0.46, -0.4, 0.4, -0.08); g.bezierCurveTo(0.36, -0.28, 0.24, -0.34, 0.1, -0.36); g.bezierCurveTo(-0.12, -0.36, -0.3, -0.34, -0.41, -0.08); }
  else if (w.cut === "short") { g.moveTo(-0.39, -0.06); g.bezierCurveTo(-0.44, -0.62, 0.44, -0.62, 0.39, -0.06); g.bezierCurveTo(0.34, -0.3, 0.2, -0.36, 0, -0.36); g.bezierCurveTo(-0.2, -0.36, -0.34, -0.3, -0.39, -0.06); }
  else if (w.cut === "curls") { for (let i = 0; i < 6; i++) { const x = -0.34 + i * 0.136, y = -0.4 - Math.sin((i / 5) * Math.PI) * 0.1; g.moveTo(x + 0.14, y); g.arc(x, y, 0.14, 0, 7); } }
  else if (w.cut !== "bald") { g.moveTo(-0.41, 0.02); g.bezierCurveTo(-0.5, -0.62, 0.5, -0.62, 0.41, 0.02); g.bezierCurveTo(0.38, -0.24, 0.22, -0.3, 0.12, -0.42); g.bezierCurveTo(0.02, -0.28, -0.32, -0.24, -0.41, 0.02); }
  g.fill();
  if (w.extra === "glasses") { g.strokeStyle = "#2B2530"; g.lineWidth = 0.035; for (const q of [-1, 1]) { g.beginPath(); g.roundRect(q * 0.155 - 0.11, -0.14, 0.22, 0.19, 0.07); g.fillStyle = "rgba(200,230,255,.22)"; g.fill(); g.stroke(); } g.beginPath(); g.moveTo(-0.045, -0.06); g.lineTo(0.045, -0.06); g.stroke(); }
  if (w.extra === "earrings") for (const q of [-1, 1]) oval(q * 0.38, 0.12, 0.045, 0.06, "#FFD046");
  if (w.extra === "band") { g.strokeStyle = "#E8663E"; g.lineWidth = 0.09; g.beginPath(); g.arc(0, -0.02, 0.44, Math.PI * 1.17, Math.PI * 1.83); g.stroke(); }
  if (w.extra === "beret") { oval(0.05, -0.52, 0.5, 0.2, linear(g, -0.4, -0.7, 0.4, -0.3, [0, "#E86A7E"], [1, "#9A1F38"]), -0.12); oval(0.08, -0.72, 0.04, 0.05, "#9A1F38"); }
  if (w.extra === "hat") { oval(0, -0.36, 0.64, 0.13, "#2E3440"); g.fillStyle = linear(g, -0.4, 0, 0.4, 0, [0, "#77839A"], [0.5, "#4B566B"], [1, "#2E3440"]); g.beginPath(); g.moveTo(-0.4, -0.38); g.bezierCurveTo(-0.42, -0.86, -0.12, -0.8, 0, -0.76); g.bezierCurveTo(0.12, -0.8, 0.42, -0.86, 0.4, -0.38); g.fill(); g.fillStyle = "#C8402F"; g.beginPath(); g.roundRect(-0.4, -0.5, 0.8, 0.11, 0.03); g.fill(); }
  if (mask) { g.fillStyle = linear(g, 0, -0.24, 0, 0.12, [0, "#4A3560"], [1, "#150B22"]); g.beginPath(); g.moveTo(-0.44, -0.2); g.bezierCurveTo(-0.2, -0.3, -0.08, -0.16, 0, -0.14); g.bezierCurveTo(0.08, -0.16, 0.2, -0.3, 0.44, -0.2); g.bezierCurveTo(0.46, 0.04, 0.24, 0.16, 0.08, 0.02); g.quadraticCurveTo(0, -0.02, -0.08, 0.02); g.bezierCurveTo(-0.24, 0.16, -0.46, 0.04, -0.44, -0.2); g.fill(); g.strokeStyle = "#F2C14E"; g.lineWidth = 0.025; g.stroke(); for (const q of [-1, 1]) { oval(q * 0.18, -0.07, 0.09, 0.055, "#ffffff", q * 0.15); oval(q * 0.18 + 0.03, -0.065, 0.04, 0.045, "#1A1016"); } }
  g.restore();
}
/** The portrait in a gold frame, the way games show a seat. r is the outside of the frame. */
export function framed(g: C, k: number, r: number, rim = "#D9A441", mask = false) {
  g.fillStyle = "rgba(0,0,0,.4)"; g.beginPath(); g.arc(0, r * 0.07, r, 0, 7); g.fill(); g.fillStyle = linear(g, -r, -r, r, r, [0, mix(rim, "#ffffff", 0.55)], [0.5, rim], [1, mix(rim, "#000000", 0.5)]); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.save(); g.scale(r * 0.87, r * 0.87); person(g, k, mask); g.restore();
}

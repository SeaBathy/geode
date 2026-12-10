import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "flutter", title: "Glow Moth", category: "arcade", blurb: "Hold to rise through a crystal cave", mode: "endless", chances: 1, medals: [1000, 3000, 8000, 20000],
  how: ["Hold to fly up, let go to glide down. Keep clear of the rock.", "Gather light. When the bar is full the moth blazes and breaks through everything for a few seconds.", "Gold lies on the risky line. Skimming past a crystal pays too.", "Every zone ends with two gates: the one you fly through is your gift for the rest of the run."],
  icon(c) {
    const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); }, q = ramps[0];
    c.fillStyle = "#183A86"; c.fillRect(0, 0, 100, 100);
    f("#0B1C48", 0, 0, 100, 0, 100, 16, 78, 24, 55, 13, 28, 22, 0, 12); f("#0B1C48", 0, 100, 100, 100, 100, 82, 74, 90, 45, 80, 20, 91, 0, 84);
    f(q[2], 66, 0, 66, 20, 76, 36, 78, 0); f(q[1], 78, 0, 76, 36, 90, 20, 90, 0); f(q[2], 66, 100, 66, 84, 76, 68, 78, 100); f(q[1], 78, 100, 76, 68, 90, 84, 90, 100);
    const g = c.createRadialGradient(38, 52, 4, 38, 52, 36); g.addColorStop(0, "rgba(255,217,138,.95)"); g.addColorStop(1, "rgba(255,217,138,0)"); c.fillStyle = g; c.fillRect(0, 0, 80, 100);
    const wing = (t: string, k: number) => { c.fillStyle = t; c.beginPath(); c.moveTo(42, 52); c.bezierCurveTo(44, 52 - 24 * k, 28, 52 - 40 * k, 10, 52 - 34 * k); c.bezierCurveTo(8, 52 - 18 * k, 22, 54, 40, 56); c.fill(); };
    wing("#C4682C", 0.6); c.fillStyle = "#8A4B22"; c.beginPath(); c.ellipse(34, 57, 13, 7, -0.2, 0, 7); c.fill(); wing("#F2A93C", 1);
    c.fillStyle = "#FFF1D2"; c.beginPath(); c.arc(44, 54, 9, 0, 7); c.fill(); c.fillStyle = "#A9632E"; c.beginPath(); c.arc(52, 52, 8.5, 0, 7); c.fill();
    c.strokeStyle = "#FFE9B0"; c.lineWidth = 2; c.beginPath(); c.moveTo(53, 45); c.quadraticCurveTo(55, 35, 64, 33); c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.arc(54.5, 51, 4.4, 0, 7); c.fill(); c.fillStyle = "#1B1024"; c.beginPath(); c.arc(56, 51, 2.7, 0, 7); c.fill();
  },
};

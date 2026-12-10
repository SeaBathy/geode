import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "plunge", title: "Plunge", category: "arcade", blurb: "Turn the tower, drop the ball", mode: "endless", chances: 1, medals: [1500, 6000, 15000, 40000],
  how: ["Drag left and right to turn the tower, so that the ball falls through the openings.", "Never land on the spikes. Floors crack if you bounce on them too long.", "Fall through three floors without a bounce and the ball blazes: it smashes the next floor, spikes and all.", "Every hall has three openings. Each gives something that lasts for the whole run."],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#3A2260"); g.addColorStop(1, "#150B2A"); c.fillStyle = g; c.fillRect(0, 0, 100, 100); const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
    const ring = (y: number, from: number, to: number, q: readonly string[]) => { const p = (n: number, a: number): [number, number] => [50 + Math.sin(a) * 43 * n, y + Math.cos(a) * 15 * n], m = 22; for (let i = 0; i < m; i++) { const a = from + ((to - from) * i) / m, b = from + ((to - from) * (i + 1)) / m + 0.01; if (Math.cos((a + b) / 2) > -0.05) { const [x0, y0] = p(1, a), [x1, y1] = p(1, b); f(i % 2 ? q[0] : q[1], x0, y0, x1, y1, x1, y1 + 8, x0, y0 + 8); } } for (let i = 0; i < m; i++) { const a = from + ((to - from) * i) / m, b = from + ((to - from) * (i + 1)) / m + 0.01; f(i % 2 ? q[2] : q[1], ...p(0.36, a), ...p(1, a), ...p(1, b), ...p(0.36, b)); } };
    ring(82, 0.5, 5.9, ramps[6]); f("#4A3380", 34, 0, 50, 0, 50, 84, 34, 82); f("#6E52AC", 42, 0, 54, 0, 54, 85, 42, 84); f("#33225E", 54, 0, 66, 0, 66, 82, 54, 85); ring(45, 0.55, 5.75, ramps[3]); f("#4A3380", 34, 0, 43, 0, 43, 45, 34, 43); f("#6E52AC", 43, 0, 55, 0, 55, 46, 43, 46); f("#33225E", 55, 0, 66, 0, 66, 43, 55, 46);
    for (const [y, w, t] of [[34, 8, "#F2542A"], [45, 11, "#FFA62E"], [55, 13, "#FFE08A"]] as [number, number, string][]) { c.fillStyle = t; c.beginPath(); c.arc(50, y, w, 0, 7); c.fill(); } drawGem(c, 4, 50, 66, 15);
  },
};

import type { Meta } from "../../arcade/types";
import { mix, ramps } from "../../art";

export const meta: Meta = {
  id: "ridge", title: "Ridge Run", category: "arcade", blurb: "One tap, one turn, a long way down", mode: "endless", chances: 1, medals: [1000, 2500, 6000, 12000],
  how: ["The stone rolls by itself. Tap to turn it at each corner and keep it on the path.", "Turn exactly on the middle of a corner, again and again, and everything is worth more.", "Where the path splits, both ways are right: one is easier, the other richer.", "Enough crystals fill the bar, and the stone glides along by itself for a while."],
  icon(c) {
    c.fillStyle = "#2B2A5E"; c.fillRect(0, 0, 100, 100); const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
    f("#3D3C7C", 8, 100, 20, 46, 34, 100); f("#383672", 60, 100, 78, 38, 94, 100);
    const tile = (x: number, y: number, g: number) => { const q = ramps[g]; f(mix(q[1], q[0], 0.2), x - 17, y, x, y + 8.5, x, y + 25, x - 5, y + 21); f(mix(q[1], q[0], 0.7), x + 17, y, x, y + 8.5, x, y + 25, x + 5, y + 21); f(q[3], x - 17, y, x, y - 8.5, x + 17, y, x, y + 8.5); f(q[2], x - 13, y, x, y - 6.5, x + 13, y, x, y + 6.5); };
    for (const [x, y, g] of [[66, 16, 3], [49, 24.5, 3], [32, 33, 3], [49, 41.5, 3], [66, 50, 0], [49, 58.5, 0], [32, 67, 0], [49, 75.5, 0]]) tile(x, y, g);
    const o = (t: string, x: number, y: number, r: number) => { c.fillStyle = t; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }; o("#2A2636", 32, 55, 12.5); o("#6A6480", 32, 55, 11.5); for (const [x, y, u] of [[27, 50, 4], [36, 54, 4.5], [29, 60, 3.6], [36, 46, 2.6]]) { f("#FFD779", x, y - u, x + u, y, x, y + u, x - u, y); f("#FFF7DE", x, y - u, x + u, y, x, y); }
  },
};

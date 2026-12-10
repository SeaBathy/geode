import type { Meta } from "../../arcade/types";
import { mix, ramps } from "../../art";

export const meta: Meta = {
  id: "starfall", title: "Prism Wing", category: "arcade", blurb: "Two gems, fifteen weapons, one thumb", mode: "endless", chances: 1, medals: [25000, 60000, 150000, 375000],
  how: ["Drag anywhere to fly. The ship follows your thumb and fires by itself.", "Only the bright heart of the ship can be hit. Three hits and the run is over.", "Let shots slip past close by: each one fills the ring, and a full ring turns every shot on the screen into shards.", "Gather shards to raise the multiplier. A hit halves it.", "Choose a gem when they float down. The two you carry join into one weapon."],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#3A1F6E"); g.addColorStop(1, "#101836"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
    f("#2A2260", 0, 0, 16, 18, 8, 60, 20, 100, 0, 100); f("#2A2260", 100, 0, 82, 30, 93, 66, 80, 100, 100, 100);
    for (const [x, y, h] of [[50, 40, 4], [36, 49, 4], [64, 49, 4], [50, 22, 4], [30, 30, 4], [70, 30, 4]]) { f(ramps[h][1], x, y - 8, x + 3, y, x, y + 8, x - 3, y); f(ramps[h][3], x, y - 6, x + 1.2, y, x, y + 4, x - 1.2, y); }
    const foe = (x: number, y: number, g: number) => { const q = ramps[g]; f(q[0], x, y - 11, x + 10, y - 5, x + 10, y + 5, x, y + 12, x - 10, y + 5, x - 10, y - 5); f(q[1], x, y - 9, x + 8, y - 4, x + 8, y + 4, x, y + 10, x - 8, y + 4, x - 8, y - 4); f(q[2], x - 8, y - 4, x, y - 9, x + 8, y - 4, x, y); c.fillStyle = "#fff"; c.beginPath(); c.arc(x - 3.4, y + 1, 2.4, 0, 7); c.arc(x + 3.4, y + 1, 2.4, 0, 7); c.fill(); c.fillStyle = "#12131F"; c.beginPath(); c.arc(x - 3, y + 1.6, 1.2, 0, 7); c.arc(x + 3, y + 1.6, 1.2, 0, 7); c.fill(); };
    foe(50, 13, 2); foe(27, 20, 5); foe(73, 20, 5);
    const r = ramps[7], s = (e: number) => { f(mix(r[0], r[1], e > 0 ? 0.2 : 0.7), 50, 62, 50 + e * 33, 84, 50 + e * 30, 91, 50 + e * 6, 84); f(e > 0 ? r[1] : r[2], 50, 62, 50 + e * 33, 84, 50 + e * 12, 78); };
    s(-1); s(1); f(r[1], 50, 46, 58, 72, 50, 92, 42, 72); f(r[3], 50, 46, 50, 92, 42, 72);
    for (const [x, g] of [[33, 2], [67, 0]]) { c.fillStyle = ramps[g][0]; c.beginPath(); c.arc(x, 80, 5.4, 0, 7); c.fill(); c.fillStyle = ramps[g][2]; c.beginPath(); c.arc(x, 80, 3.8, 0, 7); c.fill(); }
    c.fillStyle = "#14182B"; c.beginPath(); c.arc(50, 74, 4.6, 0, 7); c.fill(); c.fillStyle = ramps[4][2]; c.beginPath(); c.arc(50, 74, 3, 0, 7); c.fill();
  },
};

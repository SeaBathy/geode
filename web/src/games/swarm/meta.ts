import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "swarm", title: "Firefly Hour", category: "arcade", blurb: "One small light against the swarm", mode: "endless", chances: 1, medals: [12000, 30000, 45000, 55000],
  how: ["Drag anywhere to fly. Your light fights by itself.", "Gather shards. Every level lets you choose one of three cards, and the night waits while you do.", "Carry up to four powers and four charms. The small picture on a card shows its match: a power at level five with its charm grows into a final form.", "Crowned creatures carry gifts. A moon pool gives a level if you dare to stay in it.", "A great one comes every two minutes. After the third it is dawn, and then see how long you can last."],
  icon(c) {
    const g = c.createRadialGradient(50, 52, 4, 50, 52, 62); g.addColorStop(0, "#4E7F4A"); g.addColorStop(0.5, "#1F4A48"); g.addColorStop(1, "#10203A"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); }, dot = (t: string, x: number, y: number, r: number) => { c.fillStyle = t; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const bug = (x: number, y: number, s: number, h: number) => { const q = ramps[h]; f(q[0], x - s, y, x - s * 0.7, y - s * 0.8, x, y - s * 1.05, x + s * 0.7, y - s * 0.8, x + s, y, x + s * 0.7, y + s * 0.75, x - s * 0.7, y + s * 0.75); f(q[1], x - s * 0.8, y, x - s * 0.55, y - s * 0.65, x, y - s * 0.85, x + s * 0.55, y - s * 0.65, x + s * 0.8, y, x + s * 0.55, y + s * 0.58, x - s * 0.55, y + s * 0.58); f(q[2], x - s * 0.8, y, x - s * 0.55, y - s * 0.65, x, y - s * 0.85, x, y); for (const e of [-1, 1]) { dot("#fff", x + e * s * 0.32, y + s * 0.15, s * 0.24); dot("#10121E", x + e * s * 0.26, y + s * 0.2, s * 0.13); } };
    bug(14, 20, 11, 3); bug(50, 10, 8, 6); bug(86, 24, 12, 1); bug(10, 62, 9, 5); bug(92, 64, 9, 3); bug(22, 90, 11, 2); bug(58, 96, 9, 3); bug(86, 92, 10, 6);
    c.globalAlpha = 0.35; dot(ramps[4][2], 50, 54, 26); c.globalAlpha = 0.6; f("#D8ECFF", 50, 50, 64, 30, 80, 30, 76, 46, 56, 56); f("#D8ECFF", 50, 50, 36, 30, 20, 30, 24, 46, 44, 56); c.globalAlpha = 1;
    f(ramps[4][0], 40, 50, 60, 50, 64, 62, 59, 75, 50, 81, 41, 75, 36, 62); f(ramps[4][1], 42, 52, 58, 52, 61, 62, 57, 73, 50, 78, 43, 73, 39, 62); f(ramps[4][3], 42, 52, 50, 52, 50, 76, 43, 72, 40, 62); dot("#141A33", 50, 43, 11.5); dot("#3A4778", 50, 42.5, 9.8);
    for (const e of [-1, 1]) { dot("#fff", 50 + e * 4.5, 43, 4); dot("#10121E", 50 + e * 4, 44, 2.1); dot(ramps[4][2], 50 + e * 9, 28, 2.4); } c.strokeStyle = "#141A33"; c.lineWidth = 1.8; c.beginPath(); c.moveTo(47, 33); c.lineTo(41.5, 29); c.moveTo(53, 33); c.lineTo(58.5, 29); c.stroke();
  },
};

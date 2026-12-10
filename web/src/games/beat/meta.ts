import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "beat", title: "Gem Carillon", category: "arcade", blurb: "Tap the gems, play the tune", mode: "endless", chances: 1, medals: [8000, 20000, 45000, 85000],
  how: ["Tap a lane as its gem reaches the crystal at the bottom. Every tap plays a note of the tune.", "Keep holding gems with a long tail. Joined gems are tapped together.", "Being in time fills your energy, missing drains it. A long run without a miss multiplies your points.", "Hit all eight diamonds in a row for radiance: double points, and nothing can hurt you.", "After each song choose the next. The harder ones pay more. The judge follows your timing, so a slow loudspeaker does no harm."],
  icon(c) {
    c.fillStyle = "#1D1F45"; c.fillRect(0, 0, 100, 100); const x = (i: number, y: number) => 50 + (i - 2) * (9 + (y - 34) * 0.23);
    for (let i = 0; i < 9; i++) { const q = ramps[[3, 0, 5, 6][i % 4]], h = 20 + Math.abs(i - 4) * 3.4, u = 8 + i * 9.6; c.fillStyle = q[2]; c.beginPath(); c.moveTo(u, 36); c.lineTo(u, 40 - h); c.lineTo(u + 4, 36 - h); c.lineTo(u + 4, 36); c.fill(); c.fillStyle = q[1]; c.beginPath(); c.moveTo(u + 4, 36); c.lineTo(u + 4, 36 - h); c.lineTo(u + 8, 40 - h); c.lineTo(u + 8, 36); c.fill(); }
    for (let l = 0; l < 4; l++) { c.fillStyle = l % 2 ? "#11122C" : "#25285A"; c.beginPath(); c.moveTo(x(l, 34), 34); c.lineTo(x(l + 1, 34), 34); c.lineTo(x(l + 1, 100), 100); c.lineTo(x(l, 100), 100); c.fill(); }
    c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.moveTo(6, 84); c.lineTo(94, 84); c.stroke(); for (const [l, y, g] of [[0, 84, 0], [2, 66, 3], [3, 52, 2], [1, 45, 1]]) drawGem(c, g, (x(l, y) + x(l + 1, y)) / 2, y, 4 + (y - 34) * 0.13);
  },
};

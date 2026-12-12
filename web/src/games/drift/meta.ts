import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "drift", title: "Rock Drift", category: "arcade", blurb: "Steer, shoot, and keep your distance", mode: "endless", chances: 1, medals: [10000, 20000, 35000, 60000],
  how: ["Hold a finger near the ship to turn it, further away to fly that way. It drifts, so ease off early.", "The guns fire by themselves. Big rocks break into smaller, faster ones. Hit many in a row for a chain.", "The field wraps round: leave one side and you come in on the other. Catch 3 for a triple shot and S for a shield."],
  icon(c) {
    c.fillStyle = "#0B0E1E"; c.fillRect(0, 0, 100, 100);
    for (const [x, y, rr, g] of [[72, 28, 16, 5], [26, 70, 11, 1], [78, 76, 7, 4]] as const) { c.fillStyle = ramps[g][1]; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28, k = 0.8 + (i % 3) * 0.1; c.lineTo(x + Math.cos(a) * rr * k, y + Math.sin(a) * rr * k); } c.fill(); }
    c.save(); c.translate(40, 44); c.rotate(-0.6); c.fillStyle = "#E9F6FF"; c.beginPath(); c.moveTo(14, 0); c.lineTo(-10, -9); c.lineTo(-5, 0); c.lineTo(-10, 9); c.fill(); c.restore();
    c.fillStyle = "#FFF2B0"; for (let i = 1; i < 4; i++) c.fillRect(40 + i * 8, 44 - i * 6.5, 3, 3);
  },
};

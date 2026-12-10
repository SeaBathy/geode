import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "pinball", title: "Crystal Pinball", category: "arcade", blurb: "Three balls, one open geode", mode: "endless", chances: 1, medals: [400000, 1000000, 3000000, 10000000],
  how: ["Hold and let go to launch the ball. Aim for the lane that glows.", "Touch the left half for the left flipper, the right half for the right one. Keep holding to catch the ball, and let it roll to aim.", "Knock down the three gold targets and shoot the ball into the geode: that starts a mission, and every third time three balls at once.", "Glowing arrows show what pays now. One ramp straight after the other makes a combo.", "Finish all four missions to reach the heart of the cave."],
  icon(c) {
    c.fillStyle = "#1B1250"; c.fillRect(0, 0, 100, 100); c.strokeStyle = ramps[3][1]; c.lineWidth = 7; c.beginPath(); c.arc(50, 58, 44, Math.PI, 0); c.stroke(); c.strokeStyle = ramps[3][3]; c.lineWidth = 2; c.stroke();
    for (const [x, y, g, s] of [[34, 42, 2, 13], [66, 42, 4, 13]]) { c.fillStyle = ramps[g][0]; c.beginPath(); c.arc(x, y, s + 2, 0, 7); c.fill(); c.strokeStyle = ramps[g][2]; c.lineWidth = 2.5; c.stroke(); drawGem(c, g, x, y, s * 0.72); }
    for (const m of [1, -1]) { c.save(); c.translate(50, 0); c.scale(m, 1); c.lineCap = "round"; c.strokeStyle = ramps[4][0]; c.lineWidth = 13; c.beginPath(); c.moveTo(-37, 74); c.lineTo(-11, m > 0 ? 68 : 86); c.stroke(); c.strokeStyle = ramps[4][2]; c.lineWidth = 7; c.stroke(); c.restore(); }
    const g = c.createRadialGradient(47, 54, 1, 50, 57, 9); g.addColorStop(0, "#fff"); g.addColorStop(1, "#8793B5"); c.fillStyle = g; c.beginPath(); c.arc(50, 58, 8.5, 0, 7); c.fill();
  },
};

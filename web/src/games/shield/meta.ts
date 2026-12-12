import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "shield", title: "Sky Shield", category: "arcade", blurb: "Burst the sky before the rocks land", mode: "endless", chances: 1, medals: [40000, 90000, 200000, 500000],
  how: ["Rocks fall towards your crystal towns. Tap the sky to send up a shield that bursts where you tapped.", "Burst it where a rock is going, not where it is. A rock caught in a burst bursts too, so one shot can start a chain.", "Each wave the three launchers get ten shots. Shots left over and towns still standing pay a bonus. Lose every town and it is over."],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#0B1030"); g.addColorStop(1, "#3A2456"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "rgba(160,225,255,.35)"; c.beginPath(); c.arc(42, 40, 17, 0, 7); c.fill(); c.strokeStyle = "#A0E1FF"; c.lineWidth = 2; c.stroke();
    for (const [x, y] of [[70, 22], [30, 30]]) { c.strokeStyle = ramps[4][2]; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 8, y - 12); c.stroke(); c.fillStyle = ramps[4][1]; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
    for (const [x, k] of [[20, 0], [50, 1], [80, 5]]) { c.fillStyle = ramps[k][1]; c.beginPath(); c.moveTo(x - 7, 90); c.lineTo(x, 74); c.lineTo(x + 7, 90); c.fill(); }
  },
};

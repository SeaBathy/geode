import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "puck", title: "Air Puck", category: "arcade", blurb: "Air hockey against the computer", mode: "versus",
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Slide a finger in your half and your mallet follows it, a little above your finger so you can see it.", "Hit the puck into the computer's goal at the top. The first to five wins.", "Hit it hard, and off the sides, to get it past the computer.", "Two players: lay the phone flat between you. Each plays their own half, blue at the bottom and red at the top."],
  icon(c) {
    c.fillStyle = "#123A4A"; c.fillRect(0, 0, 100, 100);
    c.strokeStyle = "rgba(170,225,245,.35)"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 50); c.lineTo(100, 50); c.stroke(); c.beginPath(); c.arc(50, 50, 14, 0, 7); c.stroke();
    for (const [x, y, g] of [[50, 20, 2], [40, 78, 0]] as const) { c.fillStyle = ramps[g][1]; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); c.fillStyle = ramps[g][2]; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
    c.fillStyle = "#1B1F2A"; c.beginPath(); c.arc(62, 56, 6, 0, 7); c.fill(); c.strokeStyle = "#E3C27A"; c.lineWidth = 2; c.stroke();
  },
};

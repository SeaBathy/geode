import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "five", title: "Five in a Row", category: "brain", blurb: "Five gems in a line, before the computer", mode: "versus", hints: [2, 4], limits: { undo: 3 },
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Take turns to place a gem on any free point.", "Five or more in a line, across, down or slanted, wins.", "Watch for open lines of three and four, and block them in time."],
  icon(c) {
    c.fillStyle = "#6B4E2E"; c.fillRect(0, 0, 100, 100); c.strokeStyle = "rgba(255,230,190,.35)"; c.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(8, 8 + i * 17); c.lineTo(92, 8 + i * 17); c.moveTo(8 + i * 17, 8); c.lineTo(8 + i * 17, 92); c.stroke(); }
    for (let i = 0; i < 5; i++) drawGem(c, 1, 8 + (i + 0.5) * 17, 8 + (i + 0.5) * 17, 6);
    for (const [x, y] of [[3, 1], [4, 1], [1, 3]]) drawGem(c, 2, 8 + (x + 0.5) * 17, 8 + (y + 0.5) * 17, 6);
  },
};

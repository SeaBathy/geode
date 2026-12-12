import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "dots", title: "Dots and Boxes", category: "brain", blurb: "Close the box, take the gem", mode: "versus", hints: [2, 4], limits: { undo: 3 },
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Take turns to draw a line between two dots next to each other: tap between them.", "Draw the fourth side of a box and it is yours, and you draw again.", "Try not to draw the third side of a box: that hands it to the other player. The most boxes wins."],
  icon(c) {
    c.fillStyle = "#1E2D45"; c.fillRect(0, 0, 100, 100);
    c.strokeStyle = "#6FD3A8"; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(20, 20); c.lineTo(50, 20); c.lineTo(50, 50); c.lineTo(20, 50); c.closePath(); c.stroke();
    c.strokeStyle = "#E8657B"; c.beginPath(); c.moveTo(50, 50); c.lineTo(80, 50); c.moveTo(80, 50); c.lineTo(80, 80); c.stroke(); drawGem(c, 1, 35, 35, 8);
    c.fillStyle = "#fff"; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(20 + i * 30, 20 + j * 30, 4, 0, 7); c.fill(); }
  },
};

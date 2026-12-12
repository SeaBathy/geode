import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "mill", title: "Mill", category: "brain", blurb: "Three in a row takes a piece", mode: "versus", hints: [2, 4], limits: { undo: 3 },
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Take turns to place your nine gems on the points. Then move them along the lines to a free point next door.", "Three of yours in a row along a line is a mill: take one of the other side's gems, one not in a mill if there is one.", "With only three gems left you may jump anywhere. Bring the other side down to two, or leave it no move, to win."],
  icon(c) {
    c.fillStyle = "#5A3E26"; c.fillRect(0, 0, 100, 100); c.strokeStyle = "rgba(255,230,190,.6)"; c.lineWidth = 3;
    c.strokeRect(10, 10, 80, 80); c.strokeRect(25, 25, 50, 50); c.strokeRect(40, 40, 20, 20); c.beginPath(); c.moveTo(50, 10); c.lineTo(50, 40); c.moveTo(50, 60); c.lineTo(50, 90); c.moveTo(10, 50); c.lineTo(40, 50); c.moveTo(60, 50); c.lineTo(90, 50); c.stroke();
    for (const [x, y] of [[10, 10], [50, 10], [90, 10]]) drawGem(c, 0, x, y, 7); for (const [x, y] of [[25, 75], [75, 25]]) drawGem(c, 2, x, y, 7);
  },
};

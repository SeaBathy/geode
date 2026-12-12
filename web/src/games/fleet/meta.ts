import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "fleet", title: "Fleet Hunt", category: "brain", blurb: "Find their hidden ships first", mode: "versus",
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }],
  how: ["The computer has hidden five ships in its sea. Tap a square to fire: a gem marks a hit, a dot a miss.", "A hit earns another shot. Ships never touch, so the squares around a sunk ship are empty.", "The computer fires back at your fleet below. Sink all five of theirs first. Before your first shot you can move your ships."],
  icon(c) {
    c.fillStyle = "#123247"; c.fillRect(0, 0, 100, 100); c.strokeStyle = "rgba(160,210,240,.2)"; c.lineWidth = 1.5;
    for (let i = 0; i <= 5; i++) { c.beginPath(); c.moveTo(10, 10 + i * 16); c.lineTo(90, 10 + i * 16); c.moveTo(10 + i * 16, 10); c.lineTo(10 + i * 16, 90); c.stroke(); }
    c.fillStyle = "#7E96A8"; c.beginPath(); c.roundRect(28, 30, 60, 12, 6); c.fill(); drawGem(c, 2, 36, 36, 6); drawGem(c, 2, 52, 36, 6);
    c.fillStyle = "rgba(200,230,250,.6)"; for (const [x, y] of [[20, 70], [68, 62], [36, 82]]) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
  },
};

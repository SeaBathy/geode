import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "race", title: "Race Home", category: "cards", blurb: "Roll, race, send them back", mode: "versus", hints: [2, 5], limits: { undo: 3 },
  variants: [{ id: "easy", name: "One rival" }, { id: "hard", name: "Three rivals" }, { id: "friend", name: "Two players" }, { id: "party", name: "Four players" }],
  how: ["Tap the die, then a glowing gem to move it that many squares round the ring.", "A six brings a gem out of your corner and earns another roll. Land on someone to send them back to their corner, except on the starred squares.", "Go round once, then up your own coloured lane. A gem needs the exact roll to get home. Bring all four home first to win.", "Two or four players: take turns on one phone."],
  icon(c) {
    c.fillStyle = "#1C2A40"; c.fillRect(0, 0, 100, 100);
    c.strokeStyle = "#2E4260"; c.lineWidth = 9; c.beginPath(); c.arc(50, 50, 34, 0, 7); c.stroke();
    [[0, 0], [2, 1.6], [1, 3.2], [4, 4.8]].forEach(([g, a]) => drawGem(c, g, 50 + Math.cos(a) * 34, 50 + Math.sin(a) * 34, 8));
    c.fillStyle = "#FBF6EA"; c.beginPath(); c.roundRect(38, 38, 24, 24, 4); c.fill(); c.fillStyle = "#23304F"; for (const [x, y] of [[44, 44], [56, 44], [50, 50], [44, 56], [56, 56]]) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); }
  },
};

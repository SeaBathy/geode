import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "four", title: "Four in a Line", category: "brain", blurb: "Line up four before the computer", mode: "versus", hints: [2, 3], limits: { undo: 3 },
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Slide to a column and let go to drop a disc. A tap works too.", "You are red. Get four in a line: across, up or slanted.", "Watch for the computer's threes and block them.", "You and the computer take turns to start. You have three undos a game."],
  icon(c) {
    c.fillStyle = "#2B4A66"; c.fillRect(0, 0, 100, 100);
    const board = ["....", "..R.", ".RYY", "RYRY"];
    board.forEach((row, y) => [...row].forEach((k, x) => {
      const cx = 17 + x * 22, cy = 17 + y * 22, r = k === "." ? null : ramps[k === "R" ? 2 : 4];
      c.fillStyle = r ? r[0] : "#152636"; c.beginPath(); c.arc(cx, cy, 9.5, 0, 7); c.fill();
      if (r) { c.fillStyle = r[1]; c.beginPath(); c.arc(cx, cy, 8.6, 0, 7); c.fill(); c.fillStyle = r[2]; c.beginPath(); c.arc(cx, cy, 5.2, 0, 7); c.fill(); }
    }));
    c.strokeStyle = "#fff"; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(17, 83); c.lineTo(61, 39); c.stroke();
  },
};

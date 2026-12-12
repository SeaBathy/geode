import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "mancala", title: "Mancala", category: "brain", blurb: "Sow the gems, fill your store", mode: "versus", hints: [2, 4], limits: { undo: 3 },
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Tap one of the six pits on your side. Its gems are sown one by one into the pits that follow, round the board, into your store but never the other's.", "If the last gem lands in your store, you go again. If it lands in an empty pit on your side, you take it and every gem in the pit opposite.", "When one side runs out, the other side keeps what is left. The fuller store wins."],
  icon(c) {
    c.fillStyle = "#3A2414"; c.fillRect(0, 0, 100, 100); c.fillStyle = "#5A3A22"; c.beginPath(); c.roundRect(6, 24, 88, 52, 14); c.fill();
    for (let i = 0; i < 3; i++) for (const y of [38, 62]) { c.fillStyle = "#3A2414"; c.beginPath(); c.arc(30 + i * 20, y, 8, 0, 7); c.fill(); drawGem(c, (i + y) % 7, 30 + i * 20, y, 4); }
    for (const x of [14, 86]) { c.fillStyle = "#3A2414"; c.beginPath(); c.ellipse(x, 50, 6, 20, 0, 0, 7); c.fill(); }
  },
};

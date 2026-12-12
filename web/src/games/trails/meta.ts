import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "trails", title: "Light Trails", category: "arcade", blurb: "Four riders, walls of light", mode: "versus",
  variants: [{ id: "easy", name: "Easy riders" }, { id: "hard", name: "Sharp riders" }, { id: "friend", name: "Two players" }, { id: "party", name: "Four players" }],
  how: ["Every rider leaves a wall of light behind them. Turn left or right; touch any wall or the edge and you're out of the round.", "The last rider still going wins the round, and the first to three rounds wins the match. The riders speed up as a round goes on.", "Alone, tap the left or right half of the screen to turn. With friends, lay the phone flat between you: each player has two turn buttons on their own side."],
  icon(c) {
    c.fillStyle = "#060914"; c.fillRect(0, 0, 100, 100); c.lineWidth = 6; c.lineCap = "square";
    const line = (g: number, pts: number[][]) => { c.strokeStyle = ramps[g][1]; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
    line(0, [[50, 95], [50, 60], [25, 60], [25, 30]]); line(2, [[50, 5], [50, 40], [78, 40], [78, 70]]);
    c.fillStyle = "#fff"; c.beginPath(); c.arc(25, 30, 5, 0, 7); c.arc(78, 70, 5, 0, 7); c.fill();
  },
};

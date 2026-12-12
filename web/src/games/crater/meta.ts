import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "crater", title: "Crater Duel", category: "arcade", blurb: "Lob shells over the hills", mode: "versus",
  variants: [{ id: "easy", name: "Easy" }, { id: "hard", name: "Hard" }, { id: "three", name: "Three computers" }, { id: "friend", name: "Two players" }, { id: "party", name: "Four players" }],
  how: ["On your turn, pull back anywhere and let go: the direction you pull aims the barrel, the length sets the power. The dots show the start of the flight.", "Wind pushes every shell sideways, and changes a little each turn. Blasts dig craters, so the ground keeps changing.", "Pick a weapon at the top: the Big one makes a huge crater once, the Triple fires three shells twice. The last tank standing wins.", "With friends: take turns on one phone, up to four of you."],
  icon(c) {
    c.fillStyle = "#16223F"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#5A442C"; c.beginPath(); c.moveTo(0, 100); c.lineTo(0, 70); c.quadraticCurveTo(50, 40, 100, 72); c.lineTo(100, 100); c.fill();
    c.fillStyle = ramps[0][1]; c.fillRect(10, 58, 16, 7); c.fillStyle = ramps[2][1]; c.fillRect(74, 60, 16, 7);
    c.strokeStyle = "#fff"; c.setLineDash([3, 4]); c.lineWidth = 2; c.beginPath(); c.moveTo(22, 56); c.quadraticCurveTo(50, 0, 80, 56); c.stroke(); c.setLineDash([]);
  },
};

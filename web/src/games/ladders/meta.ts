import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "ladders", title: "Snakes and Ladders", category: "cards", blurb: "Climb up, slide down", mode: "versus",
  variants: [{ id: "vs", name: "Against the computer" }, { id: "friend", name: "Two players" }, { id: "three", name: "Three players" }, { id: "party", name: "Four players" }],
  how: ["Tap Roll and your gem hops that many squares. A ladder's foot carries you up; a snake's head sends you down its tail.", "Land on a purple gem square to earn a roll-again token. After a roll you can keep it or spend a token to roll once more: handy when you're about to land on a snake.", "A six rolls again. You need the exact number to land on 100; too many and you bounce back. First to 100 wins."],
  icon(c) {
    c.fillStyle = "#1E2A3C"; c.fillRect(0, 0, 100, 100);
    c.strokeStyle = "#C9A06A"; c.lineWidth = 4; c.beginPath(); c.moveTo(20, 90); c.lineTo(40, 15); c.moveTo(34, 92); c.lineTo(54, 17); c.stroke();
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(20 + i * 3.3, 90 - i * 12.5); c.lineTo(34 + i * 3.3, 92 - i * 12.5); c.stroke(); }
    c.strokeStyle = ramps[1][1]; c.lineWidth = 9; c.lineCap = "round"; c.beginPath(); c.moveTo(80, 18); c.bezierCurveTo(50, 40, 95, 60, 70, 88); c.stroke();
    drawGem(c, 2, 45, 60, 9);
  },
};

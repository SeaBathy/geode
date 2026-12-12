import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "dice", title: "Five Dice", category: "cards", blurb: "Three rolls, thirteen boxes", mode: "endless", medals: [200, 250, 300, 400],
  how: ["Roll the five dice up to three times. Between rolls, tap dice to keep them.", "Then fill one box on the card with what the dice score there. Each box takes one turn, even if it scores nothing.", "Score 63 or more in the top six boxes for a 35 bonus. Five alike scores 50, and each five alike after that 100 more.", "Medals for 200, 250, 300 and 400."],
  icon(c) {
    c.fillStyle = "#3A2F55"; c.fillRect(0, 0, 100, 100);
    const die = (x: number, y: number, a: number, pips: [number, number][]) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = "#FBF8F1"; c.beginPath(); c.roundRect(-17, -17, 34, 34, 7); c.fill(); c.fillStyle = "#C2185B"; for (const [px, py] of pips) { c.beginPath(); c.arc(px * 9, py * 9, 3.6, 0, 7); c.fill(); } c.restore(); };
    die(32, 36, -0.2, [[-1, -1], [0, 0], [1, 1]]); die(66, 32, 0.25, [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]); die(50, 70, 0.05, [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]);
  },
};

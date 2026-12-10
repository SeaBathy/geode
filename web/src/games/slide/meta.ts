import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "slide", title: "Slide Out", category: "sort", blurb: "Every block to its own gate", mode: "levels",
  how: ["Drag blocks around the open space.", "Push a block against a gate of its own colour, wide enough for it, and it leaves the board.", "Clear every block to finish. There is no clock and you can never get stuck.", "Blocks with arrows move only that way.", "A block of two colours goes to the gate of its outer colour first, then the inner one."],
  icon(c) {
    c.fillStyle = "#2F5350"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#7FA39C"; c.beginPath(); c.roundRect(11, 11, 78, 78, 9); c.fill(); c.fillStyle = "#16302D"; c.fillRect(20, 20, 60, 60);
    c.fillStyle = ramps[2][1]; c.fillRect(80, 20, 9, 40); c.fillStyle = ramps[4][1]; c.fillRect(20, 80, 40, 9);
    const block = (g: number, x: number, y: number, w: number, h: number) => {
      const r = ramps[g], k = 4; c.fillStyle = r[2]; c.beginPath(); c.roundRect(x, y, w, h, 4); c.fill();
      c.fillStyle = r[0]; c.beginPath(); c.moveTo(x + w, y + 3); c.lineTo(x + w, y + h - 4); c.lineTo(x + w - 4, y + h); c.lineTo(x + 3, y + h); c.lineTo(x + k, y + h - k); c.lineTo(x + w - k, y + k); c.fill();
      c.fillStyle = r[1]; c.fillRect(x + k, y + k, w - 2 * k, h - 2 * k);
    };
    block(2, 41, 21, 38, 38); block(4, 21, 61, 38, 18); block(0, 21, 21, 18, 38);
  },
};

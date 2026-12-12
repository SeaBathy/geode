import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "fairway", title: "Fairway", category: "cards", blurb: "One up or one down", mode: "levels", hints: [3, 8],
  how: ["Tap the bottom card of any column when it is one rank above or below the card on the pile. Suits don't matter.", "Long runs score gems, so look ahead before you take the first card that fits. Tap the stock when you're stuck.", "Clear all seven columns to win. Early on, kings and aces join up; later they don't. Every deal can be won."],
  icon(c) {
    c.fillStyle = "#1E4A3A"; c.fillRect(0, 0, 100, 100);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) { const x = 10 + k * 21, y = 10 + j * 14; c.fillStyle = "#FBF8F1"; c.beginPath(); c.roundRect(x, y, 17, 24, 3); c.fill(); if (j === 2) drawGem(c, k % 4, x + 8.5, y + 12, 4.5); }
    c.fillStyle = "#FBF8F1"; c.beginPath(); c.roundRect(55, 66, 20, 28, 3); c.fill(); drawGem(c, 4, 65, 80, 6);
    c.fillStyle = "#2D6B8A"; c.beginPath(); c.roundRect(25, 66, 20, 28, 3); c.fill();
  },
};

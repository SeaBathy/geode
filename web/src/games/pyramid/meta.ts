import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "pyramid", title: "Pyramid", category: "cards", blurb: "Pairs that make 13", mode: "levels", hints: [3, 8],
  how: ["Tap two open cards that add up to 13 to take them both. A king is 13 by itself. Jacks are 11, queens 12, aces 1.", "A card is open when no card lies on it. The top card of the waste pile is open too.", "Tap the stock to turn a card. When it runs out, tap again to turn the waste back over, a limited number of times. Clear the pyramid to win. Every deal can be won."],
  icon(c) {
    c.fillStyle = "#1E4A3A"; c.fillRect(0, 0, 100, 100);
    for (let row = 0; row < 4; row++) for (let k = 0; k <= row; k++) { const x = 50 + (k - row / 2) * 20 - 8, y = 10 + row * 18; c.fillStyle = "#FBF8F1"; c.beginPath(); c.roundRect(x, y, 16, 22, 3); c.fill(); if (row === 3) drawGem(c, k % 4, x + 8, y + 11, 4); }
  },
};

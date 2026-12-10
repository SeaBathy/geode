import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "sudoku", title: "Sudoku", category: "brain", blurb: "Nine digits, each in its place", mode: "levels", hints: [3, 8],
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "expert", name: "Expert" }],
  how: [
    "Every row, column and box holds the digits 1 to 9, once each.",
    "Tap a cell and then a digit. Or tap a digit first and then every cell it belongs in.",
    "Turn on Notes to pencil in digits you are unsure of. They tidy themselves up as you play.",
    "Hint tells you why before it fills a cell in. No puzzle needs a guess.",
  ],
  icon(c) {
    c.fillStyle = "#22405E"; c.fillRect(0, 0, 100, 100);
    c.font = "700 25px Figtree, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    ["5", "", "8", "", "7", "", "2", "", "4"].forEach((d, i) => {
      const x = 14 + (i % 3) * 25, y = 14 + Math.floor(i / 3) * 25, hot = i === 4;
      c.fillStyle = hot ? ramps[4][1] : "#F3F1E8"; c.beginPath(); c.roundRect(x, y, 23, 23, 4); c.fill();
      c.fillStyle = hot ? "#2E1C02" : "#22405E"; c.fillText(d, x + 11.5, y + 13);
    });
  },
};

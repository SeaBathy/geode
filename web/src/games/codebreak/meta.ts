import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "codebreak", title: "Code Breaker", category: "brain", blurb: "Crack the hidden row of gems", mode: "levels",
  how: ["A row of gems is hidden. Tap gems to make a guess, then Check.", "A gold dot means a gem is right and in the right place. A white dot means a gem is in the code but somewhere else.", "Find the code before the tries run out. Longer codes and more colours come later, and later still a colour can appear twice."],
  icon(c) {
    c.fillStyle = "#2A2340"; c.fillRect(0, 0, 100, 100);
    [[0, 1, 2, 3], [2, 1, 4, 5], [2, 1, 3, 0]].forEach((row, r) => { row.forEach((g, i) => drawGem(c, g, 16 + i * 18, 22 + r * 26, 7)); for (let k = 0; k < 4; k++) { c.fillStyle = k < r + 1 ? "#FFE27A" : "rgba(255,255,255,.25)"; c.beginPath(); c.arc(84 + (k % 2) * 7, 18 + r * 26 + Math.floor(k / 2) * 7, 2.6, 0, 7); c.fill(); } });
  },
};

import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "groups", title: "Word Groups", category: "words", blurb: "Four hidden groups of four", mode: "levels", hints: [2, 5],
  how: ["Sixteen words hide four groups of four that belong together.", "Pick four words and press Submit.", "Some words seem to fit two groups, but only one answer uses all sixteen.", "You are told when you are one away. Mistakes never end the game."],
  icon(c) {
    c.fillStyle = "#2E4A3F"; c.fillRect(0, 0, 100, 100);
    const on = [6, -1, -1, 5, -1, 6, 5, -1, -1, 5, 6, -1, 5, -1, -1, 6];
    on.forEach((g, i) => { const x = 13 + (i % 4) * 19.3, y = 13 + Math.floor(i / 4) * 19.3; c.beginPath(); c.roundRect(x, y, 16.5, 16.5, 4.5); c.fillStyle = g < 0 ? "rgba(255,255,255,.2)" : ramps[g][1]; c.fill(); });
  },
};

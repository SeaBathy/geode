import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "search", title: "Word Search", category: "words", blurb: "Find the words hidden in the grid", mode: "levels", hints: [2, 5],
  how: ["Drag from the first letter of a word to the last.", "Words run across and down. Later on they also slant, and then run backwards.", "Find every word on the list to finish.", "A hint rings the first letter of a word. Ask again to see the last."],
  icon(c) {
    c.fillStyle = "#3B2F55"; c.fillRect(0, 0, 100, 100);
    c.lineCap = "round"; c.lineWidth = 20; c.globalAlpha = 0.75;
    for (const [g, a, b, x, y] of [[5, 20, 20, 80, 80], [6, 20, 80, 60, 80]]) { c.strokeStyle = ramps[g][1]; c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); }
    c.globalAlpha = 1; c.fillStyle = "#fff"; c.font = "700 17px Figtree, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    ["GKMO", "REUP", "TAME", "SEAS"].forEach((r, y) => [...r].forEach((l, x) => c.fillText(l, 20 + x * 20, 21 + y * 20)));
  },
};

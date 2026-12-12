import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "rescue", title: "Word Rescue", category: "words", blurb: "Guess the word before the crystal breaks", mode: "levels", hints: [1, 3],
  how: ["A word is hidden. Tap letters to guess what is in it.", "Every letter in the word appears where it belongs. Every letter that is not cracks the crystal a little more.", "Find the whole word before it breaks. Longer words come later, and fewer cracks."],
  icon(c) {
    c.fillStyle = "#2A2340"; c.fillRect(0, 0, 100, 100); drawGem(c, 5, 50, 40, 24);
    c.strokeStyle = "#3A2A44"; c.lineWidth = 3; c.beginPath(); c.moveTo(48, 30); c.lineTo(58, 42); c.lineTo(52, 54); c.stroke();
    c.fillStyle = "#fff"; c.font = "700 16px sans-serif"; c.textAlign = "center"; c.fillText("G _ M", 50, 88);
  },
};

import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "steps", title: "Word Steps", category: "words", blurb: "One letter at a time", mode: "levels", hints: [2, 6],
  how: ["Turn your word into the gold word at the top, one letter at a time. Tap a letter of your word, then the new letter.", "Every step has to be a real word. Green letters already match the gold word.", "Reach it in the fewest steps for a bonus. Later ladders are longer, then five letters long."],
  icon(c) {
    c.fillStyle = "#1C2A3C"; c.fillRect(0, 0, 100, 100);
    ["COLD", "CORD", "WORD", "WARM"].forEach((w, k) => [...w].forEach((ch, i) => { const x = 14 + i * 19, y = 8 + k * 22; c.fillStyle = k === 3 ? ramps[4][1] : "#2E3E55"; c.fillRect(x, y, 17, 19); c.fillStyle = "#fff"; c.font = "700 13px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(ch, x + 8.5, y + 10.5); }));
  },
};

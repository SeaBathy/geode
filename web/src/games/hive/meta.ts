import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "hive", title: "Letter Hive", category: "words", blurb: "Seven letters, how many words?", mode: "levels", hints: [2, 6],
  how: ["Tap letters to make words of four letters or more. Letters can be used again.", "Every word must use the letter in the middle.", "Find enough words to fill the bar and clear the level. Longer words score more, and a word with all seven letters scores seven extra."],
  icon(c) {
    c.fillStyle = "#3D2E14"; c.fillRect(0, 0, 100, 100);
    const hex = (x: number, y: number, r: number, f: string, ch: string) => { c.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fillStyle = f; c.fill(); c.fillStyle = "#fff"; c.font = "700 16px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(ch, x, y + 1); };
    hex(50, 50, 15, ramps[4][1], "A");
    [..."HONEYS"].forEach((ch, k) => { const a = (k / 6) * Math.PI * 2 - Math.PI / 2; hex(50 + Math.cos(a) * 27, 50 + Math.sin(a) * 27, 13, "#5A4523", ch); });
  },
};

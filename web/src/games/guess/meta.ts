import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "guess", title: "Word Guess", category: "words", blurb: "Find the hidden word", mode: "levels", hints: [1, 2],
  variants: [{ id: "5", name: "5 letters" }, { id: "4", name: "4 letters" }, { id: "6", name: "6 letters" }],
  how: ["Find the hidden word in six tries. Type any real word and press Enter.", "A purple gem: the letter is in the right place.", "A pink ring: the letter is in the word, but somewhere else.", "A faded letter is not in the word, or not there again.", "Out of tries? You can have two more."],
  icon(c) {
    c.fillStyle = "#2B3A55"; c.fillRect(0, 0, 100, 100);
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = "700 21px Figtree, sans-serif";
    const cell = (x: number, y: number, l: string, m: number) => {
      c.beginPath();
      if (m === 2) { const r = 13, k = 7; c.moveTo(x - r + k, y - r); c.lineTo(x + r - k, y - r); c.lineTo(x + r, y - r + k); c.lineTo(x + r, y + r - k); c.lineTo(x + r - k, y + r); c.lineTo(x - r + k, y + r); c.lineTo(x - r, y + r - k); c.lineTo(x - r, y - r + k); c.closePath(); c.fillStyle = ramps[3][1]; c.fill(); }
      else if (m === 1) { c.arc(x, y, 12, 0, 7); c.strokeStyle = ramps[5][1]; c.lineWidth = 3; c.stroke(); }
      else { c.roundRect(x - 13, y - 13, 26, 26, 4); c.fillStyle = "rgba(255,255,255,.09)"; c.fill(); }
      c.fillStyle = m ? "#fff" : "rgba(255,255,255,.45)"; c.fillText(l, x, y + 1.5);
    };
    [["R", 0, "E", 1, "G", 1], ["G", 2, "A", 0, "E", 1], ["G", 2, "E", 2, "M", 2]].forEach((r, y) => { for (let x = 0; x < 3; x++) cell(21 + x * 29, 21 + y * 29, r[x * 2] as string, r[x * 2 + 1] as number); });
  },
};

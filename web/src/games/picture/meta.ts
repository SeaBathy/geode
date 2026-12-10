import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "picture", title: "Picture Cross", category: "brain", blurb: "Number clues hide a picture", mode: "levels", hints: [2, 5],
  how: ["The numbers tell you how many squares in a row or column are filled, in order.", "3 1 means three together, a gap of one or more, then one.", "Tap or drag to fill squares. Use Mark for squares you know stay empty.", "You never have to guess: there is always a line that tells you more.", "Finish to see the picture in colour."],
  icon(c) {
    c.fillStyle = "#3B3354"; c.fillRect(0, 0, 100, 100);
    [".r.r.", "rrrrr", "rrrrr", ".rrr.", "..r.."].forEach((row, y) => [...row].forEach((v, x) => { c.fillStyle = v === "r" ? ramps[2][y + x > 5 ? 1 : 2] : "rgba(255,255,255,.13)"; if (v === "r" && y + x <= 5) c.fillStyle = "#E4516C"; c.beginPath(); c.roundRect(25 + x * 14, 25 + y * 14, 12.5, 12.5, 2); c.fill(); }));
    c.fillStyle = "#FFFFFF"; c.font = "700 13px Figtree, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    ["2", "4", "4", "4", "2"].forEach((t, i) => c.fillText(t, 31 + i * 14, 15)); ["1 1", "5", "5", "3", "1"].forEach((t, i) => c.fillText(t, 14, 32 + i * 14));
  },
};

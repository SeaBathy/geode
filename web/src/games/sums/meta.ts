import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "sums", title: "Cross Sums", category: "brain", blurb: "Add up, never repeat", mode: "levels", hints: [2, 6],
  how: ["Tap a white square, then a digit from 1 to 9.", "The number in a dark square is the total of the squares beside it: the top number for the run across, the bottom number for the run down. No digit appears twice in a run.", "A few grey digits are given to start you off. Each puzzle has exactly one answer."],
  icon(c) {
    c.fillStyle = "#1E2638"; c.fillRect(0, 0, 100, 100);
    const cells = [[0, 0, 1], [1, 0, 1], [2, 0, 1], [0, 1, 1], [1, 1, 0], [2, 1, 0], [0, 2, 1], [1, 2, 0], [2, 2, 0]];
    for (const [x, y, dark] of cells) { c.fillStyle = dark ? "#0E141E" : "#2E3A52"; c.fillRect(8 + x * 28, 8 + y * 28, 26, 26); }
    c.fillStyle = "#fff"; c.font = "700 11px Figtree"; c.textAlign = "center"; c.fillText("4", 50, 28); c.fillText("6", 78, 28); c.fillText("3", 28, 54);
    c.font = "800 16px Figtree"; c.fillText("1", 49, 55); c.fillText("2", 77, 55); c.fillText("3", 49, 83);
  },
};

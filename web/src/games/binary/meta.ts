import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "binary", title: "Zero One", category: "brain", blurb: "Two gems, three rules", mode: "levels", hints: [2, 6],
  how: ["Tap a square to place an emerald, again for a ruby, again to clear it.", "Never three of the same next to each other, across or down. Every row and column has as many emeralds as rubies.", "No two rows may be the same, and no two columns. Each puzzle has exactly one answer, and a little dot marks the gems you were given."],
  icon(c) {
    c.fillStyle = "#1E2D45"; c.fillRect(0, 0, 100, 100);
    const g = [[1, 2, 1, 2], [2, 1, 2, 1], [2, 2, 1, 1], [1, 1, 2, 2]];
    g.forEach((row, y) => row.forEach((v, x) => drawGem(c, v === 1 ? 1 : 2, 19 + x * 21, 19 + y * 21, 8)));
  },
};

import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "flip", title: "Flip Grid", category: "brain", blurb: "Light every gem", mode: "levels", hints: [2, 6],
  how: ["Tap a gem to flip it and its neighbours: dark ones light up, lit ones go dark.", "Light every gem to win. Each grid has a par: the fewest taps it can be done in. Match it for a bonus.", "Later grids get bigger, and some flip the corners, or all eight around the gem. The little pattern under the grid shows which."],
  icon(c) {
    c.fillStyle = "#1E2638"; c.fillRect(0, 0, 100, 100);
    for (let i = 0; i < 9; i++) { const x = 20 + (i % 3) * 30, y = 20 + Math.floor(i / 3) * 30, on = [1, 3, 4, 5, 7].includes(i); c.globalAlpha = on ? 1 : 0.3; drawGem(c, on ? 4 : 2, x, y, 10); }
    c.globalAlpha = 1;
  },
};

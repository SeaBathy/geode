import type { Meta } from "../../arcade/types";
import { mix, ramps } from "../../art";

export const meta: Meta = {
  id: "blocks", title: "Block Fit", category: "match", blurb: "Fill rows and columns", mode: "endless", limits: { undo: 3 },
  variants: [{ id: "", name: "Endless" }, { id: "quest", name: "Adventure", mode: "levels" }],
  how: ["Drag the three pieces onto the board, in any order.", "Fill a whole row or column and it clears.", "Clear several lines at once, or keep clearing with every few pieces, to score much more.", "The three pieces can always all be placed. You have three undos and two second chances a round.", "In Adventure, free the crystals by clearing the rows or columns they sit in. Iced ones need two lines: the first breaks the ice. Switch from the pause menu."],
  icon(c) {
    c.fillStyle = "#1D3448"; c.fillRect(0, 0, 100, 100);
    const put = (g: number, x: number, y: number) => { const q = ramps[g], z = 24; c.save(); c.translate(2 + x * z, 2 + y * z); c.beginPath(); c.roundRect(1, 1, z - 2, z - 2, 4); c.clip(); c.fillStyle = q[1]; c.fillRect(0, 0, z, z); c.fillStyle = q[2]; c.beginPath(); c.moveTo(0, 0); c.lineTo(z, 0); c.lineTo(z - 5, 5); c.lineTo(5, 5); c.lineTo(5, z - 5); c.lineTo(0, z); c.fill(); c.fillStyle = mix(q[1], q[0], 0.5); c.beginPath(); c.moveTo(z, z); c.lineTo(z, 0); c.lineTo(z - 5, 5); c.lineTo(z - 5, z - 5); c.lineTo(5, z - 5); c.lineTo(0, z); c.fill(); c.restore(); };
    for (const [g, x, y] of [[4, 1, 0], [4, 2, 0], [4, 2, 1], [0, 0, 2], [0, 0, 3], [0, 1, 3], [2, 1, 2], [1, 3, 2], [1, 3, 3], [1, 2, 3]]) put(g, x, y);
  },
};

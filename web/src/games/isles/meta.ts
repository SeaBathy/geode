import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "isles", title: "Gem Isles", category: "brain", blurb: "Bridge every island", mode: "levels", hints: [2, 6],
  how: ["Drag from an island toward another to build a bridge. Drag again for a double bridge, and once more to take it away. You can also tap a bridge.", "Each island needs exactly as many bridges as its number. Bridges run straight across or down, never cross, and at most two join any pair.", "Every island must end up joined in one group. Each puzzle has one answer, and later ones take more than counting."],
  icon(c) {
    c.fillStyle = "#16384F"; c.fillRect(0, 0, 100, 100);
    c.strokeStyle = "#D9C08F"; c.lineWidth = 4; c.beginPath(); c.moveTo(24, 24); c.lineTo(76, 24); c.moveTo(24, 21); c.moveTo(76, 24); c.lineTo(76, 76); c.stroke();
    c.beginPath(); c.moveTo(21, 24); c.lineTo(21, 76); c.moveTo(27, 24); c.lineTo(27, 76); c.stroke();
    for (const [x, y, g] of [[24, 24, 2], [76, 24, 1], [76, 76, 0], [24, 76, 4]]) drawGem(c, g, x, y, 13);
  },
};

import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "pairs", title: "Pairs", category: "brain", blurb: "Remember where they were", mode: "levels",
  how: ["Tap two cards to turn them over. If they match, they stay found.", "If not, they turn back: remember what was where.", "Clear the table in as few turns as you can. A third star for a sharp memory."],
  icon(c) {
    c.fillStyle = "#3A2F55"; c.fillRect(0, 0, 100, 100);
    for (const [x, y, up, g] of [[12, 12, false, 0], [55, 12, true, 2], [12, 55, true, 2], [55, 55, false, 0]] as const) {
      c.fillStyle = up ? "#FBF8F1" : "#B98E4E"; c.beginPath(); c.roundRect(x, y, 34, 34, 6); c.fill(); if (up) drawGem(c, g, x + 17, y + 17, 11);
    }
  },
};

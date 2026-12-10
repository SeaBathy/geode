import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "gems", title: "Gem Match", category: "match", blurb: "Swap gems, set off cascades", mode: "levels", limits: { undo: 3, shuffle: 2 },
  how: ["Swipe a gem to swap it with its neighbour. Three or more alike in a line burst.", "Four in a line make a gem that clears a whole row or column. An L or T makes one that blasts all around it. Five make one that clears a colour.", "Swap two special gems together for something bigger.", "The goal is at the top: collect gems, melt frost, bring stones down to the arrows, or break crates by matching beside them.", "Out of moves? You can take five more twice, then it costs gems."],
  icon(c) {
    c.fillStyle = "#2B2547"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#3A3360"; for (const [x, y] of [[0, 0], [67, 0], [33.5, 33.5], [0, 67], [67, 67]]) c.fillRect(x, y, 33, 33);
    [[4, 0, 1], [2, 2, 2], [0, 1, 4]].forEach((r, y) => r.forEach((g, x) => drawGem(c, g, 17 + x * 33, 17 + y * 33, y === 1 ? 16 : 12.5)));
  },
};

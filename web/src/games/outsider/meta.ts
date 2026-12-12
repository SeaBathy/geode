import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "outsider", title: "Who's Out?", category: "words", blurb: "Find the one who doesn't know", mode: "versus",
  variants: [{ id: "party", name: "3 to 8 players" }],
  how: ["A party game for one phone. Pass it round: everyone sees the same secret word, except one person, the outsider, who only learns the category.", "Going round, everyone says one word about the secret. Too vague and you look like the outsider; too obvious and the outsider works it out.", "Then vote. If you catch the outsider, they get one last chance: pick the secret word from twelve, and they still win."],
  icon(c) {
    c.fillStyle = "#2A1F3D"; c.fillRect(0, 0, 100, 100);
    [[22, 0], [50, 1], [78, 4], [36, 2], [64, 0]].forEach(([x, g], i) => drawGem(c, g, x, i < 3 ? 34 : 70, 12));
    c.fillStyle = "#FF8A9B"; c.font = "800 22px Figtree"; c.textAlign = "center"; c.fillText("?", 36, 72);
  },
};

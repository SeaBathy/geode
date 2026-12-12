import type { Meta } from "../../arcade/types";
import { suitPath } from "../klondike/cards";

export const meta: Meta = {
  id: "hearts", title: "Hearts", category: "cards", blurb: "Duck the queen, dodge the hearts", mode: "versus", hints: [2, 5], limits: { undo: 3 },
  variants: [{ id: "easy", name: "Easy" }, { id: "hard", name: "Hard" }],
  how: ["Pick three cards to pass to the player on your left. The two of clubs starts the first trick.", "Follow the suit that was led if you can. The highest card of that suit takes the trick. Hearts can't be led until one has been played.", "Each heart you take is a point and the queen of spades is thirteen. Finish with the fewest points to win. Take every one, all 26, and everyone else gets 26 instead."],
  icon(c) {
    c.fillStyle = "#1E4A3A"; c.fillRect(0, 0, 100, 100);
    [[-0.25, 1], [0.05, 0], [0.35, 1]].forEach(([a, suit], i) => { c.save(); c.translate(50, 78); c.rotate(a); c.fillStyle = "#FBF8F0"; c.beginPath(); c.roundRect(-16, -58, 32, 46, 4); c.fill(); suitPath(c, suit, 0, -36, 9); c.fillStyle = suit ? "#C0283A" : "#23304F"; c.fill(); if (i === 1) { c.font = "700 11px Figtree"; c.textAlign = "center"; c.fillText("Q", 0, -50); } c.restore(); });
  },
};

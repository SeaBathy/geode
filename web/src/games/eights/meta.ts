import type { Meta } from "../../arcade/types";
import { suitPath } from "../klondike/cards";

export const meta: Meta = {
  id: "eights", title: "Crazy Eights", category: "cards", blurb: "Match the suit or the number", mode: "versus", hints: [2, 5], limits: { undo: 3 },
  variants: [{ id: "easy", name: "One rival" }, { id: "medium", name: "Two rivals" }, { id: "hard", name: "Three rivals" }, { id: "friend", name: "Two players" }],
  how: ["Play a card with the same suit or the same number as the top of the pile. Get rid of all your cards first to win.", "Eights are wild: play one on anything and call the suit that comes next.", "Nothing fits? Tap the deck to draw a card. If it fits you can play it straight away. More rivals means smarter play and a harder win.", "Two players: take turns on one phone. Your cards hide while you pass it over."],
  icon(c) {
    c.fillStyle = "#1E4A3A"; c.fillRect(0, 0, 100, 100);
    [[-0.3, "#FBF8F0"], [0, "#FBF8F0"], [0.3, "#FBF8F0"]].forEach(([a], i) => { c.save(); c.translate(50, 70); c.rotate(a as number); c.fillStyle = "#FBF8F0"; c.strokeStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.roundRect(-16, -52, 32, 46, 4); c.fill(); c.stroke(); suitPath(c, [1, 0, 2][i], 0, -29, 8); c.fillStyle = i === 1 ? "#23304F" : "#C0283A"; c.fill(); c.restore(); });
    c.save(); c.translate(50, 70); c.rotate(0.3); c.fillStyle = "#C0283A"; c.font = "700 14px Figtree"; c.textAlign = "center"; c.fillText("8", 0, -40); c.restore();
  },
};

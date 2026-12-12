import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "dominoes", title: "Dominoes", category: "cards", blurb: "Match the ends, go out first", mode: "versus", hints: [2, 5], limits: { undo: 3 },
  variants: [{ id: "easy", name: "Easy" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Tap a tile whose number matches either end of the line. If it fits both ends, tap where it goes.", "Nothing fits? Tap the pile to draw. When the pile is empty and you still can't go, you pass.", "Play all your tiles first to win. If nobody can go on, the hand with fewer spots wins.", "Two players: take turns on one phone. Your tiles hide while you pass it over."],
  icon(c) {
    c.fillStyle = "#1E4A3A"; c.fillRect(0, 0, 100, 100);
    for (const [x, y, rot] of [[18, 30, 0], [52, 30, 0], [38, 58, 0.3]]) { c.save(); c.translate(x + 16, y + 8); c.rotate(rot); c.fillStyle = "#FBF6EA"; c.beginPath(); c.roundRect(-16, -8, 32, 16, 3); c.fill(); c.fillStyle = "#23304F"; c.fillRect(-0.5, -6, 1, 12); for (const [px, py] of [[-10, -4], [-6, 0], [-2, 4], [6, -3], [10, 3]]) { c.beginPath(); c.arc(px, py, 1.8, 0, 7); c.fill(); } c.restore(); }
  },
};

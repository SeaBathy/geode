import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "reversi", title: "Reversi", category: "brain", blurb: "Close them in and turn them over", mode: "versus", hints: [2, 4], limits: { undo: 3 },
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Tap a marked square to place a sapphire. Every ruby it closes in, in a line between two of yours, turns into a sapphire.", "You can only play where something turns over. With no such square, you pass.", "When the board is full, or nobody can move, the most gems wins. Corners can never be taken back.", "Two players: take turns on one phone, sapphires against rubies."],
  icon(c) {
    c.fillStyle = "#1B4A3B"; c.fillRect(0, 0, 100, 100);
    for (let i = 0; i < 16; i++) { c.fillStyle = (i + Math.floor(i / 4)) % 2 ? "#2A6A52" : "#2F735A"; c.fillRect(8 + (i % 4) * 21, 8 + Math.floor(i / 4) * 21, 20, 20); }
    for (const [x, y, g] of [[1, 1, 0], [2, 2, 0], [1, 2, 2], [2, 1, 2], [3, 2, 0]] as const) drawGem(c, g, 18 + x * 21, 18 + y * 21, 8);
  },
};

import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "checkers", title: "Checkers", category: "brain", blurb: "Jump, jump again, and be crowned", mode: "versus", hints: [2, 4], limits: { undo: 3 },
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Tap one of your sapphire pieces, then a gold dot to move it. Pieces move one square forward on the slant.", "Jump over a piece of the computer's to take it. If you can jump, you must, and a jump can go on from where it lands.", "Reach the far side and the piece is crowned: it can then move backwards too.", "Take all of the computer's pieces, or leave it with no move, to win.", "Two players: take turns on one phone. Sapphires start at the bottom, rubies at the top."],
  icon(c) {
    for (let i = 0; i < 16; i++) { c.fillStyle = (i % 4 + Math.floor(i / 4)) % 2 ? "#5C4330" : "#D8C3A0"; c.fillRect((i % 4) * 25, Math.floor(i / 4) * 25, 25, 25); }
    for (const [x, y, g] of [[37, 13, 2], [87, 13, 2], [13, 62, 0], [62, 87, 0], [37, 62, 0]] as const) { c.fillStyle = ramps[g][1]; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); c.strokeStyle = ramps[g][2]; c.lineWidth = 2; c.stroke(); }
  },
};

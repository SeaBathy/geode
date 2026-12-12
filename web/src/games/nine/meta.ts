import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "nine", title: "Nine Boards", category: "brain", blurb: "Tic-tac-toe in tic-tac-toe", mode: "versus", hints: [2, 5], limits: { undo: 3 },
  variants: [{ id: "easy", name: "Easy" }, { id: "medium", name: "Medium" }, { id: "hard", name: "Hard" }, { id: "friend", name: "Two players" }],
  how: ["Nine small tic-tac-toe boards make one big one. Three in a row on a small board wins it.", "The square you pick sends your opponent to the matching board: play top right and they must play in the top right board. If that board is finished, they can go anywhere.", "Win three small boards in a row to win the game.", "Two players: take turns on one phone."],
  icon(c) {
    c.fillStyle = "#1C2A40"; c.fillRect(0, 0, 100, 100);
    for (let i = 0; i < 9; i++) { c.fillStyle = "#2A3C58"; c.fillRect(6 + (i % 3) * 31, 6 + Math.floor(i / 3) * 31, 27, 27); }
    drawGem(c, 0, 19.5, 19.5, 11); drawGem(c, 0, 50.5, 50.5, 11); drawGem(c, 2, 81.5, 19.5, 11); drawGem(c, 2, 19.5, 81.5, 7);
  },
};

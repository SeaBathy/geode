import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "duel", title: "Duel Pack", category: "arcade", blurb: "Five quick duels on one phone", mode: "versus",
  variants: [{ id: "easy", name: "Easy computer" }, { id: "hard", name: "Fast computer" }, { id: "friend", name: "Two players" }],
  how: ["Lay the phone flat between two players: the bottom half is Sapphire's, the top half Ruby's. Or play the bottom half against the computer.", "Each round is a different quick duel: Quick Draw, Tap Race, Gem Snap, Sumo and Count Up. The rules show before each one.", "First to win three rounds wins the duel."],
  icon(c) {
    c.fillStyle = ramps[2][0]; c.fillRect(0, 0, 100, 50); c.fillStyle = ramps[0][0]; c.fillRect(0, 50, 100, 50);
    c.fillStyle = "#fff"; c.fillRect(0, 48, 100, 4); drawGem(c, 4, 50, 50, 16); drawGem(c, 2, 22, 22, 9); drawGem(c, 0, 78, 78, 9);
  },
};

import type { Meta } from "../../arcade/types";
import { piece } from "./pieces";

export const meta: Meta = {
  id: "chess", title: "Chess", category: "brain", blurb: "A friendly game at your level", mode: "versus",
  variants: [{ id: "beginner", name: "Beginner" }, { id: "casual", name: "Casual" }, { id: "club", name: "Club" }, { id: "strong", name: "Strong" }, { id: "friend", name: "Two players" }],
  how: [
    "Tap a piece to see where it can go, then tap a dot. You can drag it there too.",
    "Attack the other king so that it cannot escape: that is checkmate, and you win.",
    "You take White and Black in turn, and White moves first.",
    "Undo takes back your move and the reply, as often as you like. Choose your opponent in the pause menu.",
  ],
  icon(c) {
    for (let i = 0; i < 4; i++) { c.fillStyle = i === 0 || i === 3 ? "#DCE5DA" : "#5F8C7C"; c.fillRect((i % 2) * 50, Math.floor(i / 2) * 50, 50, 50); }
    piece(c, "n", true, 50, 49, 84);
  },
};

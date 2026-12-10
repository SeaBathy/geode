import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "klondike", title: "Solitaire", category: "cards", blurb: "The classic, and every deal can be won", mode: "levels", hints: [3, 8],
  variants: [{ id: "one", name: "Draw one" }, { id: "three", name: "Draw three" }],
  how: ["Build each suit from ace to king in the four homes.", "On the table, build down in turns of red and black. Only a king can start an empty pile.", "Tap a card to send it to its best place, or drag it, alone or with the cards on top of it.", "Tap the deck for more cards, as often as you like.", "Every deal can be won. Undo is free and never runs out."],
  icon(c) {
    c.fillStyle = "#1F5C4C"; c.fillRect(0, 0, 100, 100);
    for (const [x, y, a, ink, t] of [[33, 55, -0.2, "#23304F", "K"], [53, 51, 0.02, "#C0283A", "Q"], [71, 58, 0.24, "#23304F", "J"]] as const) {
      c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.roundRect(-20, -28, 42, 60, 6); c.fill(); c.fillStyle = "#FBF8F0"; c.beginPath(); c.roundRect(-21, -30, 42, 60, 6); c.fill();
      c.fillStyle = ink; c.font = "700 23px Figtree, sans-serif"; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillText(t, -17, -9); drawGem(c, t === "Q" ? 2 : t === "K" ? 0 : 1, 1, 11, 13); c.restore();
    }
  },
};

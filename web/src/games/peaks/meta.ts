import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "peaks", title: "Three Peaks", category: "cards", blurb: "One up, one down, all the way", mode: "levels", hints: [2, 6],
  how: ["Take any open card that is one higher or one lower than the card in front of the deck. Aces go next to both kings and twos.", "Keep going without the deck to build a chain. Longer chains give more gems.", "No card fits? Tap the deck for a new one.", "A crystal card is wild: anything can follow it.", "Every deal can be cleared. Undo is free and never runs out."],
  icon(c) {
    c.fillStyle = "#1E5B73"; c.fillRect(0, 0, 100, 100);
    const card = (x: number, y: number, t: string, ink: string) => { c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.roundRect(x - 14, y + 2, 28, 38, 5); c.fill(); c.fillStyle = t ? "#FBF8F0" : "#4F4BB8"; c.beginPath(); c.roundRect(x - 14, y, 28, 38, 5); c.fill(); if (t) { c.fillStyle = ink; c.font = "700 21px Figtree, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, x, y + 20); } else { c.strokeStyle = "#FBF8F0"; c.lineWidth = 2.5; c.stroke(); } };
    card(50, 10, "", ""); card(35, 29, "", ""); card(65, 29, "", ""); card(20, 50, "6", "#C0283A"); card(50, 50, "7", "#23304F"); card(80, 50, "8", "#C0283A"); drawGem(c, 4, 50, 21, 8);
  },
};

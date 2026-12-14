import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "videopoker", title: "Video Poker", category: "casino", blurb: "Jacks or Better, hold and draw", mode: "endless", hints: [5, 40],
  how: [
    "Pick a bet and deal five cards. Tap the ones to keep, then Draw to replace the rest, once.",
    "A pair of jacks or better gets your bet back; two pair pays double, up to 250 times for a royal flush. The pay table is the full 9/6 one.",
    "Each hand is a new deck shuffled from your phone's secure random source and saved with the game, so the cards you'd draw are already set and never change if you leave.",
    "Your first 1,000 chips are free; after that, buy 1,000 more for 50 gems (the + button, or when you run out). Gems come only from playing, never money.",
  ],
  icon(c) {
    c.fillStyle = "#13235A"; c.fillRect(0, 0, 100, 100);
    ["A", "K", "Q", "J", "10"].forEach((t, i) => { const x = 8 + i * 17; c.fillStyle = "#FBF8F0"; c.beginPath(); c.roundRect(x, 34, 16, 26, 2); c.fill(); c.fillStyle = "#C0283A"; c.font = "800 9px Figtree"; c.textAlign = "center"; c.fillText(t, x + 8, 49); });
    c.fillStyle = "#FFE27A"; c.font = "800 11px Figtree"; c.textAlign = "center"; c.fillText("ROYAL FLUSH", 50, 24); c.fillText("HOLD · DRAW", 50, 78);
  },
};

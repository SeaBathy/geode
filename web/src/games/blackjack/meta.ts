import type { Meta } from "../../arcade/types";
import { drawChipFlat as drawChip } from "../../arcade/chip2d";

export const meta: Meta = {
  id: "blackjack", title: "Blackjack", category: "casino", blurb: "Beat the dealer to 21", mode: "endless", hints: [3, 30],
  variants: [{ id: "", name: "Six decks" }, { id: "d1", name: "One deck" }, { id: "d2", name: "Two decks" }, { id: "d8", name: "Eight decks" }, { id: "count", name: "Count trainer" }],
  how: [
    "Tap chips to bet, then Deal. Get closer to 21 than the dealer without going over. Aces are 1 or 11, faces are 10.",
    "Hit for a card, Stand to stop, Double to double your bet for exactly one card, Split a pair into two hands, or Give up your first two cards for half your bet back.",
    "The dealer stands on every 17. Blackjack pays 3 to 2 and insurance 2 to 1. Your first 1,000 chips are free; after that, buy 1,000 more for 50 gems (the + button, or when you run out). Gems come only from playing, never money.",
    "The shoe is shuffled from your phone's secure random source and dealt in order to the cut card, then shuffled again, like a real table. Leaving the app never changes the cards.",
    "Count trainer: Show count gives the Hi-Lo running and true count (2 to 6 add one, 10s and aces take one away), and a quiz checks you between hands.",
  ],
  icon(c) {
    c.fillStyle = "#0E5A3C"; c.fillRect(0, 0, 100, 100);
    for (const [x, a, t, red] of [[36, -0.18, "A", false], [62, 0.16, "K", true]] as const) { c.save(); c.translate(x, 46); c.rotate(a); c.fillStyle = "#FBF8F0"; c.beginPath(); c.roundRect(-17, -24, 34, 48, 4); c.fill(); c.fillStyle = red ? "#C0283A" : "#23304F"; c.font = "800 20px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, 0, -2); c.restore(); }
    drawChip(c, 50, 80, 13, 25);
  },
};

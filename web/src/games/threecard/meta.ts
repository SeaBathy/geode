import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "threecard", title: "Three Card Poker", category: "casino", blurb: "Beat the dealer's three cards", mode: "endless", hints: [0, 0],
  how: [
    "Put out an Ante, and a Pair Plus bet if you like, then Deal. You and the dealer get three cards each.",
    "Look at yours and Play (a second bet the size of the ante) or Fold. The dealer needs queen high to qualify: if not, your ante wins and Play comes back.",
    "In three-card poker a straight beats a flush. Pair Plus pays on your hand alone: pair 1, flush 4, straight 6, three of a kind 30, straight flush 40. The ante also earns a bonus for a straight or better.",
    "A good rule: play queen-6-4 or better. Each hand is a fresh deck shuffled from your phone's secure random source and saved with the game. Your first 1,000 chips are free; after that, buy 1,000 more for 50 gems (the + button, or when you run out). Gems come only from playing, never money.",
  ],
  icon(c) {
    c.fillStyle = "#2A1A55"; c.fillRect(0, 0, 100, 100);
    ["Q", "K", "A"].forEach((t, i) => { c.save(); c.translate(30 + i * 20, 50); c.rotate((i - 1) * 0.2); c.fillStyle = "#FBF8F0"; c.beginPath(); c.roundRect(-14, -21, 28, 42, 4); c.fill(); c.fillStyle = "#23304F"; c.font = "800 16px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, 0, -2); c.restore(); });
  },
};

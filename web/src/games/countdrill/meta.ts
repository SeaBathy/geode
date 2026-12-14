import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "countdrill", title: "Count Drill", category: "casino", blurb: "Train your card counting", mode: "levels", hints: [0, 0],
  how: [
    "Cards flash past. Keep the Hi-Lo running count in your head: 2 to 6 add one, 7 to 9 add nothing, tens, faces and aces take one away.",
    "At the end, tap the count. Each level is longer and faster; later ones show two cards at a time.",
    "From level 12 you also turn it into the true count: the running count divided by the decks left in the shoe.",
    "Practise on real hands in Blackjack's Count trainer. The deck is shuffled from your phone's secure random source.",
  ],
  icon(c) {
    c.fillStyle = "#0E5A3C"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#FBF8F0"; c.beginPath(); c.roundRect(18, 20, 34, 48, 4); c.fill(); c.fillStyle = "#C0283A"; c.font = "800 22px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("5", 35, 44);
    c.fillStyle = "#9FE8FF"; c.font = "800 30px Figtree"; c.fillText("+1", 72, 46); c.font = "700 13px Figtree"; c.fillStyle = "#fff"; c.fillText("COUNT", 50, 84);
  },
};

import type { Meta } from "../../arcade/types";

export const meta: Meta = {
  id: "baccarat", title: "Baccarat", category: "casino", blurb: "Player, Banker or Tie", mode: "endless", hints: [0, 0],
  how: [
    "Tap Player, Banker or Tie to place chips, then Deal. The hand closest to 9 wins. Tens and faces count nothing, aces one, and only the last digit of a total counts.",
    "The cards follow the fixed house rules for a third card; you don't make choices once the bet is down.",
    "Player pays 1 to 1, Banker 1 to 1 less 5% commission, Tie 8 to 1 (and Player and Banker bets come back on a tie).",
    "Eight decks, shuffled from your phone's secure random source and dealt to the cut card before the next shuffle. The shoe is saved, so leaving never changes the cards. Your first 1,000 chips are free; after that, buy 1,000 more for 50 gems (the + button, or when you run out). Gems come only from playing, never money.",
  ],
  icon(c) {
    c.fillStyle = "#4A1430"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#3A7BD5"; c.beginPath(); c.roundRect(10, 30, 36, 40, 8); c.fill(); c.fillStyle = "#D53A4E"; c.beginPath(); c.roundRect(54, 30, 36, 40, 8); c.fill();
    c.fillStyle = "#fff"; c.font = "800 26px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("8", 28, 51); c.fillText("9", 72, 51); c.font = "700 10px Figtree"; c.fillText("PLAYER", 28, 82); c.fillText("BANKER", 72, 82);
  },
};

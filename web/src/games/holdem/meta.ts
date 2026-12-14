import type { Meta } from "../../arcade/types";
import { drawChipFlat as drawChip } from "../../arcade/chip2d";

export const meta: Meta = {
  id: "holdem", title: "Poker", category: "casino", blurb: "Hold'em, Omaha and tournaments", mode: "endless", hints: [0, 0],
  variants: [
    { id: "", name: "Hold'em, 6 seats" }, { id: "nine", name: "Hold'em, 9 seats" }, { id: "sng", name: "Sit & Go tournament", mode: "versus" },
    { id: "omaha", name: "Pot-limit Omaha" }, { id: "hard", name: "Sharp players" }, { id: "duel", name: "Heads-up" }, { id: "friends", name: "With friends" },
  ],
  how: [
    "Texas Hold'em: make the best five-card hand from your two cards and the five shared ones, or make everyone else fold. Omaha deals four cards and you must use exactly two of them with three from the board.",
    "On your turn: Fold, Check or Call, or pick a raise with Min, ½ pot, ¾ pot, Pot or All in, or the slider. Before your turn you can pick Check / Fold or Call any.",
    "The meter by your cards shows how often your hand wins from here. History lists recent hands; Stats shows how often each player plays (Tight, Solid, Aggressive, Calls a lot, Wild or Pro).",
    "Sit & Go: nine players, the blinds rise every ten hands with antes later on, and the top three win gems. With friends: everyone on their own phone on the same Wi-Fi, with computer players in empty seats.",
    "Every hand is a fresh deck shuffled from your phone's secure random source and kept with the game. Your hidden cards are locked so other phones can't read them. Chips are play chips: rebuys and top-ups cost 50 gems for 1,000, and gems come only from playing.",
  ],
  icon(c) {
    c.fillStyle = "#0E4A5A"; c.fillRect(0, 0, 100, 100); c.fillStyle = "#0E5A3C"; c.beginPath(); c.ellipse(50, 56, 44, 30, 0, 0, 7); c.fill(); c.strokeStyle = "#3A1E0C"; c.lineWidth = 6; c.stroke();
    for (const [x, a, t, red] of [[40, -0.2, "A", true], [60, 0.18, "A", false]] as const) { c.save(); c.translate(x, 40); c.rotate(a); c.fillStyle = "#FBF8F0"; c.beginPath(); c.roundRect(-13, -19, 26, 38, 3); c.fill(); c.fillStyle = red ? "#C0283A" : "#23304F"; c.font = "800 17px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, 0, -1); c.restore(); }
    drawChip(c, 34, 74, 9, 100); drawChip(c, 50, 76, 9, 500); drawChip(c, 66, 74, 9, 25);
  },
};

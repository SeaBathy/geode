import type { Meta } from "../../arcade/types";
import { drawChipFlat as drawChip } from "../../arcade/chip2d";

export const meta: Meta = {
  id: "holdem", title: "Texas Hold'em", category: "casino", blurb: "No-limit poker against the table", mode: "endless", hints: [5, 40],
  variants: [{ id: "", name: "Table of five" }, { id: "hard", name: "Sharp players" }, { id: "duel", name: "Heads-up" }],
  how: [
    "Make the best five-card hand from your two cards and the five shared ones, or make everyone else fold.",
    "Each round you can fold, check or call, or raise by half the pot, the whole pot or everything. Blinds are 10 and 20.",
    "Odds tells you how often your hand wins from here, by dealing the rest out hundreds of times.",
    "Every hand is a fresh deck shuffled from your phone's secure random source, and it's kept with the game, so reopening the app never changes the cards. Chips are play chips: run out and the refill is free.",
  ],
  icon(c) {
    c.fillStyle = "#0E4A5A"; c.fillRect(0, 0, 100, 100);
    for (const [x, a, t, red] of [[38, -0.2, "A", true], [62, 0.18, "A", false]] as const) { c.save(); c.translate(x, 44); c.rotate(a); c.fillStyle = "#FBF8F0"; c.beginPath(); c.roundRect(-16, -23, 32, 46, 4); c.fill(); c.fillStyle = red ? "#C0283A" : "#23304F"; c.font = "800 20px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, 0, -2); c.restore(); }
    drawChip(c, 30, 80, 11, 100); drawChip(c, 52, 82, 11, 500); drawChip(c, 74, 80, 11, 25);
  },
};

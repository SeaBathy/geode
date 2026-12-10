import type { Meta } from "../../arcade/types";
import { flag, mineArt } from "./draw";

export const meta: Meta = {
  id: "mines", title: "Minefield", category: "brain", blurb: "Clear the field, never guess", mode: "levels", hints: [3, 8],
  variants: [{ id: "small", name: "Small" }, { id: "medium", name: "Medium" }, { id: "large", name: "Large" }],
  how: [
    "Tap to open a cell. A number says how many of the cells around it hide a mine.",
    "Hold a cell to plant a flag on it, or turn on Flag and tap.",
    "When a number has all its flags, tap it to open everything else around it.",
    "Your first tap is always safe, and you never have to guess. Open every safe cell to finish.",
    "Hit a mine? You can take that back twice.",
  ],
  icon(c) {
    c.fillStyle = "#24463F"; c.fillRect(0, 0, 100, 100);
    for (let i = 0; i < 9; i++) { const x = 8 + (i % 3) * 28.5, y = 8 + Math.floor(i / 3) * 28.5, open = [1, 4, 5].includes(i); c.fillStyle = open ? "#17332D" : "#6FA394"; c.beginPath(); c.roundRect(x, y, 27, 27, 5); c.fill(); if (!open) { c.fillStyle = "#93C2B3"; c.beginPath(); c.roundRect(x, y, 27, 5, [5, 5, 0, 0]); c.fill(); } }
    c.font = "700 23px Figtree, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#7FB4FF"; c.fillText("1", 50, 23); c.fillStyle = "#6FE3B2"; c.fillText("2", 78.5, 51.5);
    flag(c, 21.5, 50, 10, 1); mineArt(c, 50, 50, 9.5);
  },
};

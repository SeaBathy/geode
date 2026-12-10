import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "spider", title: "Spider", category: "cards", blurb: "Build eight long runs", mode: "levels", hints: [3, 8],
  variants: [{ id: "one", name: "One suit" }, { id: "two", name: "Two suits" }, { id: "four", name: "Four suits" }],
  how: ["Build runs down from king to ace in one suit. A finished run flies off the table.", "A card can go on any card one higher. Cards move together only when they are a run of the same suit.", "Any card or run can go into an empty pile.", "Tap a card to send it to its best place, or drag it. Tap the deck to deal a card onto every pile.", "Every deal can be won. Undo is free and never runs out."],
  icon(c) {
    c.fillStyle = "#4A2C63"; c.fillRect(0, 0, 100, 100);
    ["K", "Q", "J", "10"].forEach((t, i) => {
      const y = 12 + i * 17; c.fillStyle = "rgba(0,0,0,.22)"; c.beginPath(); c.roundRect(26, y - 2, 48, 66, 6); c.fill(); c.fillStyle = "#FBF8F0"; c.beginPath(); c.roundRect(26, y, 48, 66, 6); c.fill();
      c.fillStyle = "#23304F"; c.font = "700 17px Figtree, sans-serif"; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillText(t, 31, y + 14.5); drawGem(c, 3, 65, y + 8.5, 5.5);
    });
    drawGem(c, 3, 50, 88, 10);
  },
};

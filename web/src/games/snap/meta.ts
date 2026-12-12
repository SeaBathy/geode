import type { Meta } from "../../arcade/types";
import { drawSymbol } from "./symbols";

export const meta: Meta = {
  id: "snap", title: "Twin Snap", category: "arcade", together: true, blurb: "Spot the twin, snap it first", mode: "versus",
  variants: [{ id: "together", name: "Together" }],
  how: ["Every card has six symbols, and any two cards share exactly one. Find the symbol your card shares with the card at the top, and tap it on your card.", "The first to tap it right takes the top card: it becomes your new card. Tap the wrong one and you're frozen for a moment.", "When the pile runs out, whoever took the most cards wins.", "Host a game and friends join from their phones on the same Wi-Fi or hotspot. Or practise against computer players."],
  icon(c) {
    c.fillStyle = "#101826"; c.fillRect(0, 0, 100, 100);
    for (const [x, y] of [[32, 34], [68, 66]]) { c.fillStyle = "#FBF8F0"; c.beginPath(); c.arc(x, y, 27, 0, 7); c.fill(); }
    drawSymbol(c, 7, 24, 30, 16, 0.3); drawSymbol(c, 13, 42, 40, 14); drawSymbol(c, 2, 30, 48, 12); drawSymbol(c, 13, 62, 60, 14, 1); drawSymbol(c, 20, 78, 72, 14); drawSymbol(c, 9, 66, 80, 12);
  },
};

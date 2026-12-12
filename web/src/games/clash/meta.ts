import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "clash", title: "Crystal Clash", category: "arcade", together: true, blurb: "Bump them off the edge", mode: "versus",
  variants: [{ id: "together", name: "Together" }],
  how: ["Each player drives their own crystal disc on their own phone, all on one floating platform. Drag anywhere to move; the stick appears under your thumb.", "Tap Dash, or tap with a second finger, to shove hard. Knock the others off the edge, and don't follow them over.", "The platform shrinks as the round goes on. A gold gem makes you heavy for a few seconds. Last one on wins the round; the first to three rounds wins.", "Host a game and friends join from their phones on the same Wi-Fi or hotspot. Or practise against computer players."],
  icon(c) {
    c.fillStyle = "#070A16"; c.fillRect(0, 0, 100, 100); c.fillStyle = "#2D3F6A"; c.beginPath(); c.arc(50, 52, 40, 0, 7); c.fill(); c.strokeStyle = "#5B7BC0"; c.lineWidth = 3; c.stroke();
    for (const [x, y, g] of [[38, 50, 0], [62, 46, 2], [84, 20, 1]]) { c.fillStyle = ramps[g][0]; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); drawGem(c, g, x, y, 6); }
  },
};

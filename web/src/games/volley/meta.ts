import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "volley", title: "Gem Volley", category: "arcade", together: true, blurb: "Bat gems onto your friends' phones", mode: "versus",
  variants: [{ id: "together", name: "Together" }],
  how: ["Every phone is its own court. Slide your finger to move the paddle at the bottom and bat the gems back up.", "A gem that leaves the top of your screen drops onto a friend's phone: the coloured gateways along the top show whose. Aim with the edge of the paddle.", "Let a gem past your paddle and you lose a heart; lose three and you're out. Gold gems split in two when you hit them. The last court standing wins.", "Host a game and friends join from their phones on the same Wi-Fi or hotspot. Or practise against computer players."],
  icon(c) {
    c.fillStyle = "#172446"; c.fillRect(0, 0, 100, 100); c.fillStyle = ramps[2][1]; c.fillRect(0, 0, 48, 6); c.fillStyle = ramps[1][1]; c.fillRect(52, 0, 48, 6);
    c.fillStyle = ramps[0][1]; c.fillRect(30, 82, 40, 7); drawGem(c, 2, 46, 52, 9); drawGem(c, 4, 70, 24, 7);
    c.strokeStyle = "rgba(255,255,255,.4)"; c.setLineDash([3, 4]); c.lineWidth = 2; c.beginPath(); c.moveTo(48, 80); c.lineTo(46, 60); c.moveTo(70, 30); c.lineTo(78, 6); c.stroke(); c.setLineDash([]);
  },
};

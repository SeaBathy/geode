import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "bowl", title: "Crystal Bowl", category: "arcade", blurb: "Ten pins, ten frames", mode: "endless", chances: 1, medals: [120, 150, 180, 220],
  how: ["Swipe up from the bottom of the lane to roll. Where your swipe starts sets the line, and a longer swipe rolls faster.", "Curve the swipe to hook the ball. The best strikes come in at an angle just beside the front pin.", "Ten frames, two balls each, with the usual strikes and spares. A strike in the last frame earns two more balls."],
  icon(c) {
    c.fillStyle = "#2B2F3A"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#D8AE74"; c.beginPath(); c.moveTo(34, 0); c.lineTo(66, 0); c.lineTo(84, 100); c.lineTo(16, 100); c.fill();
    for (const [x, y] of [[50, 14], [44, 22], [56, 22], [38, 30], [50, 30], [62, 30]]) { c.fillStyle = "#F4F1EA"; c.beginPath(); c.ellipse(x, y, 3.5, 6, 0, 0, 7); c.fill(); drawGem(c, 0, x, y - 6, 2.4); }
    c.fillStyle = "#2D6BD8"; c.beginPath(); c.arc(54, 76, 11, 0, 7); c.fill();
  },
};

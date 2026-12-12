import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "rally", title: "Canyon Rally", category: "arcade", blurb: "Steer, pass, don't leave the road", mode: "endless", chances: 1, medals: [1500, 3000, 5000, 8000],
  how: ["Drag left and right anywhere to steer. The car keeps speeding up on its own.", "Pass the slow cars without touching them. Off the road you slow right down, and stay off too long and you crash.", "Gold chevrons give a burst of speed. The road narrows as you go. Three crashes and the race is over."],
  icon(c) {
    c.fillStyle = "#8A4B2E"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#3E3B44"; c.beginPath(); c.moveTo(30, 100); c.bezierCurveTo(30, 60, 70, 50, 62, 0); c.lineTo(88, 0); c.bezierCurveTo(96, 50, 56, 60, 66, 100); c.fill();
    c.fillStyle = ramps[0][1]; c.beginPath(); c.roundRect(40, 62, 14, 22, 4); c.fill(); c.fillStyle = ramps[5][1]; c.beginPath(); c.roundRect(66, 18, 12, 19, 4); c.fill();
    drawGem(c, 4, 62, 48, 5);
  },
};

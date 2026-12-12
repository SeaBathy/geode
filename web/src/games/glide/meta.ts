import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "glide", title: "Ice Glide", category: "brain", blurb: "Slide until something stops you", mode: "levels", hints: [2, 6],
  how: ["Swipe to slide your crystal across the ice. It keeps going until it hits a rock or the edge.", "Slide over every gem to collect it. You can also tap the ice beside your crystal, or use the arrow keys.", "Each level has a par: the fewest moves it can be done in. Match it for a bonus. Later levels are bigger with more gems."],
  icon(c) {
    c.fillStyle = "#1B3550"; c.fillRect(0, 0, 100, 100);
    c.fillStyle = "#4A5566"; c.beginPath(); c.moveTo(70, 80); c.lineTo(76, 58); c.lineTo(92, 62); c.lineTo(92, 82); c.fill();
    c.strokeStyle = "rgba(160,230,255,.6)"; c.lineWidth = 4; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(20, 30); c.lineTo(80, 30); c.lineTo(80, 50); c.stroke(); c.setLineDash([]);
    drawGem(c, 3, 20, 30, 12); drawGem(c, 2, 55, 30, 7); drawGem(c, 4, 30, 75, 7);
  },
};

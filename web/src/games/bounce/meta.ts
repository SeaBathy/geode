import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "bounce", title: "Ball Burst", category: "match", blurb: "One shot, a hundred bounces", mode: "levels", hints: [2, 4],
  variants: [{ id: "", name: "Levels" }, { id: "endless", name: "Endless", mode: "endless" }],
  how: ["Drag to aim and let go. Every hit takes one off a brick, and at nought it shatters.", "Fly through the green rings for more balls.", "Dashed circles blow up what is around them, arrows clear a whole line, and dots burst into more balls.", "After each shot the bricks step down. Don't let them cross the dashed line.", "Tap during a long shot to speed it up, or call the balls back."],
  icon(c) {
    c.fillStyle = "#1D2B4A"; c.fillRect(0, 0, 100, 100);
    const brick = (g: number, x: number, y: number, n: string) => { const q = ramps[g]; c.fillStyle = q[0]; c.beginPath(); c.roundRect(x, y, 28, 28, 5); c.fill(); c.fillStyle = q[2]; c.beginPath(); c.moveTo(x + 2, y + 2); c.lineTo(x + 26, y + 2); c.lineTo(x + 2, y + 26); c.fill(); c.fillStyle = q[1]; c.beginPath(); c.roundRect(x + 4, y + 4, 20, 20, 3); c.fill(); c.fillStyle = g === 4 ? "#4A2703" : "#fff"; c.font = "800 15px Figtree, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(n, x + 14, y + 15); };
    brick(2, 6, 8, "9"); brick(4, 36, 8, "3"); brick(0, 66, 8, "7"); brick(3, 66, 38, "5");
    c.fillStyle = "#fff"; [[16, 92, 1], [24, 78, 0.9], [32, 64, 0.8], [40, 50, 1], [49, 59, 0.55], [57, 68, 0.4]].forEach(([x, y, a]) => { c.globalAlpha = a; c.beginPath(); c.arc(x, y, 5.2, 0, 7); c.fill(); }); c.globalAlpha = 1;
  },
};

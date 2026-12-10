import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "paths", title: "Path Link", category: "sort", blurb: "Join the pairs, fill the board", mode: "levels", hints: [1, 2],
  how: ["Drag from a gem to its twin to join them with a line.", "Lines can't cross. Drawing over another line cuts it.", "Join every pair and fill every square to finish.", "Each board has just one answer."],
  icon(c) {
    c.fillStyle = "#2B2F4A"; c.fillRect(0, 0, 100, 100); c.lineCap = c.lineJoin = "round";
    c.fillStyle = "rgba(255,255,255,.08)"; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { c.beginPath(); c.roundRect(6 + x * 30, 6 + y * 30, 28, 28, 5); c.fill(); }
    for (const [g, pts] of [[2, [[20, 80], [20, 20], [50, 20]]], [4, [[50, 50], [50, 80], [80, 80]]], [6, [[80, 20], [80, 50]]]] as [number, [number, number][]][]) {
      c.strokeStyle = ramps[g][1]; c.lineWidth = 12; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
      for (const [x, y] of [pts[0], pts.at(-1)!]) { c.fillStyle = ramps[g][1]; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); c.fillStyle = ramps[g][0]; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); drawGem(c, g, x, y, 8.5); }
    }
  },
};

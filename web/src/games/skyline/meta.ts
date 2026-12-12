import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "skyline", title: "Skyline", category: "brain", blurb: "Count the towers you can see", mode: "levels", hints: [2, 6],
  how: ["Tap a square, then a height. Every row and every column holds each height exactly once.", "A number at the edge says how many towers you can see looking in from there. Taller towers hide shorter ones behind them.", "A 1 means the tallest tower stands right at the edge. Each puzzle has one answer, and later ones give fewer numbers."],
  icon(c) {
    c.fillStyle = "#1C2A40"; c.fillRect(0, 0, 100, 100);
    [[14, 40, 2], [34, 70, 5], [54, 25, 1], [74, 55, 4]].forEach(([x, h, g]) => { c.fillStyle = ramps[g][1]; c.fillRect(x, 88 - h, 16, h); c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(x + 2, 90 - h, 4, h - 4); });
    c.fillStyle = "#fff"; c.font = "700 16px Figtree"; c.textAlign = "center"; c.fillText("3", 8, 20);
  },
};

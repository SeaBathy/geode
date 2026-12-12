import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "pipes", title: "Pipe Turn", category: "sort", blurb: "Turn the pipes, light them all", mode: "levels", hints: [2, 5],
  how: ["Tap a tile to turn it a quarter round.", "Light flows from the crystal through every pipe joined to it.", "Join every pipe so no end is left open, and the whole board lights up."],
  icon(c) {
    c.fillStyle = "#1E2E3A"; c.fillRect(0, 0, 100, 100); c.lineCap = "round";
    const pipe = (pts: number[], lit: boolean) => { c.strokeStyle = "#2B3A44"; c.lineWidth = 14; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); c.strokeStyle = lit ? ramps[1][1] : "#4A5C68"; c.lineWidth = 9; c.stroke(); };
    pipe([50, 50, 50, 15, 85, 15], true); pipe([50, 50, 15, 50, 15, 85], true); pipe([50, 50, 85, 50, 85, 85], false); drawGem(c, 1, 50, 50, 12);
  },
};

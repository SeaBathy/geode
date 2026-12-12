import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "fifteen", title: "Slide Tiles", category: "sort", blurb: "Slide the picture back together", mode: "levels",
  how: ["Tap a tile in the same row or column as the gap, and every tile between slides along.", "Put the picture back together: the small numbers show the order, 1 at the top left.", "Bigger boards come as the levels go on."],
  icon(c) {
    c.fillStyle = "#2B2140"; c.fillRect(0, 0, 100, 100);
    for (let i = 0; i < 9; i++) { if (i === 8) continue; const x = 8 + (i % 3) * 29, y = 8 + Math.floor(i / 3) * 29; c.fillStyle = ramps[i % 7][1]; c.beginPath(); c.roundRect(x, y, 26, 26, 4); c.fill(); c.fillStyle = "#fff"; c.font = "700 13px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${i + 1}`, x + 13, y + 13); }
  },
};

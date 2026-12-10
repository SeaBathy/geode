import type { Meta } from "../../arcade/types";
import { colours, crown, INK } from "./draw";

export const meta: Meta = {
  id: "crowns", title: "Crowns", category: "brain", blurb: "One crown for every colour", mode: "levels", hints: [2, 5],
  how: [
    "Put one crown in every row, every column and every coloured region.",
    "Crowns never touch each other, not even at a corner.",
    "Tap once to mark a cell as empty, again for a crown, and again to clear it. Drag to mark many cells.",
    "With Auto on, the cells a crown rules out are marked for you.",
  ],
  icon(c) {
    const map = [0, 0, 1, 2, 0, 1, 2, 2, 3], tone = [3, 4, 1, 2];
    map.forEach((g, i) => { c.fillStyle = colours[tone[g]]; c.fillRect((i % 3) * 34 - 1, Math.floor(i / 3) * 34 - 1, 35, 35); });
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i < 9; i++) { const x = (i % 3) * 34 - 1, y = Math.floor(i / 3) * 34 - 1; if (i % 3 < 2 && map[i] !== map[i + 1]) { c.moveTo(x + 34, y); c.lineTo(x + 34, y + 34); } if (i < 6 && map[i] !== map[i + 3]) { c.moveTo(x, y + 34); c.lineTo(x + 34, y + 34); } }
    c.stroke(); crown(c, 50, 50, 31);
  },
};

import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "merge", title: "Number Merge", category: "match", blurb: "Slide, join, double", mode: "endless", limits: { undo: 3 },
  variants: [{ id: "4", name: "4 × 4" }, { id: "5", name: "5 × 5" }],
  how: ["Swipe to slide every stone as far as it goes. Arrow keys work too.", "Two stones with the same number join and double.", "A new stone appears after each move. The game ends when nothing can move.", "Reach 2048, then keep going. You have three undos a game."],
  icon(c) {
    c.fillStyle = "#4A3A63"; c.fillRect(0, 0, 100, 100);
    for (const [x, y, g, t] of [[10, 10, 6, "2"], [53, 10, 0, "8"], [10, 53, 2, "4"], [53, 53, 4, "16"]] as [number, number, number, string][]) {
      const r = ramps[g], w = 37, k = 7;
      c.save(); c.beginPath(); c.roundRect(x, y, w, w, 7); c.clip();
      c.fillStyle = r[1]; c.fillRect(x, y, w, w);
      c.fillStyle = r[2]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w - k, y + k); c.lineTo(x + k, y + w - k); c.lineTo(x, y + w); c.fill();
      c.fillStyle = r[0]; c.beginPath(); c.moveTo(x, y + w); c.lineTo(x + k, y + w - k); c.lineTo(x + w - k, y + w - k); c.lineTo(x + w, y + w); c.fill();
      c.fillStyle = r[1]; c.fillRect(x + k, y + k, w - 2 * k, w - 2 * k); c.restore();
      c.fillStyle = g === 4 || g === 6 ? "#1B1430" : "#fff"; c.font = "700 20px Figtree, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, x + w / 2, y + w / 2 + 1);
    }
  },
};

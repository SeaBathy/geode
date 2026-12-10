import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "arrows", title: "Arrow Escape", category: "sort", blurb: "Send every arrow on its way", mode: "levels",
  how: ["Tap an arrow to send it off the board, head first.", "It can only leave if nothing stands in front of its head, all the way to the edge.", "A blocked arrow slides back. That costs nothing, but a clean run has no wrong taps.", "Show lines draws the way ahead of every arrow."],
  icon(c) {
    c.fillStyle = "#24364A"; c.fillRect(0, 0, 100, 100); c.lineCap = c.lineJoin = "round";
    for (const [g, pts, dx, dy] of [[4, [[22, 80], [22, 50], [50, 50], [50, 24]], 0, -1], [6, [[78, 22], [78, 50]], 0, 1], [5, [[44, 78], [74, 78]], 1, 0], [2, [[22, 36], [22, 24]], 0, -1]] as [number, [number, number][], number, number][]) {
      const [x, y] = pts.at(-1)!;
      c.strokeStyle = c.fillStyle = ramps[g][1]; c.lineWidth = 9; c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke();
      c.lineWidth = 4; c.beginPath(); c.moveTo(x + dx * 12, y + dy * 12); c.lineTo(x - dx * 4 + dy * 11, y - dy * 4 + dx * 11); c.lineTo(x - dx * 4 - dy * 11, y - dy * 4 - dx * 11); c.closePath(); c.fill(); c.stroke();
    }
  },
};

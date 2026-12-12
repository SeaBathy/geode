import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "untangle", title: "Untangle", category: "brain", blurb: "Drag until nothing crosses", mode: "levels", hints: [3, 8],
  how: ["Drag the gems anywhere you like. Red strings cross another string; green ones are free.", "Untangle every string so that no two cross. Gems at the edge of a tight knot are a good place to start.", "Every puzzle can be untangled. Later ones have more gems and more strings."],
  icon(c) {
    c.fillStyle = "#1C2F45"; c.fillRect(0, 0, 100, 100);
    const p = [[20, 25], [80, 20], [75, 80], [25, 78], [50, 50]];
    c.lineWidth = 4; c.strokeStyle = "#78E6C8"; for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [2, 4]]) { c.beginPath(); c.moveTo(p[a][0], p[a][1]); c.lineTo(p[b][0], p[b][1]); c.stroke(); }
    c.strokeStyle = "#FF6B7F"; c.beginPath(); c.moveTo(p[1][0], p[1][1]); c.lineTo(p[3][0], p[3][1]); c.stroke();
    p.forEach(([x, y], i) => drawGem(c, [0, 1, 2, 4, 5][i], x, y, 9));
  },
};

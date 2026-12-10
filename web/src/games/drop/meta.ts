import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "drop", title: "Gem Drop", category: "match", blurb: "Drop, touch, grow", mode: "endless", limits: { undo: 3 },
  how: ["Slide to aim, then let go to drop the gem.", "Two gems of the same kind join into the next, larger kind when they touch.", "Large gems send out a shockwave that pops little ones nearby. Finish the star stone, the largest of all, and it blows the whole jar empty.", "The game ends if gems stay above the line for a few seconds.", "Swap trades the gem in hand for the next one. Undo takes back a drop, three times a round."],
  icon(c) {
    c.fillStyle = "#27495C"; c.fillRect(0, 0, 100, 100);
    c.beginPath(); c.roundRect(15, 20, 70, 68, [3, 3, 14, 14]); c.fillStyle = "rgba(255,255,255,.12)"; c.fill();
    for (const [x, y, r, g, n] of [[38, 64, 21, 1, 4], [70, 73, 13, 3, 5], [67, 48, 12, 4, 4], [48, 22, 11, 4, 4]]) {
      c.fillStyle = ramps[g][1]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      for (let i = 0; i < n * 2; i++) { const a = (Math.PI * i) / n, b = a + Math.PI / n; c.fillStyle = ramps[g][i % 2 ? 1 : 2]; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a, b); c.fill(); }
      c.fillStyle = ramps[g][0]; c.beginPath(); c.arc(x, y, r * 0.62, 0, 7); c.fill();
      c.fillStyle = ramps[g][3]; c.beginPath(); for (let i = 0; i < n; i++) { const a = (2 * Math.PI * i) / n; c.lineTo(x + Math.sin(a) * r * 0.45, y - Math.cos(a) * r * 0.45); } c.fill();
    }
    c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(15, 20); c.lineTo(15, 74); c.arcTo(15, 88, 29, 88, 14); c.lineTo(71, 88); c.arcTo(85, 88, 85, 74, 14); c.lineTo(85, 20); c.stroke();
  },
};

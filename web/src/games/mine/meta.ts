import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "mine", title: "Gem Mine", category: "match", blurb: "Dig deeper, find more", mode: "endless",
  how: ["Tap rock to dig, or hold and swipe. You can dig anything that touches open space. Your score is how deep you are.", "Everything you dig becomes ore. Spend it at the bottom on a better pick, drill, bombs, lamp and a mole that digs along with you.", "Sparkstone goes off in chains, kegs blow up whatever is around them, and fossils make all ore worth more.", "As you go down, the rock above is left behind. There is a new layer every 50 metres.", "Nothing is ever lost. When you like, seal the mine: the next one starts deeper and richer."],
  icon(c) {
    c.fillStyle = "#33221A"; c.fillRect(0, 0, 100, 100);
    const block = (x: number, y: number, a: string, b: string, d: string) => { c.beginPath(); c.roundRect(x, y, 32, 32, 6); c.fillStyle = b; c.fill(); c.save(); c.clip(); c.fillStyle = a; c.fillRect(x, y, 32, 5); c.fillStyle = d; c.fillRect(x, y + 27, 32, 5); c.restore(); };
    for (const [x, y] of [[0, 34], [0, 67], [67, 34], [67, 67], [33.5, 67], [0, 1], [67, 1]]) block(x + 0.5, y, y > 60 ? "#D77E5C" : "#A9744A", y > 60 ? "#B85F42" : "#8A5A38", y > 60 ? "#934430" : "#6B432A");
    drawGem(c, 1, 16, 84, 11); drawGem(c, 4, 50, 83, 12); drawGem(c, 0, 84, 51, 11); drawGem(c, 2, 16, 18, 9);
    c.lineCap = c.lineJoin = "round"; const path = (d: string, col: string, w: number) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(new Path2D(d)); };
    path("M34 62 L62 24", "#2B2230", 11); path("M34 62 L62 24", "#C98B4B", 6);
    const head = new Path2D("M36 14 Q60 4 76 24 Q84 36 80 52 Q74 34 60 24 Q50 16 36 14 Z"); c.fillStyle = "#D3DCE5"; c.fill(head); c.strokeStyle = "#2B2230"; c.lineWidth = 3.5; c.stroke(head);
  },
};

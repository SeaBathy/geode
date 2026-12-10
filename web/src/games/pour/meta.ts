import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "pour", title: "Colour Pour", category: "sort", blurb: "One colour to a bottle", mode: "levels",
  how: ["Tap a bottle, then tap another to pour.", "You can pour onto the same colour, or into an empty bottle.", "Fill each bottle with a single colour to finish.", "Later levels bring taller bottles and unknown layers, which show their colour once they reach the top.", "Stuck? Undo as far as you like, or add a spare bottle."],
  icon(c) {
    c.fillStyle = "#3A3560"; c.fillRect(0, 0, 100, 100);
    for (const [x, list] of [[30, [0, 4, 2]], [70, [1, 1, 1]]] as [number, number[]][]) {
      c.save(); c.beginPath(); c.roundRect(x - 13, 18, 26, 66, [4, 4, 13, 13]); c.fillStyle = "rgba(255,255,255,.14)"; c.fill(); c.clip();
      list.forEach((g, i) => { c.fillStyle = ramps[g][1]; c.fillRect(x - 13, 66 - i * 18, 26, 18.5); c.fillStyle = ramps[g][2]; c.fillRect(x - 13, 66 - i * 18, 7, 18.5); });
      c.restore(); c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 3; c.beginPath(); c.roundRect(x - 13, 18, 26, 66, [4, 4, 13, 13]); c.stroke();
    }
  },
};

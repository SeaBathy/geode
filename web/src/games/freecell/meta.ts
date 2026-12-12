import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "freecell", title: "FreeCell", category: "cards", blurb: "Every deal can be won", mode: "levels", hints: [3, 8],
  how: ["Build each suit from ace to king in the four homes at the top right.", "On the table, build down in turns of red and black. Any card can go into one of the four free cells at the top left.", "You can move a run of cards at once if there are enough free cells and empty piles to do it one by one.", "Tap a card to send it to its best place, or drag it. Every deal here has been won by the solver."],
  icon(c) {
    c.fillStyle = "#1E4A3A"; c.fillRect(0, 0, 100, 100);
    for (let i = 0; i < 4; i++) { c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 2; c.strokeRect(8 + i * 22, 10, 18, 25); }
    const card = (x: number, y: number, g: number) => { c.fillStyle = "#FBF8F1"; c.beginPath(); c.roundRect(x, y, 26, 36, 4); c.fill(); drawGem(c, g, x + 13, y + 18, 7); };
    card(16, 44, 2); card(37, 50, 3); card(58, 44, 1); card(46, 6, 4);
  },
};

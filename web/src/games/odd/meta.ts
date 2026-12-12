import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "odd", title: "Odd Gem", category: "arcade", blurb: "Spot the one that's different", mode: "endless", chances: 1, medals: [10, 20, 30, 40],
  how: ["One gem in the grid is a little different: brighter, smaller, or turned. Tap it before the time bar runs out.", "Each find adds time; a wrong tap takes two seconds away.", "The grid grows and the difference shrinks as you go. Five in a row earns a gem and extra time."],
  icon(c) {
    c.fillStyle = "#141B28"; c.fillRect(0, 0, 100, 100);
    for (let i = 0; i < 9; i++) { c.save(); c.translate(20 + (i % 3) * 30, 20 + Math.floor(i / 3) * 30); if (i === 5) c.filter = "brightness(1.6)"; drawGem(c, 2, 0, 0, 10); c.restore(); }
  },
};

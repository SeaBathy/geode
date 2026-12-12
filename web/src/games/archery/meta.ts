import type { Meta } from "../../arcade/types";
import { ramps } from "../../art";

export const meta: Meta = {
  id: "archery", title: "Gem Archery", category: "arcade", blurb: "Pull, aim, bullseye", mode: "endless", chances: 1, medals: [200, 500, 1200, 2500],
  how: ["Put a finger down anywhere and pull back, away from where you want to shoot. Let go to shoot.", "The dots show the arrow's path. Hit the middle for 10 and a bullseye; bullseyes in a row multiply your points.", "Miss the target altogether and you lose a heart. Later targets are further, smaller, moving, and there is wind."],
  icon(c) {
    c.fillStyle = "#1B2D4F"; c.fillRect(0, 0, 100, 100);
    [5, 0, 1, 2, 4].forEach((g, i) => { const k = (5 - i) / 5; c.fillStyle = ramps[g][1]; c.beginPath(); c.ellipse(70, 44, 12 * k, 30 * k, 0, 0, 7); c.fill(); });
    c.save(); c.translate(68, 44); c.rotate(-0.25); c.fillStyle = "#E9DCC0"; c.fillRect(-46, -1.5, 46, 3); c.fillStyle = ramps[2][1]; c.fillRect(-48, -4, 8, 8); c.restore();
  },
};

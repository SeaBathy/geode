import type { Meta } from "../../arcade/types";
import { drawGem } from "../../art";

export const meta: Meta = {
  id: "gemtap", title: "Gem Tap", category: "arcade", blurb: "Quick fingers, no rocks", mode: "endless", chances: 1, medals: [100, 250, 500, 1000],
  how: ["Gems pop out of the holes. Tap each one before it sinks back down, or lose a heart.", "Never tap a spiky rock: that costs a heart too. Gold gems are worth five, and cracked crystals need two taps.", "Every ten in a row raises your multiplier. Hearts and clocks pop up now and then, and every 40 gems brings a gem rush."],
  icon(c) {
    c.fillStyle = "#2A1F3D"; c.fillRect(0, 0, 100, 100);
    for (const [x, y] of [[28, 40], [72, 40], [28, 80], [72, 80]]) { c.fillStyle = "#07050C"; c.beginPath(); c.ellipse(x, y, 18, 7, 0, 0, 7); c.fill(); }
    drawGem(c, 4, 28, 30, 13); drawGem(c, 2, 72, 72, 13);
    c.fillStyle = "#6C6F7A"; c.beginPath(); for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, d = k % 2 ? 9 : 14; c.lineTo(72 + Math.cos(a) * d, 30 + Math.sin(a) * d); } c.fill();
  },
};

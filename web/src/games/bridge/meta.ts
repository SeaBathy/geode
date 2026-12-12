import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "bridge", title: "Sky Bridge", category: "arcade", blurb: "Hold, let go, walk across", mode: "endless", chances: 1, medals: [20, 40, 60, 90],
  how: ["Hold to grow a crystal bridge from the edge of your pillar. Let go and it falls across. You can also tap once to start it and tap again to stop.", "Too short or too long and you fall. Land on the red mark in the middle of the next pillar for a perfect: perfects in a row score more.", "Pillars get narrower and the gaps wider as you go."],
  icon(c) {
    const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, "#1C2A55"); g.addColorStop(1, "#7A4C7E"); c.fillStyle = g; c.fillRect(0, 0, 100, 100);
    c.fillStyle = ramps[1][1]; c.fillRect(6, 62, 24, 38); c.fillStyle = ramps[4][1]; c.fillRect(68, 62, 18, 38); c.fillStyle = "#FF5A7A"; c.fillRect(74, 60, 6, 3);
    c.fillStyle = "#E9F6FF"; c.fillRect(30, 59, 40, 3); drawGem(c, 4, 22, 54, 6);
  },
};

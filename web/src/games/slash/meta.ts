import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "slash", title: "Gem Scythe", category: "arcade", blurb: "Slice crystal fruit", mode: "endless", swipes: true, chances: 1, medals: [5000, 12000, 30000, 70000],
  how: ["Swipe through the crystal fruit before it falls. Each one you drop costs a life.", "Three or more in one go are a combo, and the pay climbs steeply. All of one kind pays double.", "Keep away from the black bombs with the red glow. Cutting fruit right beside one pays extra.", "Stones in a gold ring slow time, start a frenzy, double your points or bring back a life.", "A cut right through the middle counts twice. After each wave, cut or tap a stone to keep its power."],
  icon(c) {
    c.fillStyle = "#1B2B57"; c.fillRect(0, 0, 100, 100);
    for (const s of [-1, 1]) { c.save(); c.translate(50 + s * 7, 50 + s * 11); c.rotate(-0.5 + s * 0.14); c.beginPath(); c.rect(-50, s > 0 ? 0 : -60, 100, 60); c.clip(); drawGem(c, 2, 0, 0, 29); c.restore(); }
    for (const [w, t] of [[9, ramps[6][2]], [4, "#fff"]] as const) { c.fillStyle = t; c.beginPath(); c.moveTo(6, 78); c.quadraticCurveTo(48, 50 - w, 96, 20); c.quadraticCurveTo(52, 52 + w, 6, 78); c.fill(); }
    drawGem(c, 4, 20, 24, 10); drawGem(c, 1, 82, 76, 11);
  },
};

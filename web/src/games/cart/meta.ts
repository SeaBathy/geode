import type { Meta } from "../../arcade/types";
import { drawGem, mix, ramps } from "../../art";

export const meta: Meta = {
  id: "cart", title: "Cart Dash", category: "arcade", blurb: "Three tracks, one runaway cart", mode: "endless", chances: 1, medals: [4000, 12000, 28000, 60000],
  how: ["Swipe left or right to change track, up to jump and down to duck.", "Collect whole lines of crystals. Every three in a row raise your cargo, and everything counts for more.", "At a fork, the track you are on decides the tunnel: a quiet one, or a wild one that pays more.", "Leaving it to the last moment earns extra."],
  icon(c) {
    const f = (t: string, ...p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
    c.fillStyle = "#10262E"; c.fillRect(0, 0, 100, 100);
    // The cave, its light at the end, and the track.
    f("#1E3E48", 0, 0, 34, 22, 34, 40, 0, 84); f("#2C5862", 100, 0, 66, 22, 66, 40, 100, 84); f("#17323B", 0, 0, 100, 0, 66, 22, 34, 22); f("#8FD6D4", 34, 22, 66, 22, 66, 40, 34, 40); f("#E7FEFF", 43, 27, 57, 27, 58, 40, 42, 40); f("#24454C", 34, 40, 66, 40, 100, 84, 100, 100, 0, 100, 0, 84);
    for (const [y, w] of [[46, 9], [53, 14], [63, 21], [78, 31], [94, 42]]) f("#7A5B3E", 50 - w, y, 50 + w, y, 50 + w * 1.08, y + w * 0.14, 50 - w * 1.08, y + w * 0.14);
    f("#DCE6EE", 47, 40, 48, 40, 26, 100, 20, 100); f("#DCE6EE", 52, 40, 53, 40, 80, 100, 74, 100);
    for (const [x, y, g] of [[37, 47, 4], [50, 43, 6], [63, 47, 2], [43, 40, 1], [57, 40, 3]]) drawGem(c, g, x, y, 10);
    c.fillStyle = "#15171C"; for (const x of [35, 65]) { c.beginPath(); c.arc(x, 82, 8, 0, 7); c.fill(); }
    f("#2E86A0", 20, 50, 50, 50, 50, 82, 28, 82); f("#1F5C74", 50, 50, 80, 50, 72, 82, 50, 82); f(mix(ramps[6][1], "#ffffff", 0.2), 20, 50, 30, 50, 35, 82, 28, 82); f("#DCE6EE", 17, 47, 83, 47, 82, 54, 18, 54); drawGem(c, 4, 50, 67, 10);
  },
};

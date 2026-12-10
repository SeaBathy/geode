import type { Meta } from "../../arcade/types";
import { mix, ramps } from "../../art";

export const meta: Meta = {
  id: "tower", title: "Crystal Tower", category: "arcade", blurb: "One tap, one floor higher", mode: "endless", chances: 1, medals: [25, 50, 85, 140],
  how: ["Tap to drop the sliding slab onto the tower.", "Whatever hangs over the edge breaks off, so the next floor is smaller.", "Land it exactly and nothing is lost. Keep that up four times in a row and the tower grows wider again."],
  icon(c) {
    c.fillStyle = "#1E3A52"; c.fillRect(0, 0, 100, 100);
    const slab = (y: number, w: number, g: number, dx = 0) => {
      const h = 11, x = 50 + dx, q = ramps[g], f = (t: string, p: number[]) => { c.fillStyle = t; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
      f(q[1], [x - w, y, x, y + w / 2, x, y + w / 2 + h, x - w, y + h]); f(mix(q[1], q[0], 0.55), [x + w, y, x, y + w / 2, x, y + w / 2 + h, x + w, y + h]); f(q[2], [x - w, y, x, y - w / 2, x + w, y, x, y + w / 2]);
    };
    slab(78, 32, 0); slab(67, 32, 3); slab(56, 30, 6); slab(45, 30, 1); slab(24, 30, 4, 12);
  },
};

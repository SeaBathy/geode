import { tileCanvas } from "../art";
import type { Meta } from "./types";

/** Mahjong has its own pages but sits on the shelf like the rest. */
export const mahjong: Meta = {
  id: "mahjong", title: "Mahjong", category: "match", blurb: "Pair the tiles, crack the gems", how: [], mode: "levels",
  icon(c) { c.fillStyle = "#2F5F4A"; c.fillRect(0, 0, 100, 100); const t = (f: number) => tileCanvas({ faces: "CLASSIC", material: "IVORY", strong: false, labels: false }, 150, f, f === 14); c.save(); c.translate(50, 52); c.rotate(-0.16); c.drawImage(t(31), -44, -34, 46, 61); c.rotate(0.3); c.drawImage(t(14), -2, -32, 46, 61); c.restore(); },
};

import type { Piece } from "../../arcade/types";
import { inks, names, picture } from "./pictures";

/** Every drawn picture, in the order the levels use them. */
export const pieces: Piece[] = names.map((name, i) => ({
  level: i + 1, name,
  draw(c, size) {
    const p = picture(i), u = Math.max(1, Math.floor(size / Math.max(p.w, p.h))), x = (size - u * p.w) / 2, y = (size - u * p.h) / 2;
    p.px.forEach((k, j) => { if (k === ".") return; c.fillStyle = inks[k].tone[1]; c.fillRect(x + (j % p.w) * u, y + Math.floor(j / p.w) * u, u, u); });
  },
}));

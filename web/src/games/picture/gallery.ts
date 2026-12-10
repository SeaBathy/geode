import type { Piece } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { pictures } from "./pictures";
import { parse } from "./rules";

/** Every drawn picture, in the order the levels reveal them. */
export const pieces: Piece[] = pictures.map((p, i) => ({
  level: i + 1, name: p[0],
  draw(c, size) {
    const q = parse(p), u = Math.floor(size / Math.max(q.w, q.h)), x = (size - u * q.w) / 2, y = (size - u * q.h) / 2;
    q.art.forEach((g, k) => { if (g < 0) return; c.fillStyle = g >= 8 ? mix(ramps[g - 8][0], ramps[g - 8][1], 0.35) : ramps[g][1]; c.fillRect(x + (k % q.w) * u, y + Math.floor(k / q.w) * u, u, u); });
  },
}));

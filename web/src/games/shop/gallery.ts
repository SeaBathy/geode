import type { Piece } from "../../arcade/types";
import { drawItem } from "./art";
import { head, NAME } from "./rules";

/** The finest orders, by the day that first asks for them. */
export const pieces: Piece[] = Array.from({ length: 80 }, (_, i) => i + 1).filter((d) => head(d)[2]).map((d) => { const [f, t] = head(d); return { level: d, name: NAME[f][t], draw: (c, size) => drawItem(c, f, t, size / 2, size / 2, size * 0.92) }; });

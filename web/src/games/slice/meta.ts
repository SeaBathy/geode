import type { Meta } from "../../arcade/types";
import { drawGem, ramps } from "../../art";

export const meta: Meta = {
  id: "slice", title: "Slice", category: "brain", blurb: "One good cut and it all falls into place", mode: "levels", hints: [0, 1],
  how: ["Swipe across a slab or a rope to cut it. The pieces fall, slide and swing.", "Drop every crystal into the basket, or knock every stone off.", "Sometimes the job is to cut a slab into equal pieces. Get within 1% for the third star.", "You have only a few cuts. The same cut always does the same thing, and starting again is free.", "If the cuts run out you can carry on with one more, twice. After that it costs gems."],
  icon(c) {
    c.fillStyle = "#23405A"; c.fillRect(0, 0, 100, 100);
    const half = (x: number, y: number, a: number, from: number) => { c.save(); c.translate(x, y); c.rotate(a); for (const [r, col] of [[30, "#8E8994"], [26, ramps[3][0]], [21, ramps[3][1]], [15, ramps[3][2]], [8, ramps[3][3]]] as [number, string][]) { c.beginPath(); c.arc(0, 0, r, from, from + Math.PI); c.closePath(); c.fillStyle = col; c.fill(); } c.restore(); };
    half(43, 40, -0.62, Math.PI); half(56, 56, -0.4, 0);
    c.beginPath(); c.moveTo(6, 78); c.quadraticCurveTo(48, 46, 95, 14); c.quadraticCurveTo(52, 52, 6, 78); c.fillStyle = "#FFF"; c.fill();
    drawGem(c, 4, 79, 78, 12); drawGem(c, 6, 20, 22, 9);
  },
};

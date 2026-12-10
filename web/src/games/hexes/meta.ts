import type { Meta } from "../../arcade/types";
import { mix, ramps } from "../../art";

export const meta: Meta = {
  id: "hexes", title: "Hex Stack", category: "sort", blurb: "Stack, flip and gather colours", mode: "levels", limits: { undo: 3 },
  how: ["Drag the stacks onto empty cells.", "When stacks with the same colour on top touch, that colour flips across and gathers on one of them.", "Ten or more of a colour clear away. Clear enough to fill the bar at the top.", "The number shows how many of the top colour are gathered.", "If the board fills up, you can take away two stacks."],
  icon(c) {
    c.fillStyle = "#4A3040"; c.fillRect(0, 0, 100, 100);
    const hex = (x: number, y: number, w: number) => { const h = w * 0.46; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w / 2, y - h / 2); c.lineTo(x + w / 2, y + h / 2); c.lineTo(x, y + h); c.lineTo(x - w / 2, y + h / 2); c.lineTo(x - w / 2, y - h / 2); c.closePath(); };
    for (const [x, y, list] of [[30, 48, [4, 4, 0]], [72, 48, [1, 1]], [51, 82, [0, 0, 4, 4, 4]]] as [number, number, number[]][]) list.forEach((g, i) => { const t = y - i * 7; hex(x, t + 7, 40); c.fillStyle = mix(ramps[g][0], ramps[g][1], 0.4); c.fill(); c.fillRect(x - 20, t - 9, 40, 16); hex(x, t, 40); c.fillStyle = mix(ramps[g][1], ramps[g][2], 0.5); c.fill(); hex(x, t, 34); c.fillStyle = ramps[g][1]; c.fill(); });
  },
};
